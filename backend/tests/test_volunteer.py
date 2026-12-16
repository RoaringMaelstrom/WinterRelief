from conftest import days_from_today


def body(location_id, days=3, hours=4):
    return {"location_id": location_id, "volunteer_date": days_from_today(days), "hours": hours}


def test_validation(make_user, login, make_location):
    location_id = make_location()
    client = login(make_user("volunteer"))
    cases = [
        ({"location_id": 999, "volunteer_date": days_from_today(1), "hours": 2}, "location_id"),
        ({"location_id": location_id, "volunteer_date": days_from_today(-1), "hours": 2}, "volunteer_date"),
        ({"location_id": location_id, "volunteer_date": days_from_today(400), "hours": 2}, "volunteer_date"),
        ({"location_id": location_id, "volunteer_date": days_from_today(1), "hours": 0}, "hours"),
        ({"location_id": location_id, "volunteer_date": days_from_today(1), "hours": 25}, "hours"),
        ({"location_id": location_id, "volunteer_date": days_from_today(1), "hours": 2.25}, "hours"),
    ]
    for payload, field in cases:
        r = client.post("/api/volunteer-requests", json=payload)
        assert r.status_code == 400, payload
        assert field in r.get_json()["fields"], payload
    # today is allowed, and half hours are fine
    assert client.post("/api/volunteer-requests", json=body(location_id, 0, 3.5)).status_code == 201


def test_one_open_request_per_location(make_user, login, make_location):
    location_id = make_location()
    admin = login(make_user("admin"))
    client = login(make_user("volunteer"))
    first = client.post("/api/volunteer-requests", json=body(location_id, 2)).get_json()["join_id"]
    assert client.post("/api/volunteer-requests", json=body(location_id, 5)).status_code == 409  # pending

    admin.post(f"/api/review/volunteer_request/{first}", json={"decision": "approve"})
    assert client.post("/api/volunteer-requests", json=body(location_id, 5)).status_code == 409  # approved

    assert client.post(f"/api/volunteer-requests/{first}/confirm").status_code == 200
    assert client.post("/api/volunteer-requests/%d/confirm" % first).status_code == 409
    assert client.post("/api/volunteer-requests", json=body(location_id, 5)).status_code == 409  # confirmed

    # A different location is fine.
    assert client.post("/api/volunteer-requests", json=body(make_location(), 5)).status_code == 201


def test_rejected_declined_and_finished_requests_do_not_block_a_new_one(
    make_user, login, make_location, add_request
):
    admin = make_user("admin")
    vol = make_user("volunteer")
    client = login(vol)
    for status, days in (("rejected", 5), ("declined", 5), ("confirmed", -4)):
        location_id = make_location()
        add_request(vol, location_id, days, status, admin)
        assert client.post("/api/volunteer-requests", json=body(location_id, 6)).status_code == 201, status


def test_confirm_and_decline_after_approval(make_user, login, make_location):
    location_id = make_location()
    admin = login(make_user("admin"))
    vol = login(make_user("volunteer"))
    other = login(make_user("volunteer"))
    ids = [vol.post("/api/volunteer-requests", json=body(make_location(), 3)).get_json()["join_id"] for _ in range(2)]

    # Not approved yet: nothing to confirm.
    assert vol.post(f"/api/volunteer-requests/{ids[0]}/confirm").status_code == 409
    for join_id in ids:
        admin.post(f"/api/review/volunteer_request/{join_id}", json={"decision": "approve"})

    # Only the volunteer who sent it can answer.
    assert other.post(f"/api/volunteer-requests/{ids[0]}/confirm").status_code == 404
    assert login(make_user("admin")).post(f"/api/volunteer-requests/{ids[0]}/confirm").status_code == 403

    assert vol.post(f"/api/volunteer-requests/{ids[0]}/confirm").get_json()["status"] == "confirmed"
    assert vol.post(f"/api/volunteer-requests/{ids[1]}/decline").get_json()["status"] == "declined"
    assert vol.post(f"/api/volunteer-requests/{ids[1]}/confirm").status_code == 409  # answer is final
    assert vol.post(f"/api/volunteer-requests/{ids[0]}/decline").status_code == 409
    statuses = {m["join_id"]: m["status"] for m in vol.get("/api/me/volunteer-requests").get_json()}
    assert statuses == {ids[0]: "confirmed", ids[1]: "declined"}


def test_only_confirmed_requests_count_toward_the_volunteer_count(make_user, login, make_location):
    location_id = make_location()
    admin = login(make_user("admin"))
    volunteers = [login(make_user("volunteer")) for _ in range(5)]
    ids = [v.post("/api/volunteer-requests", json=body(location_id, 2)).get_json()["join_id"] for v in volunteers]

    def count():
        return admin.get(f"/api/locations/{location_id}").get_json()["volunteer_count"]

    assert count() == 0  # pending
    admin.post(f"/api/review/volunteer_request/{ids[0]}", json={"decision": "approve"})
    admin.post(f"/api/review/volunteer_request/{ids[1]}", json={"decision": "approve"})
    admin.post(f"/api/review/volunteer_request/{ids[2]}", json={"decision": "reject", "remark": "Full"})
    assert count() == 0  # approved is not enough
    volunteers[0].post(f"/api/volunteer-requests/{ids[0]}/confirm")
    volunteers[1].post(f"/api/volunteer-requests/{ids[1]}/decline")
    assert count() == 1  # only the confirmed one


def test_cannot_confirm_after_the_date_has_passed(make_user, login, make_location, add_request):
    admin = make_user("admin")
    vol = make_user("volunteer")
    join_id = add_request(vol, make_location(), -2, "approved", admin)
    r = login(vol).post(f"/api/volunteer-requests/{join_id}/confirm")
    assert r.status_code == 409
    assert "passed" in r.get_json()["error"]


def test_past_dated_request_cannot_be_approved(make_user, login, make_location, add_request):
    vol = make_user("volunteer")
    join_id = add_request(vol, make_location(), -1, "pending")
    admin = login(make_user("admin"))
    assert admin.post(f"/api/review/volunteer_request/{join_id}", json={"decision": "approve"}).status_code == 409
    assert admin.post(f"/api/review/volunteer_request/{join_id}",
                      json={"decision": "reject", "remark": "Too late"}).status_code == 200
