VALID = {
    "relief_type": "flood",
    "division": "Rangpur",
    "district": "Gaibandha",
    "area": "Fulchhari Char",
    "description": "Isolated char settlement.",
    "people_affected": 450,
    "needs": [{"aid_type_id": 2, "estimated_amount": 400}, {"aid_type_id": 3, "estimated_amount": 60000.5}],
}


def test_submitted_request_is_pending_with_relief_type(make_user, login, sql):
    client = login(make_user("general"))
    r = client.post("/api/location-requests", json=VALID)
    assert r.status_code == 201, r.get_json()
    mine = client.get("/api/me/location-requests").get_json()
    assert len(mine) == 1
    assert mine[0]["status"] == "pending"
    assert mine[0]["relief_type"] == "flood"
    assert {n["aid_type_id"] for n in mine[0]["needs"]} == {2, 3}
    assert sql("SELECT COUNT(*) AS n FROM locations")[0]["n"] == 0  # nothing listed until approved


def test_each_user_sees_only_their_own_requests(make_user, login):
    a, b = login(make_user("general")), login(make_user("volunteer"))
    a.post("/api/location-requests", json=VALID)
    assert len(a.get("/api/me/location-requests").get_json()) == 1
    assert b.get("/api/me/location-requests").get_json() == []


def test_validation(make_user, login):
    client = login(make_user())
    r = client.post("/api/location-requests", json={
        "relief_type": "storm", "division": "Rangpur", "district": "Dhaka", "area": "", "description": "",
        "people_affected": 0, "needs": [],
    })
    assert r.status_code == 400
    assert set(r.get_json()["fields"]) >= {"relief_type", "district", "area", "description", "people_affected", "needs"}

    r = client.post("/api/location-requests", json={**VALID, "needs": [
        {"aid_type_id": 2, "estimated_amount": 10.5},   # blankets must be whole pieces
        {"aid_type_id": 3, "estimated_amount": -1},
    ]})
    assert set(r.get_json()["fields"]) == {"needs.2", "needs.3"}

    r = client.post("/api/location-requests", json={**VALID, "needs": [
        {"aid_type_id": 2, "estimated_amount": 1}, {"aid_type_id": 2, "estimated_amount": 2},
    ]})
    assert r.status_code == 400


def test_a_request_needs_at_least_one_aid_type(make_user, login):
    r = login(make_user()).post("/api/location-requests", json={**VALID, "needs": []})
    assert r.status_code == 400
    assert "needs" in r.get_json()["fields"]


def test_area_already_listed_is_refused(make_user, login, make_location):
    make_location(area="Fulchhari Char", district="Gaibandha")
    client = login(make_user())
    r = client.post("/api/location-requests", json={**VALID, "area": "  fulchhari   CHAR "})
    assert r.status_code == 409
    assert "area" in r.get_json()["fields"]
