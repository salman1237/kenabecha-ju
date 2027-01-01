"""The live part of the Overview: who is online, what today brought, and what needs a look."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest

from app.models.category import Category
from app.models.listing import ListingStatus, ListingView
from app.models.post import PostStatus, ShopPost
from app.models.report import Report, ReportReason, ReportTargetType
from app.models.shop import Shop
from app.models.visit import Visit
from app.services import admin_now_service, visit_service
from app.websocket import manager as module
from app.websocket.manager import ONLINE_KEY, ConnectionManager
from tests.conftest import login, make_listing, make_user
from tests.test_admin_person import _chat


@pytest.fixture
async def admin(client, db):
    user = await make_user(db, role="admin", email="boss@juniv.edu")
    await login(client, user)
    return user


async def _now(client) -> dict:
    res = await client.get("/admin/now")
    assert res.status_code == 200, res.text
    return res.json()


async def _listed(client, path: str, **params) -> set[str]:
    res = await client.get(path, params={"limit": 100, **params})
    assert res.status_code == 200, res.text
    return {row.get("title") or row.get("shop_name") for row in res.json()["items"]}


async def _shop(db, owner, name: str, **more) -> Shop:
    shop = Shop(owner_id=owner.id, shop_name=name, slug=uuid.uuid4().hex, **more)
    db.add(shop)
    await db.flush()
    return shop


async def _category(db) -> Category:
    category = Category(name="Zz Lamps", slug="zz-lamps", sort_order=900)
    db.add(category)
    await db.flush()
    return category


async def test_only_an_admin_sees_it(client, db):
    for role, status in (("user", 403), ("moderator", 403), ("admin", 200)):
        await login(client, await make_user(db, role=role))
        assert (await client.get("/admin/now")).status_code == status


# --- who is online -----------------------------------------------------------


class FakeRedis:
    """Two people, one of them through a process that crashed an hour ago."""

    def __init__(self, here, gone):
        self.until = {ONLINE_KEY.format(here): 9e12, ONLINE_KEY.format(gone): 1.0}

    async def scan_iter(self, match, count=None):
        assert match == ONLINE_KEY.format("*")
        for key in self.until:
            yield key

    async def zcount(self, key, low, high):
        return int(self.until[key] >= low)


async def test_everybody_who_is_online_in_any_process():
    manager, own, here, gone = ConnectionManager(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    manager._connections[own] = {object()}
    assert await manager.online_ids() == {own}, "without Redis only this process is known"
    manager._redis = FakeRedis(here, gone)
    manager._subscribed.set()
    assert await manager.online_ids() == {own, here}


async def test_the_page_names_who_is_online(client, db, admin, monkeypatch):
    nusrat, gone = await make_user(db), await make_user(db)
    gone.deleted_at = datetime.now(UTC)
    await db.flush()

    async def online():
        return {nusrat.id, gone.id}

    monkeypatch.setattr(module.manager, "online_ids", online)
    now = await _now(client)
    assert now["online_count"] == 1
    assert [p["full_name"] for p in now["online"]] == [nusrat.full_name]
    assert "email" not in now["online"][0]


# --- what today brought ------------------------------------------------------


async def test_today_begins_at_midnight_on_campus_and_is_compared_with_the_same_hours(client, db, admin, monkeypatch):
    """10:00 in Dhaka is 4:00 in UTC. Yesterday counts until 10:00 as well: a whole day would always win."""
    ten = datetime(2027, 3, 2, 4, 0, tzinfo=UTC)
    monkeypatch.setattr(admin_now_service, "_utc_now", lambda: ten)
    seller = await make_user(db)
    seller.created_at = admin.created_at = ten - timedelta(days=90)
    for hours in (1, 9.9, 10.1, 24.1, 33.9, 34.1):  # today, today, last night, yesterday, yesterday, the day before
        await make_listing(db, seller, title=f"{hours}", created_at=ten - timedelta(hours=hours))
    today = (await _now(client))["today"]
    assert today["listings"] == {"now": 2, "before": 2}
    assert today["signups"] == {"now": 0, "before": 0}


async def test_every_number_of_today_counts(client, db, admin):
    seller, buyer = await make_user(db), await make_user(db)
    lamp = await make_listing(db, seller)
    await _shop(db, seller, "Batighar")
    await _chat(db, lamp, buyer, ("buyer", 0), ("seller", 0))
    await _chat(db, await make_listing(db, seller), buyer)  # nobody wrote in it
    other = await make_listing(db, seller, status=ListingStatus.active, created_at=datetime.now(UTC) - timedelta(days=5))
    for viewer, listing in (("a", lamp), ("b", lamp), ("a", other)):
        db.add(ListingView(listing_id=listing.id, viewer_key=viewer, window_start=datetime.now(UTC)))
    db.add(Visit(day=visit_service.today(), viewer_key="a"))
    await db.flush()
    today = {key: value["now"] for key, value in (await _now(client))["today"].items()}
    assert today == {"signups": 3, "listings": 2, "shops": 1, "chats": 1, "messages": 2, "views": 3, "visitors": 1, "lookers": 2}


# --- what needs a look -------------------------------------------------------


async def test_what_waits_and_the_lists_behind_it_agree(client, db, admin):
    seller, other = await make_user(db), await make_user(db)
    old = datetime.now(UTC) - timedelta(days=3)
    has = {"category_id": (await _category(db)).id}
    full = await _shop(db, seller, "Full", created_at=old)
    await _shop(db, seller, "Empty", created_at=old)
    await _shop(db, seller, "Opened today")
    await _shop(db, seller, "Removed", created_at=old, is_active=False, deleted_at=old)

    await make_listing(db, seller, title="Desk lamp", **has)
    await make_listing(db, seller, title=" desk LAMP", **has)
    await make_listing(db, seller, title="Desk lamp", shop_id=full.id, **has)  # also in the shop: on purpose
    await make_listing(db, other, title="Desk lamp", **has)  # somebody else's
    await make_listing(db, other, title="Fan", **has)
    await make_listing(db, other, title="Fan", status=ListingStatus.sold, **has)  # sold, then listed again
    await make_listing(db, other, title="Odd one")
    await make_listing(db, other, title="Odd and gone", status=ListingStatus.removed)

    lamp = await make_listing(db, seller, title="Asked about", **has)
    await _chat(db, lamp, other, ("buyer", 30))
    db.add(Report(reporter_id=other.id, target_type=ReportTargetType.listing, target_listing_id=lamp.id, reason_code=ReportReason.spam, created_at=old))
    db.add(ShopPost(shop_id=full.id, title="News", slug="news", description_html="<p>x</p>", status=PostStatus.pending))
    await db.flush()

    waiting = (await _now(client))["waiting"]
    assert {key: part["count"] for key, part in waiting.items()} == {
        "reports": 1, "posts": 1, "unanswered": 1, "no_category": 1, "doubles": 2, "watched": 0, "no_photo": 7, "empty_shops": 1, "broken": 0,
    }
    assert datetime.fromisoformat(waiting["reports"]["since"]) == old
    assert waiting["doubles"]["since"] is None
    assert await _listed(client, "/admin/listings", doubles=True) == {"Desk lamp", " desk LAMP"}
    assert await _listed(client, "/admin/listings", uncategorized=True, status="active") == {"Odd one"}
    assert await _listed(client, "/admin/shops", empty=True) == {"Empty"}


async def test_nothing_waits(client, db, admin):
    waiting = (await _now(client))["waiting"]
    assert all(part == {"count": 0, "since": None} for part in waiting.values())


# --- the newest --------------------------------------------------------------


async def test_the_newest_things_of_every_kind_in_one_line(client, db, admin):
    now = datetime.now(UTC)
    seller = await make_user(db)
    seller.full_name = "Nusrat Jahan"
    seller.created_at, admin.created_at = now - timedelta(minutes=5), now - timedelta(days=9)
    shop = await _shop(db, seller, "Batighar", created_at=now - timedelta(minutes=4))
    lamp = await make_listing(db, seller, title="Lamp", created_at=now - timedelta(minutes=3))
    await make_listing(db, seller, title="Taken down", status=ListingStatus.removed)
    await _chat(db, lamp, admin, ("buyer", 0))
    db.add(Report(reporter_id=admin.id, target_type=ReportTargetType.shop, target_shop_id=shop.id, reason_code=ReportReason.spam, created_at=now - timedelta(minutes=2)))
    await db.flush()
    res = await client.get("/admin/now")
    latest = res.json()["latest"]
    assert [(e["kind"], e["label"]) for e in latest[:4]] == [
        ("report", "Batighar"), ("listing", "Lamp"), ("shop", "Batighar"), ("signup", "Nusrat Jahan"),
    ]
    assert latest[2]["slug"] == shop.slug
    assert latest[1]["by"] == "Nusrat Jahan"
    assert latest[0]["by"] is None, "who reported is for the page of reports"
    assert "secret words" not in res.text
