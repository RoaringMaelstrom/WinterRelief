from datetime import date, datetime
from decimal import Decimal

from flask.json.provider import DefaultJSONProvider


def _default(o):
    # datetime is a subclass of date, so check it first.
    if isinstance(o, datetime):
        # Naive local server time, e.g. "2026-12-11T23:23:59".
        return o.isoformat(timespec="seconds")
    if isinstance(o, date):
        return o.isoformat()
    if isinstance(o, Decimal):
        # Money and hours are sent as numbers, not strings.
        return int(o) if o == o.to_integral_value() else float(o)
    return DefaultJSONProvider.default(o)


class ApiJSONProvider(DefaultJSONProvider):
    """Dates as ISO strings and DECIMAL as numbers (Flask's default sends
    dates as RFC 822 strings and Decimal as strings)."""

    default = staticmethod(_default)
    sort_keys = False
