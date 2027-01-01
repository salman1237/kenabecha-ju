"""The site marks what looks wrong, and only marks it. Staff look, say it is fine, and it stays quiet until a change."""

import pytest
from sqlalchemy import select

from app.models.audit import AuditAction, AuditLog
from app.models.listing import ListingImage, ListingStatus
from app.services import settings_service
from tests.conftest import login, make_listing, make_user
from tests.test_admin_now import _category


@pytest.fixture
async def moderator(client, db):
    user = await make_user(db, role="moderator")
    await login(client, user)
    return user


async def _good(db, seller, title, **more):
    """With a category and a photo: nothing to mark."""
    listing = await make_listing(db, seller, title=title, **more)
    db.add(ListingImage(listing_id=listing.id, image_url="/media/x.webp"))
    await db.flush()
    return listing


async def _watch(db, words: str) -> None:
    await settings_service.change(db, "watched_words", words, actor=await make_user(db, role="admin"))


async def _rows(client, **params) -> dict[str, list[str]]:
    res = await client.get("/admin/listings", params={"limit": 100, **params})
    assert res.status_code == 200, res.text
    return {row["title"]: row["marks"] for row in res.json()["items"]}


async def test_every_mark(client, db, moderator):
    seller = await make_user(db)
    has = {"category_id": (await _category(db)).id}
    await _watch(db, "Replica\n\n  100% off \nনকল")
    await _good(db, seller, "Lamp", **has)
    await _good(db, seller, "A replica watch", **has)
    await _good(db, seller, "ঘড়ি, নকল নয়", **has)
    await _good(db, seller, "1000 off", **has)
    await _good(db, seller, "Fan", **has)
    await _good(db, seller, "fan ", **has)
    await _good(db, seller, "No category")
    await make_listing(db, seller, title="No photo", **has)
    await make_listing(db, seller, title="Sold", status=ListingStatus.sold)
    assert await _rows(client) == {
        "Lamp": [], "A replica watch": ["watched"], "ঘড়ি, নকল নয়": ["watched"], "1000 off": [], "Fan": ["double"],
        "fan ": ["double"], "No category": ["no_category"], "No photo": ["no_photo"], "Sold": [],
    }
    for mark, titles in {"watched": {"A replica watch", "ঘড়ি, নকল নয়"}, "double": {"Fan", "fan "}, "no_category": {"No category"}, "no_photo": {"No photo"}}.items():
        assert set(await _rows(client, mark=mark)) == titles


async def test_without_words_nothing_is_watched(client, db, moderator):
    await make_listing(db, await make_user(db))
    assert await _rows(client, mark="watched") == {}


async def test_fine_until_it_changes(client, db, moderator):
    seller = await make_user(db)
    listing = await _good(db, seller, "Odd thing")
    for _ in range(2):
        res = await client.post(f"/admin/listings/{listing.id}/checked")
        assert (res.status_code, res.json()["marks"]) == (200, [])
    assert await _rows(client, mark="no_category") == {}
    # A view is not a change.
    await login(client, await make_user(db))
    await client.get(f"/listings/{listing.id}")
    await login(client, seller)
    assert (await client.patch(f"/listings/{listing.id}", json={"title": "Odd thing, new"})).status_code == 200
    await login(client, moderator)
    assert await _rows(client, mark="no_category") == {"Odd thing, new": ["no_category"]}


async def test_on_record_once_and_staff_only(client, db, moderator):
    listing = await make_listing(db, await make_user(db))
    for _ in range(2):
        await client.post(f"/admin/listings/{listing.id}/checked")
    entries = (await db.scalars(select(AuditLog).where(AuditLog.target_id == listing.id))).all()
    assert [e.action for e in entries] == [AuditAction.LISTING_CHECKED]
    await login(client, await make_user(db))
    assert (await client.post(f"/admin/listings/{listing.id}/checked")).status_code == 403


async def test_buyers_never_see_a_mark(client, db):
    listing = await make_listing(db, await make_user(db))
    await db.refresh(listing)  # with its seller, as every request reads it
    assert (await client.get(f"/listings/{listing.id}")).json()["marks"] == []
