def test_general_user_asks_and_sees_the_request(make_user, login):
    client = login(make_user("general"))
    r = client.post("/api/upgrade-requests")
    assert r.status_code == 201
    mine = client.get("/api/me/upgrade-requests").get_json()
    assert [m["status"] for m in mine] == ["pending"]


def test_only_one_pending_request_at_a_time(make_user, login):
    client = login(make_user("general"))
    assert client.post("/api/upgrade-requests").status_code == 201
    assert client.post("/api/upgrade-requests").status_code == 409


def test_accepting_makes_the_user_a_volunteer(make_user, login):
    user = make_user("general")
    client = login(user)
    upgrade_id = client.post("/api/upgrade-requests").get_json()["upgrade_id"]
    admin = login(make_user("admin"))
    r = admin.post(f"/api/review/upgrade_request/{upgrade_id}", json={"decision": "approve"})
    assert r.status_code == 200, r.get_json()
    assert client.get("/api/auth/me").get_json()["role"] == "volunteer"
    # Now a volunteer, so they can't ask again.
    assert client.post("/api/upgrade-requests").status_code == 403


def test_rejection_keeps_the_role_and_allows_applying_again(make_user, login):
    client = login(make_user("general"))
    upgrade_id = client.post("/api/upgrade-requests").get_json()["upgrade_id"]
    admin = login(make_user("admin"))
    assert admin.post(f"/api/review/upgrade_request/{upgrade_id}", json={"decision": "reject"}).status_code == 400
    r = admin.post(f"/api/review/upgrade_request/{upgrade_id}", json={"decision": "reject", "remark": "Not yet"})
    assert r.status_code == 200
    assert client.get("/api/auth/me").get_json()["role"] == "general"
    mine = client.get("/api/me/upgrade-requests").get_json()
    assert (mine[0]["status"], mine[0]["remark"]) == ("rejected", "Not yet")
    assert client.post("/api/upgrade-requests").status_code == 201  # may apply again


def test_cannot_accept_when_the_person_is_no_longer_general(make_user, login, sql):
    user = make_user("general")
    upgrade_id = login(user).post("/api/upgrade-requests").get_json()["upgrade_id"]
    sql("UPDATE users SET role = 'admin' WHERE user_id = %s", (user["user_id"],))
    admin = login(make_user("admin"))
    assert admin.post(f"/api/review/upgrade_request/{upgrade_id}", json={"decision": "approve"}).status_code == 409
    assert sql("SELECT role FROM users WHERE user_id = %s", (user["user_id"],))[0]["role"] == "admin"
