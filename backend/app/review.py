"""The ONE approve/reject implementation shared by every kind of submission.

Five kinds go through the same cycle (pending -> approved | rejected):
location requests, pledges, donations, upgrade requests and volunteer requests.

Rules enforced here (and backed by CHECK constraints and triggers in the schema):
  * only admins decide (checked by the route decorator)
  * nobody reviews their own submission
  * a rejection needs a remark
  * a decided item never changes again (only pending rows are updated)

Pledges and donations need no extra work on approval beyond a sanity check,
because totals are derived from approved rows by the views. Approving an
upgrade request changes the user's role. An approved volunteer request waits for
the volunteer to confirm or decline it (see routes/volunteer.py).
"""

from dataclasses import dataclass
from datetime import date
from typing import Any, Callable

from mysql.connector import errors as dberrors

from .constants import RELIEF_TYPES
from .errors import ApiError
from .validation import Validator

ApproveHook = Callable[[Any, int, dict], None]


@dataclass(frozen=True)
class Kind:
    table: str
    pk: str
    label: str
    approve_hook: ApproveHook | None = None


def _approve_location_request(cur, request_id: int, payload: dict) -> None:
    """Create the listed location and its needs. The reviewer may adjust the
    relief type and the estimates first. Runs inside the review transaction."""
    from .routes.location_requests import ALREADY_LISTED, is_listed, validate_estimates

    cur.execute(
        "SELECT relief_type, division, district, area, description, people_affected "
        "FROM location_requests WHERE request_id = %s",
        (request_id,),
    )
    req = cur.fetchone()
    if is_listed(cur, req["division"], req["district"], req["area"]):
        raise ApiError(409, ALREADY_LISTED + " Reject this request instead.")

    v = Validator(payload)
    relief_type = req["relief_type"]
    if payload.get("relief_type") is not None:
        relief_type = v.choice("relief_type", "Relief type", RELIEF_TYPES)
    if payload.get("estimates") is not None:
        needs = validate_estimates(v, payload.get("estimates"), field="estimates")
    else:
        cur.execute(
            "SELECT aid_type_id, estimated_amount FROM location_request_aid WHERE request_id = %s",
            (request_id,),
        )
        needs = [(row["aid_type_id"], row["estimated_amount"]) for row in cur.fetchall()]
    v.done("Please fix the relief type and estimates.")

    try:
        cur.execute(
            """
            INSERT INTO locations
              (request_id, relief_type, division, district, area, description, people_affected)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (request_id, relief_type, req["division"], req["district"], req["area"],
             req["description"], req["people_affected"]),
        )
    except dberrors.IntegrityError:
        # Another reviewer listed the same area at the same moment.
        raise ApiError(409, ALREADY_LISTED + " Reject this request instead.")
    location_id = cur.lastrowid
    cur.executemany(
        "INSERT INTO location_needs (location_id, aid_type_id, estimated_amount) VALUES (%s, %s, %s)",
        [(location_id, aid_type_id, amount) for aid_type_id, amount in needs],
    )


def _contribution_hook(table: str, pk: str) -> ApproveHook:
    """A pledge or donation that names a location only counts if that location
    still lists the aid type; otherwise the reviewer should reject it."""

    def hook(cur, item_id: int, _payload: dict) -> None:
        cur.execute(f"SELECT location_id, aid_type_id FROM {table} WHERE {pk} = %s", (item_id,))
        row = cur.fetchone()
        if row["location_id"] is None:
            return
        cur.execute(
            "SELECT 1 FROM location_needs WHERE location_id = %s AND aid_type_id = %s",
            (row["location_id"], row["aid_type_id"]),
        )
        if cur.fetchone() is None:
            raise ApiError(409, "That area no longer needs this kind of aid. Reject it instead.")

    return hook


def _approve_upgrade_request(cur, upgrade_id: int, _payload: dict) -> None:
    """Accepting an upgrade request makes the account a volunteer."""
    cur.execute(
        "SELECT u.user_id, u.role, u.account_status FROM upgrade_requests r "
        "JOIN users u ON u.user_id = r.submitted_by WHERE r.upgrade_id = %s FOR UPDATE",
        (upgrade_id,),
    )
    person = cur.fetchone()
    if person["account_status"] != "active" or person["role"] != "general":
        raise ApiError(409, "This person is no longer a general user. Reject the request instead.")
    cur.execute("UPDATE users SET role = 'volunteer' WHERE user_id = %s", (person["user_id"],))


def _approve_volunteer_request(cur, join_id: int, _payload: dict) -> None:
    cur.execute(
        "SELECT vr.volunteer_date, u.role, u.account_status FROM volunteer_requests vr "
        "JOIN users u ON u.user_id = vr.submitted_by WHERE vr.join_id = %s",
        (join_id,),
    )
    row = cur.fetchone()
    if row["account_status"] != "active" or row["role"] != "volunteer":
        raise ApiError(409, "This person is no longer a volunteer. Reject the request instead.")
    if row["volunteer_date"] < date.today():
        raise ApiError(409, "The volunteering date has already passed. Reject this request instead.")


KINDS: dict[str, Kind] = {
    "location_request": Kind("location_requests", "request_id", "location request", _approve_location_request),
    "pledge": Kind("pledges", "pledge_id", "pledge", _contribution_hook("pledges", "pledge_id")),
    "donation": Kind("donations", "donation_id", "donation", _contribution_hook("donations", "donation_id")),
    "upgrade_request": Kind("upgrade_requests", "upgrade_id", "upgrade request", _approve_upgrade_request),
    "volunteer_request": Kind("volunteer_requests", "join_id", "volunteer request", _approve_volunteer_request),
}


def decide(kind_name: str, item_id: int, reviewer_id: int, payload: dict) -> str:
    """Approve or reject one pending item. Returns the new status."""
    from .db import transaction

    kind = KINDS.get(kind_name)
    if kind is None:
        raise ApiError(404, "Unknown kind of submission.")
    decision = payload.get("decision")
    if decision not in ("approve", "reject"):
        raise ApiError(400, "Decision must be 'approve' or 'reject'.")
    remark = payload.get("remark")
    remark = remark.strip() if isinstance(remark, str) else ""
    if len(remark) > 500:
        raise ApiError(400, "Remark must be 500 characters or fewer.", {"remark": "Use 500 characters or fewer."})
    if decision == "reject" and not remark:
        raise ApiError(400, "A rejection needs a reason.", {"remark": "Give a reason for rejecting."})
    status = "approved" if decision == "approve" else "rejected"

    # kind.table / kind.pk come from the KINDS whitelist, never from user input.
    with transaction() as cur:
        cur.execute(
            f"SELECT submitted_by, status FROM {kind.table} WHERE {kind.pk} = %s FOR UPDATE",
            (item_id,),
        )
        row = cur.fetchone()
        if row is None:
            raise ApiError(404, f"That {kind.label} doesn't exist.")
        if row["submitted_by"] == reviewer_id:
            raise ApiError(403, "You can't review your own submission.")
        if row["status"] == "withdrawn":
            raise ApiError(409, f"This {kind.label} was withdrawn.")
        if row["status"] != "pending":
            raise ApiError(409, f"This {kind.label} has already been reviewed.")

        if status == "approved" and kind.approve_hook is not None:
            kind.approve_hook(cur, item_id, payload)

        cur.execute(
            f"""
            UPDATE {kind.table}
            SET status = %s, reviewed_by = %s, reviewed_on = NOW(), remark = %s
            WHERE {kind.pk} = %s AND status = 'pending' AND submitted_by <> %s
            """,
            (status, reviewer_id, remark or None, item_id, reviewer_id),
        )
        if cur.rowcount != 1:
            raise ApiError(409, f"This {kind.label} has already been reviewed.")
    return status
