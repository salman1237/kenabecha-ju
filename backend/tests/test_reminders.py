"""Groups for notifications, and what the site reminds people of by itself: once, by day, and only when switched on."""

from datetime import UTC, datetime, timedelta

import pytest
from fastapi import BackgroundTasks
from sqlalchemy import select

from app.models.device_token import DeviceToken
from app.models.listing import ListingStatus
from app.models.notification import Notification
from app.models.token import RefreshToken
from app.services import push_service, reminder_service, settings_service
from tests.conftest import login, make_listing, make_user
from tests.test_admin_person import _chat


@pytest.fixture
async def admin(client, db):
    user = await make_user(db, role="admin", email="boss@juniv.edu")
    await login(client, user)
    return user


async def _old(db, user, days: float):
    user.created_at = datetime.now(UTC) - timedelta(days=days)
    await db.flush()
    return user


async def _switch(db, admin, **values):
    # At any hour of the real day, so that a test at night does not fail.
    for key, value in {"day_begins": 5, "day_ends": 24, **values}.items():
        await settings_service.change(db, key, value, actor=admin)


@pytest.fixture
def daytime(monkeypatch):
    monkeypatch.setattr(reminder_service.announce_service, "in_daytime", lambda at, *_hours: at)


async def _told(db, user) -> list[Notification]:
    return list((await db.scalars(select(Notification).where(Notification.user_id == user.id))).all())


async def test_who_belongs_to_each_group(client, db, admin):
    no_details, ready, seller, away, fresh = [await make_user(db) for _ in range(5)]
    no_details.hall_id = None
    for user in (no_details, ready, seller, away):
        await _old(db, user, 90)
    for user in (no_details, ready, seller, admin):
        db.add(RefreshToken(user_id=user.id, token_hash=user.email, expires_at=datetime.now(UTC)))
    await make_listing(db, seller)
    await make_listing(db, ready, status=ListingStatus.removed)
    await db.flush()
    groups = {}
    for audience in ("no_details", "nothing_listed", "sellers", "away"):
        res = await client.get("/admin/broadcasts/reach", params={"audience": audience})
        assert res.status_code == 200, res.text
        groups[audience] = res.json()["people"]
    # `ready` had something on sale once. With nothing listed ever: the admin, the one who is away, and the new one.
    assert groups == {"no_details": 1, "nothing_listed": 3, "sellers": 1, "away": 1}


async def test_off_until_somebody_switches_it_on(db, admin, daytime):
    user = await _old(db, await make_user(db), 5)
    user.batch = None
    await db.flush()
    assert await reminder_service.remind(db, BackgroundTasks()) == 0
    await _switch(db, admin, remind_details=True)
    assert await reminder_service.remind(db, BackgroundTasks()) == 1


async def test_details_once_and_neither_too_early_nor_too_late(db, admin, daytime):
    people = {days: await _old(db, await make_user(db), days) for days in (2, 4, 29, 31)}
    for user in people.values():
        user.batch = None
    finished = await _old(db, await make_user(db), 4)
    await db.flush()
    await _switch(db, admin, remind_details=True)
    for _ in range(2):
        await reminder_service.remind(db, BackgroundTasks())
    assert {days: len(await _told(db, user)) for days, user in people.items()} == {2: 0, 4: 1, 29: 1, 31: 0}
    assert await _told(db, finished) == []
    [notice] = await _told(db, people[4])
    assert notice.link_url == "/complete-profile" and notice.title_bn


async def test_a_buyer_who_waits(db, admin, daytime):
    seller, buyer = await make_user(db), await make_user(db)
    waits = await _chat(db, await make_listing(db, seller, title="Lamp"), buyer, ("buyer", 30))
    await _chat(db, await make_listing(db, seller), buyer, ("buyer", 30), ("seller", 29))
    await _chat(db, await make_listing(db, seller), buyer, ("buyer", 1))
    await _switch(db, admin, remind_answer=True)
    for _ in range(2):
        await reminder_service.remind(db, BackgroundTasks())
    [notice] = await _told(db, seller)
    assert notice.link_url == f"/inbox/{waits.id}"
    assert "Lamp" in notice.body and "secret words" not in notice.body
    assert await _told(db, buyer) == []


async def test_nobody_is_woken_up(db, admin, monkeypatch):
    user = await _old(db, await make_user(db), 5)
    user.batch = None
    await db.flush()
    await _switch(db, admin, remind_details=True)
    monkeypatch.setattr(reminder_service.announce_service, "in_daytime", lambda at, *_hours: at + timedelta(hours=3))
    assert await reminder_service.remind(db, BackgroundTasks()) == 0


async def test_phones_in_their_language_and_only_if_they_want_news(db, admin, daytime, monkeypatch):
    sent = []

    async def push(tokens, title, body, link_url):
        sent.append((sorted(tokens), title))

    monkeypatch.setattr(push_service, "send_push_to_tokens", push)
    user = await _old(db, await make_user(db), 5)
    user.batch = None
    for token, language, news in (("en", "en", True), ("bn", "bn", True), ("quiet", "bn", False)):
        db.add(DeviceToken(user_id=user.id, fcm_token=token, language=language, news=news))
    await db.flush()
    await _switch(db, admin, remind_details=True)
    tasks = BackgroundTasks()
    await reminder_service.remind(db, tasks)
    await tasks()
    assert sorted(sent) == [(["bn"], "বিক্রির আগে আর একটি ধাপ"), (["en"], "One step before you can sell")]
