"""Shared checks for pledges and donations: which aid type, and which location."""

from decimal import Decimal

from .db import query
from .validation import Validator

# DECIMAL(12,2)
MAX_AMOUNT = Decimal("9999999999.99")


def aid_type_row(aid_type_id) -> dict | None:
    if isinstance(aid_type_id, bool) or not isinstance(aid_type_id, int):
        return None
    return query(
        "SELECT aid_type_id, name, unit FROM aid_types WHERE aid_type_id = %s", (aid_type_id,), one=True
    )


def check_location_target(
    v: Validator, location_id, aid_type: dict | None, *, location_field: str = "location_id"
) -> int | None:
    """Validate the optional `location_id` of a pledge or donation.

    The location must be listed and must need this aid type, because a
    contribution only counts toward a need when it names both."""
    if location_id in (None, ""):
        return None
    if isinstance(location_id, bool) or not isinstance(location_id, int):
        v.fail(location_field, "Choose a listed area.")
        return None
    location = query(
        "SELECT location_id, area FROM locations WHERE location_id = %s", (location_id,), one=True
    )
    if location is None:
        v.fail(location_field, "Choose a listed area.")
        return None
    if aid_type is None:
        v.fail(location_field, "Choose what you are giving to name an area.")
        return None
    needs = query(
        "SELECT 1 FROM location_needs WHERE location_id = %s AND aid_type_id = %s",
        (location_id, aid_type["aid_type_id"]),
        one=True,
    )
    if needs is None:
        v.fail(location_field, f"{location['area']} doesn't need {aid_type['name'].lower()}.")
        return None
    return location_id
