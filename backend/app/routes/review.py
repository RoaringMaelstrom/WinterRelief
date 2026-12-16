"""F10 Review queue: one list of every pending submission, oldest first, with who
submitted it, and one endpoint that approves or rejects an item (app/review.py)."""

from flask import Blueprint

from ..auth import REVIEWERS, current_user, roles_required
from ..db import query
from ..review import KINDS, decide
from ..validation import json_body
from .location_requests import requests_with_needs

bp = Blueprint("review", __name__, url_prefix="/api/review")


def _item(kind: str, item_id: int, row: dict, details: dict) -> dict:
    return {
        "kind": kind,
        "id": item_id,
        "submitted_by": row["submitted_by"],
        "submitter_name": row["submitter_name"],
        "submitted_on": row["submitted_on"],
        "details": details,
    }


def _location_part(row: dict) -> dict | None:
    if row["location_id"] is None:
        return None
    return {
        "location_id": row["location_id"],
        "area": row["area"],
        "district": row["district"],
        "division": row["division"],
    }


def _pending_location_requests() -> list[dict]:
    return [
        _item(
            "location_request",
            row["request_id"],
            row,
            {
                "relief_type": row["relief_type"],
                "division": row["division"],
                "district": row["district"],
                "area": row["area"],
                "description": row["description"],
                "people_affected": row["people_affected"],
                "already_listed": bool(row["already_listed"]),
                "needs": row["needs"],
            },
        )
        for row in requests_with_needs("r.status = 'pending'", ())
    ]


def _pending_pledges() -> list[dict]:
    rows = query(
        """
        SELECT p.pledge_id, p.submitted_by, u.name AS submitter_name, p.submitted_on,
               p.amount, a.name AS aid_type, p.location_id, l.area, l.district, l.division
        FROM pledges p
        JOIN users u ON u.user_id = p.submitted_by
        LEFT JOIN aid_types a ON a.aid_type_id = p.aid_type_id
        LEFT JOIN locations l ON l.location_id = p.location_id
        WHERE p.status = 'pending'
        """
    )
    return [
        _item("pledge", r["pledge_id"], r,
              {"amount": r["amount"], "aid_type": r["aid_type"], "location": _location_part(r)})
        for r in rows
    ]


def _pending_donations() -> list[dict]:
    rows = query(
        """
        SELECT d.donation_id, d.submitted_by, u.name AS submitter_name, d.submitted_on,
               d.quantity, d.note, a.name AS aid_type, d.location_id, l.area, l.district, l.division
        FROM donations d
        JOIN users u ON u.user_id = d.submitted_by
        JOIN aid_types a ON a.aid_type_id = d.aid_type_id
        LEFT JOIN locations l ON l.location_id = d.location_id
        WHERE d.status = 'pending'
        """
    )
    return [
        _item("donation", r["donation_id"], r,
              {"quantity": r["quantity"], "note": r["note"], "aid_type": r["aid_type"],
               "location": _location_part(r)})
        for r in rows
    ]


def _pending_upgrade_requests() -> list[dict]:
    rows = query(
        """
        SELECT r.upgrade_id, r.submitted_by, u.name AS submitter_name, r.submitted_on,
               u.email, u.phone, u.created_at AS member_since, u.role
        FROM upgrade_requests r
        JOIN users u ON u.user_id = r.submitted_by
        WHERE r.status = 'pending'
        """
    )
    return [
        _item("upgrade_request", r["upgrade_id"], r,
              {"email": r["email"], "phone": r["phone"], "member_since": r["member_since"],
               "current_role": r["role"]})
        for r in rows
    ]


def _pending_volunteer_requests() -> list[dict]:
    rows = query(
        """
        SELECT vr.join_id, vr.submitted_by, u.name AS submitter_name, vr.submitted_on,
               vr.location_id, l.division, l.district, l.area, vr.volunteer_date, vr.hours,
               (vr.volunteer_date < CURDATE()) AS date_passed
        FROM volunteer_requests vr
        JOIN users u     ON u.user_id = vr.submitted_by
        JOIN locations l ON l.location_id = vr.location_id
        WHERE vr.status = 'pending'
        """
    )
    return [
        _item("volunteer_request", r["join_id"], r,
              {"location_id": r["location_id"], "division": r["division"], "district": r["district"],
               "area": r["area"], "volunteer_date": r["volunteer_date"], "hours": r["hours"],
               "date_passed": bool(r["date_passed"])})
        for r in rows
    ]


@bp.get("/queue")
@roles_required(*REVIEWERS)
def queue():
    """Every pending item, oldest first, with who submitted it."""
    reviewer_id = current_user()["user_id"]
    items = (
        _pending_location_requests()
        + _pending_pledges()
        + _pending_donations()
        + _pending_upgrade_requests()
        + _pending_volunteer_requests()
    )
    items.sort(key=lambda item: (item["submitted_on"], item["kind"], item["id"]))
    counts = {kind: 0 for kind in KINDS}
    for item in items:
        item["is_own"] = item["submitted_by"] == reviewer_id
        counts[item["kind"]] += 1
    return {"items": items, "counts": counts}


@bp.post("/<kind>/<int:item_id>")
@roles_required(*REVIEWERS)
def review_item(kind: str, item_id: int):
    status = decide(kind, item_id, current_user()["user_id"], json_body())
    return {"kind": kind, "id": item_id, "status": status}
