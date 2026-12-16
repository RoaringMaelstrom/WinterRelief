"""F5 Location requests: any signed-in user proposes a new area in need, tagged as
winter relief, flood relief or both. Approval/rejection happens in the review
module (app/review.py)."""

from decimal import Decimal

from flask import Blueprint

from ..auth import current_user, login_required
from ..constants import RELIEF_TYPES
from ..db import query, transaction
from ..errors import ApiError
from ..geo import DIVISIONS
from ..targets import MAX_AMOUNT
from ..validation import Validator, json_body, parse_decimal

bp = Blueprint("location_requests", __name__, url_prefix="/api/location-requests")

ALREADY_LISTED = "This area is already on the list."


def aid_types_by_id() -> dict[int, dict]:
    return {row["aid_type_id"]: row for row in query("SELECT aid_type_id, name, unit FROM aid_types")}


def validate_estimates(v: Validator, raw, field: str = "needs") -> list[tuple[int, Decimal]]:
    """Validate `[{aid_type_id, estimated_amount}]`: at least one, no duplicates,
    amounts > 0, whole numbers for piece-counted aid types. Errors are keyed
    `needs.<aid_type_id>` so the form can show them next to the right row."""
    types = aid_types_by_id()
    if not isinstance(raw, list) or not raw:
        v.fail(field, "Choose at least one kind of aid and its estimated amount.")
        return []
    needs: list[tuple[int, Decimal]] = []
    seen: set[int] = set()
    for item in raw:
        aid_type_id = item.get("aid_type_id") if isinstance(item, dict) else None
        if not isinstance(aid_type_id, int) or isinstance(aid_type_id, bool) or aid_type_id not in types:
            v.fail(field, "Choose a valid kind of aid.")
            continue
        if aid_type_id in seen:
            v.fail(field, "Each kind of aid can be listed only once.")
            continue
        seen.add(aid_type_id)
        key = f"{field}.{aid_type_id}"
        aid = types[aid_type_id]
        amount = parse_decimal(item.get("estimated_amount"))
        if amount is None or amount <= 0:
            v.fail(key, f"Enter an estimated amount of {aid['name'].lower()} above zero.")
        elif amount > MAX_AMOUNT:
            v.fail(key, "That amount is too large.")
        elif aid["unit"] == "pieces" and amount != amount.to_integral_value():
            v.fail(key, f"{aid['name']} are counted in whole pieces.")
        elif aid["unit"] == "taka" and amount.as_tuple().exponent < -2:  # type: ignore[operator]
            v.fail(key, "Use at most 2 decimal places.")
        else:
            needs.append((aid_type_id, amount))
    return needs


def is_listed(cur_or_none, division: str, district: str, area: str) -> bool:
    sql = "SELECT 1 FROM locations WHERE division = %s AND district = %s AND area = %s"
    params = (division, district, area)
    if cur_or_none is None:
        return query(sql, params, one=True) is not None
    cur_or_none.execute(sql, params)
    return cur_or_none.fetchone() is not None


@bp.post("")
@login_required
def create_location_request():
    user = current_user()
    body = json_body()
    v = Validator(body)
    relief_type = v.choice("relief_type", "Relief type", RELIEF_TYPES)
    division = v.choice("division", "Division", tuple(DIVISIONS))
    district = v.text("district", "District", max_len=50)
    if division and district and district not in DIVISIONS[division]:
        v.fail("district", f"Choose a district in {division} division.")
    area = v.text("area", "Area", min_len=2, max_len=100)
    description = v.multiline("description", "Description", max_len=1000)
    people = v.integer("people_affected", "People affected", minimum=1, maximum=10_000_000)
    needs = validate_estimates(v, body.get("needs"))
    v.done()

    if is_listed(None, division, district, area):
        raise ApiError(409, ALREADY_LISTED, {"area": ALREADY_LISTED})

    with transaction() as cur:
        cur.execute(
            """
            INSERT INTO location_requests
              (submitted_by, relief_type, division, district, area, description, people_affected)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (user["user_id"], relief_type, division, district, area, description, people),
        )
        request_id = cur.lastrowid
        cur.executemany(
            "INSERT INTO location_request_aid (request_id, aid_type_id, estimated_amount) VALUES (%s, %s, %s)",
            [(request_id, aid_type_id, amount) for aid_type_id, amount in needs],
        )
    return {"request_id": request_id, "status": "pending"}, 201


def requests_with_needs(where: str, params: tuple) -> list[dict]:
    """Location requests (newest first) with their requested aid estimates."""
    rows = query(
        f"""
        SELECT r.request_id, r.submitted_by, u.name AS submitter_name, r.relief_type,
               r.division, r.district, r.area, r.description, r.people_affected,
               r.submitted_on, r.status, r.reviewed_on, r.remark, l.location_id,
               EXISTS (SELECT 1 FROM locations x
                       WHERE x.division = r.division AND x.district = r.district
                         AND x.area = r.area) AS already_listed
        FROM location_requests r
        JOIN users u ON u.user_id = r.submitted_by
        LEFT JOIN locations l ON l.request_id = r.request_id
        WHERE {where}
        ORDER BY r.submitted_on DESC, r.request_id DESC
        """,
        params,
    )
    if not rows:
        return rows
    ids = [r["request_id"] for r in rows]
    placeholders = ", ".join(["%s"] * len(ids))
    needs = query(
        f"""
        SELECT ra.request_id, ra.aid_type_id, a.name, a.unit, ra.estimated_amount
        FROM location_request_aid ra JOIN aid_types a ON a.aid_type_id = ra.aid_type_id
        WHERE ra.request_id IN ({placeholders})
        ORDER BY ra.aid_type_id
        """,
        ids,
    )
    by_request: dict[int, list] = {}
    for need in needs:
        by_request.setdefault(need.pop("request_id"), []).append(need)
    for row in rows:
        row["needs"] = by_request.get(row["request_id"], [])
    return rows
