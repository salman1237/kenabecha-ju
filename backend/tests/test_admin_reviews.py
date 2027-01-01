"""A review that staff take out is gone everywhere: from the lists, from every average, and from every count."""

import pytest
from sqlalchemy import select

from app.models.audit import AuditAction, AuditLog
from app.models.listing import ListingStatus
from app.models.notification import Notification
from app.models.rating import Rating, RatingTargetType
from app.models.shop import Shop
from tests.conftest import login, make_listing, make_user
from tests.test_admin_person import _chat


@pytest.fixture
async def world(client, db):
    """One seller with a shop, a good and a bad review of each, and a moderator who is logged in."""
    seller, buyer, other = [await make_user(db) for _ in range(3)]
    shop = Shop(owner_id=seller.id, shop_name="Batighar", slug="batighar")
    db.add(shop)
    await db.flush()
    lamp = await make_listing(db, seller, title="Desk lamp", status=ListingStatus.sold)
    pens = await make_listing(db, seller, title="Gel pens", shop_id=shop.id)
    about = {"person": (lamp, {"target_type": RatingTargetType.user, "target_user_id": seller.id}), "shop": (pens, {"target_type": RatingTargetType.shop, "target_shop_id": shop.id})}
    reviews = {}
    for key, (listing, target) in about.items():
        for rater, stars, words in ((buyer, 5, "Very good"), (other, 1, "A rude lie")):
            row = Rating(listing_id=listing.id, rater_id=rater.id, stars=stars, review_text=f"{words} about the {key}", **target)
            db.add(row)
            reviews[key, stars] = row
    await db.flush()
    await login(client, await make_user(db, role="moderator"))
    return {"seller": seller, "buyer": buyer, "other": other, "shop": shop, "lamp": lamp, "pens": pens, "reviews": reviews}


async def _list(client, **params) -> list[dict]:
    res = await client.get("/admin/reviews", params=params)
    assert res.status_code == 200, res.text
    return res.json()["items"]


async def _hide(client, review, **body):
    return await client.post(f"/admin/reviews/{review.id}/hide", json={"reason": "harassment", **body})


async def test_staff_only(client, db, world):
    review = world["reviews"]["person", 1]
    await login(client, world["seller"])
    assert (await client.get("/admin/reviews")).status_code == 403
    assert (await _hide(client, review)).status_code == 403
    assert (await client.post(f"/admin/reviews/{review.id}/show")).status_code == 403


async def test_found_by_words_people_stars_and_state(client, db, world):
    assert len(await _list(client)) == 4
    assert {r["review_text"] for r in await _list(client, stars=1)} == {"A rude lie about the person", "A rude lie about the shop"}
    assert [r["about"] for r in await _list(client, q="rude batighar")] == ["Batighar"]
    assert {r["listing_title"] for r in await _list(client, q=world["buyer"].full_name)} == {"Desk lamp", "Gel pens"}
    assert [r["stars"] for r in await _list(client, sort="stars", up=True)] == [1, 1, 5, 5]
    await _hide(client, world["reviews"]["shop", 1])
    assert [r["about"] for r in await _list(client, hidden=True)] == ["Batighar"]
    assert len(await _list(client, hidden=False)) == 3


async def test_gone_everywhere_and_back(client, db, world):
    seller, shop = world["seller"], world["shop"]

    async def seen() -> dict:
        profile = (await client.get(f"/users/{seller.id}")).json()
        page = (await client.get(f"/shops/{shop.slug}")).json()
        stats = (await client.get(f"/shops/{shop.slug}/stats")).json()
        reviews = (await client.get(f"/listings/{world['pens'].id}/seller-reviews")).json()
        return {
            "profile": (profile["average_rating"], profile["rating_count"], len(profile["recent_ratings"])),
            "shop": (page["average_rating"], page["rating_count"]),
            "stats": (stats["average_rating"], stats["review_count"]),
            "seller reviews": (reviews["average_rating"], reviews["rating_count"], reviews["breakdown"]["1"], len(reviews["reviews"])),
            "site": "rude" in (await client.get("/public/reviews")).text,
        }

    before = await seen()
    assert before["profile"] == (3.0, 2, 2)
    for key in ("person", "shop"):
        assert (await _hide(client, world["reviews"][key, 1])).status_code == 200
    after = await seen()
    assert after == {"profile": (5.0, 1, 1), "shop": (5.0, 1), "stats": (5.0, 1), "seller reviews": (5.0, 1, 0, 1), "site": False}
    for key in ("person", "shop"):
        assert (await client.post(f"/admin/reviews/{world['reviews'][key, 1].id}/show")).status_code == 200
    assert await seen() == before


async def test_the_writer_is_told_why_and_it_is_on_record(client, db, world):
    review, writer = world["reviews"]["person", 1], world["other"]
    await _hide(client, review, note="Stay polite.")
    await _hide(client, review)  # a second click changes nothing
    await client.post(f"/admin/reviews/{review.id}/show")
    told = (await db.execute(select(Notification).where(Notification.user_id == writer.id))).scalars().all()
    assert sorted(n.type.value for n in told) == ["restored", "warning"]
    bad = next(n for n in told if n.type.value == "warning")
    assert "harassment" in bad.body and "Stay polite." in bad.body
    record = (await db.execute(select(AuditLog).where(AuditLog.target_id == review.id))).scalars().all()
    assert {e.action for e in record} == {AuditAction.REVIEW_HIDDEN, AuditAction.REVIEW_SHOWN}
    assert len(record) == 2


async def test_who_was_taken_out_cannot_write_another_one(client, db, world):
    await _chat(db, world["lamp"], world["other"], ("buyer", 1))
    await _hide(client, world["reviews"]["person", 1])
    await login(client, world["other"])
    res = await client.post(f"/listings/{world['lamp'].id}/ratings", json={"stars": 1, "review_text": "Again"})
    assert res.json()["code"] == "already_rated"
