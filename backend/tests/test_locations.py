"""F4 Aid needs list."""

import pytest


def by_area(locations):
    return {loc["area"]: loc for loc in locations}


@pytest.fixture
def sample(make_location):
    return {
        "a": make_location(area="Alpha", district="Kurigram", relief_type="winter", needs=((1, 100), (2, 200))),
        "b": make_location(area="Bravo", district="Kurigram", relief_type="flood", needs=((3, 50000), (5, 10000))),
        "c": make_location(area="Charlie", district="Sylhet", relief_type="both", needs=((2, 400), (3, 80000))),
    }


def test_lists_every_listed_location_with_needs(app, sample):
    locations = by_area(app.test_client().get("/api/locations").get_json())
    assert set(locations) == {"Alpha", "Bravo", "Charlie"}
    alpha = locations["Alpha"]
    assert alpha["relief_type"] == "winter" and alpha["volunteer_count"] == 0
    assert [(n["name"], n["unit"], n["estimated"], n["received"], n["remaining"], n["is_met"])
            for n in alpha["needs"]] == [("Clothes", "pieces", 100, 0, 100, False),
                                         ("Blankets", "pieces", 200, 0, 200, False)]


def test_filter_by_relief_type_includes_both(app, sample):
    client = app.test_client()
    areas = lambda q: {loc["area"] for loc in client.get(f"/api/locations?{q}").get_json()}
    assert areas("relief=winter") == {"Alpha", "Charlie"}
    assert areas("relief=flood") == {"Bravo", "Charlie"}
    assert areas("relief=both") == {"Charlie"}
    assert client.get("/api/locations?relief=storm").status_code == 400


def test_filter_by_district_and_aid_type(app, sample):
    client = app.test_client()
    areas = lambda q: {loc["area"] for loc in client.get(f"/api/locations?{q}").get_json()}
    assert areas("district=Kurigram") == {"Alpha", "Bravo"}
    assert areas("aid_type=3") == {"Bravo", "Charlie"}
    assert areas("aid_type=3&district=Sylhet&relief=winter") == {"Charlie"}
    only_food = client.get("/api/locations?aid_type=3").get_json()
    assert all([n["aid_type_id"] for n in loc["needs"]] == [3] for loc in only_food)  # only that need is shown
    assert client.get("/api/locations?aid_type=abc").status_code == 400
    assert client.get("/api/locations?sort=cheapest").status_code == 400


def test_districts_filter_options(app, sample):
    rows = app.test_client().get("/api/locations/districts").get_json()
    assert [r["district"] for r in rows] == ["Kurigram", "Sylhet"]


def test_only_approved_contributions_count_and_met_is_shown(app, sample, make_user, login):
    user = login(make_user("general"))
    admin = login(make_user("admin"))
    client = app.test_client()

    def need(location, aid_type_id):
        loc = client.get(f"/api/locations/{sample[location]}").get_json()
        return next(n for n in loc["needs"] if n["aid_type_id"] == aid_type_id)

    ids = [user.post("/api/donations", json={"aid_type_id": 2, "quantity": q, "location_id": sample["a"]})
           .get_json()["donation_id"] for q in (50, 120, 30)]
    assert need("a", 2)["received"] == 0  # pending counts for nothing
    admin.post(f"/api/review/donation/{ids[0]}", json={"decision": "approve"})
    admin.post(f"/api/review/donation/{ids[1]}", json={"decision": "reject", "remark": "Used"})
    assert (need("a", 2)["received"], need("a", 2)["remaining"]) == (50, 150)

    admin.post(f"/api/review/donation/{ids[2]}", json={"decision": "approve"})
    big = user.post("/api/donations", json={"aid_type_id": 2, "quantity": 200, "location_id": sample["a"]}).get_json()["donation_id"]
    admin.post(f"/api/review/donation/{big}", json={"decision": "approve"})
    met = need("a", 2)
    assert met["received"] == 280 and met["remaining"] == 0 and met["is_met"] is True  # surplus, never negative


def test_a_pledge_counts_only_with_the_matching_location_and_aid_type(app, sample, make_user, login):
    user = login(make_user("general"))
    admin = login(make_user("admin"))
    client = app.test_client()
    for body in (
        {"amount": 1000, "aid_type_id": 3, "location_id": sample["b"]},   # counts toward Bravo food
        {"amount": 700, "aid_type_id": 3},                                 # no location: counts nowhere
        {"amount": 400},                                                   # general fund
    ):
        pid = user.post("/api/pledges", json=body).get_json()["pledge_id"]
        admin.post(f"/api/review/pledge/{pid}", json={"decision": "approve"})
    bravo = client.get(f"/api/locations/{sample['b']}").get_json()
    assert {n["name"]: n["received"] for n in bravo["needs"]} == {"Food": 1000, "Medicine": 0}
    assert client.get(f"/api/locations/{sample['c']}").get_json()["needs"][1]["received"] == 0
    assert client.get("/api/general-fund").get_json() == {"total": 400}


def test_sort_by_remaining_need(app, make_location, make_user, login):
    user = login(make_user("general"))
    admin = login(make_user("admin"))
    big = make_location(area="Big", needs=((3, 100000), (2, 100)))
    small = make_location(area="Small", needs=((3, 100000), (2, 100)))
    pid = user.post("/api/pledges", json={"amount": 90000, "aid_type_id": 3, "location_id": small}).get_json()["pledge_id"]
    admin.post(f"/api/review/pledge/{pid}", json={"decision": "approve"})
    client = app.test_client()
    order = lambda q: [loc["area"] for loc in client.get(f"/api/locations?{q}").get_json()]
    assert order("sort=remaining") == ["Big", "Small"]
    assert order("sort=remaining&aid_type=3") == ["Big", "Small"]
    assert order("sort=newest") == ["Small", "Big"]  # listed last, shown first
    assert order("") == ["Big", "Small"]  # remaining is the default


def test_location_detail_and_404(app, sample):
    client = app.test_client()
    assert client.get(f"/api/locations/{sample['a']}").get_json()["area"] == "Alpha"
    assert client.get("/api/locations/9999").status_code == 404


def test_admin_updates_relief_type_and_estimates(app, sample, make_user, login):
    admin = login(make_user("admin"))
    r = admin.put(f"/api/locations/{sample['a']}", json={
        "relief_type": "both",
        "needs": [{"aid_type_id": 1, "estimated_amount": 150}, {"aid_type_id": 4, "estimated_amount": 90000}],
    })
    assert r.status_code == 200, r.get_json()
    location = r.get_json()
    assert location["relief_type"] == "both"
    assert [(n["aid_type_id"], n["estimated"]) for n in location["needs"]] == [(1, 150), (4, 90000)]  # blankets removed


def test_update_validation_and_protection_of_funded_needs(app, sample, make_user, login):
    user = login(make_user("general"))
    admin = login(make_user("admin"))
    assert admin.put(f"/api/locations/{sample['a']}", json={}).status_code == 400
    assert admin.put(f"/api/locations/{sample['a']}", json={"relief_type": "storm"}).status_code == 400
    assert admin.put(f"/api/locations/{sample['a']}", json={"needs": []}).status_code == 400
    assert admin.put("/api/locations/9999", json={"relief_type": "flood"}).status_code == 404

    did = user.post("/api/donations", json={"aid_type_id": 2, "quantity": 5, "location_id": sample["a"]}).get_json()["donation_id"]
    admin.post(f"/api/review/donation/{did}", json={"decision": "approve"})
    # Blankets already received something, so they can't be dropped...
    r = admin.put(f"/api/locations/{sample['a']}", json={"needs": [{"aid_type_id": 1, "estimated_amount": 100}]})
    assert r.status_code == 409
    # ...but the estimate can be lowered below what arrived: the need is simply met.
    r = admin.put(f"/api/locations/{sample['a']}", json={"needs": [
        {"aid_type_id": 1, "estimated_amount": 100}, {"aid_type_id": 2, "estimated_amount": 3}]})
    blankets = next(n for n in r.get_json()["needs"] if n["aid_type_id"] == 2)
    assert (blankets["received"], blankets["remaining"], blankets["is_met"]) == (5, 0, True)
