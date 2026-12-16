"""Health check and reference data (public)."""

from flask import Blueprint

from ..db import query
from ..geo import DIVISIONS

bp = Blueprint("meta", __name__, url_prefix="/api")


@bp.get("/health")
def health():
    query("SELECT 1 AS ok", one=True)
    return {"ok": True}


@bp.get("/geo")
def geo():
    return {"divisions": [{"name": name, "districts": districts} for name, districts in DIVISIONS.items()]}


@bp.get("/aid-types")
def aid_types():
    return query("SELECT aid_type_id, name, unit FROM aid_types ORDER BY aid_type_id")
