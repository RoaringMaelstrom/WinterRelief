"""F4 Aid needs list: every approved location with what it needs, what has been
received (approved contributions only), what remains and its confirmed volunteers.
Admins can also update a location's relief type and estimates."""

from flask import Blueprint, request

from ..auth import REVIEWERS, roles_required
from ..constants import RELIEF_TYPES
from ..db import query, transaction
from ..errors import ApiError
from ..validation import Validator, json_body
from .location_requests import validate_estimates

bp = Blueprint("locations", __name__, url_prefix="/api/locations")

SORTS = ("remaining", "newest")

LOCATION_SELECT = """
    SELECT l.location_id, l.relief_type, l.division, l.district, l.area, l.description,
           l.people_affected, l.listed_on, v.volunteer_count
    FROM locations l
    JOIN v_location_volunteers v ON v.location_id = l.location_id
"""


def _placeholders(items: list) -> str:
    return ", ".join(["%s"] * len(items))


def load_locations(where: str = "", params: tuple | list = (), aid_type_id: int | None = None) -> list[dict]:
    """Locations (oldest listed first) with nested `needs` read from the views.
    `where` is built by this module from fixed fragments; values go in `params`."""
    rows = query(f"{LOCATION_SELECT} {where} ORDER BY l.location_id", params)
    if not rows:
        return rows
    ids = [row["location_id"] for row in rows]
    need_sql = f"""
        SELECT location_id, aid_type_id, aid_type AS name, unit, estimated, received, remaining, is_met
        FROM v_location_aid_progress
        WHERE location_id IN ({_placeholders(ids)})
    """
    need_params: list = list(ids)
    if aid_type_id is not None:
        need_sql += " AND aid_type_id = %s"
        need_params.append(aid_type_id)
    by_location: dict[int, list] = {}
    for need in query(need_sql + " ORDER BY aid_type_id", need_params):
        need["is_met"] = bool(need["is_met"])
        by_location.setdefault(need["location_id"], []).append(need)
    for row in rows:
        row["needs"] = [
            {k: v for k, v in need.items() if k != "location_id"}
            for need in by_location.get(row["location_id"], [])
        ]
    return rows


def _unmet_share(location: dict) -> float:
    """Average of remaining/estimated over the needs: 1 = nothing received yet, 0 = all met.
    Taka and pieces can't be added, so each need is compared with its own estimate."""
    needs = location["needs"]
    if not needs:
        return 0.0
    return sum(float(n["remaining"]) / float(n["estimated"]) for n in needs) / len(needs)


@bp.get("")
def list_locations():
    relief = request.args.get("relief") or None
    district = request.args.get("district") or None
    aid_raw = request.args.get("aid_type") or None
    sort = request.args.get("sort") or "remaining"

    if relief is not None and relief not in RELIEF_TYPES:
        raise ApiError(400, "Relief type must be winter, flood or both.")
    if sort not in SORTS:
        raise ApiError(400, "Sort must be 'remaining' or 'newest'.")
    aid_type_id = None
    if aid_raw is not None:
        if not aid_raw.isdigit():
            raise ApiError(400, "Aid type must be an id.")
        aid_type_id = int(aid_raw)

    clauses: list[str] = []
    params: list = []
    if relief == "winter":
        clauses.append("l.relief_type IN ('winter', 'both')")
    elif relief == "flood":
        clauses.append("l.relief_type IN ('flood', 'both')")
    elif relief == "both":
        clauses.append("l.relief_type = 'both'")
    if district is not None:
        clauses.append("l.district = %s")
        params.append(district)
    if aid_type_id is not None:
        clauses.append(
            "EXISTS (SELECT 1 FROM location_needs n WHERE n.location_id = l.location_id AND n.aid_type_id = %s)"
        )
        params.append(aid_type_id)

    where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    locations = load_locations(where, params, aid_type_id)

    # Newest first is the base order; "remaining" is a stable sort on top of it.
    locations.sort(key=lambda loc: (loc["listed_on"], loc["location_id"]), reverse=True)
    if sort == "remaining":
        if aid_type_id is not None:
            locations.sort(key=lambda loc: float(loc["needs"][0]["remaining"]) if loc["needs"] else 0, reverse=True)
        else:
            locations.sort(key=_unmet_share, reverse=True)
    return locations


@bp.get("/districts")
def districts():
    """Districts that have listed locations (for the filter)."""
    return query("SELECT DISTINCT division, district FROM locations ORDER BY division, district")


@bp.get("/<int:location_id>")
def get_location(location_id: int):
    rows = load_locations("WHERE l.location_id = %s", (location_id,))
    if not rows:
        raise ApiError(404, "That area isn't on the list.")
    return rows[0]


@bp.put("/<int:location_id>")
@roles_required(*REVIEWERS)
def update_location(location_id: int):
    """Update the relief type and/or the estimated needs of a listed location."""
    body = json_body()
    v = Validator(body)
    relief_type = v.choice("relief_type", "Relief type", RELIEF_TYPES) if "relief_type" in body else None
    needs = validate_estimates(v, body["needs"], field="needs") if "needs" in body else None
    if "relief_type" not in body and "needs" not in body:
        raise ApiError(400, "Send a relief type or the estimated needs.")
    v.done("Please fix the highlighted fields.")

    with transaction() as cur:
        cur.execute("SELECT location_id FROM locations WHERE location_id = %s FOR UPDATE", (location_id,))
        if cur.fetchone() is None:
            raise ApiError(404, "That area isn't on the list.")
        if relief_type is not None:
            cur.execute("UPDATE locations SET relief_type = %s WHERE location_id = %s", (relief_type, location_id))
        if needs is not None:
            wanted = {aid_type_id for aid_type_id, _ in needs}
            cur.execute("SELECT aid_type_id FROM location_needs WHERE location_id = %s", (location_id,))
            dropped = [row["aid_type_id"] for row in cur.fetchall() if row["aid_type_id"] not in wanted]
            if dropped:
                # A need that already has approved contributions can't disappear.
                cur.execute(
                    f"""
                    SELECT a.name FROM v_contributions_approved c
                    JOIN aid_types a ON a.aid_type_id = c.aid_type_id
                    WHERE c.location_id = %s AND c.aid_type_id IN ({_placeholders(dropped)})
                    """,
                    [location_id, *dropped],
                )
                blocked = [row["name"] for row in cur.fetchall()]
                if blocked:
                    raise ApiError(
                        409,
                        f"Can't remove {', '.join(blocked)}: it already has approved contributions. "
                        "Lower the estimate instead.",
                        {"needs": "Keep the kinds of aid that already received something."},
                    )
                cur.execute(
                    f"DELETE FROM location_needs WHERE location_id = %s AND aid_type_id IN ({_placeholders(dropped)})",
                    [location_id, *dropped],
                )
            cur.executemany(
                """
                INSERT INTO location_needs (location_id, aid_type_id, estimated_amount) VALUES (%s, %s, %s)
                ON DUPLICATE KEY UPDATE estimated_amount = VALUES(estimated_amount)
                """,
                [(location_id, aid_type_id, amount) for aid_type_id, amount in needs],
            )
    return load_locations("WHERE l.location_id = %s", (location_id,))[0]
