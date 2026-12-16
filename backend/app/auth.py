"""Session loading and the shared permission decorators.

Every route is either public or wrapped in `login_required` / `roles_required`.
The user's role and account status are re-read from the database on every
request, so a role change or a deleted account takes effect immediately.
"""

from functools import wraps

from flask import Flask, g, session

from .db import query
from .errors import ApiError

ROLES = ("general", "volunteer", "admin")
REVIEWERS = ("admin",)

USER_COLUMNS = "user_id, name, email, phone, role"


def init_app(app: Flask) -> None:
    @app.before_request
    def load_user() -> None:
        g.user = None
        user_id = session.get("user_id")
        if user_id is None:
            return
        g.user = query(
            f"SELECT {USER_COLUMNS} FROM users WHERE user_id = %s AND account_status = 'active'",
            (user_id,),
            one=True,
        )
        if g.user is None:  # account was deleted
            session.clear()


def sign_in(user_id: int) -> None:
    session.clear()
    session.permanent = True
    session["user_id"] = user_id


def current_user() -> dict:
    if g.get("user") is None:
        raise ApiError(401, "Please sign in first.")
    return g.user


def login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        current_user()
        return view(*args, **kwargs)

    return wrapper


def roles_required(*roles: str):
    def decorator(view):
        @wraps(view)
        def wrapper(*args, **kwargs):
            user = current_user()
            if user["role"] not in roles:
                raise ApiError(403, "You don't have permission to do that.")
            return view(*args, **kwargs)

        return wrapper

    return decorator
