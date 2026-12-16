"""F3 Dynamic information display and F11 Relief summary report."""

from conftest import days_from_today


def approve_pledge(user, admin, **body):
    pid = user.post("/api/pledges", json=body).get_json()["pledge_id"]
    assert admin.post(f"/api/review/pledge/{pid}", json={"decision": "approve"}).status_code == 200


def test_leaderboards_start_empty(app):
    data = app.test_client().get("/api/stats/leaderboards").get_json()
    assert data["top_pledgers"] == [] and data["recent_volunteers"] == [] and data["most_reliefs"] == []
    assert data["totals"]["locations"] == 0


def test_top_pledgers_count_approved_pledges_only(app, make_user, login):
    admin = login(make_user("admin"))
    rich, modest = make_user("general", name="Rich"), make_user("general", name="Modest")
    rich_client, modest_client = login(rich), login(modest)
    approve_pledge(rich_client, admin, amount=5000)
    approve_pledge(rich_client, admin, amount=2500)
    approve_pledge(modest_client, admin, amount=100)
    rich_client.post("/api/pledges", json={"amount": 1_000_000})  # pending: never counted
    rejected = modest_client.post("/api/pledges", json={"amount": 900_000}).get_json()["pledge_id"]
    admin.post(f"/api/review/pledge/{rejected}", json={"decision": "reject", "remark": "No"})

    board = app.test_client().get("/api/stats/leaderboards").get_json()["top_pledgers"]
    assert [(p["name"], p["total_pledged"]) for p in board] == [("Rich", 7500), ("Modest", 100)]
    assert set(board[0]) == {"user_id", "name", "total_pledged"}  # names only, nothing private


def test_volunteer_boards_count_confirmed_days_that_have_passed(app, make_user, make_location, add_request):
    admin = make_user("admin")
    busy = make_user("volunteer", name="Busy")
    recent = make_user("volunteer", name="Recent")
    nobody = make_user("volunteer", name="Future only")
    add_request(busy, make_location(), -9, "confirmed", admin, hours=3)
    add_request(busy, make_location(), -7, "confirmed", admin, hours=2)
    add_request(recent, make_location(), -1, "confirmed", admin, hours=5)
    add_request(nobody, make_location(), 2, "confirmed", admin)    # not done yet
    add_request(nobody, make_location(), -2, "approved", admin)    # never confirmed
    add_request(nobody, make_location(), -2, "declined", admin)
    add_request(nobody, make_location(), -2, "rejected", admin)
    add_request(nobody, make_location(), -2, "pending")
    data = app.test_client().get("/api/stats/leaderboards").get_json()
    assert [(v["name"], v["last_volunteered"]) for v in data["recent_volunteers"]] == [
        ("Recent", days_from_today(-1)), ("Busy", days_from_today(-7))]
    assert [(v["name"], v["reliefs"], v["total_hours"]) for v in data["most_reliefs"]] == [
        ("Busy", 2, 5), ("Recent", 1, 5)]


def test_deleted_people_leave_the_boards_but_their_money_still_counts(app, make_user, login):
    admin = login(make_user("admin"))
    gone = make_user("general", name="Gone")
    approve_pledge(login(gone), admin, amount=1234)
    approve_pledge(login(make_user("general")), admin, amount=10)
    admin.post(f"/api/admin/users/{gone['user_id']}/delete")
    client = app.test_client()
    names = [p["name"] for p in client.get("/api/stats/leaderboards").get_json()["top_pledgers"]]
    assert "Gone" not in names and len(names) == 1
    assert client.get("/api/general-fund").get_json()["total"] == 1244


def test_totals(app, make_user, login, make_location, add_request):
    admin_user = make_user("admin")
    admin = login(admin_user)
    location = make_location(needs=((3, 1000), (2, 10)))
    make_location(needs=((3, 500),))
    approve_pledge(login(make_user("general")), admin, amount=1000, aid_type_id=3, location_id=location)  # meets food
    approve_pledge(login(make_user("general")), admin, amount=50)
    add_request(make_user("volunteer"), location, 3, "confirmed", admin_user)
    add_request(make_user("volunteer"), location, 3, "approved", admin_user)
    totals = app.test_client().get("/api/stats/leaderboards").get_json()["totals"]
    assert totals == {"general_fund": 50, "locations": 2, "volunteers": 1, "needs_met": 1, "needs_total": 3}


def test_report_numbers_and_groups(make_user, login, make_location, add_request):
    admin_user = make_user("admin")
    admin = login(admin_user)
    user = login(make_user("general"))
    winter = make_location(area="W1", district="Kurigram", relief_type="winter", needs=((2, 100), (3, 1000)))
    make_location(area="W2", district="Kurigram", relief_type="winter", needs=((2, 50),))
    flood = make_location(area="F1", district="Sylhet", relief_type="flood", needs=((3, 4000), (5, 700)))
    did = user.post("/api/donations", json={"aid_type_id": 2, "quantity": 30, "location_id": winter}).get_json()["donation_id"]
    admin.post(f"/api/review/donation/{did}", json={"decision": "approve"})
    approve_pledge(user, admin, amount=1500, aid_type_id=3, location_id=flood)
    approve_pledge(user, admin, amount=300)                  # general fund
    approve_pledge(user, admin, amount=80, aid_type_id=5)    # earmarked, but names no location
    add_request(make_user("volunteer"), flood, 4, "confirmed", admin_user)
    add_request(make_user("volunteer"), flood, 4, "approved", admin_user)

    report = admin.get("/api/reports/summary").get_json()
    rows = {(r["relief_type"], r["district"], r["aid_type"]): r for r in report["by_aid"]}
    blankets = rows[("winter", "Kurigram", "Blankets")]
    assert (blankets["needed"], blankets["received"], blankets["remaining"], blankets["locations"]) == (150, 30, 120, 2)
    food = rows[("flood", "Sylhet", "Food")]
    assert (food["needed"], food["received"], food["remaining"]) == (4000, 1500, 2500)
    assert [(v["relief_type"], v["district"], v["volunteers"]) for v in report["volunteers"]] == [
        ("winter", "Kurigram", 0), ("flood", "Sylhet", 1)]
    assert report["general_fund"] == 300
    assert report["unallocated"] == [{"aid_type": "Medicine", "unit": "taka", "total": 80}]
    assert report["top_locations"][0]["area"] in {"W1", "W2", "F1"}
    assert len(report["top_locations"]) == 3

    counts = report["status_counts"]
    assert counts["pledge"] == {"pending": 0, "approved": 3, "rejected": 0, "withdrawn": 0}
    assert counts["donation"]["approved"] == 1
    assert counts["volunteer_request"]["approved"] == 2  # confirmed and approved both passed review


def test_report_status_counts_move_when_an_item_is_reviewed(make_user, login):
    admin = login(make_user("admin"))
    user = login(make_user("general"))
    ids = [user.post("/api/pledges", json={"amount": 5}).get_json()["pledge_id"] for _ in range(3)]
    assert admin.get("/api/reports/summary").get_json()["status_counts"]["pledge"]["pending"] == 3
    admin.post(f"/api/review/pledge/{ids[0]}", json={"decision": "approve"})
    admin.post(f"/api/review/pledge/{ids[1]}", json={"decision": "reject", "remark": "No"})
    assert admin.get("/api/reports/summary").get_json()["status_counts"]["pledge"] == {
        "pending": 1, "approved": 1, "rejected": 1, "withdrawn": 0}


def test_met_locations_leave_the_largest_need_list(make_user, login, make_location):
    admin = login(make_user("admin"))
    done = make_location(area="Done", needs=((3, 100),))
    make_location(area="Open", needs=((3, 100),))
    approve_pledge(login(make_user("general")), admin, amount=100, aid_type_id=3, location_id=done)
    top = admin.get("/api/reports/summary").get_json()["top_locations"]
    assert [t["area"] for t in top] == ["Open"]
