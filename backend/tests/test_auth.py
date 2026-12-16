def test_register_always_makes_a_general_user_and_signs_in(app):
    client = app.test_client()
    r = client.post(
        "/api/auth/register",
        json={"name": "Ayesha", "email": "A@Example.com", "phone": "+88 017-1234-5678",
              "password": "password123", "as_volunteer": True, "role": "admin"},
    )
    assert r.status_code == 201
    user = r.get_json()
    assert user["role"] == "general"  # nobody registers as volunteer or admin
    assert user["email"] == "a@example.com"
    assert user["phone"] == "01712345678"
    assert "password_hash" not in user
    assert client.get("/api/auth/me").get_json()["user_id"] == user["user_id"]


def test_register_validation_and_duplicate_email(app):
    client = app.test_client()
    r = client.post("/api/auth/register", json={"name": "A", "email": "x", "phone": "123", "password": "short"})
    assert r.status_code == 400
    assert set(r.get_json()["fields"]) == {"name", "email", "phone", "password"}

    ok = {"name": "Ayesha", "email": "a@example.com", "phone": "01712345678", "password": "password123"}
    assert client.post("/api/auth/register", json=ok).status_code == 201
    r = app.test_client().post("/api/auth/register", json={**ok, "email": "A@EXAMPLE.COM"})
    assert r.status_code == 409
    assert "email" in r.get_json()["fields"]


def test_login_logout(app, make_user):
    user = make_user("general")
    client = app.test_client()
    assert client.post("/api/auth/login", json={"email": user["email"], "password": "nope"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "nobody@x.io", "password": "x"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": user["email"].upper(), "password": "password123"}).status_code == 200
    assert client.get("/api/auth/me").status_code == 200
    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").status_code == 401


def test_deleted_account_cannot_log_in(app, make_user):
    ghost = make_user("general", status="deleted")
    client = app.test_client()
    # Wrong password: same answer as for any unknown account.
    assert client.post("/api/auth/login", json={"email": ghost["email"], "password": "nope"}).status_code == 401
    r = client.post("/api/auth/login", json={"email": ghost["email"], "password": "password123"})
    assert r.status_code == 403
    assert "deleted" in r.get_json()["error"]
    assert client.get("/api/auth/me").status_code == 401


def test_role_is_read_from_the_database_on_every_request(login, make_user, sql):
    user = make_user("admin")
    client = login(user)
    assert client.get("/api/review/queue").status_code == 200
    sql("UPDATE users SET role = 'general' WHERE user_id = %s", (user["user_id"],))
    assert client.get("/api/review/queue").status_code == 403  # same session, new role
    sql("UPDATE users SET account_status = 'deleted' WHERE user_id = %s", (user["user_id"],))
    assert client.get("/api/auth/me").status_code == 401  # session ends with the account


def test_errors_are_json(app):
    r = app.test_client().get("/api/nope")
    assert r.status_code == 404
    assert "error" in r.get_json()
