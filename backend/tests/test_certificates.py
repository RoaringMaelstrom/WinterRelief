from conftest import days_from_today


def test_certificates_are_issued_once_for_past_confirmed_requests_only(
    make_user, login, make_location, add_request, sql
):
    admin = make_user("admin")
    vol = make_user("volunteer", name="Mim Akter")
    past = add_request(vol, make_location(area="A"), -3, "confirmed", admin, hours=6.5)
    add_request(vol, make_location(area="B"), 2, "confirmed", admin)    # future day
    add_request(vol, make_location(area="C"), -2, "rejected", admin)    # rejected
    add_request(vol, make_location(area="D"), 0, "confirmed", admin)    # today: not passed yet
    add_request(vol, make_location(area="E"), -2, "approved", admin)    # never confirmed
    add_request(vol, make_location(area="F"), -2, "declined", admin)    # declined
    add_request(vol, make_location(area="G"), -2, "pending")            # pending

    client = login(vol)
    assert client.get("/api/me").get_json()["new_certificates"] == 1
    assert client.get("/api/me").get_json()["new_certificates"] == 0  # at most one per request
    certs = client.get("/api/me/certificates").get_json()
    assert len(certs) == 1
    cert = certs[0]
    assert cert["join_id"] == past
    assert cert["volunteer_name"] == "Mim Akter"
    assert cert["hours_helped"] == 6.5
    assert cert["volunteer_date"] == days_from_today(-3)
    assert cert["area"] == "A"
    assert sql("SELECT COUNT(*) AS n FROM certificates")[0]["n"] == 1
    assert client.get(f"/api/me/certificates/{cert['certificate_id']}").status_code == 200


def test_a_certificate_keeps_its_own_copy_of_the_date_and_hours(
    make_user, login, make_location, add_request, sql
):
    admin = make_user("admin")
    vol = make_user("volunteer")
    join_id = add_request(vol, make_location(), -3, "confirmed", admin, hours=5)
    client = login(vol)
    client.get("/api/me")
    sql("UPDATE volunteer_requests SET hours = 9 WHERE join_id = %s", (join_id,))
    assert client.get("/api/me/certificates").get_json()[0]["hours_helped"] == 5


def test_certificates_of_a_former_volunteer_stay_available(make_user, login, make_location, add_request, sql):
    admin = make_user("admin")
    vol = make_user("volunteer")
    add_request(vol, make_location(), -3, "confirmed", admin)
    sql("UPDATE users SET role = 'general' WHERE user_id = %s", (vol["user_id"],))
    assert len(login(vol).get("/api/me/certificates").get_json()) == 1
