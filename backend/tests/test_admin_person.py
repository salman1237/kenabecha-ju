"""The page of one person in the admin panel: everything staff would otherwise collect from six lists."""

from datetime import UTC, datetime, timedelta

import pytest

from app.models.audit import AuditAction
from app.models.conversation import Conversation, Message
from app.models.listing import ListingStatus
from app.models.rating import Rating, RatingTargetType
from app.models.report import Report, ReportReason, ReportTargetType
from app.models.shop import Shop
from app.models.token import RefreshToken
from app.services import audit_service
from tests.conftest import login, make_listing, make_user


@pytest.fixture
async def admin(client, db):
    user = await make_user(db, role="admin", email="boss@juniv.edu")
    await login(client, user)
    return user


async def _person(client, user) -> dict:
    res = await client.get(f"/admin/users/{user.id}")
    assert res.status_code == 200, res.text
    return res.json()


async def _shop(db, owner, name="Batighar") -> Shop:
    shop = Shop(owner_id=owner.id, shop_name=name, slug=name.lower())
    db.add(shop)
    await db.flush()
    return shop


async def _chat(db, listing, buyer, *said: tuple[str, float]) -> Conversation:
    """`said`: who wrote ("buyer" or "seller"), and how many hours ago."""
    chat = Conversation(listing_id=listing.id, buyer_id=buyer.id, seller_id=listing.seller_id)
    db.add(chat)
    await db.flush()
    for who, hours in said:
        sides = (buyer.id, listing.seller_id)
        sender, receiver = sides if who == "buyer" else sides[::-1]
        at = datetime.now(UTC) - timedelta(hours=hours)
        db.add(Message(conversation_id=chat.id, sender_id=sender, receiver_id=receiver, content="secret words", created_at=at))
    await db.flush()
    return chat


async def test_only_an_admin_opens_it(client, db):
    someone = await make_user(db)
    for role, status in (("user", 403), ("moderator", 403), ("admin", 200)):
        await login(client, await make_user(db, role=role))
        assert (await client.get(f"/admin/users/{someone.id}")).status_code == status


async def test_nobody_there(client, db, admin):
    gone = await make_user(db)
    gone.deleted_at = datetime.now(UTC)
    await db.flush()
    for user_id in (gone.id, "00000000-0000-0000-0000-000000000000"):
        res = await client.get(f"/admin/users/{user_id}")
        assert res.status_code == 404
        assert res.json()["code"] == "user_not_found"


async def test_an_empty_person(client, db, admin):
    user = await make_user(db)
    user.hall_id = user.batch = None
    user.phone = ""
    await db.flush()
    person = await _person(client, user)
    assert person["missing"] == ["phone", "hall", "batch"]
    assert person["last_seen_at"] is None
    assert person["online"] is False
    assert person["average_rating"] is None
    assert not any(person["counts"].values())
    assert [person[key] for key in ("listings", "shops", "reports_about", "reports_made", "ratings", "record")] == [[]] * 6


async def test_last_here_is_the_last_time_any_login_was_used(client, db, admin):
    user = await make_user(db)
    now = datetime.now(UTC)
    for days, revoked in ((9, now), (2, now), (5, None)):
        db.add(
            RefreshToken(
                user_id=user.id, token_hash=f"t{days}", issued_at=now - timedelta(days=days), expires_at=now, revoked_at=revoked
            )
        )
    await db.flush()
    person = await _person(client, user)
    assert datetime.fromisoformat(person["last_seen_at"]) == now - timedelta(days=2)


async def test_what_they_sell(client, db, admin):
    user, other = await make_user(db), await make_user(db)
    shop = await _shop(db, user)
    await make_listing(db, user, title="Lamp")
    await make_listing(db, user, title="Bicycle", status=ListingStatus.sold)
    # A teammate put it there. It is the owner's shop all the same.
    await make_listing(db, other, title="Pens", shop_id=shop.id)
    await make_listing(db, other, title="Not theirs")
    person = await _person(client, user)
    assert {row["title"] for row in person["listings"]} == {"Lamp", "Bicycle", "Pens"}
    behind = await client.get("/admin/listings", params={"person_id": str(user.id)})
    assert {row["title"] for row in behind.json()["items"]} == {"Lamp", "Bicycle", "Pens"}, "the list behind it agrees"
    assert [(s["shop_name"], s["listing_count"]) for s in person["shops"]] == [("Batighar", 1)]
    counts = person["counts"]
    assert (counts["listings"], counts["active_listings"], counts["sold_listings"], counts["shops"]) == (3, 2, 1, 1)


async def test_chats_are_counted_and_never_shown(client, db, admin):
    user, buyer = await make_user(db), await make_user(db)
    lamp, bag, sold = [await make_listing(db, user, title=t) for t in ("Lamp", "Bag", "Sold")]
    sold.status = ListingStatus.sold
    await _chat(db, lamp, buyer, ("seller", 60), ("buyer", 30))  # waits
    await _chat(db, bag, buyer, ("buyer", 50), ("seller", 40))  # answered
    await _chat(db, sold, buyer, ("buyer", 50))  # nothing to answer any more
    await _chat(db, await make_listing(db, buyer), user, ("buyer", 1))  # user is the buyer, and it is too new to wait
    await _chat(db, await make_listing(db, buyer), user)  # opened, never written in
    res = await client.get(f"/admin/users/{user.id}")
    counts = res.json()["counts"]
    assert (counts["chats_as_seller"], counts["chats_as_buyer"], counts["unanswered"], counts["messages_sent"]) == (3, 1, 1, 3)
    assert "secret words" not in res.text


async def test_reports_reviews_and_what_staff_did(client, db, admin):
    user, other = await make_user(db), await make_user(db)
    shop = await _shop(db, user)
    lamp = await make_listing(db, user, title="Lamp")
    theirs = await make_listing(db, other, title="Theirs")
    kinds = ReportTargetType
    for kind, target in ((kinds.listing, {"target_listing_id": lamp.id}), (kinds.shop, {"target_shop_id": shop.id}), (kinds.user, {"target_user_id": user.id})):
        db.add(Report(reporter_id=other.id, target_type=kind, reason_code=ReportReason.spam, **target))
    db.add(Report(reporter_id=user.id, target_type=kinds.listing, target_listing_id=theirs.id, reason_code=ReportReason.other))
    db.add(Rating(listing_id=lamp.id, rater_id=other.id, target_type=RatingTargetType.user, target_user_id=user.id, stars=4))
    db.add(Rating(listing_id=theirs.id, rater_id=other.id, target_type=RatingTargetType.shop, target_shop_id=shop.id, stars=1))
    for target in (user.id, lamp.id, shop.id, theirs.id):
        audit_service.record(db, actor=admin, action=AuditAction.LISTING_REMOVED, target_id=target, target_label=str(target))
    await db.flush()

    person = await _person(client, user)
    assert {r["target_type"] for r in person["reports_about"]} == {"listing", "shop", "user"}
    assert [r["target_label"] for r in person["reports_made"]] == ["Theirs"]
    assert sorted(r["stars"] for r in person["ratings"]) == [1, 4]
    assert (person["average_rating"], person["rating_count"]) == (2.5, 2)
    assert {e["target_label"] for e in person["record"]} == {str(user.id), str(lamp.id), str(shop.id)}
    assert (person["counts"]["reports_about"], person["counts"]["reports_made"]) == (3, 1)
