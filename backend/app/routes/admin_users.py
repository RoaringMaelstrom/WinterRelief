"""F2 User account management. Admins only.

  * create a new admin account
  * remove an admin           (the account becomes a general user)
  * remove the volunteer role (the account becomes a general user, open volunteer requests are withdrawn)
  * delete an account         (marked 'deleted': it can't log in, its pending submissions are
                               withdrawn, its approved records stay)
The last remaining admin can be neither removed nor deleted."""

from flask import Blueprint, request
from mysql.connector import errors as dberrors
from werkzeug.security import generate_password_hash

from ..auth import ROLES, USER_COLUMNS, current_user, roles_required
from ..db import execute, query, transaction
from ..errors import ApiError
from ..validation import Validator, json_body

bp = Blueprint("admin_users", __name__, url_prefix="/api/admin/users")

DUPLICATE_EMAIL = "An account with this email already exists."
LAST_ADMIN = "The last remaining admin can't be removed or deleted."

# A volunteer's request is "open" while it is waiting for review, or approved /
# confirmed for a day that hasn't passed. A finished, confirmed day stays on the
# record (it earns a certificate).
OPEN_VOLUNTEER_REQUESTS = """
    submitted_by = %s
    AND (status IN ('pending', 'approved')
         OR (status = 'confirmed' AND volunteer_date >= CURDATE()))
"""


def _user_row(user_id: int) -> dict:
    return query(
        f"SELECT {USER_COLUMNS}, account_status, created_at FROM users WHERE user_id = %s",
        (user_id,),
        one=True,
    )


def _lock_active_admins(cur) -> list[int]:
    """Lock every active admin row, so two admins removing each other at the same
    moment queue up instead of both seeing 'there is another admin left'."""
    cur.execute("SELECT user_id FROM users WHERE role = 'admin' AND account_status = 'active' FOR UPDATE")
    return [row["user_id"] for row in cur.fetchall()]


def _withdraw_open_volunteer_requests(cur, user_id: int) -> int:
    cur.execute(
        f"UPDATE volunteer_requests SET status = 'withdrawn' WHERE {OPEN_VOLUNTEER_REQUESTS}",
        (user_id,),
    )
    return cur.rowcount


@bp.get("")
@roles_required("admin")
def list_users():
    """All accounts, newest first. Filters: ?q= (name or email), ?role=, ?status=."""
    me = current_user()
    clauses: list[str] = []
    params: list = []
    q = (request.args.get("q") or "").strip()
    if q:
        clauses.append("(name LIKE %s OR email LIKE %s)")
        like = f"%{q}%"
        params += [like, like]
    role = request.args.get("role")
    if role:
        if role not in ROLES:
            raise ApiError(400, "Role must be general, volunteer or admin.")
        clauses.append("role = %s")
        params.append(role)
    status = request.args.get("status")
    if status:
        if status not in ("active", "deleted"):
            raise ApiError(400, "Status must be active or deleted.")
        clauses.append("account_status = %s")
        params.append(status)
    where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    users = query(
        f"""
        SELECT user_id, name, email, phone, role, account_status, created_at
        FROM users {where}
        ORDER BY created_at DESC, user_id DESC
        """,
        params,
    )
    admins = query(
        "SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND account_status = 'active'", one=True
    )["n"]
    for user in users:
        user["is_self"] = user["user_id"] == me["user_id"]
    return {"users": users, "admin_count": admins}


@bp.post("")
@roles_required("admin")
def create_admin():
    """Create a brand-new admin account with a temporary password."""
    v = Validator(json_body())
    name = v.text("name", "Name", min_len=2, max_len=100)
    email = v.email()
    phone = v.phone()
    password = v.password()
    v.done()
    try:
        user_id, _ = execute(
            "INSERT INTO users (name, email, phone, password_hash, role) VALUES (%s, %s, %s, %s, 'admin')",
            (name, email, phone, generate_password_hash(password)),
        )
    except dberrors.IntegrityError:
        raise ApiError(409, DUPLICATE_EMAIL, {"email": DUPLICATE_EMAIL})
    return _user_row(user_id), 201


@bp.post("/<int:user_id>/remove-admin")
@roles_required("admin")
def remove_admin(user_id: int):
    """Turn an admin back into a general user. The last admin stays."""
    me = current_user()
    with transaction() as cur:
        admins = _lock_active_admins(cur)
        if user_id not in admins:
            raise ApiError(404, "That account isn't an active admin.")
        if len(admins) <= 1:
            raise ApiError(409, LAST_ADMIN)
        cur.execute("UPDATE users SET role = 'general' WHERE user_id = %s", (user_id,))
    return {**_user_row(user_id), "self": user_id == me["user_id"]}


@bp.post("/<int:user_id>/remove-volunteer")
@roles_required("admin")
def remove_volunteer(user_id: int):
    """Turn a volunteer back into a general user and withdraw their open requests."""
    with transaction() as cur:
        cur.execute(
            "SELECT role FROM users WHERE user_id = %s AND account_status = 'active' FOR UPDATE", (user_id,)
        )
        target = cur.fetchone()
        if target is None:
            raise ApiError(404, "That account doesn't exist.")
        if target["role"] != "volunteer":
            raise ApiError(409, "That account isn't a volunteer.")
        cur.execute("UPDATE users SET role = 'general' WHERE user_id = %s", (user_id,))
        withdrawn = _withdraw_open_volunteer_requests(cur, user_id)
    return {**_user_row(user_id), "withdrawn_requests": withdrawn}


@bp.post("/<int:user_id>/delete")
@roles_required("admin")
def delete_user(user_id: int):
    """Mark an account deleted. Its approved pledges, donations and certificates stay."""
    me = current_user()
    with transaction() as cur:
        # Lock the admins first (same order as remove_admin) to avoid deadlocks.
        admins = _lock_active_admins(cur)
        cur.execute("SELECT role, account_status FROM users WHERE user_id = %s FOR UPDATE", (user_id,))
        target = cur.fetchone()
        if target is None:
            raise ApiError(404, "That account doesn't exist.")
        if target["account_status"] == "deleted":
            raise ApiError(409, "That account is already deleted.")
        if user_id in admins and len(admins) <= 1:
            raise ApiError(409, LAST_ADMIN)

        cur.execute("UPDATE users SET account_status = 'deleted' WHERE user_id = %s", (user_id,))
        # Pending submissions are withdrawn so they leave the review queue.
        withdrawn = 0
        for table in ("pledges", "donations", "location_requests", "upgrade_requests"):
            cur.execute(
                f"UPDATE {table} SET status = 'withdrawn' WHERE submitted_by = %s AND status = 'pending'",
                (user_id,),
            )
            withdrawn += cur.rowcount
        withdrawn += _withdraw_open_volunteer_requests(cur, user_id)
    return {**_user_row(user_id), "withdrawn_items": withdrawn, "self": user_id == me["user_id"]}
