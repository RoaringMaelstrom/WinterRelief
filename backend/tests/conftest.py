"""Test fixtures. Each test gets a freshly loaded `winterrelief_test` database
(schema + views, no seed) on the server configured in backend/.env."""

import os
from datetime import date, timedelta

import pytest
from werkzeug.security import generate_password_hash

from app import create_app
from app.cli import load_database
from app.db import raw_connection

PASSWORD = "password123"
_HASH = generate_password_hash(PASSWORD)


@pytest.fixture
def app():
    app = create_app(
        {
            "TESTING": True,
            "DB_NAME": os.environ.get("TEST_DB_NAME", "winterrelief_test"),
            "DB_POOL_SIZE": 2,
        }
    )
    load_database(app, seed=False)
    yield app


@pytest.fixture
def sql(app):
    """Run raw SQL against the test database: sql(statement, params) -> rows."""
    conn = raw_connection(app)

    def run(statement: str, params: tuple = ()):
        cur = conn.cursor(dictionary=True)
        cur.execute(statement, params)
        rows = cur.fetchall() if cur.with_rows else []
        last = cur.lastrowid
        cur.close()
        return rows if rows or not last else last

    yield run
    conn.close()


@pytest.fixture
def make_user(sql):
    counter = {"n": 0}

    def create(role: str = "general", name: str | None = None, status: str = "active") -> dict:
        counter["n"] += 1
        n = counter["n"]
        email = f"{role}{n}@test.example"
        user_id = sql(
            "INSERT INTO users (name, email, phone, password_hash, role, account_status) "
            "VALUES (%s, %s, %s, %s, %s, %s)",
            (name or f"{role.title()} {n}", email, f"0171000{n:04d}", _HASH, role, status),
        )
        return {"user_id": user_id, "email": email, "role": role}

    return create


@pytest.fixture
def login(app):
    """login(user) -> a test client signed in as that user."""

    def sign_in(user: dict):
        client = app.test_client()
        response = client.post("/api/auth/login", json={"email": user["email"], "password": PASSWORD})
        assert response.status_code == 200, response.get_json()
        return client

    return sign_in


@pytest.fixture
def make_location(sql, make_user):
    """Insert an approved location request + its listed location + needs."""
    counter = {"n": 0}

    def create(
        area: str | None = None,
        district: str = "Kurigram",
        needs=((2, 100),),
        relief_type: str = "winter",
    ) -> int:
        counter["n"] += 1
        submitter = make_user("general")
        reviewer = make_user("admin")
        area = area or f"Area {counter['n']}"
        request_id = sql(
            """
            INSERT INTO location_requests (submitted_by, relief_type, division, district, area,
              description, people_affected, status, reviewed_by, reviewed_on)
            VALUES (%s, %s, 'Rangpur', %s, %s, 'Cold', 100, 'approved', %s, NOW())
            """,
            (submitter["user_id"], relief_type, district, area, reviewer["user_id"]),
        )
        location_id = sql(
            """
            INSERT INTO locations (request_id, relief_type, division, district, area, description,
              people_affected)
            VALUES (%s, %s, 'Rangpur', %s, %s, 'Cold', 100)
            """,
            (request_id, relief_type, district, area),
        )
        for aid_type_id, amount in needs:
            sql(
                "INSERT INTO location_needs (location_id, aid_type_id, estimated_amount) VALUES (%s, %s, %s)",
                (location_id, aid_type_id, amount),
            )
        return location_id

    return create


@pytest.fixture
def add_request(sql):
    """Insert a volunteer request straight into the database in any status."""

    def create(volunteer: dict, location_id: int, days: int, status: str, reviewer: dict | None = None,
               hours: float = 4) -> int:
        reviewed = status not in ("pending", "withdrawn")
        return sql(
            """
            INSERT INTO volunteer_requests (submitted_by, location_id, volunteer_date, hours, status,
              reviewed_by, reviewed_on, remark, confirmed_on)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (volunteer["user_id"], location_id, days_from_today(days), hours, status,
             reviewer["user_id"] if reviewed else None, "2026-01-01 00:00:00" if reviewed else None,
             "No" if status == "rejected" else None,
             "2026-01-02 00:00:00" if status == "confirmed" else None),
        )

    return create


def days_from_today(days: int) -> str:
    return (date.today() + timedelta(days=days)).isoformat()
