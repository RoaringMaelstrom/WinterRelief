"""JSON errors: every failure is `{"error": ..., "fields"?: {...}}`."""

from flask import Flask, jsonify
from mysql.connector import errors as dberrors
from werkzeug.exceptions import HTTPException

# MariaDB 4025 / MySQL 3819: a CHECK constraint failed.
CHECK_VIOLATION = {4025, 3819}
# SIGNAL SQLSTATE '45000' from one of our triggers (schema rule broken).
TRIGGER_SIGNAL = 1644
# Can't connect / lost connection / server gone away.
CONNECTION_ERRORS = {2002, 2003, 2006, 2013, 2055}


class ApiError(Exception):
    def __init__(self, status: int, message: str, fields: dict[str, str] | None = None):
        super().__init__(message)
        self.status = status
        self.message = message
        self.fields = fields or {}


def _body(message: str, fields: dict[str, str] | None = None):
    body: dict = {"error": message}
    if fields:
        body["fields"] = fields
    return body


def init_app(app: Flask) -> None:
    @app.errorhandler(ApiError)
    def handle_api_error(err: ApiError):
        return jsonify(_body(err.message, err.fields)), err.status

    @app.errorhandler(HTTPException)
    def handle_http(err: HTTPException):
        return jsonify(_body(err.description or err.name)), err.code

    @app.errorhandler(dberrors.IntegrityError)
    def handle_integrity(err: dberrors.IntegrityError):
        # Routes catch the integrity errors they expect; this is the safety net.
        app.logger.warning("Integrity error: %s", err)
        return jsonify(_body("That conflicts with existing data.")), 409

    @app.errorhandler(dberrors.PoolError)
    @app.errorhandler(dberrors.InterfaceError)
    @app.errorhandler(dberrors.DatabaseError)
    def handle_db_error(err: dberrors.Error):
        if getattr(err, "errno", None) == TRIGGER_SIGNAL:
            app.logger.warning("Trigger rule: %s", err)
            return jsonify(_body(getattr(err, "msg", None) or "That isn't allowed.")), 409
        if getattr(err, "errno", None) in CHECK_VIOLATION:
            app.logger.warning("Check constraint failed: %s", err)
            return jsonify(_body("That breaks one of the data rules.")), 400
        if isinstance(err, (dberrors.PoolError, dberrors.InterfaceError)) or (
            getattr(err, "errno", None) in CONNECTION_ERRORS
        ):
            app.logger.error("Database unavailable: %s", err)
            return jsonify(_body("The database is unavailable. Is MySQL running?")), 503
        app.logger.exception("Database error")
        return jsonify(_body("Something went wrong in the database.")), 500
