from flask import Flask

from . import (
    admin_users,
    auth_routes,
    donations,
    location_requests,
    locations,
    me,
    meta,
    pledges,
    reports,
    review,
    stats,
    upgrade_requests,
    volunteer,
)


def register_blueprints(app: Flask) -> None:
    for module in (
        auth_routes,
        meta,
        me,
        stats,
        locations,
        location_requests,
        pledges,
        donations,
        upgrade_requests,
        volunteer,
        review,
        admin_users,
        reports,
    ):
        app.register_blueprint(module.bp)
