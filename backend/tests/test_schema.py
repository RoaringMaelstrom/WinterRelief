"""The database enforces the rules on its own, even for SQL that bypasses Flask."""

import pytest
from mysql.connector import errors as dberrors

from conftest import days_from_today


@pytest.fixture
def world(make_user, make_location):
    return {
        "admin": make_user("admin"),
        "other_admin": make_user("admin"),
        "member": make_user("general"),
        "volunteer": make_user("volunteer"),
        "location": make_location(needs=((2, 100), (3, 1000))),
    }


def rejected(sql, statement, params=()):
    with pytest.raises(dberrors.Error):
        sql(statement, params)


def test_amounts_hours_and_quantities_must_be_positive(sql, world):
    m, loc = world["member"]["user_id"], world["location"]
    rejected(sql, "INSERT INTO pledges (submitted_by, amount) VALUES (%s, -5)", (m,))
    rejected(sql, "INSERT INTO pledges (submitted_by, amount) VALUES (%s, 0)", (m,))
    rejected(sql, "INSERT INTO donations (submitted_by, aid_type_id, quantity) VALUES (%s, 1, 0)", (m,))
    rejected(sql, "INSERT INTO volunteer_requests (submitted_by, location_id, volunteer_date, hours) "
                  "VALUES (%s, %s, CURDATE(), 0)", (world["volunteer"]["user_id"], loc))
    rejected(sql, "INSERT INTO location_needs (location_id, aid_type_id, estimated_amount) VALUES (%s, 1, 0)", (loc,))


def test_a_location_can_only_be_named_together_with_an_aid_type(sql, world):
    rejected(sql, "INSERT INTO pledges (submitted_by, location_id, amount) VALUES (%s, %s, 10)",
             (world["member"]["user_id"], world["location"]))


def test_an_area_is_listed_only_once(sql, world, make_location):
    make_location(area="Dup", district="Kurigram")
    # A second, valid, approved request for the same division + district + area (case differs).
    second = sql(
        "INSERT INTO location_requests (submitted_by, relief_type, division, district, area, description, "
        "people_affected, status, reviewed_by, reviewed_on) "
        "VALUES (%s, 'winter', 'Rangpur', 'Kurigram', 'dup', 'x', 1, 'approved', %s, NOW())",
        (world["member"]["user_id"], world["admin"]["user_id"]),
    )
    with pytest.raises(dberrors.IntegrityError, match="uq_location_area"):
        sql("INSERT INTO locations (request_id, relief_type, division, district, area, description, "
            "people_affected) VALUES (%s, 'winter', 'Rangpur', 'Kurigram', 'dup', 'x', 1)", (second,))


def test_a_rejection_needs_a_remark_and_nobody_reviews_their_own_item(sql, world):
    m, a = world["member"]["user_id"], world["admin"]["user_id"]
    base = "INSERT INTO pledges (submitted_by, amount, status, reviewed_by, reviewed_on, remark) VALUES (%s, 5, %s, %s, NOW(), %s)"
    rejected(sql, base, (m, "rejected", a, None))
    rejected(sql, base, (m, "rejected", a, "   "))
    rejected(sql, base, (m, "approved", m, None))          # reviewing your own pledge
    rejected(sql, base, (m, "pending", a, None))           # pending but already "reviewed"
    sql(base, (m, "rejected", a, "Not verified"))           # the valid shape works


def test_a_decided_item_never_goes_back_to_pending(sql, world):
    m, a = world["member"]["user_id"], world["admin"]["user_id"]
    pledge = sql("INSERT INTO pledges (submitted_by, amount, status, reviewed_by, reviewed_on) VALUES (%s, 5, 'approved', %s, NOW())", (m, a))
    for status in ("pending", "rejected", "withdrawn"):
        rejected(sql, "UPDATE pledges SET status = %s WHERE pledge_id = %s", (status, pledge))
    donation = sql("INSERT INTO donations (submitted_by, aid_type_id, quantity) VALUES (%s, 1, 3)", (m,))
    sql("UPDATE donations SET status = 'withdrawn' WHERE donation_id = %s", (donation,))
    rejected(sql, "UPDATE donations SET status = 'pending' WHERE donation_id = %s", (donation,))
    upgrade = sql("INSERT INTO upgrade_requests (submitted_by) VALUES (%s)", (m,))
    sql("UPDATE upgrade_requests SET status = 'approved', reviewed_by = %s, reviewed_on = NOW() WHERE upgrade_id = %s", (a, upgrade))
    rejected(sql, "UPDATE upgrade_requests SET status = 'pending', reviewed_by = NULL, reviewed_on = NULL WHERE upgrade_id = %s", (upgrade,))


def test_one_pending_upgrade_request_per_user(sql, world):
    m, a = world["member"]["user_id"], world["admin"]["user_id"]
    first = sql("INSERT INTO upgrade_requests (submitted_by) VALUES (%s)", (m,))
    rejected(sql, "INSERT INTO upgrade_requests (submitted_by) VALUES (%s)", (m,))
    sql("UPDATE upgrade_requests SET status = 'rejected', reviewed_by = %s, reviewed_on = NOW(), remark = 'Not yet' WHERE upgrade_id = %s", (a, first))
    sql("INSERT INTO upgrade_requests (submitted_by) VALUES (%s)", (m,))  # may apply again


def test_volunteer_request_status_moves_only_along_its_cycle(sql, world):
    v, a, loc = world["volunteer"]["user_id"], world["admin"]["user_id"], world["location"]
    join_id = sql("INSERT INTO volunteer_requests (submitted_by, location_id, volunteer_date, hours) VALUES (%s, %s, %s, 3)",
                  (v, loc, days_from_today(3)))
    rejected(sql, "UPDATE volunteer_requests SET status = 'confirmed', confirmed_on = NOW() WHERE join_id = %s", (join_id,))  # skips approval
    sql("UPDATE volunteer_requests SET status = 'approved', reviewed_by = %s, reviewed_on = NOW() WHERE join_id = %s", (a, join_id))
    rejected(sql, "UPDATE volunteer_requests SET status = 'pending', reviewed_by = NULL, reviewed_on = NULL WHERE join_id = %s", (join_id,))
    sql("UPDATE volunteer_requests SET status = 'confirmed', confirmed_on = NOW() WHERE join_id = %s", (join_id,))
    rejected(sql, "UPDATE volunteer_requests SET status = 'declined' WHERE join_id = %s", (join_id,))
    rejected(sql, "UPDATE volunteer_requests SET status = 'approved' WHERE join_id = %s", (join_id,))


def test_a_confirmed_request_records_when_it_was_confirmed(sql, world):
    v, a, loc = world["volunteer"]["user_id"], world["admin"]["user_id"], world["location"]
    rejected(sql, "INSERT INTO volunteer_requests (submitted_by, location_id, volunteer_date, hours, status, reviewed_by, reviewed_on) "
                  "VALUES (%s, %s, CURDATE(), 2, 'confirmed', %s, NOW())", (v, loc, a))


def test_only_one_open_volunteer_request_per_location(sql, world):
    v, a, loc = world["volunteer"]["user_id"], world["admin"]["user_id"], world["location"]
    insert = "INSERT INTO volunteer_requests (submitted_by, location_id, volunteer_date, hours) VALUES (%s, %s, %s, 2)"
    first = sql(insert, (v, loc, days_from_today(2)))
    rejected(sql, insert, (v, loc, days_from_today(9)))
    sql("UPDATE volunteer_requests SET status = 'rejected', reviewed_by = %s, reviewed_on = NOW(), remark = 'Full' WHERE join_id = %s", (a, first))
    sql(insert, (v, loc, days_from_today(9)))  # after a rejection it's fine
    # Someone else may still volunteer at the same place.
    other = sql("INSERT INTO users (name, email, phone, password_hash, role) VALUES ('V2', 'v2@x.io', '01700000000', 'x', 'volunteer')")
    sql(insert, (other, loc, days_from_today(2)))


def test_deleted_accounts_keep_their_rows(sql, world):
    m = world["member"]["user_id"]
    sql("UPDATE users SET account_status = 'deleted' WHERE user_id = %s", (m,))
    assert sql("SELECT account_status FROM users WHERE user_id = %s", (m,))[0]["account_status"] == "deleted"
    rejected(sql, "UPDATE users SET account_status = 'gone' WHERE user_id = %s", (m,))


def test_one_certificate_per_request(sql, world):
    v, a, loc = world["volunteer"]["user_id"], world["admin"]["user_id"], world["location"]
    join_id = sql("INSERT INTO volunteer_requests (submitted_by, location_id, volunteer_date, hours, status, reviewed_by, reviewed_on, confirmed_on) "
                  "VALUES (%s, %s, %s, 3, 'confirmed', %s, NOW(), NOW())", (v, loc, days_from_today(-3), a))
    sql("INSERT INTO certificates (join_id, volunteer_date, hours_helped) VALUES (%s, %s, 3)", (join_id, days_from_today(-3)))
    rejected(sql, "INSERT INTO certificates (join_id, volunteer_date, hours_helped) VALUES (%s, %s, 3)", (join_id, days_from_today(-3)))
