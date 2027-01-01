"""Admin, Settings: a change works at once, without a deploy, is on record, and can be taken back."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.models.audit import AuditAction, AuditLog
from app.models.broadcast import Broadcast
from app.models.navigation import SiteSetting
from app.services import broadcast_service, settings_service
from tests.conftest import login, make_listing, make_user
from tests.test_admin_person import _chat


@pytest.fixture
async def admin(client, db):
    user = await make_user(db, role="admin", email="boss@juniv.edu")
    await login(client, user)
    return user


async def _set(client, key, value):
    return await client.put(f"/admin/settings/{key}", json={"value": value})


async def _value(client, key):
    return next(s["value"] for s in (await client.get("/admin/settings")).json()["settings"] if s["key"] == key)


async def test_only_an_admin(client, db):
    for role, status in (("user", 403), ("moderator", 403), ("admin", 200)):
        await login(client, await make_user(db, role=role))
        assert (await client.get("/admin/settings")).status_code == status
        assert (await _set(client, "featured_days", 9)).status_code == status


async def test_changed_on_record_and_taken_back(client, db, admin):
    assert await _value(client, "featured_days") == 7
    page = (await _set(client, "featured_days", 14)).json()
    [change] = page["history"]
    assert (change["key"], change["before"], change["after"], change["by"]) == ("featured_days", 7, 14, admin.email)
    await _set(client, "featured_days", 14)  # the same again is no change
    page = (await _set(client, change["key"], change["before"])).json()
    assert [(c["before"], c["after"]) for c in page["history"]] == [(14, 7), (7, 14)]
    assert len((await db.scalars(select(AuditLog).where(AuditLog.action == AuditAction.SETTING_CHANGED))).all()) == 2


@pytest.mark.parametrize(
    ("key", "value"),
    [("featured_days", 0), ("featured_days", 61), ("featured_days", True), ("featured_days", "9"), ("announce_shops", 1), ("nothing", 1)],
)
async def test_what_makes_no_sense_is_refused(client, db, admin, key, value):
    res = await _set(client, key, value)
    assert (res.status_code, res.json()["code"]) == (422, "setting_out_of_range")
    assert (await client.get("/admin/settings")).json()["history"] == []


async def test_a_stored_value_that_no_longer_fits_is_the_default(client, db, admin):
    db.add(SiteSetting(key=settings_service.KEY, value={"featured_days": 900, "gone": 1}))
    await db.flush()
    assert await _value(client, "featured_days") == 7


async def test_the_browser_hears_the_limits(client, db, admin):
    await _set(client, "listing_photos", 10)
    assert (await client.get("/navigation")).json()["limits"] == {"listing_photos": 10, "featured_days": 7, "broadcasts_a_day": 3}


async def test_new_shops_wait_as_long_as_it_says_or_say_nothing(client, db, admin):
    await _set(client, "shop_wait_minutes", 90)
    await _set(client, "day_begins", 5)
    await _set(client, "day_ends", 24)
    assert (await client.post("/shops", json={"shop_name": "One"})).status_code == 201
    [waiting] = (await db.scalars(select(Broadcast))).all()
    now = datetime.now(UTC)
    # Between midnight and five it waits for the morning.
    assert waiting.send_at - now > timedelta(minutes=89)
    await _set(client, "announce_shops", False)
    assert (await client.post("/shops", json={"shop_name": "Two"})).status_code == 201
    assert len((await db.scalars(select(Broadcast))).all()) == 1


async def test_how_many_notifications_a_day(client, db, admin):
    await _set(client, "broadcasts_a_day", 5)
    assert await broadcast_service.left_today(db) == 5


async def test_when_a_buyer_has_waited_too_long(client, db, admin):
    await _chat(db, await make_listing(db, await make_user(db)), await make_user(db), ("buyer", 5))
    waiting = (await client.get("/admin/now")).json()["waiting"]["unanswered"]
    assert waiting["count"] == 0
    await _set(client, "answer_hours", 4)
    assert (await client.get("/admin/now")).json()["waiting"]["unanswered"]["count"] == 1
