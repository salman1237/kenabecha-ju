"""A person deletes their own account: they are gone, and the other side of their deals stays whole."""

import uuid

import pytest
from sqlalchemy import func, select

from app.models.conversation import Conversation, Message
from app.models.device_token import DeviceToken
from app.models.follow import ShopFollow
from app.models.listing import Listing, ListingImage, ListingStatus
from app.models.newsletter import NewsletterSubscriber
from app.models.notification import Notification, NotificationType
from app.models.post import PostStatus, ShopPost
from app.models.rating import Rating, RatingTargetType
from app.models.report import Report
from app.models.saved import SavedListing
from app.models.shop import Shop
from app.models.shop_collaborator import ShopCollaborator, ShopCollaboratorStatus
from app.models.token import RefreshToken
from app.models.user import User
from app.services import account_service, media_service
from tests.conftest import TEST_PASSWORD, login, make_listing, make_user

URL = "/auth/me/delete"
GONE = account_service.DELETED_NAME


@pytest.fixture
def mails(monkeypatch) -> list[tuple[str, str]]:
    sent: list[tuple[str, str]] = []

    def remember(to: str, subject: str, body: str) -> None:
        sent.append((to, subject))

    monkeypatch.setattr("app.services.account_service.send_email", remember)
    monkeypatch.setattr("app.services.notification_service.send_email", remember)
    return sent


async def make_shop(db, owner: User, name: str = "Corner Shop") -> Shop:
    shop = Shop(owner_id=owner.id, shop_name=name, slug=f"shop-{uuid.uuid4().hex[:8]}", description="Room 12, my hall")
    db.add(shop)
    await db.flush()
    return shop


async def join(db, shop: Shop, member: User, status=ShopCollaboratorStatus.accepted) -> None:
    db.add(ShopCollaborator(shop_id=shop.id, user_id=member.id, invited_by=shop.owner_id, status=status))
    await db.flush()


async def make_chat(db, listing: Listing, buyer: User, seller: User) -> Conversation:
    chat = Conversation(listing_id=listing.id, buyer_id=buyer.id, seller_id=seller.id, shop_id=listing.shop_id)
    db.add(chat)
    await db.flush()
    db.add(Message(conversation_id=chat.id, sender_id=seller.id, receiver_id=buyer.id, content="Come to the gate"))
    await db.flush()
    return chat


async def delete_me(client, user: User, password: str = TEST_PASSWORD):
    await login(client, user)
    return await client.post(URL, json={"password": password})


async def count(db, table, *where) -> int:
    return (await db.execute(select(func.count()).select_from(table).where(*where))).scalar_one()


async def test_nothing_in_the_row_tells_who_it_was(client, db, mails):
    user = await make_user(db)
    user.bio, user.whatsapp_number, user.google_id = "Batch 50", "01711111111", "google-1"
    before = {user.email, user.full_name, user.phone, user.student_id, user.registration_no, user.bio, user.google_id}
    old_email = user.email

    assert (await delete_me(client, user)).status_code == 204

    db.expunge_all()
    row = await db.get(User, user.id)
    values = {getattr(row, column.key) for column in User.__table__.columns if column.key not in ("id", "created_at")}
    assert not values & before
    assert row.hall_id is None and row.department_id is None and row.hashed_password is None
    assert row.is_deleted and not row.is_active and row.full_name == GONE
    assert mails == [(old_email, "Your KenaBecha JU account is deleted")]


async def test_every_session_ends(client, db):
    user = await make_user(db)
    tokens = (await client.post("/auth/login", json={"email": user.email, "password": TEST_PASSWORD})).json()
    email = user.email
    res = await client.post(URL, json={"password": TEST_PASSWORD})
    assert "access_token" not in client.cookies and "refresh_token" not in client.cookies
    assert res.status_code == 204

    bearer = {"Authorization": f"Bearer {tokens['access_token']}"}
    assert (await client.get("/auth/me", headers=bearer)).status_code == 401
    assert (await client.post("/auth/refresh", json={"refresh_token": tokens["refresh_token"]})).status_code == 401
    assert (await client.post("/auth/login", json={"email": email, "password": TEST_PASSWORD})).status_code == 401
    assert await count(db, RefreshToken, RefreshToken.user_id == user.id) == 0


async def test_the_password_is_needed(client, db):
    user = await make_user(db)
    res = await delete_me(client, user, "not-the-password")
    assert (res.status_code, res.json()["code"]) == (400, "wrong_password")
    assert (await client.get("/auth/me")).status_code == 200


async def test_the_password_cannot_be_guessed(client, db):
    user = await make_user(db)
    await login(client, user)
    codes = [(await client.post(URL, json={"password": f"guess-{n}"})).status_code for n in range(6)]
    assert codes == [400] * 5 + [429]


async def test_who_only_used_google_sets_a_password_first(client, db):
    user = await make_user(db)
    await login(client, user)
    assert (await client.get("/auth/me")).json()["has_password"] is True
    user.hashed_password = None
    await db.flush()
    assert (await client.get("/auth/me")).json()["has_password"] is False
    res = await client.post(URL, json={"password": ""})
    assert (res.status_code, res.json()["code"]) == (400, "no_password_yet")


async def test_a_visitor_deletes_nothing(client):
    assert (await client.post(URL, json={"password": "x"})).status_code == 401


async def test_the_same_student_can_sign_up_again(client, db):
    user = await make_user(db)
    again = {
        "email": user.email, "password": TEST_PASSWORD, "full_name": "Back Again", "phone": "01711111111",
        "student_id": user.student_id, "registration_no": user.registration_no,
        "hall_id": str(user.hall_id), "department_id": str(user.department_id), "session": "2020-21",
    }  # fmt: skip
    assert (await client.post("/auth/signup", json=again)).status_code == 409
    assert (await delete_me(client, user)).status_code == 204
    assert (await client.post("/auth/signup", json=again)).status_code == 201


async def test_items_shops_and_posts_come_down(client, db, monkeypatch):
    removed: list[str | None] = []
    monkeypatch.setattr(media_service, "delete_media", removed.append)
    user, helper = await make_user(db), await make_user(db)
    user.avatar_url = "/media/avatars/me.webp"
    shop = await make_shop(db, user)
    shop.logo_url, shop.cover_url = "/media/shops/logo.webp", "/media/shops/cover.webp"
    await join(db, shop, helper)
    own = await make_listing(db, user)
    sold = await make_listing(db, user, status=ListingStatus.sold)
    in_shop = await make_listing(db, helper, shop_id=shop.id)
    db.add(ListingImage(listing_id=own.id, image_url="/media/listings/lamp.webp"))
    post = ShopPost(
        shop_id=shop.id, title="Eid sale", description_html="<p>Hi</p>", slug=uuid.uuid4().hex, status=PostStatus.published
    )
    db.add(post)
    await db.flush()

    assert (await delete_me(client, user)).status_code == 204

    for listing in (own, sold, in_shop):
        assert (await client.get(f"/listings/{listing.id}")).status_code == 404
    assert (await client.get(f"/shops/{shop.slug}")).status_code == 404
    assert (await client.get(f"/posts/{post.slug}")).status_code == 404
    assert (await client.get(f"/users/{user.id}")).status_code == 404
    shown = (await client.get("/listings", params={"limit": 100})).json()["items"]
    assert not {str(own.id), str(sold.id), str(in_shop.id)} & {item["id"] for item in shown}

    assert {
        "/media/avatars/me.webp", "/media/shops/logo.webp", "/media/shops/cover.webp", "/media/listings/lamp.webp"
    } == {url for url in removed if url}  # fmt: skip
    db.expunge_all()
    row = await db.get(Listing, own.id)
    assert row.title == "Test listing" and not row.description and row.pickup_address is None
    assert (await db.get(Shop, shop.id)).description is None


async def test_what_was_put_up_for_another_shop_stays_with_that_shop(client, db):
    owner, helper = await make_user(db), await make_user(db)
    shop = await make_shop(db, owner)
    await join(db, shop, helper)
    listing = await make_listing(db, helper, shop_id=shop.id)

    assert (await delete_me(client, helper)).status_code == 204
    db.expunge_all()

    res = await client.get(f"/listings/{listing.id}")
    assert res.status_code == 200 and res.json()["seller"]["id"] == str(owner.id)
    assert str(listing.id) in {i["id"] for i in (await client.get("/listings", params={"limit": 100})).json()["items"]}
    assert await count(db, ShopCollaborator, ShopCollaborator.shop_id == shop.id) == 0


async def test_an_old_chat_stays_readable_without_the_name(client, db, mails):
    seller, buyer = await make_user(db), await make_user(db)
    listing = await make_listing(db, seller)
    chat = await make_chat(db, listing, buyer, seller)
    name = seller.full_name
    for title in (f"New message from {name}", f"New photo from {name}"):
        db.add(
            Notification(
                user_id=buyer.id, type=NotificationType.new_message, title=title, related_conversation_id=chat.id
            )
        )
    await db.flush()
    assert (await delete_me(client, seller)).status_code == 204

    await login(client, buyer)
    db.expunge_all()
    (shown,) = (await client.get("/conversations")).json()
    other = shown["counterparty"]
    assert (other["full_name"], other["is_deleted"]) == (GONE, True)
    assert other["phone"] is None and other["whatsapp_number"] is None and other["avatar_url"] is None
    messages = (await client.get(f"/conversations/{chat.id}/messages")).json()
    assert [m["content"] for m in messages] == ["Come to the gate"]
    titles = {n["title"] for n in (await client.get("/notifications")).json()["items"]}
    assert titles == {f"New message from {GONE}", f"New photo from {GONE}"}

    res = await client.post(f"/conversations/{chat.id}/messages", json={"content": "Are you there?"})
    assert (res.status_code, res.json()["code"]) == (400, "person_gone")
    assert not [to for to, _ in mails if to.endswith(".invalid")]


async def test_a_shop_cannot_write_to_a_buyer_who_left(client, db):
    owner, helper, buyer = await make_user(db), await make_user(db), await make_user(db)
    shop = await make_shop(db, owner)
    await join(db, shop, helper)
    chat = await make_chat(db, await make_listing(db, owner, shop_id=shop.id), buyer, owner)
    assert (await delete_me(client, buyer)).status_code == 204
    await login(client, helper)
    db.expunge_all()
    res = await client.post(f"/conversations/{chat.id}/messages", json={"content": "Still interested?"})
    assert (res.status_code, res.json()["code"]) == (400, "person_gone")


async def test_a_rating_counts_on_without_the_name(client, db):
    owner, buyer = await make_user(db), await make_user(db)
    shop = await make_shop(db, owner)
    listing = await make_listing(db, owner, shop_id=shop.id, status=ListingStatus.sold)
    db.add(
        Rating(
            listing_id=listing.id, rater_id=buyer.id, target_type=RatingTargetType.shop, target_shop_id=shop.id,
            stars=5, review_text="Good lamp",
        )  # fmt: skip
    )
    await db.flush()
    assert (await delete_me(client, buyer)).status_code == 204
    db.expunge_all()
    (review,) = (await client.get(f"/shops/{shop.slug}/reviews")).json()
    assert (review["stars"], review["review_text"]) == (5, "Good lamp")
    assert (review["rater"]["full_name"], review["rater"]["is_deleted"]) == (GONE, True)


async def test_private_lists_are_removed(client, db):
    user, other = await make_user(db), await make_user(db)
    shop, listing = await make_shop(db, other), await make_listing(db, other)
    db.add_all(
        [
            SavedListing(user_id=user.id, listing_id=listing.id),
            ShopFollow(user_id=user.id, shop_id=shop.id),
            DeviceToken(user_id=user.id, fcm_token=uuid.uuid4().hex, platform="android"),
            Notification(user_id=user.id, type=NotificationType.new_message, title="Hi"),
            NewsletterSubscriber(email=user.email.upper()),
        ]
    )
    await db.flush()
    email = user.email
    assert (await delete_me(client, user)).status_code == 204
    for table in (SavedListing, ShopFollow, DeviceToken, Notification):
        assert await count(db, table, table.user_id == user.id) == 0, table.__tablename__
    assert await count(db, NewsletterSubscriber, func.lower(NewsletterSubscriber.email) == email) == 0


async def test_the_last_admin_cannot_leave(client, db):
    admins = (await db.execute(select(User).where(User.role == "admin"))).scalars().all()
    for admin in admins:
        admin.is_active = False
    boss = await make_user(db, role="admin")
    res = await delete_me(client, boss)
    assert (res.status_code, res.json()["code"]) == (400, "last_admin")

    await make_user(db, role="admin")
    assert (await client.post(URL, json={"password": TEST_PASSWORD})).status_code == 204


async def test_staff_do_not_see_or_revive_an_empty_account(client, db):
    user, admin = await make_user(db), await make_user(db, role="admin")
    assert (await delete_me(client, user)).status_code == 204
    await login(client, admin)
    listed = (await client.get("/admin/users", params={"q": GONE})).json()["items"]
    assert listed == []
    res = await client.patch(f"/admin/users/{user.id}/active", params={"is_active": True})
    assert (res.status_code, res.json()["code"]) == (404, "user_not_found")


async def test_a_warning_to_somebody_who_left_is_still_recorded(client, db, mails):
    reporter, user, admin = await make_user(db), await make_user(db), await make_user(db, role="admin")
    await login(client, reporter)
    body = {"target_type": "user", "target_id": str(user.id), "reason_code": "harassment"}
    assert (await client.post("/reports", json=body)).status_code == 201
    report_id = (await db.execute(select(Report.id).where(Report.target_user_id == user.id))).scalar_one()
    assert (await delete_me(client, user)).status_code == 204
    await login(client, admin)
    mails.clear()
    res = await client.post(f"/admin/reports/{report_id}/resolve", json={"action": "warn"})
    assert res.status_code == 200, res.text
    assert await count(db, Notification, Notification.user_id == user.id) == 0
    assert mails == []
