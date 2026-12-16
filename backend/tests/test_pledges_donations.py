import pytest


@pytest.fixture
def location(make_location):
    # Needs: blankets (2), food (3) and shelter (4); no medicine, no clothes.
    return make_location(needs=((2, 100), (3, 50000), (4, 80000)))


def test_general_fund_pledge(make_user, login, sql):
    client = login(make_user())
    r = client.post("/api/pledges", json={"amount": 2500.5})
    assert r.status_code == 201
    pledge = sql("SELECT * FROM pledges")[0]
    assert pledge["aid_type_id"] is None and pledge["location_id"] is None
    assert pledge["status"] == "pending"
    mine = client.get("/api/me/pledges").get_json()
    assert [(p["amount"], p["aid_type"], p["status"]) for p in mine] == [(2500.5, None, "pending")]


def test_pledge_for_an_aid_type_and_location(make_user, login, location, sql):
    client = login(make_user())
    r = client.post("/api/pledges", json={"amount": 1000, "aid_type_id": 3, "location_id": location})
    assert r.status_code == 201, r.get_json()
    assert sql("SELECT aid_type_id, location_id FROM pledges")[0] == {"aid_type_id": 3, "location_id": location}


@pytest.mark.parametrize(
    "body, field",
    [
        ({"amount": 0}, "amount"),
        ({"amount": -5}, "amount"),
        ({"amount": "lots"}, "amount"),
        ({"amount": 10.123}, "amount"),
        ({"amount": 10, "aid_type_id": 1}, "aid_type_id"),   # clothes are goods, not money
        ({"amount": 10, "aid_type_id": 99}, "aid_type_id"),
        ({"amount": 10, "location_id": 999}, "location_id"),
    ],
)
def test_pledge_validation(make_user, login, body, field):
    r = login(make_user()).post("/api/pledges", json=body)
    assert r.status_code == 400
    assert field in r.get_json()["fields"]


def test_a_location_needs_an_aid_type_and_must_need_it(make_user, login, location):
    client = login(make_user())
    # Naming a location without an aid type is refused (general fund has no location).
    r = client.post("/api/pledges", json={"amount": 10, "location_id": location})
    assert "location_id" in r.get_json()["fields"]
    # Medicine isn't needed there.
    r = client.post("/api/pledges", json={"amount": 10, "aid_type_id": 5, "location_id": location})
    assert r.status_code == 400
    assert "location_id" in r.get_json()["fields"]


def test_donation_is_clothes_or_blankets_in_whole_pieces(make_user, login, location, sql):
    client = login(make_user())
    r = client.post("/api/donations", json={"aid_type_id": 2, "quantity": 40, "location_id": location,
                                            "note": "New blankets"})
    assert r.status_code == 201, r.get_json()
    row = sql("SELECT * FROM donations")[0]
    assert (row["quantity"], row["note"], row["status"]) == (40, "New blankets", "pending")
    mine = client.get("/api/me/donations").get_json()
    assert [(d["aid_type"], d["quantity"], d["status"]) for d in mine] == [("Blankets", 40, "pending")]


@pytest.mark.parametrize(
    "body, field",
    [
        ({"aid_type_id": 3, "quantity": 5}, "aid_type_id"),      # food is money, not goods
        ({"aid_type_id": 2, "quantity": 0}, "quantity"),
        ({"aid_type_id": 2, "quantity": -3}, "quantity"),
        ({"aid_type_id": 2, "quantity": 2.5}, "quantity"),
        ({"aid_type_id": 2, "quantity": "many"}, "quantity"),
        ({"aid_type_id": 2, "quantity": 5, "location_id": 999}, "location_id"),
    ],
)
def test_donation_validation(make_user, login, body, field):
    r = login(make_user()).post("/api/donations", json=body)
    assert r.status_code == 400
    assert field in r.get_json()["fields"]


def test_donation_must_match_what_the_location_needs(make_user, login, location):
    # The location needs blankets, not clothes.
    r = login(make_user()).post("/api/donations", json={"aid_type_id": 1, "quantity": 5, "location_id": location})
    assert r.status_code == 400
    assert "location_id" in r.get_json()["fields"]
