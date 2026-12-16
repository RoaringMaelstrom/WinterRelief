"""MySQL/MariaDB access: one pooled connection per request, raw SQL helpers."""

from contextlib import contextmanager
from typing import Any, Iterator

import mysql.connector
from flask import Flask, current_app, g
from mysql.connector import pooling
from mysql.connector.cursor import MySQLCursorDict


def init_app(app: Flask) -> None:
    app.extensions["db_pool"] = None  # created lazily on first use
    app.teardown_appcontext(_close_db)


def _connect_args(app: Flask, with_database: bool = True) -> dict[str, Any]:
    args = {
        "host": app.config["DB_HOST"],
        "port": app.config["DB_PORT"],
        "user": app.config["DB_USER"],
        "password": app.config["DB_PASSWORD"],
        "charset": "utf8mb4",
        "collation": "utf8mb4_general_ci",
        "autocommit": True,  # plain reads always see fresh data
        "use_pure": True,
        # XAMPP's MariaDB is not strict by default, so a bad ENUM value or an
        # overflowing number would be silently "fixed". Strict mode rejects it.
        "sql_mode": "STRICT_ALL_TABLES,NO_ZERO_DATE,NO_ZERO_IN_DATE,NO_ENGINE_SUBSTITUTION",
    }
    if with_database:
        args["database"] = app.config["DB_NAME"]
    return args


def raw_connection(app: Flask, with_database: bool = True):
    """A standalone (unpooled) connection, for CLI commands and tests."""
    return mysql.connector.connect(**_connect_args(app, with_database))


def get_db():
    if "db" not in g:
        app = current_app._get_current_object()
        pool = app.extensions.get("db_pool")
        if pool is None:
            pool = pooling.MySQLConnectionPool(
                pool_name=f"winterrelief-{id(app)}",
                pool_size=app.config["DB_POOL_SIZE"],
                **_connect_args(app),
            )
            app.extensions["db_pool"] = pool
        g.db = pool.get_connection()
    return g.db


def _close_db(_exc: BaseException | None = None) -> None:
    conn = g.pop("db", None)
    if conn is not None:
        if conn.in_transaction:
            conn.rollback()
        conn.close()  # returns it to the pool


def query(sql: str, params: tuple | list = (), *, one: bool = False):
    """Run a SELECT and return dict rows (or one row / None)."""
    cur = get_db().cursor(dictionary=True)
    try:
        cur.execute(sql, params)
        rows = cur.fetchall()
    finally:
        cur.close()
    if one:
        return rows[0] if rows else None
    return rows


def execute(sql: str, params: tuple | list = ()) -> tuple[int, int]:
    """Run one write statement in autocommit mode. Returns (lastrowid, rowcount)."""
    cur = get_db().cursor()
    try:
        cur.execute(sql, params)
        return cur.lastrowid, cur.rowcount
    finally:
        cur.close()


@contextmanager
def transaction() -> Iterator[MySQLCursorDict]:
    """Run several statements atomically: commit on success, roll back on error."""
    conn = get_db()
    conn.start_transaction()
    cur = conn.cursor(dictionary=True)
    try:
        yield cur
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        cur.close()
