"""F3 Dynamic information display: the landing page leaderboards and headline
numbers. Public, so it exposes names only (never email or phone). Pending,
rejected, declined and withdrawn items are never counted. People whose account
was deleted are left off the boards (their approved records still count in totals)."""

from flask import Blueprint

from ..db import query

bp = Blueprint("stats", __name__, url_prefix="/api")

BOARD_SIZE = 5


@bp.get("/stats/leaderboards")
def leaderboards():
    top_pledgers = query(
        """
        SELECT u.user_id, u.name, SUM(p.amount) AS total_pledged
        FROM pledges p JOIN users u ON u.user_id = p.submitted_by
        WHERE p.status = 'approved' AND u.account_status = 'active'
        GROUP BY u.user_id, u.name
        ORDER BY total_pledged DESC, u.name
        LIMIT %s
        """,
        (BOARD_SIZE,),
    )
    # A relief = a confirmed volunteer request whose date has passed.
    recent_volunteers = query(
        """
        SELECT u.user_id, u.name, MAX(vr.volunteer_date) AS last_volunteered
        FROM volunteer_requests vr JOIN users u ON u.user_id = vr.submitted_by
        WHERE vr.status = 'confirmed' AND vr.volunteer_date < CURDATE() AND u.account_status = 'active'
        GROUP BY u.user_id, u.name
        ORDER BY last_volunteered DESC, u.name
        LIMIT %s
        """,
        (BOARD_SIZE,),
    )
    most_reliefs = query(
        """
        SELECT u.user_id, u.name, COUNT(*) AS reliefs, SUM(vr.hours) AS total_hours
        FROM volunteer_requests vr JOIN users u ON u.user_id = vr.submitted_by
        WHERE vr.status = 'confirmed' AND vr.volunteer_date < CURDATE() AND u.account_status = 'active'
        GROUP BY u.user_id, u.name
        ORDER BY reliefs DESC, total_hours DESC, u.name
        LIMIT %s
        """,
        (BOARD_SIZE,),
    )
    totals = query(
        """
        SELECT (SELECT total FROM v_general_fund)                              AS general_fund,
               (SELECT COUNT(*) FROM locations)                                AS locations,
               (SELECT COALESCE(SUM(volunteer_count), 0) FROM v_location_volunteers) AS volunteers,
               (SELECT COALESCE(SUM(is_met), 0) FROM v_location_aid_progress)  AS needs_met,
               (SELECT COUNT(*) FROM v_location_aid_progress)                  AS needs_total
        """,
        one=True,
    )
    return {
        "top_pledgers": top_pledgers,
        "recent_volunteers": recent_volunteers,
        "most_reliefs": most_reliefs,
        "totals": {key: int(value) if key != "general_fund" else value for key, value in totals.items()},
    }


@bp.get("/general-fund")
def general_fund():
    """The general fund total, shown separately from every location's needs."""
    return query("SELECT total FROM v_general_fund", one=True)
