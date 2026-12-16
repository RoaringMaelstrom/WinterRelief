"""Request-body validation that collects every field error before failing."""

import re
from datetime import date
from decimal import Decimal, InvalidOperation
from typing import Any

from flask import request

from .errors import ApiError

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
# Bangladeshi mobile: 01[3-9]XXXXXXXX, optionally with a +88 / 88 prefix.
BD_PHONE_RE = re.compile(r"^(?:\+?88)?(01[3-9]\d{8})$")


def json_body() -> dict[str, Any]:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ApiError(400, "Send a JSON object.")
    return body


class Validator:
    """Read and check fields from a dict; call `done()` to raise if any failed."""

    def __init__(self, data: dict[str, Any]):
        self.data = data
        self.errors: dict[str, str] = {}

    def fail(self, field: str, message: str) -> None:
        self.errors.setdefault(field, message)

    def done(self, message: str = "Please fix the highlighted fields.") -> None:
        if self.errors:
            raise ApiError(400, message, self.errors)

    def text(self, field: str, label: str, *, min_len: int = 1, max_len: int = 255,
             required: bool = True) -> str | None:
        value = self.data.get(field)
        if value is None or (isinstance(value, str) and not value.strip()):
            if required:
                self.fail(field, f"{label} is required.")
            return None
        if not isinstance(value, str):
            self.fail(field, f"{label} must be text.")
            return None
        value = " ".join(value.split())  # trim and collapse inner whitespace
        if len(value) < min_len:
            self.fail(field, f"{label} must be at least {min_len} characters.")
        elif len(value) > max_len:
            self.fail(field, f"{label} must be {max_len} characters or fewer.")
        return value

    def multiline(self, field: str, label: str, *, max_len: int, required: bool = True) -> str | None:
        value = self.data.get(field)
        if not isinstance(value, str) or not value.strip():
            if required:
                self.fail(field, f"{label} is required.")
            return None
        value = value.strip()
        if len(value) > max_len:
            self.fail(field, f"{label} must be {max_len} characters or fewer.")
        return value

    def email(self, field: str = "email") -> str | None:
        value = self.text(field, "Email", max_len=255)
        if value is not None and not EMAIL_RE.match(value):
            self.fail(field, "Enter a valid email address.")
        return value.lower() if value else value

    def phone(self, field: str = "phone") -> str | None:
        raw = self.data.get(field)
        if not isinstance(raw, str) or not raw.strip():
            self.fail(field, "Mobile number is required.")
            return None
        match = BD_PHONE_RE.match(re.sub(r"[\s-]", "", raw))
        if not match:
            self.fail(field, "Enter a Bangladeshi mobile number, e.g. 01712345678.")
            return None
        return match.group(1)  # stored as 01XXXXXXXXX

    def password(self, field: str = "password") -> str | None:
        value = self.data.get(field)
        if not isinstance(value, str) or len(value) < 8:
            self.fail(field, "Use at least 8 characters.")
            return None
        if len(value) > 128:
            self.fail(field, "Use 128 characters or fewer.")
            return None
        return value

    def integer(self, field: str, label: str, *, minimum: int | None = None,
                maximum: int | None = None) -> int | None:
        value = self.data.get(field)
        if isinstance(value, bool) or value is None or value == "":
            self.fail(field, f"{label} is required.")
            return None
        try:
            number = int(str(value))
        except ValueError:
            self.fail(field, f"{label} must be a whole number.")
            return None
        if minimum is not None and number < minimum:
            self.fail(field, f"{label} must be at least {minimum}.")
        elif maximum is not None and number > maximum:
            self.fail(field, f"{label} must be at most {maximum}.")
        return number

    def decimal(self, field: str, label: str, *, places: int, minimum_exclusive: Decimal,
                maximum: Decimal) -> Decimal | None:
        value = self.data.get(field)
        if isinstance(value, bool) or value is None or value == "":
            self.fail(field, f"{label} is required.")
            return None
        number = parse_decimal(value)
        if number is None:
            self.fail(field, f"{label} must be a number.")
            return None
        if number.as_tuple().exponent < -places:  # type: ignore[operator]
            self.fail(field, f"{label} can have at most {places} decimal place(s).")
        elif number <= minimum_exclusive:
            self.fail(field, f"{label} must be more than {minimum_exclusive}.")
        elif number > maximum:
            self.fail(field, f"{label} must be at most {maximum}.")
        return number

    def iso_date(self, field: str, label: str) -> date | None:
        value = self.data.get(field)
        if not isinstance(value, str) or not value:
            self.fail(field, f"{label} is required.")
            return None
        try:
            return date.fromisoformat(value)
        except ValueError:
            self.fail(field, f"{label} must be a date (YYYY-MM-DD).")
            return None

    def boolean(self, field: str) -> bool:
        return self.data.get(field) is True

    def choice(self, field: str, label: str, options: tuple[str, ...] | list[str]) -> str | None:
        value = self.data.get(field)
        if value not in options:
            self.fail(field, f"Choose a valid {label.lower()}.")
            return None
        return value


def parse_decimal(value: Any) -> Decimal | None:
    if isinstance(value, bool):
        return None
    try:
        number = Decimal(str(value).strip())
    except (InvalidOperation, ValueError):
        return None
    return number if number.is_finite() else None
