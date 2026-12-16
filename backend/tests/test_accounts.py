"""F2 User account management."""

from conftest import days_from_today


def users_by_email(client):
    return {u["email"]: u for u in client.get("/api/admin/users").get_json()["users"]}


def test_admin_creates_a_new_admin_account(make_user, login, app):
    admin = login(make_user("admin"))
    r = admin.post("/api/admin/users", json={
        "name": "New Admin", "email": "New.Admin@Example.com", "phone": "01712345678", "password": "temp-pass-1",
    })
    assert r.status_code == 201, r.get_json()
    assert r.get_json()["role"] == "admin" and "password_hash" not in r.get_json()
    # The new admin can sign in with the temporary password.
    fresh = app.test_client()
    assert fresh.post("/api/auth/login", json={"email": "new.admin@example.com", "password": "temp-pass-1"}).status_code == 200
    assert fresh.get("/api/review/queue").status_code == 200


def test_creating_an_admin_validates_and_rejects_duplicates(make_user, login):
    existing = make_user("general")
    admin = login(make_user("admin"))
    r = admin.post("/api/admin/users", json={"name": "A", "email": "x", "phone": "1", "password": "short"})
    assert r.status_code == 400 and set(r.get_json()["fields"]) == {"name", "email", "phone", "password"}
    r = admin.post("/api/admin/users", json={"name": "Dup", "email": existing["email"],
                                             "phone": "01712345678", "password": "password123"})
    assert r.status_code == 409 and "email" in r.get_json()["fields"]


def test_list_filters(make_user, login):
    admin = login(make_user("admin"))
    vol = make_user("volunteer", name="Zed Volunteer")
    make_user("general", name="Gone", status="deleted")
    assert {u["role"] for u in admin.get("/api/admin/users?role=volunteer").get_json()["users"]} == {"volunteer"}
    assert [u["name"] for u in admin.get("/api/admin/users?q=zed").get_json()["users"]] == ["Zed Volunteer"]
    deleted = admin.get("/api/admin/users?status=deleted").get_json()["users"]
    assert [u["name"] for u in deleted] == ["Gone"]
    assert admin.get("/api/admin/users?role=owner").status_code == 400
    assert vol["email"] in users_by_email(admin)


def test_remove_an_admin_turns_them_into_a_general_user(make_user, login):
    admin = login(make_user("admin"))
    other = make_user("admin")
    r = admin.post(f"/api/admin/users/{other['user_id']}/remove-admin")
    assert r.status_code == 200 and r.get_json()["role"] == "general"
    assert login(other).get("/api/review/queue").status_code == 403
    # Not an admin any more, so it can't be removed again.
    assert admin.post(f"/api/admin/users/{other['user_id']}/remove-admin").status_code == 404


def test_the_last_admin_cannot_be_removed_or_deleted(make_user, login):
    only = make_user("admin")
    client = login(only)
    assert client.post(f"/api/admin/users/{only['user_id']}/remove-admin").status_code == 409
    assert client.post(f"/api/admin/users/{only['user_id']}/delete").status_code == 409
    assert client.get("/api/auth/me").get_json()["role"] == "admin"

    # With a second admin, one of them can step down, and then the other is the last one.
    second = make_user("admin")
    assert client.post(f"/api/admin/users/{second['user_id']}/remove-admin").status_code == 200
    assert login(only).post(f"/api/admin/users/{only['user_id']}/delete").status_code == 409


def test_deleted_admins_do_not_count_as_remaining_admins(make_user, login, sql):
    only = make_user("admin")
    make_user("admin", status="deleted")
    assert login(only).post(f"/api/admin/users/{only['user_id']}/remove-admin").status_code == 409


def test_remove_volunteer_role_withdraws_open_requests_and_keeps_finished_days(
    make_user, login, make_location, add_request, sql
):
    admin_user = make_user("admin")
    admin = login(admin_user)
    vol = make_user("volunteer")
    ids = {
        "pending": add_request(vol, make_location(), 4, "pending"),
        "approved": add_request(vol, make_location(), 4, "approved", admin_user),
        "confirmed_future": add_request(vol, make_location(), 4, "confirmed", admin_user),
        "confirmed_past": add_request(vol, make_location(), -4, "confirmed", admin_user),
        "rejected": add_request(vol, make_location(), 4, "rejected", admin_user),
        "declined": add_request(vol, make_location(), 4, "declined", admin_user),
    }
    r = admin.post(f"/api/admin/users/{vol['user_id']}/remove-volunteer")
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["role"] == "general" and r.get_json()["withdrawn_requests"] == 3
    status = {name: sql("SELECT status FROM volunteer_requests WHERE join_id = %s", (i,))[0]["status"]
              for name, i in ids.items()}
    assert status == {"pending": "withdrawn", "approved": "withdrawn", "confirmed_future": "withdrawn",
                      "confirmed_past": "confirmed", "rejected": "rejected", "declined": "declined"}
    # Withdrawn requests no longer count toward any location.
    assert sum(loc["volunteer_count"] for loc in admin.get("/api/locations").get_json()) == 1
    # They are gone from the review queue too.
    assert admin.get("/api/review/queue").get_json()["counts"]["volunteer_request"] == 0


def test_remove_volunteer_only_works_on_volunteers(make_user, login):
    admin = login(make_user("admin"))
    for role in ("general", "admin"):
        assert admin.post(f"/api/admin/users/{make_user(role)['user_id']}/remove-volunteer").status_code == 409
    assert admin.post("/api/admin/users/9999/remove-volunteer").status_code == 404


def test_deleting_an_account(make_user, login, make_location, add_request, sql, app):
    admin_user = make_user("admin")
    admin = login(admin_user)
    location_id = make_location(needs=((3, 1000),))
    victim = make_user("volunteer")
    client = login(victim)
    # An approved pledge (kept) and one of every pending submission (withdrawn).
    approved = client.post("/api/pledges", json={"amount": 700, "aid_type_id": 3, "location_id": location_id}).get_json()["pledge_id"]
    admin.post(f"/api/review/pledge/{approved}", json={"decision": "approve"})
    client.post("/api/pledges", json={"amount": 10})
    client.post("/api/donations", json={"aid_type_id": 1, "quantity": 3})
    client.post("/api/location-requests", json={
        "relief_type": "winter", "division": "Rangpur", "district": "Kurigram", "area": "Somewhere",
        "description": "Cold", "people_affected": 5, "needs": [{"aid_type_id": 2, "estimated_amount": 10}]})
    add_request(victim, location_id, 3, "pending")
    past = add_request(victim, make_location(), -3, "confirmed", admin_user)
    client.get("/api/me")  # issues the certificate for the finished day
    assert admin.get("/api/review/queue").get_json()["counts"]["pledge"] == 1

    r = admin.post(f"/api/admin/users/{victim['user_id']}/delete")
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["account_status"] == "deleted" and r.get_json()["withdrawn_items"] == 4

    # Can no longer sign in, and a session that was open ends immediately.
    assert client.get("/api/auth/me").status_code == 401
    assert app.test_client().post("/api/auth/login", json={"email": victim["email"], "password": "password123"}).status_code == 403
    # Pending submissions left the queue; the approved pledge, the row and the certificate stay.
    assert sum(admin.get("/api/review/queue").get_json()["counts"].values()) == 0
    assert sql("SELECT status FROM pledges WHERE pledge_id = %s", (approved,))[0]["status"] == "approved"
    assert admin.get(f"/api/locations/{location_id}").get_json()["needs"][0]["received"] == 700
    assert sql("SELECT COUNT(*) AS n FROM certificates WHERE join_id = %s", (past,))[0]["n"] == 1
    assert sql("SELECT account_status FROM users WHERE user_id = %s", (victim["user_id"],))[0]["account_status"] == "deleted"
    # Already deleted.
    assert admin.post(f"/api/admin/users/{victim['user_id']}/delete").status_code == 409
    assert admin.post("/api/admin/users/9999/delete").status_code == 404


def test_a_withdrawn_item_cannot_be_reviewed(make_user, login):
    victim = make_user("general")
    pledge_id = login(victim).post("/api/pledges", json={"amount": 5}).get_json()["pledge_id"]
    admin = login(make_user("admin"))
    admin.post(f"/api/admin/users/{victim['user_id']}/delete")
    r = admin.post(f"/api/review/pledge/{pledge_id}", json={"decision": "approve"})
    assert r.status_code == 409 and "withdrawn" in r.get_json()["error"]


def test_deleting_a_non_last_admin_works_and_is_logged_out_immediately(make_user, login):
    first, second = make_user("admin"), make_user("admin")
    c1, c2 = login(first), login(second)
    assert c1.post(f"/api/admin/users/{second['user_id']}/delete").status_code == 200
    assert c2.get("/api/review/queue").status_code == 401
