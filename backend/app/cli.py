"""Flask CLI commands:

    python -m flask --app app init-db [--seed]   create the database and load the SQL files
    python -m flask --app app create-admin       add an admin account (the way to make the first one)
"""

import re
from pathlib import Path

import click
from flask import Flask, current_app
from mysql.connector import errors as dberrors
from werkzeug.security import generate_password_hash

from .db import raw_connection

DATABASE_DIR = Path(__file__).resolve().parents[1] / "db"
SQL_FILES = ("schema.sql", "views.sql", "triggers.sql")
DELIMITER_DIRECTIVE = re.compile(r"[ \t]*DELIMITER[ \t]+(\S+)[ \t]*(?:\r?\n|$)", re.IGNORECASE)


def split_sql(script: str) -> list[str]:
    """Split a .sql file into statements the way the mysql client does.

    Understands `-- comments`, 'single-quoted strings' (with '' escapes) and the
    `DELIMITER //` directive that trigger definitions need."""
    statements: list[str] = []
    buffer: list[str] = []
    delimiter = ";"
    in_string = False
    has_content = False  # the current statement has something other than whitespace
    i = 0

    def flush() -> None:
        nonlocal has_content
        statement = "".join(buffer).strip()
        buffer.clear()
        has_content = False
        if statement:
            statements.append(statement)

    while i < len(script):
        ch = script[i]
        if in_string:
            buffer.append(ch)
            if ch == "'":
                if script[i + 1 : i + 2] == "'":  # '' is an escaped quote
                    buffer.append("'")
                    i += 1
                else:
                    in_string = False
            i += 1
            continue

        if not has_content:  # between statements
            directive = DELIMITER_DIRECTIVE.match(script, i)
            if directive:
                delimiter = directive.group(1)
                i = directive.end()
                continue

        if ch == "'":
            in_string = True
            has_content = True
            buffer.append(ch)
        elif script.startswith("--", i):
            end = script.find("\n", i)
            i = len(script) if end == -1 else end  # keep the newline
            continue
        elif script.startswith(delimiter, i):
            flush()
            i += len(delimiter)
            continue
        else:
            buffer.append(ch)
            has_content = has_content or not ch.isspace()
        i += 1
    flush()
    return statements


def load_database(app: Flask, *, seed: bool) -> None:
    name = app.config["DB_NAME"]
    if not re.fullmatch(r"[A-Za-z0-9_]+", name):
        raise click.ClickException(f"Unsafe database name: {name!r}")
    conn = raw_connection(app, with_database=False)
    try:
        cur = conn.cursor()
        cur.execute(
            f"CREATE DATABASE IF NOT EXISTS `{name}` "
            "CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci"
        )
        cur.execute(f"USE `{name}`")
        files = list(SQL_FILES) + (["seed.sql"] if seed else [])
        for filename in files:
            for statement in split_sql((DATABASE_DIR / filename).read_text(encoding="utf-8")):
                cur.execute(statement)
        conn.commit()
        cur.close()
    finally:
        conn.close()


def init_app(app: Flask) -> None:
    @app.cli.command("init-db")
    @click.option("--seed", is_flag=True, help="Also load db/seed.sql (demo data).")
    @click.option("--yes", is_flag=True, help="Don't ask for confirmation.")
    def init_db(seed: bool, yes: bool) -> None:
        """Drop and recreate every table (ALL DATA IS LOST), then load views and triggers."""
        name = current_app.config["DB_NAME"]
        if not yes:
            click.confirm(f"This deletes all data in '{name}'. Continue?", abort=True)
        load_database(current_app, seed=seed)
        click.echo(f"Database '{name}' is ready" + (" with demo data." if seed else "."))

    @app.cli.command("create-admin")
    @click.option("--name", prompt=True)
    @click.option("--email", prompt=True)
    @click.option("--phone", prompt="Mobile number (01XXXXXXXXX)")
    @click.password_option()
    def create_admin(name: str, email: str, phone: str, password: str) -> None:
        """Create an admin account (the only way to make the very first one)."""
        if len(password) < 8:
            raise click.ClickException("Use at least 8 characters.")
        conn = raw_connection(current_app)
        try:
            cur = conn.cursor()
            cur.execute(
                "INSERT INTO users (name, email, phone, password_hash, role) "
                "VALUES (%s, %s, %s, %s, 'admin')",
                (name.strip(), email.strip().lower(), phone.strip(), generate_password_hash(password)),
            )
            cur.close()
        except dberrors.IntegrityError:
            raise click.ClickException("An account with this email already exists.")
        finally:
            conn.close()
        click.echo(f"Admin account created for {email}.")
