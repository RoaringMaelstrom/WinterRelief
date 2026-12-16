"""F7 Clothes and blanket donations: an offer of goods, counted in whole pieces.

A donation names Clothes or Blankets, may name one listed location, and counts
toward that location's need only once an admin approves it."""

from flask import Blueprint

from ..auth import current_user, login_required
from ..db import execute
from ..targets import aid_type_row, check_location_target
from ..validation import Validator, json_body

bp = Blueprint("donations", __name__, url_prefix="/api/donations")

MAX_PIECES = 1_000_000


@bp.post("")
@login_required
def create_donation():
    user = current_user()
    body = json_body()
    v = Validator(body)
    quantity = v.integer("quantity", "Quantity", minimum=1, maximum=MAX_PIECES)
    note = v.multiline("note", "Note", max_len=500, required=False)

    aid_type = aid_type_row(body.get("aid_type_id"))
    if aid_type is None or aid_type["unit"] != "pieces":
        v.fail("aid_type_id", "Choose clothes or blankets.")
        aid_type = None
    location_id = check_location_target(v, body.get("location_id"), aid_type)
    v.done()

    donation_id, _ = execute(
        """
        INSERT INTO donations (submitted_by, aid_type_id, location_id, quantity, note)
        VALUES (%s, %s, %s, %s, %s)
        """,
        (user["user_id"], aid_type["aid_type_id"], location_id, quantity, note),
    )
    return {"donation_id": donation_id, "status": "pending"}, 201
