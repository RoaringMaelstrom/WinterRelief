"""F9 Volunteer join requests.

A volunteer asks to help at a listed location on a date for a number of hours.
  pending --admin--> approved | rejected
  approved --volunteer--> confirmed | declined
Only a confirmed request raises the location's volunteer count. The admin's
decision is made in app/review.py; the volunteer's confirm / decline is here."""

from datetime import date, timedelta
from decimal import Decimal

from flask import Blueprint

from ..auth import current_user, roles_required
from ..db import execute, query, transaction
from ..errors import ApiError
from ..validation import Validator, json_body

bp = Blueprint("volunteer", __name__, url_prefix="/api/volunteer-requests")

MAX_DAYS_AHEAD = 365
ALREADY_OPEN = "You already have an open request for this location."

# Open = still alive: waiting for review, or approved/confirmed for a day that
# hasn't passed yet. A finished (confirmed, past) day doesn't block a new one.
OPEN_REQUEST_SQL = """
    SELECT 1 FROM volunteer_requests
    WHERE submitted_by = %s AND location_id = %s
      AND (status = 'pending'
           OR (status IN ('approved', 'confirmed') AND volunteer_date >= CURDATE()))
"""


@bp.post("")
@roles_required("volunteer")  # admins and general users cannot volunteer
def create_volunteer_request():
    user = current_user()
    v = Validator(json_body())
    location_id = v.integer("location_id", "Location", minimum=1)
    volunteer_date = v.iso_date("volunteer_date", "Date")
    hours = v.decimal("hours", "Hours", places=1, minimum_exclusive=Decimal(0), maximum=Decimal(24))
    if hours is not None and "hours" not in v.errors and (hours * 2) % 1 != 0:
        v.fail("hours", "Use whole or half hours, e.g. 3 or 3.5.")
    today = date.today()
    if volunteer_date is not None:
        if volunteer_date < today:
            v.fail("volunteer_date", "Choose today or a later date.")
        elif volunteer_date > today + timedelta(days=MAX_DAYS_AHEAD):
            v.fail("volunteer_date", "Choose a date within the next year.")
    if location_id is not None and "location_id" not in v.errors:
        if query("SELECT 1 FROM locations WHERE location_id = %s", (location_id,), one=True) is None:
            v.fail("location_id", "Choose a listed location.")
    v.done()

    with transaction() as cur:
        # Lock this volunteer's row so two quick submissions for one location
        # can't both pass the "no open request" check below.
        cur.execute("SELECT user_id FROM users WHERE user_id = %s FOR UPDATE", (user["user_id"],))
        cur.fetchall()
        cur.execute(OPEN_REQUEST_SQL, (user["user_id"], location_id))
        if cur.fetchone() is not None:
            raise ApiError(409, ALREADY_OPEN, {"location_id": ALREADY_OPEN})
        cur.execute(
            """
            INSERT INTO volunteer_requests (submitted_by, location_id, volunteer_date, hours)
            VALUES (%s, %s, %s, %s)
            """,
            (user["user_id"], location_id, volunteer_date, hours),
        )
        join_id = cur.lastrowid
    return {"join_id": join_id, "status": "pending"}, 201


def _respond(join_id: int, new_status: str):
    """The volunteer answers an approved request. Conditional UPDATE, so a request
    that was withdrawn or already answered in the meantime is not touched."""
    user = current_user()
    extra = ", confirmed_on = NOW()" if new_status == "confirmed" else ""
    # A request can only be confirmed while its day hasn't passed.
    date_rule = " AND volunteer_date >= CURDATE()" if new_status == "confirmed" else ""
    _, changed = execute(
        f"""
        UPDATE volunteer_requests SET status = %s{extra}
        WHERE join_id = %s AND submitted_by = %s AND status = 'approved'{date_rule}
        """,
        (new_status, join_id, user["user_id"]),
    )
    if changed == 1:
        return {"join_id": join_id, "status": new_status}

    row = query(
        "SELECT status, volunteer_date FROM volunteer_requests WHERE join_id = %s AND submitted_by = %s",
        (join_id, user["user_id"]),
        one=True,
    )
    if row is None:
        raise ApiError(404, "That volunteer request doesn't exist.")
    if row["status"] == "approved":  # approved, but the day has passed
        raise ApiError(409, "The volunteering date has already passed, so it can't be confirmed.")
    if row["status"] in ("confirmed", "declined"):
        raise ApiError(409, f"You already {row['status']} this request.")
    raise ApiError(409, "This request isn't waiting for your answer.")


@bp.post("/<int:join_id>/confirm")
@roles_required("volunteer")
def confirm(join_id: int):
    return _respond(join_id, "confirmed")


@bp.post("/<int:join_id>/decline")
@roles_required("volunteer")
def decline(join_id: int):
    return _respond(join_id, "declined")
