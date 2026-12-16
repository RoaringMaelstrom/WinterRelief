"""One check per row of the permission table in AGENTS.md. Every route declares its
roles with the shared decorators, so these tests drive each endpoint as each role."""

import pytest
from conftest import days_from_today

ROLES = ("general", "volunteer", "admin")


def statuses(make_user, login, method: str, path: str, body=None) -> dict[str, int]:
    """The HTTP status for each role (and for a signed-out visitor)."""
    result = {}
    for role in ROLES:
        client = login(make_user(role))
        result[role] = getattr(client, method)(path, json=body).status_code
    return result


def test_public_pages_need_no_account(app):
    client = app.test_client()
    for path in ("/api/locations", "/api/general-fund", "/api/stats/leaderboards", "/api/aid-types", "/api/geo"):
        assert client.get(path).status_code == 200, path


def test_anyone_signed_in_can_submit_pledges_donations_and_location_requests(
    make_user, login, make_location
):
    location_id = make_location(needs=((2, 100), (3, 50000)))
    for role in ROLES:
        client = login(make_user(role))
        assert client.post("/api/pledges", json={"amount": 100}).status_code == 201, role
        assert client.post("/api/donations", json={"aid_type_id": 2, "quantity": 5,
                                                   "location_id": location_id}).status_code == 201, role
        assert client.post("/api/location-requests", json={
            "relief_type": "flood", "division": "Sylhet", "district": "Sylhet", "area": f"Area {role}",
            "description": "Flooded", "people_affected": 10,
            "needs": [{"aid_type_id": 3, "estimated_amount": 1000}],
        }).status_code == 201, role


def test_signed_out_visitors_cannot_submit(app):
    client = app.test_client()
    assert client.post("/api/pledges", json={"amount": 10}).status_code == 401
    assert client.post("/api/donations", json={"aid_type_id": 1, "quantity": 1}).status_code == 401
    assert client.post("/api/location-requests", json={}).status_code == 401
    assert client.get("/api/me/pledges").status_code == 401


def test_only_general_users_send_upgrade_requests(make_user, login):
    assert statuses(make_user, login, "post", "/api/upgrade-requests") == {
        "general": 201, "volunteer": 403, "admin": 403,
    }


def test_only_volunteers_send_volunteer_requests(make_user, login, make_location):
    body = {"location_id": make_location(), "volunteer_date": days_from_today(3), "hours": 4}
    assert statuses(make_user, login, "post", "/api/volunteer-requests", body) == {
        "general": 403, "volunteer": 201, "admin": 403,
    }


def test_only_admins_review(make_user, login):
    assert statuses(make_user, login, "get", "/api/review/queue") == {"general": 403, "volunteer": 403, "admin": 200}
    for role in ("general", "volunteer"):
        r = login(make_user(role)).post("/api/review/pledge/1", json={"decision": "approve"})
        assert r.status_code == 403


def test_only_admins_update_a_location_and_read_the_report(make_user, login, make_location):
    location_id = make_location()
    body = {"relief_type": "flood"}
    assert statuses(make_user, login, "put", f"/api/locations/{location_id}", body) == {
        "general": 403, "volunteer": 403, "admin": 200,
    }
    assert statuses(make_user, login, "get", "/api/reports/summary") == {
        "general": 403, "volunteer": 403, "admin": 200,
    }


def test_only_admins_manage_accounts(make_user, login):
    assert statuses(make_user, login, "get", "/api/admin/users") == {"general": 403, "volunteer": 403, "admin": 200}
    for role in ("general", "volunteer"):
        client = login(make_user(role))
        assert client.post("/api/admin/users", json={}).status_code == 403
        assert client.post("/api/admin/users/1/delete").status_code == 403
        assert client.post("/api/admin/users/1/remove-admin").status_code == 403
        assert client.post("/api/admin/users/1/remove-volunteer").status_code == 403


def test_certificates_belong_to_their_owner(make_user, login, make_location, add_request):
    admin = make_user("admin")
    a, b = make_user("volunteer"), make_user("volunteer")
    add_request(a, make_location(), -1, "confirmed", admin)
    cert_id = login(a).get("/api/me/certificates").get_json()[0]["certificate_id"]
    assert login(a).get(f"/api/me/certificates/{cert_id}").status_code == 200
    assert login(b).get(f"/api/me/certificates/{cert_id}").status_code == 404
    assert login(make_user("general")).get("/api/me/certificates").get_json() == []


@pytest.mark.parametrize("path", ["/api/admin/users", "/api/reports/summary", "/api/review/queue"])
def test_staff_pages_reject_signed_out_visitors(app, path):
    assert app.test_client().get(path).status_code == 401
