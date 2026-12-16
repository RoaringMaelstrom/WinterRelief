"""F8 Volunteer upgrade requests: a general user asks to become a volunteer.

An admin accepts it (which changes the role, see app/review.py) or rejects it
with a reason. A user can have only one pending request, and may apply again
after a rejection."""

from flask import Blueprint
from mysql.connector import errors as dberrors

from ..auth import current_user, roles_required
from ..db import execute
from ..errors import ApiError

bp = Blueprint("upgrade_requests", __name__, url_prefix="/api/upgrade-requests")

ALREADY_PENDING = "You already have an upgrade request waiting for review."


@bp.post("")
@roles_required("general")  # only a general user can ask (rule: admins and volunteers can't)
def create_upgrade_request():
    user = current_user()
    try:
        upgrade_id, _ = execute(
            "INSERT INTO upgrade_requests (submitted_by) VALUES (%s)", (user["user_id"],)
        )
    except dberrors.IntegrityError as err:
        if "uq_ur_one_pending" in str(err):
            raise ApiError(409, ALREADY_PENDING)
        raise
    return {"upgrade_id": upgrade_id, "status": "pending"}, 201
