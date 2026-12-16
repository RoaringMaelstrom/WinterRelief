"""F1 Activity certificates.

No background job: whenever a volunteer opens their account, any confirmed
volunteer request whose date has passed gets its certificate. The UNIQUE key on
certificates.join_id makes this idempotent even if two requests race. A deleted
account's certificates stay in the records; it just can't open them any more.
"""

from .db import execute, query

CERTIFICATE_SELECT = """
    SELECT c.certificate_id, c.join_id, c.volunteer_date, c.hours_helped, c.issued_on,
           u.name AS volunteer_name, l.location_id, l.division, l.district, l.area
    FROM certificates c
    JOIN volunteer_requests vr ON vr.join_id = c.join_id
    JOIN users u     ON u.user_id = vr.submitted_by
    JOIN locations l ON l.location_id = vr.location_id
"""


def issue_due_certificates(user_id: int) -> int:
    """Issue certificates that are due for this user. Returns how many were new."""
    _, created = execute(
        """
        INSERT IGNORE INTO certificates (join_id, volunteer_date, hours_helped)
        SELECT vr.join_id, vr.volunteer_date, vr.hours
        FROM volunteer_requests vr
        LEFT JOIN certificates c ON c.join_id = vr.join_id
        WHERE vr.submitted_by = %s
          AND vr.status = 'confirmed'
          AND vr.volunteer_date < CURDATE()
          AND c.certificate_id IS NULL
        """,
        (user_id,),
    )
    return max(created, 0)


def certificates_for(user_id: int) -> list[dict]:
    return query(
        CERTIFICATE_SELECT + " WHERE vr.submitted_by = %s ORDER BY c.volunteer_date DESC, c.certificate_id DESC",
        (user_id,),
    )


def certificate_for(user_id: int, certificate_id: int) -> dict | None:
    return query(
        CERTIFICATE_SELECT + " WHERE vr.submitted_by = %s AND c.certificate_id = %s",
        (user_id, certificate_id),
        one=True,
    )
