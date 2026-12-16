"""F11 Relief summary report (extension). Admins only.

Needed / received / remaining by relief type, district and aid type, plus the
confirmed volunteers, the general fund, the areas with the largest remaining
need and how many submissions were approved, rejected or are still pending.
Amounts in taka and in pieces are never added together."""

from flask import Blueprint

from ..auth import REVIEWERS, roles_required
from ..db import query

bp = Blueprint("reports", __name__, url_prefix="/api/reports")

RELIEF_ORDER = "FIELD(relief_type, 'winter', 'flood', 'both')"
STATUSES = ("pending", "approved", "rejected", "withdrawn")


@bp.get("/summary")
@roles_required(*REVIEWERS)
def summary():
    by_aid = query(
        f"""
        SELECT relief_type, district, aid_type_id, aid_type, unit,
               COUNT(*) AS locations,
               SUM(estimated) AS needed, SUM(received) AS received, SUM(remaining) AS remaining
        FROM v_location_aid_progress
        GROUP BY relief_type, district, aid_type_id, aid_type, unit
        ORDER BY {RELIEF_ORDER}, district, aid_type_id
        """
    )
    volunteers = query(
        f"""
        SELECT l.relief_type, l.district, SUM(v.volunteer_count) AS volunteers
        FROM locations l JOIN v_location_volunteers v ON v.location_id = l.location_id
        GROUP BY l.relief_type, l.district
        ORDER BY {RELIEF_ORDER.replace('relief_type', 'l.relief_type')}, l.district
        """
    )
    # Approved contributions that name an aid type but no location: they count
    # toward no area's need, so they are listed here instead.
    unallocated = query(
        """
        SELECT a.name AS aid_type, a.unit, SUM(p.amount) AS total
        FROM pledges p JOIN aid_types a ON a.aid_type_id = p.aid_type_id
        WHERE p.status = 'approved' AND p.location_id IS NULL
        GROUP BY a.aid_type_id, a.name, a.unit
        UNION ALL
        SELECT a.name, a.unit, SUM(d.quantity)
        FROM donations d JOIN aid_types a ON a.aid_type_id = d.aid_type_id
        WHERE d.status = 'approved' AND d.location_id IS NULL
        GROUP BY a.aid_type_id, a.name, a.unit
        """
    )
    top_locations = query(
        """
        SELECT location_id, relief_type, division, district, area,
               ROUND(AVG(remaining / estimated), 4) AS unmet_share,
               SUM(NOT is_met) AS open_needs
        FROM v_location_aid_progress
        GROUP BY location_id, relief_type, division, district, area
        HAVING open_needs > 0
        ORDER BY unmet_share DESC, area
        LIMIT 5
        """
    )
    rows = query(
        """
        SELECT 'pledge' AS kind, status, COUNT(*) AS n FROM pledges GROUP BY status
        UNION ALL SELECT 'donation', status, COUNT(*) FROM donations GROUP BY status
        UNION ALL SELECT 'location_request', status, COUNT(*) FROM location_requests GROUP BY status
        UNION ALL SELECT 'upgrade_request', status, COUNT(*) FROM upgrade_requests GROUP BY status
        UNION ALL
          SELECT 'volunteer_request',
                 CASE WHEN status IN ('approved', 'confirmed', 'declined') THEN 'approved' ELSE status END,
                 COUNT(*)
          FROM volunteer_requests
          GROUP BY CASE WHEN status IN ('approved', 'confirmed', 'declined') THEN 'approved' ELSE status END
        """
    )
    status_counts: dict[str, dict[str, int]] = {
        kind: {s: 0 for s in STATUSES}
        for kind in ("location_request", "pledge", "donation", "upgrade_request", "volunteer_request")
    }
    for row in rows:
        status_counts[row["kind"]][row["status"]] += int(row["n"])

    for row in top_locations:
        row["unmet_share"] = float(row["unmet_share"])
        row["open_needs"] = int(row["open_needs"])
    for row in by_aid:
        row["locations"] = int(row["locations"])
    for row in volunteers:
        row["volunteers"] = int(row["volunteers"])

    return {
        "by_aid": by_aid,
        "volunteers": volunteers,
        "general_fund": query("SELECT total FROM v_general_fund", one=True)["total"],
        "unallocated": unallocated,
        "top_locations": top_locations,
        "status_counts": status_counts,
    }
