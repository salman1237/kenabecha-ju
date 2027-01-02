"""Visitors of the website: everybody once a day, without the team and without machines, and nobody can be read out."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.models.listing import ListingView
from app.models.visit import Visit
from app.services import visit_service
from tests.conftest import login, make_listing, make_user

PHONE = "Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36"
LAPTOP = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36"


async def _come(client, agent: str | None = PHONE) -> None:
    res = await client.post("/visits", headers={"user-agent": agent or ""})
    assert res.status_code == 204, res.text


async def _rows(db) -> list[Visit]:
    return list((await db.execute(select(Visit))).scalars().all())


async def test_everybody_counts_once_a_day(client, db):
    for agent in (PHONE, PHONE, LAPTOP):
        await _come(client, agent)
    assert len(await _rows(db)) == 2
    await login(client, await make_user(db))
    for agent in (PHONE, LAPTOP):  # the same person on two devices
        await _come(client, agent)
    assert sorted(row.viewer_key[0] for row in await _rows(db)) == ["a", "a", "u"]


async def test_neither_the_team_nor_machines(client, db):
    for agent in ("Googlebot/2.1", "facebookexternalhit/1.1", "Mozilla/5.0 HeadlessChrome/143", "curl/8.5", None):
        await _come(client, agent)
    for role in ("moderator", "admin"):
        await login(client, await make_user(db, role=role))
        await _come(client)
    assert await _rows(db) == []


async def test_nobody_can_be_read_out(client, db):
    user = await make_user(db)
    await login(client, user)
    await _come(client)
    [row] = await _rows(db)
    assert str(user.id) not in row.viewer_key and user.id.hex not in row.viewer_key
    assert set(Visit.__table__.columns.keys()) == {"day", "viewer_key", "created_at"}


async def test_a_login_that_ran_out_is_asked_to_renew(client, db):
    """Otherwise one person would be a visitor and a user on the same day."""
    client.cookies.set("access_token", "over")
    assert (await client.post("/visits", headers={"user-agent": PHONE})).status_code == 401
    assert await _rows(db) == []


def test_the_day_is_the_one_on_campus():
    assert str(visit_service.today(datetime(2027, 3, 1, 17, 59, tzinfo=UTC))) == "2027-03-01"
    assert str(visit_service.today(datetime(2027, 3, 1, 18, 0, tzinfo=UTC))) == "2027-03-02"


async def test_only_an_admin_sees_the_numbers(client, db):
    for role, status in (("user", 403), ("moderator", 403), ("admin", 200)):
        await login(client, await make_user(db, role=role))
        assert (await client.get("/admin/visitors")).status_code == status


async def test_somebody_who_came_often_is_one_person(client, db):
    admin, seller = await make_user(db, role="admin"), await make_user(db)
    await login(client, admin)
    today = visit_service.today()
    for key, ago in (("a", 0), ("a", 1), ("a", 6), ("b", 6), ("b", 7), ("c", 29), ("d", 30), ("d", 90)):
        db.add(Visit(day=today - timedelta(days=ago), viewer_key=key))
    lamps = [await make_listing(db, seller) for _ in range(2)]
    now = datetime.now(UTC)
    for lamp, key, ago in ((0, "a", 0), (1, "a", 0), (0, "b", 40)):
        at = now - timedelta(days=ago)
        db.add(ListingView(listing_id=lamps[lamp].id, viewer_key=key, window_start=at, created_at=at))
    await db.flush()

    found = (await client.get("/admin/visitors", params={"days": 7})).json()
    assert found["since"] == str(today - timedelta(days=90))
    assert found["site"] == {"today": 1, "week": 2, "month": 3, "all": 4}
    assert found["listings"] == {"today": 1, "week": 1, "month": 1, "all": 2}
    assert [day["site"] for day in found["series"]] == [2, 0, 0, 0, 0, 1, 1]
    assert [day["listings"] for day in found["series"]] == [0, 0, 0, 0, 0, 0, 1]
    assert found["series"][-1]["date"] == str(today)


async def test_before_anybody_was_counted(client, db):
    await login(client, await make_user(db, role="admin"))
    found = (await client.get("/admin/visitors")).json()
    assert found["since"] is None
    assert found["site"] == found["people"] == {"today": 0, "week": 0, "month": 0, "all": 0}
    assert found["people_since"] is None
    assert len(found["series"]) == 30


async def test_everybody_since_the_first_day_each_one_once(client, db):
    """On the website, opened a listing, signed up: whoever did all three is one person."""
    day = timedelta(days=1)
    now = datetime.now(UTC)
    admin, seller = await make_user(db, role="admin"), await make_user(db)
    admin.created_at, seller.created_at = now - 200 * day, now - 100 * day
    lamp = await make_listing(db, seller)
    await _come(client, PHONE)  # somebody without a login, who opened the lamp as well
    await client.get(f"/listings/{lamp.id}", headers={"user-agent": PHONE})
    await login(client, seller)
    await _come(client, LAPTOP)
    for viewer, ago in ((f"u:{seller.id}", 20), (f"u:{admin.id}", 0), ("a:before", 8), ("a:before", 40), ("a:long ago", 50)):
        at = now - ago * day
        db.add(ListingView(listing_id=lamp.id, viewer_key=viewer, window_start=at, created_at=at))
    await db.flush()

    await login(client, admin)
    found = (await client.get("/admin/visitors", params={"days": 30})).json()
    assert found["people"] == {"today": 2, "week": 2, "month": 3, "all": 4}
    assert found["people_since"] == str(visit_service.today(now - 100 * day))
    daily = [point["people"] for point in found["series"]]
    assert (daily[-1], daily[-9], daily[-21], sum(daily)) == (2, 1, 1, 4)


async def test_the_website_itself_opens_no_listing(client, db):
    lamp = await make_listing(db, await make_user(db))
    await db.refresh(lamp)
    for agent in ("node", "Mozilla/5.0 (compatible; Googlebot/2.1)", "facebookexternalhit/1.1"):
        assert (await client.get(f"/listings/{lamp.id}", headers={"user-agent": agent})).json()["view_count"] == 0
    for views, agent in enumerate((PHONE, "Dart/3.9 (dart:io)"), 1):  # a browser, and the phone app
        assert (await client.get(f"/listings/{lamp.id}", headers={"user-agent": agent})).json()["view_count"] == views

    # From before, as the migration marks them.
    db.add(ListingView(listing_id=lamp.id, viewer_key="s:old", window_start=datetime(2026, 12, 1, tzinfo=UTC)))
    await db.flush()
    await login(client, await make_user(db, role="admin"))
    found = (await client.get("/admin/visitors")).json()
    assert found["listings"]["all"] == 2 and found["series"][-1]["listings"] == 2
