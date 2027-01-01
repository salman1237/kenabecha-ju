"""Removing says why, and a removal by mistake is taken back. What the owner deleted stays deleted."""

from datetime import UTC, datetime

import pytest
from sqlalchemy import select

from app.models.audit import AuditAction, AuditLog
from app.models.listing import ListingStatus
from app.models.notification import Notification
from app.models.shop import Shop
from tests.conftest import login, make_listing, make_user


@pytest.fixture
async def moderator(client, db):
    user = await make_user(db, role="moderator")
    await login(client, user)
    return user


async def _shop(db, owner, name="Batighar") -> Shop:
    shop = Shop(owner_id=owner.id, shop_name=name, slug=name.lower())
    db.add(shop)
    await db.flush()
    return shop


async def _thing(db, kind: str, owner):
    return await (make_listing(db, owner, title="Lamp") if kind == "listings" else _shop(db, owner))


async def _told(db, user) -> list[tuple[str, str]]:
    found = await db.execute(select(Notification).where(Notification.user_id == user.id).order_by(Notification.created_at))
    return [(n.type.value, n.body) for n in found.scalars()]


async def _record(db, thing) -> list[AuditLog]:
    return list((await db.execute(select(AuditLog).where(AuditLog.target_id == thing.id))).scalars().all())


async def _row(client, kind: str, thing) -> dict:
    rows = (await client.get(f"/admin/{kind}", params={"limit": 100})).json()["items"]
    return next(row for row in rows if row["id"] == str(thing.id))


@pytest.mark.parametrize("kind", ["listings", "shops"])
async def test_removed_with_a_reason_and_taken_back(client, db, moderator, kind):
    owner = await make_user(db)
    thing = await _thing(db, kind, owner)
    res = await client.post(f"/admin/{kind}/{thing.id}/remove", json={"reason": "counterfeit", "note": "The brand is not real."})
    assert res.status_code == 200, res.text
    assert res.json()["can_restore"] is True
    [entry] = await _record(db, thing)
    assert (entry.detail["removal_reason"], entry.detail["note"]) == ("counterfeit", "The brand is not real.")
    [(ntype, body)] = await _told(db, owner)
    assert ntype == ("listing_removed" if kind == "listings" else "shop_removed")
    assert "counterfeit" in body and "The brand is not real." in body
    assert (await _row(client, kind, thing))["can_restore"] is True

    res = await client.post(f"/admin/{kind}/{thing.id}/restore")
    assert res.status_code == 200, res.text
    await db.refresh(thing)
    assert thing.is_active and thing.deleted_at is None
    assert (await _row(client, kind, thing))["can_restore"] is False
    assert {e.action for e in await _record(db, thing)} == (
        {AuditAction.LISTING_REMOVED, AuditAction.LISTING_RESTORED}
        if kind == "listings"
        else {AuditAction.SHOP_REMOVED, AuditAction.SHOP_RESTORED}
    )
    assert (await _told(db, owner))[-1][0] == "restored"
    # Once more changes nothing, and nobody is told twice.
    assert (await client.post(f"/admin/{kind}/{thing.id}/restore")).status_code == 400
    assert len(await _told(db, owner)) == 2


@pytest.mark.parametrize("was", [ListingStatus.sold, ListingStatus.paused, ListingStatus.out_of_stock])
async def test_a_listing_comes_back_as_it_was(client, db, moderator, was):
    listing = await make_listing(db, await make_user(db), status=was)
    await client.post(f"/admin/listings/{listing.id}/remove", json={"reason": "spam"})
    await client.post(f"/admin/listings/{listing.id}/restore")
    await db.refresh(listing)
    assert listing.status == was


@pytest.mark.parametrize("kind", ["listings", "shops"])
async def test_what_the_owner_deleted_stays_deleted(client, db, kind):
    owner, staff = await make_user(db), await make_user(db, role="moderator")
    thing = await _thing(db, kind, owner)
    # Also after staff had removed it once and given it back.
    await login(client, staff)
    await client.post(f"/admin/{kind}/{thing.id}/remove", json={"reason": "spam"})
    await client.post(f"/admin/{kind}/{thing.id}/restore")
    await login(client, owner)
    assert (await client.delete(f"/{kind}/{thing.id}")).status_code == 204
    await login(client, staff)
    assert (await _row(client, kind, thing))["can_restore"] is False
    res = await client.post(f"/admin/{kind}/{thing.id}/restore")
    assert (res.status_code, res.json()["code"]) == (400, "not_removed_by_staff")


async def test_not_for_somebody_who_deleted_their_account(client, db, moderator):
    owner = await make_user(db)
    listing = await make_listing(db, owner)
    await client.post(f"/admin/listings/{listing.id}/remove", json={"reason": "spam"})
    owner.deleted_at = datetime.now(UTC)
    await db.flush()
    assert (await client.post(f"/admin/listings/{listing.id}/restore")).json()["code"] == "person_gone"


async def test_many_at_once_carry_the_same_reason(client, db, moderator):
    owner = await make_user(db)
    things = [await make_listing(db, owner, title=f"Lamp {n}") for n in range(2)]
    res = await client.post("/admin/listings/remove-many", json={"ids": [str(x.id) for x in things], "reason": "spam", "note": "Twice"})
    assert len(res.json()["succeeded"]) == 2
    for thing in things:
        assert (await _record(db, thing))[0].detail["removal_reason"] == "spam"


async def test_the_old_ways_still_work(client, db, moderator):
    """Without a reason, as before: the page of an open tab asks like that after a deploy."""
    owner = await make_user(db)
    one, two = await make_listing(db, owner), await make_listing(db, owner)
    assert (await client.delete(f"/admin/listings/{one.id}")).status_code == 200
    assert (await client.post("/admin/listings/bulk-remove", json={"ids": [str(two.id)]})).status_code == 200
    for thing in (one, two):
        assert (await client.post(f"/admin/listings/{thing.id}/restore")).status_code == 200


async def test_a_reason_is_needed_and_staff_only(client, db):
    listing = await make_listing(db, await make_user(db))
    await login(client, await make_user(db))
    for what in ("remove", "restore"):
        assert (await client.post(f"/admin/listings/{listing.id}/{what}", json={"reason": "spam"})).status_code == 403
    await login(client, await make_user(db, role="moderator"))
    for body in ({}, {"reason": "because"}, {"reason": "spam", "note": "x" * 501}):
        assert (await client.post(f"/admin/listings/{listing.id}/remove", json=body)).status_code == 422
