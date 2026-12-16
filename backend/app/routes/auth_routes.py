"""Register, sign in, sign out, who am I."""

from flask import Blueprint, g, session
from mysql.connector import errors as dberrors
from werkzeug.security import check_password_hash, generate_password_hash

from ..auth import USER_COLUMNS, login_required, sign_in
from ..db import execute, query
from ..errors import ApiError
from ..validation import Validator, json_body

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

DUPLICATE_EMAIL = "An account with this email already exists."
_DUMMY_HASH = generate_password_hash("not-a-real-password")


def user_by_id(user_id: int) -> dict:
    return query(f"SELECT {USER_COLUMNS} FROM users WHERE user_id = %s", (user_id,), one=True)


@bp.post("/register")
def register():
    v = Validator(json_body())
    name = v.text("name", "Name", min_len=2, max_len=100)
    email = v.email()
    phone = v.phone()
    password = v.password()
    v.done()

    # Everyone registers as a general user. Volunteers come from an accepted
    # upgrade request, and admins are created by other admins.
    try:
        user_id, _ = execute(
            "INSERT INTO users (name, email, phone, password_hash, role) VALUES (%s, %s, %s, %s, 'general')",
            (name, email, phone, generate_password_hash(password)),
        )
    except dberrors.IntegrityError:
        raise ApiError(409, DUPLICATE_EMAIL, {"email": DUPLICATE_EMAIL})
    sign_in(user_id)
    return user_by_id(user_id), 201


@bp.post("/login")
def login():
    body = json_body()
    email = str(body.get("email") or "").strip().lower()
    password = str(body.get("password") or "")
    row = query(
        f"SELECT {USER_COLUMNS}, password_hash, account_status FROM users WHERE email = %s",
        (email,),
        one=True,
    )
    # Check a dummy hash for unknown emails so response time doesn't reveal
    # which emails have accounts.
    stored = row.pop("password_hash") if row else _DUMMY_HASH
    if not check_password_hash(stored, password) or row is None:
        raise ApiError(401, "Email or password is incorrect.")
    # Only said after the password matched, so it doesn't reveal other people's accounts.
    if row.pop("account_status") != "active":
        raise ApiError(403, "This account has been deleted and can no longer sign in.")
    sign_in(row["user_id"])
    return row


@bp.post("/logout")
def logout():
    session.clear()
    return {"ok": True}


@bp.get("/me")
@login_required
def me():
    return g.user
