"""An admin writes to many people at once: into the bell, and to phones, also those where nobody is logged in."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.models.audit import AuditLog
from app.models.broadcast import Broadcast, BroadcastAudience
from app.models.device_token import DeviceToken
from app.models.listing import ListingStatus
from app.models.notification import Notification
from app.services import broadcast_service, push_service
from tests.broadcasts import WORDS, add_phone, add_shop, admin, google, message, token_of  # noqa: F401 - two are fixtures
from tests.conftest import login, make_listing, make_user

PHONE = "/notifications/phone"


async def _row(db, name: str) -> DeviceToken | None:
    return await db.scalar(
        select(DeviceToken).where(DeviceToken.fcm_token == token_of(name)).execution_options(populate_existing=True)
    )


# --- phones -------------------------------------------------------------------


async def test_a_phone_without_a_login_is_known(client, db):
    res = await client.put(PHONE, json={"fcm_token": token_of("a"), "language": "bn"})
    assert res.status_code == 204, res.text
    phone = await _row(db, "a")
    assert (phone.user_id, phone.language, phone.news, phone.platform) == (None, "bn", True, "android")


async def test_a_phone_follows_the_login_and_the_logout(client, db):
    user = await make_user(db)
    await client.put(PHONE, json={"fcm_token": token_of("a")})
    await login(client, user)
    await client.put(PHONE, json={"fcm_token": token_of("a"), "news": False})
    phone = await _row(db, "a")
    assert (phone.user_id, phone.news) == (user.id, False)
    client.cookies.clear()
    await client.put(PHONE, json={"fcm_token": token_of("a")})
    # Nothing about the person arrives on a phone that they left.
    assert (await _row(db, "a")).user_id is None


async def test_a_login_that_ran_out_does_not_make_a_visitor(client, db):
    user = await make_user(db)
    await add_phone(db, "a", user)
    res = await client.put(PHONE, json={"fcm_token": token_of("a")}, headers={"Authorization": "Bearer old"})
    assert res.status_code == 401
    assert (await _row(db, "a")).user_id == user.id


async def test_the_old_way_to_tell_a_phone_keeps_what_the_new_one_said(client, db):
    user = await make_user(db)
    await client.put(PHONE, json={"fcm_token": token_of("a"), "language": "bn", "news": False})
    await login(client, user)
    res = await client.post("/notifications/device-token", json={"fcm_token": token_of("a")})
    assert res.status_code == 204
    phone = await _row(db, "a")
    assert (phone.user_id, phone.language, phone.news) == (user.id, "bn", False)


async def test_a_phone_can_be_forgotten_without_a_login(client, db):
    await client.put(PHONE, json={"fcm_token": token_of("a")})
    assert (await client.delete(PHONE, params={"token": token_of("a")})).status_code == 204
    assert await _row(db, "a") is None


# --- who may ------------------------------------------------------------------


@pytest.mark.parametrize("role", ["user", "moderator"])
async def test_only_admins_send(client, db, google, role):
    await login(client, await make_user(db, role=role))
    assert (await client.post("/admin/broadcasts", json=message())).status_code == 403
    assert (await client.post("/admin/broadcasts/test", json=WORDS)).status_code == 403
    assert (await client.get("/admin/broadcasts")).status_code == 403
    assert google.got == []


# --- to everybody ---------------------------------------------------------------


async def test_everybody_gets_it_in_their_language_also_without_a_login(client, db, admin, google):
    reader = await make_user(db)
    mine, visitor = await add_phone(db, "mine", reader), await add_phone(db, "visitor", language="bn")
    silent = await add_phone(db, "silent", reader, news=False)
    blocked = await add_phone(db, "blocked", await make_user(db, is_active=False))

    res = await client.post("/admin/broadcasts", json=message(image_url="/media/broadcasts/a-b.jpg"))
    assert res.status_code == 201, res.text

    assert {mine, visitor} <= google.tokens
    assert not {silent, blocked} & google.tokens
    english, bangla = google.to(mine), google.to(visitor)
    assert (english.notification.title, english.notification.body) == (WORDS["title_en"], WORDS["body_en"])
    assert (bangla.notification.title, bangla.notification.body) == (WORDS["title_bn"], WORDS["body_bn"])
    assert english.notification.image.endswith("/_next/image?url=%2Fmedia%2Fbroadcasts%2Fa-b.jpg&w=828&q=75")
    assert english.notification.image.startswith("http")
    assert english.android.notification.channel_id == "offers"

    bell = await db.scalar(select(Notification).where(Notification.user_id == reader.id))
    assert (bell.type.value, bell.title, bell.title_bn) == ("announcement", WORDS["title_en"], WORDS["title_bn"])
    await login(client, reader)
    shown = (await client.get("/notifications")).json()["items"][0]
    assert (shown["body_bn"], shown["image_url"]) == (WORDS["body_bn"], "/media/broadcasts/a-b.jpg")


async def test_the_history_and_the_audit_log_say_what_happened(client, db, admin, google):
    await add_phone(db, "one")
    google.gone.add(await add_phone(db, "two"))
    sent = (await client.post("/admin/broadcasts", json=message())).json()

    listed = (await client.get("/admin/broadcasts")).json()
    row = listed["items"][0]
    assert (row["id"], row["state"], row["sender_email"]) == (sent["id"], "sent", admin.email)
    assert row["phones"] == len(google.got)
    assert row["delivered"] == row["phones"] - 1
    # The app is not on that phone any more.
    assert await _row(db, "two") is None
    entry = await db.scalar(select(AuditLog).where(AuditLog.target_id == uuid.UUID(sent["id"])))
    assert (entry.action, entry.actor_id, entry.target_label) == ("broadcast.sent", admin.id, WORDS["title_en"])
    assert entry.detail["audience"] == "everybody"


async def test_pressing_send_twice_sends_once(client, db, admin, google):
    await add_phone(db, "one")
    same = message()
    first, second = [(await client.post("/admin/broadcasts", json=same)).json() for _ in range(2)]
    assert first["id"] == second["id"]
    assert [m.token for m in google.got].count(token_of("one")) == 1
    assert len((await db.execute(select(Broadcast))).scalars().all()) == 1


async def test_three_a_day_to_a_group_but_one_person_always(client, db, admin, google):
    reader = await make_user(db)
    for _ in range(broadcast_service.MOST_A_DAY):
        assert (await client.post("/admin/broadcasts", json=message())).status_code == 201
    assert (await client.get("/admin/broadcasts")).json()["left_today"] == 0
    refused = await client.post("/admin/broadcasts", json=message(audience="shop_owners"))
    assert (refused.status_code, refused.json()["code"]) == (429, "broadcasts_used_up")
    assert refused.json()["params"] == {"max": broadcast_service.MOST_A_DAY}
    alone = message(audience="person", person_email=reader.email)
    assert (await client.post("/admin/broadcasts", json=alone)).status_code == 201

    for old in (await db.execute(select(Broadcast))).scalars():
        old.started_at = datetime.now(UTC) - timedelta(hours=25)
    await db.flush()
    assert (await client.post("/admin/broadcasts", json=message())).status_code == 201


async def test_the_history_survives_when_google_does_not_answer(client, db, admin, google, monkeypatch):
    await add_phone(db, "one")

    def broken(*_args, **_more):
        raise RuntimeError("no answer")

    monkeypatch.setattr(push_service.messaging, "send_each", broken)
    assert (await client.post("/admin/broadcasts", json=message())).status_code == 201
    row = (await client.get("/admin/broadcasts")).json()["items"][0]
    assert (row["state"], row["delivered"]) == ("sent", 0)


async def test_a_send_that_was_cut_off_says_so(client, db, admin):
    db.add(
        Broadcast(
            key=uuid.uuid4(), audience=BroadcastAudience.everybody, people=1, phones=1, delivered=0,
            started_at=datetime.now(UTC) - timedelta(hours=1), **WORDS,
        )
    )  # fmt: skip
    await db.flush()
    assert (await client.get("/admin/broadcasts")).json()["items"][0]["state"] == "stopped"


# --- to a group or a person -----------------------------------------------------


async def test_shop_owners_only(client, db, admin, google):
    owner, closed, buyer = [await make_user(db) for _ in range(3)]
    await add_shop(db, owner)
    await add_shop(db, closed, is_active=False)
    wanted = await add_phone(db, "owner", owner)
    others = {await add_phone(db, "closed", closed), await add_phone(db, "buyer", buyer), await add_phone(db, "visitor")}

    assert (await client.post("/admin/broadcasts", json=message(audience="shop_owners"))).status_code == 201
    assert wanted in google.tokens
    assert not others & google.tokens
    told = set((await db.execute(select(Notification.user_id))).scalars())
    assert owner.id in told
    assert not {closed.id, buyer.id} & told


async def test_one_person(client, db, admin, google):
    reader = await make_user(db)
    phone = await add_phone(db, "reader", reader)
    await add_phone(db, "visitor")
    wanted = message(audience="person", person_email=reader.email.upper())
    sent = (await client.post("/admin/broadcasts", json=wanted)).json()
    assert (sent["people"], sent["phones"], sent["person_email"]) == (1, 1, reader.email)
    assert google.tokens == {phone}

    wrong = await client.post("/admin/broadcasts", json=message(audience="person", person_email="no@juniv.edu"))
    assert (wrong.status_code, wrong.json()["code"]) == (404, "no_such_email")


async def test_the_reach_is_what_really_gets_it(client, db, admin, google):
    await add_phone(db, "a", await make_user(db))
    await add_phone(db, "b")
    await add_phone(db, "c", news=False)
    for audience in ("everybody", "shop_owners"):
        reach = (await client.get("/admin/broadcasts/reach", params={"audience": audience})).json()
        sent = (await client.post("/admin/broadcasts", json=message(audience=audience))).json()
        assert (reach["people"], reach["phones"]) == (sent["people"], sent["phones"])
    assert reach["visitors"] == 0
    everybody = (await client.get("/admin/broadcasts/reach", params={"audience": "everybody"})).json()
    assert (everybody["phones"], everybody["visitors"]) == (2, 1)


# --- what opens -----------------------------------------------------------------


async def test_a_touch_opens_the_shop_or_the_item(client, db, admin, google):
    phone = await add_phone(db, "one")
    owner = await make_user(db)
    shop, item = await add_shop(db, owner), await make_listing(db, owner, title="Deshi Beef")
    for kind, wanted, address, label in [
        ("shop", shop.id, f"/shops/{shop.slug}", "DeshLet"),
        ("listing", item.id, f"/listings/{item.id}", "Deshi Beef"),
    ]:
        google.got.clear()
        sent = await client.post("/admin/broadcasts", json=message(link={"kind": kind, "id": str(wanted)}))
        assert (sent.json()["link_url"], sent.json()["link_label"]) == (address, label)
        assert google.to(phone).data["link_url"] == address


async def test_a_link_to_something_that_is_gone_is_refused(client, db, admin, google):
    owner = await make_user(db)
    closed = await add_shop(db, owner, is_active=False)
    sold = await make_listing(db, owner, status=ListingStatus.sold)
    for kind, wanted, code in [("shop", closed.id, "shop_not_found"), ("listing", sold.id, "listing_not_found")]:
        res = await client.post("/admin/broadcasts", json=message(link={"kind": kind, "id": str(wanted)}))
        assert (res.status_code, res.json()["code"]) == (404, code)
    assert google.got == []


@pytest.mark.parametrize("image", ["https://elsewhere.example/a.jpg", "/media/../secret.png", "/media/a/b.svg"])
async def test_only_our_own_pictures(client, admin, google, image):
    assert (await client.post("/admin/broadcasts", json=message(image_url=image))).status_code == 422


async def test_an_uploaded_picture_can_be_sent(client, admin, google):
    png = ("photo.png", b"\x89PNG\r\n\x1a\n" + b"0" * 64, "image/png")
    url = (await client.post("/admin/broadcasts/image", files={"file": png})).json()["image_url"]
    assert (await client.post("/admin/broadcasts/test", json={**WORDS, "image_url": url})).status_code == 200


# --- the test ---------------------------------------------------------------------


async def test_a_test_goes_only_to_the_phones_of_this_admin(client, db, admin, google):
    mine = await add_phone(db, "mine", admin, news=False)
    await add_phone(db, "other", await make_user(db))
    await add_phone(db, "visitor")
    res = await client.post("/admin/broadcasts/test", json=WORDS)
    assert res.json() == {"phones": 1, "delivered": 1}
    assert google.tokens == {mine}
    listed = (await client.get("/admin/broadcasts")).json()
    assert (listed["total"], listed["left_today"]) == (0, broadcast_service.MOST_A_DAY)
