"""The signed-in user's own account: overview, submissions and certificates.
Every list here shows only the caller's rows, newest first."""

from flask import Blueprint

from ..auth import current_user, login_required
from ..certificates import certificate_for, certificates_for, issue_due_certificates
from ..db import query
from ..errors import ApiError
from .location_requests import requests_with_needs

bp = Blueprint("me", __name__, url_prefix="/api/me")


@bp.get("")
@login_required
def overview():
    """Opening the account is what issues due certificates (F1)."""
    user = current_user()
    new_certificates = issue_due_certificates(user["user_id"])
    return {"user": user, "new_certificates": new_certificates}


@bp.get("/location-requests")
@login_required
def my_location_requests():
    return requests_with_needs("r.submitted_by = %s", (current_user()["user_id"],))


@bp.get("/pledges")
@login_required
def my_pledges():
    return query(
        """
        SELECT p.pledge_id, p.amount, p.aid_type_id, a.name AS aid_type,
               p.location_id, l.area, l.district, l.division,
               p.submitted_on, p.status, p.reviewed_on, p.remark
        FROM pledges p
        LEFT JOIN aid_types a ON a.aid_type_id = p.aid_type_id
        LEFT JOIN locations l ON l.location_id = p.location_id
        WHERE p.submitted_by = %s
        ORDER BY p.submitted_on DESC, p.pledge_id DESC
        """,
        (current_user()["user_id"],),
    )


@bp.get("/donations")
@login_required
def my_donations():
    return query(
        """
        SELECT d.donation_id, d.quantity, d.note, d.aid_type_id, a.name AS aid_type,
               d.location_id, l.area, l.district, l.division,
               d.submitted_on, d.status, d.reviewed_on, d.remark
        FROM donations d
        JOIN aid_types a ON a.aid_type_id = d.aid_type_id
        LEFT JOIN locations l ON l.location_id = d.location_id
        WHERE d.submitted_by = %s
        ORDER BY d.submitted_on DESC, d.donation_id DESC
        """,
        (current_user()["user_id"],),
    )


@bp.get("/upgrade-requests")
@login_required
def my_upgrade_requests():
    return query(
        """
        SELECT upgrade_id, submitted_on, status, reviewed_on, remark
        FROM upgrade_requests
        WHERE submitted_by = %s
        ORDER BY submitted_on DESC, upgrade_id DESC
        """,
        (current_user()["user_id"],),
    )


@bp.get("/volunteer-requests")
@login_required
def my_volunteer_requests():
    rows = query(
        """
        SELECT vr.join_id, vr.location_id, l.division, l.district, l.area,
               vr.volunteer_date, vr.hours, vr.submitted_on, vr.status, vr.reviewed_on,
               vr.remark, vr.confirmed_on,
               (vr.volunteer_date < CURDATE()) AS date_passed,
               c.certificate_id
        FROM volunteer_requests vr
        JOIN locations l ON l.location_id = vr.location_id
        LEFT JOIN certificates c ON c.join_id = vr.join_id
        WHERE vr.submitted_by = %s
        ORDER BY vr.volunteer_date DESC, vr.join_id DESC
        """,
        (current_user()["user_id"],),
    )
    for row in rows:
        row["date_passed"] = bool(row["date_passed"])
    return rows


@bp.get("/certificates")
@login_required
def my_certificates():
    user = current_user()
    issue_due_certificates(user["user_id"])
    return certificates_for(user["user_id"])


@bp.get("/certificates/<int:certificate_id>")
@login_required
def my_certificate(certificate_id: int):
    user = current_user()
    issue_due_certificates(user["user_id"])
    certificate = certificate_for(user["user_id"], certificate_id)
    if certificate is None:
        # 404 (not 403) so certificate ids can't be probed.
        raise ApiError(404, "Certificate not found.")
    return certificate
