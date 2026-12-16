"""F6 Money pledges: a recorded promise, no payment is taken online.

A pledge is for the general fund (no aid type) or for Food, Shelter or Medicine,
and may name one listed location. It counts only once an admin approves it."""

from decimal import Decimal

from flask import Blueprint

from ..auth import current_user, login_required
from ..db import execute
from ..targets import MAX_AMOUNT, aid_type_row, check_location_target
from ..validation import Validator, json_body

bp = Blueprint("pledges", __name__, url_prefix="/api/pledges")


@bp.post("")
@login_required
def create_pledge():
    user = current_user()
    body = json_body()
    v = Validator(body)
    amount = v.decimal("amount", "Amount", places=2, minimum_exclusive=Decimal(0), maximum=MAX_AMOUNT)

    aid_type = None
    if body.get("aid_type_id") not in (None, ""):  # None means the general fund
        aid_type = aid_type_row(body.get("aid_type_id"))
        if aid_type is None or aid_type["unit"] != "taka":
            v.fail("aid_type_id", "Money can go to the general fund or to food, shelter or medicine.")
            aid_type = None
    location_id = check_location_target(v, body.get("location_id"), aid_type)
    v.done()

    pledge_id, _ = execute(
        "INSERT INTO pledges (submitted_by, aid_type_id, location_id, amount) VALUES (%s, %s, %s, %s)",
        (user["user_id"], aid_type["aid_type_id"] if aid_type else None, location_id, amount),
    )
    return {"pledge_id": pledge_id, "status": "pending"}, 201
