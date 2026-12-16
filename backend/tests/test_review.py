from conftest import days_from_today

LOCATION = {
    "relief_type": "flood", "division": "Rangpur", "district": "Gaibandha", "area": "Fulchhari Char",
    "description": "Isolated.", "people_affected": 450,
    "needs": [{"aid_type_id": 2, "estimated_amount": 400}, {"aid_type_id": 3, "estimated_amount": 60000}],
}


def submit_location(client, **overrides) -> int:
    r = client.post("/api/location-requests", json={**LOCATION, **overrides})
    assert r.status_code == 201, r.get_json()
    return r.get_json()["request_id"]


def test_queue_lists_all_five_kinds_oldest_first_and_marks_own_items(
    make_user, login, make_location, sql
):
    admin = login(make_user("admin"))
    first = submit_location(login(make_user("general")), area="Old")
    sql("UPDATE location_requests SET submitted_on = NOW() - INTERVAL 1 DAY WHERE request_id = %s", (first,))
    own = submit_location(admin, area="Mine")
    location_id = make_location(needs=((2, 100), (3, 1000)))
    login(make_user("general")).post("/api/pledges", json={"amount": 50})
    login(make_user("general")).post("/api/donations", json={"aid_type_id": 2, "quantity": 3, "location_id": location_id})
    login(make_user("general")).post("/api/upgrade-requests")
    vol = login(make_user("volunteer"))
    vol.post("/api/volunteer-requests", json={"location_id": location_id, "volunteer_date": days_from_today(1), "hours": 2})

    data = admin.get("/api/review/queue").get_json()
    assert data["counts"] == {
        "location_request": 2, "pledge": 1, "donation": 1, "upgrade_request": 1, "volunteer_request": 1,
    }
    assert data["items"][0]["id"] == first and data["items"][0]["kind"] == "location_request"
    stamps = [i["submitted_on"] for i in data["items"]]
    assert stamps == sorted(stamps)
    own_item = next(i for i in data["items"] if i["kind"] == "location_request" and i["id"] == own)
    assert own_item["is_own"] is True
    assert all(i["submitter_name"] for i in data["items"])


def test_only_pending_items_are_listed(make_user, login, make_location):
    admin = login(make_user("admin"))
    pledge_id = login(make_user("general")).post("/api/pledges", json={"amount": 5}).get_json()["pledge_id"]
    assert admin.get("/api/review/queue").get_json()["counts"]["pledge"] == 1
    admin.post(f"/api/review/pledge/{pledge_id}", json={"decision": "approve"})
    assert admin.get("/api/review/queue").get_json()["items"] == []


def test_approve_location_with_adjusted_relief_type_and_estimates(make_user, login, sql):
    request_id = submit_location(login(make_user("general")))
    admin = login(make_user("admin"))
    r = admin.post(f"/api/review/location_request/{request_id}", json={
        "decision": "approve", "relief_type": "both",
        "estimates": [{"aid_type_id": 2, "estimated_amount": 500}],
    })
    assert r.status_code == 200, r.get_json()
    location = sql("SELECT * FROM locations WHERE request_id = %s", (request_id,))[0]
    assert location["relief_type"] == "both"
    needs = sql("SELECT aid_type_id, estimated_amount FROM location_needs WHERE location_id = %s",
                (location["location_id"],))
    assert [(n["aid_type_id"], int(n["estimated_amount"])) for n in needs] == [(2, 500)]
    assert sql("SELECT status FROM location_requests WHERE request_id = %s", (request_id,))[0]["status"] == "approved"


def test_approve_copies_requested_values_by_default(make_user, login, sql):
    request_id = submit_location(login(make_user("general")))
    login(make_user("admin")).post(f"/api/review/location_request/{request_id}", json={"decision": "approve"})
    assert sql("SELECT relief_type FROM locations")[0]["relief_type"] == "flood"
    assert sql("SELECT COUNT(*) AS n FROM location_needs")[0]["n"] == 2


def test_bad_adjustments_roll_back_everything(make_user, login, sql):
    request_id = submit_location(login(make_user("general")))
    admin = login(make_user("admin"))
    for payload in (
        {"estimates": [{"aid_type_id": 2, "estimated_amount": 0}]},
        {"relief_type": "storm"},
    ):
        r = admin.post(f"/api/review/location_request/{request_id}", json={"decision": "approve", **payload})
        assert r.status_code == 400, payload
    assert sql("SELECT COUNT(*) AS n FROM locations")[0]["n"] == 0
    assert sql("SELECT status FROM location_requests")[0]["status"] == "pending"


def test_duplicate_area_cannot_be_approved(make_user, login):
    a = submit_location(login(make_user("general")))
    b = submit_location(login(make_user("general")))  # same area, both pending is allowed
    admin = login(make_user("admin"))
    assert admin.post(f"/api/review/location_request/{a}", json={"decision": "approve"}).status_code == 200
    assert admin.post(f"/api/review/location_request/{b}", json={"decision": "approve"}).status_code == 409
    assert admin.post(f"/api/review/location_request/{b}",
                      json={"decision": "reject", "remark": "Duplicate"}).status_code == 200


def test_review_rules_hold_for_every_kind(make_user, login, make_location):
    """Never your own, a rejection needs a reason, decided items are final."""
    location_id = make_location(needs=((2, 100), (3, 1000)))
    author = login(make_user("general"))
    admin_user = make_user("admin")
    admin = login(admin_user)
    items = {
        "location_request": lambda c: submit_location(c, area=f"Area {id(c)}"),
        "pledge": lambda c: c.post("/api/pledges", json={"amount": 5}).get_json()["pledge_id"],
        "donation": lambda c: c.post("/api/donations", json={"aid_type_id": 2, "quantity": 2,
                                                              "location_id": location_id}).get_json()["donation_id"],
    }
    for kind, create in items.items():
        own, other = create(admin), create(author)
        assert admin.post(f"/api/review/{kind}/{own}", json={"decision": "approve"}).status_code == 403, kind
        r = admin.post(f"/api/review/{kind}/{other}", json={"decision": "reject", "remark": "   "})
        assert r.status_code == 400 and "remark" in r.get_json()["fields"], kind
        assert admin.post(f"/api/review/{kind}/{other}", json={"decision": "maybe"}).status_code == 400
        assert admin.post(f"/api/review/{kind}/{other}", json={"decision": "reject", "remark": "No"}).status_code == 200
        # Decided: neither approve nor reject works a second time.
        assert admin.post(f"/api/review/{kind}/{other}", json={"decision": "approve"}).status_code == 409
        assert admin.post(f"/api/review/{kind}/{other}", json={"decision": "reject", "remark": "x"}).status_code == 409
        # Another admin may decide the first admin's own submission.
        assert login(make_user("admin")).post(f"/api/review/{kind}/{own}", json={"decision": "approve"}).status_code == 200
    assert admin.post("/api/review/pledge_bogus/1", json={"decision": "approve"}).status_code == 404
    assert admin.post("/api/review/pledge/9999", json={"decision": "approve"}).status_code == 404


def test_approved_pledge_changes_the_needs_list_but_pending_and_rejected_do_not(make_user, login, make_location):
    location_id = make_location(needs=((3, 1000),))
    user = login(make_user("general"))
    admin = login(make_user("admin"))
    ids = [user.post("/api/pledges", json={"amount": a, "aid_type_id": 3, "location_id": location_id})
           .get_json()["pledge_id"] for a in (300, 200, 100)]

    def received():
        return admin.get(f"/api/locations/{location_id}").get_json()["needs"][0]["received"]

    assert received() == 0  # all pending
    admin.post(f"/api/review/pledge/{ids[0]}", json={"decision": "approve"})
    admin.post(f"/api/review/pledge/{ids[1]}", json={"decision": "reject", "remark": "Unverified"})
    assert received() == 300


def test_cannot_approve_a_contribution_for_a_need_that_was_removed(make_user, login, make_location):
    location_id = make_location(needs=((2, 100), (3, 1000)))
    user = login(make_user("general"))
    admin = login(make_user("admin"))
    pledge_id = user.post("/api/pledges", json={"amount": 5, "aid_type_id": 3, "location_id": location_id}).get_json()["pledge_id"]
    admin.put(f"/api/locations/{location_id}", json={"needs": [{"aid_type_id": 2, "estimated_amount": 100}]})
    assert admin.post(f"/api/review/pledge/{pledge_id}", json={"decision": "approve"}).status_code == 409
    assert admin.post(f"/api/review/pledge/{pledge_id}", json={"decision": "reject", "remark": "Need removed"}).status_code == 200
