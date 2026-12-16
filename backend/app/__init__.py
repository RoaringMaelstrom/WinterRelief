"""WinterRelief JSON API (Flask)."""

import os
from datetime import timedelta

from dotenv import load_dotenv
from flask import Flask

from . import auth, cli, db, errors
from .json_provider import ApiJSONProvider
from .routes import register_blueprints


def create_app(test_config: dict | None = None) -> Flask:
    load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

    app = Flask(__name__)
    app.json = ApiJSONProvider(app)
    app.config.from_mapping(
        SECRET_KEY=os.environ.get("SECRET_KEY", "dev-only-change-me"),
        DB_HOST=os.environ.get("DB_HOST", "127.0.0.1"),
        DB_PORT=int(os.environ.get("DB_PORT", "3306")),
        DB_USER=os.environ.get("DB_USER", "root"),
        DB_PASSWORD=os.environ.get("DB_PASSWORD", ""),
        DB_NAME=os.environ.get("DB_NAME", "winterrelief"),
        DB_POOL_SIZE=int(os.environ.get("DB_POOL_SIZE", "5")),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        PERMANENT_SESSION_LIFETIME=timedelta(days=14),
    )
    if test_config:
        app.config.update(test_config)

    db.init_app(app)
    errors.init_app(app)
    auth.init_app(app)
    cli.init_app(app)
    register_blueprints(app)
    return app
