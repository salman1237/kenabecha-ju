"""A new shop and a new post are told to everybody, by the site itself."""

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select

from app.models.broadcast import Broadcast
from app.models.follow import ShopFollow
from app.models.notification import Notification
from app.models.shop import Shop
from app.services import announce_service, broadcast_service
from tests.broadcasts import add_phone, add_shop, admin, google, message  # noqa: F401 - two are fixtures
from tests.conftest import login, make_user

URL = "/admin/broadcasts"


async def _open_shop(client, name: str = "Rupali Goyna") -> dict:
    res = await client.post("/shops", json={"shop_name": name, "description": "Handmade", "shop_type": "Jewellery"})
    assert res.status_code == 201, res.text
    return res.json()


async def _about(db, thing_id) -> Broadcast | None:
    return await db.scalar(select(Broadcast).where(Broadcast.key == uuid.UUID(str(thing_id))))


async def _time_comes(db, broadcast: Broadcast, **late) -> int:
    broadcast.send_at = datetime.now(UTC) - timedelta(**(late or {"seconds": 5}))
    await db.flush()
    return await broadcast_service.send_due()


async def _bells(db, user) -> list[Notification]:
    return list((await db.execute(select(Notification).where(Notification.user_id == user.id))).scalars())


async def _approved(client, db, admin, shop: Shop, title: str = "Eid collection") -> str:
    owner = await make_user(db)
    shop.owner_id = owner.id
    await db.flush()
    await login(client, owner)
    made = await client.post("/posts", json={"shop_id": str(shop.id), "title": title, "description_html": "<p>New</p>"})
    assert made.status_code == 201, made.text
    await login(client, admin)
    assert (await client.post(f"/admin/posts/{made.json()['id']}/approve")).status_code == 200
    return made.json()["id"]


async def test_everybody_hears_of_a_new_shop_but_not_its_owner(client, db, google):
    owner, reader = await make_user(db), await make_user(db)
    theirs, his, nobodys = await add_phone(db, "owner", owner), await add_phone(db, "reader", reader), await add_phone(db, "x")
    quiet = await add_phone(db, "quiet", await make_user(db), news=False)
    await login(client, owner)
    shop = await _open_shop(client)
    waits = await _about(db, shop["id"])
    assert waits.automatic and waits.started_at is None
    assert waits.send_at - datetime.now(UTC) > timedelta(minutes=29)
    assert await broadcast_service.send_due() == 0

    assert await _time_comes(db, waits) == 1
    assert google.tokens == {his, nobodys}
    assert theirs not in google.tokens and quiet not in google.tokens
    [bell] = await _bells(db, reader)
    assert (bell.title, bell.title_bn) == ("New shop: Rupali Goyna", "নতুন শপ: Rupali Goyna")
    assert bell.link_url == f"/shops/{shop['slug']}"
    assert await _bells(db, owner) == []


async def test_it_says_what_is_true_when_it_goes_out(client, db, google):
    reader = await make_user(db)
    await login(client, await make_user(db))
    shop = await _open_shop(client, "Wrong nmae")
    changed = await client.patch(f"/shops/{shop['id']}", json={"shop_name": "Right name"})
    assert changed.status_code == 200, changed.text
    await _time_comes(db, await _about(db, shop["id"]))
    [bell] = await _bells(db, reader)
    assert bell.title == "New shop: Right name"
    assert bell.link_url == f"/shops/{changed.json()['slug']}"


async def test_a_shop_that_is_gone_is_not_announced(client, db, google):
    reader = await make_user(db)
    await login(client, await make_user(db))
    shop = await _open_shop(client)
    (await db.get(Shop, uuid.UUID(shop["id"]))).is_active = False
    waits = await _about(db, shop["id"])
    await _time_comes(db, waits)
    assert waits.skipped == "link_gone"
    assert await _bells(db, reader) == []


async def test_an_admin_sees_it_can_cancel_it_and_it_is_not_one_of_the_day(client, db, admin, google):
    await login(client, await make_user(db))
    shop, other = await _open_shop(client), await _open_shop(client, "Another one")
    await login(client, admin)
    listed = (await client.get(URL)).json()
    assert listed["left_today"] == broadcast_service.MOST_A_DAY
    one = next(w for w in listed["waiting"] if w["link_id"] == shop["id"])
    assert (one["automatic"], one["sender_email"], one["link_kind"]) == (True, None, "shop")
    assert (await client.delete(f"{URL}/{one['id']}")).status_code == 204
    assert await _about(db, shop["id"]) is None

    await _time_comes(db, await _about(db, other["id"]))
    listed = (await client.get(URL)).json()
    assert (listed["items"][0]["state"], listed["items"][0]["automatic"]) == ("sent", True)
    assert listed["left_today"] == broadcast_service.MOST_A_DAY


async def test_an_approved_post_goes_to_everybody_and_followers_hear_once(client, db, admin, google):
    shop = await add_shop(db, admin)
    follower, reader = await make_user(db), await make_user(db)
    db.add(ShopFollow(user_id=follower.id, shop_id=shop.id))
    phone = await add_phone(db, "reader", reader)
    post_id = await _approved(client, db, admin, shop)
    await _time_comes(db, await _about(db, post_id))
    assert google.tokens == {phone}
    [bell] = await _bells(db, reader)
    assert (bell.title, bell.body) == ("New post: DeshLet", "Eid collection")
    assert bell.link_url.startswith("/posts/")
    assert [n.type.value for n in await _bells(db, follower)] == ["shop_new_post"]


async def test_a_post_that_is_approved_again_is_not_new(client, db, admin, google):
    post_id = await _approved(client, db, admin, await add_shop(db, admin))
    await _time_comes(db, await _about(db, post_id))
    assert (await client.post(f"/admin/posts/{post_id}/unpublish")).status_code == 200
    assert (await client.post(f"/admin/posts/{post_id}/approve")).status_code == 200
    assert await broadcast_service.send_due() == 0


async def test_one_that_was_taken_down_meanwhile_is_not_sent(client, db, admin, google):
    post_id = await _approved(client, db, admin, await add_shop(db, admin))
    assert (await client.post(f"/admin/posts/{post_id}/unpublish")).status_code == 200
    waits = await _about(db, post_id)
    await _time_comes(db, waits)
    assert waits.skipped == "link_gone"


async def test_what_an_admin_changes_becomes_their_own(client, db, admin, google):
    await login(client, await make_user(db))
    shop = await _open_shop(client)
    await login(client, admin)
    waits = await _about(db, shop["id"])
    at = (datetime.now(UTC) + timedelta(hours=2)).isoformat()
    changed = await client.put(f"{URL}/{waits.id}", json=message(title_en="Better words", send_at=at))
    assert (changed.json()["automatic"], changed.json()["sender_email"]) == (False, admin.email)


def test_no_phone_rings_at_night():
    def dhaka(hour: int, minute: int = 0, day: int = 10) -> datetime:
        return datetime(2026, 1, day, hour, minute, tzinfo=UTC) - timedelta(hours=6)

    assert announce_service.in_daytime(dhaka(14, 30)) == dhaka(14, 30)
    assert announce_service.in_daytime(dhaka(9)) == dhaka(9)
    assert announce_service.in_daytime(dhaka(3)) == dhaka(9)
    assert announce_service.in_daytime(dhaka(22)) == dhaka(9, day=11)


async def test_long_names_fit(client, db, google):
    await login(client, await make_user(db))
    shop = await _open_shop(client, "Shop " * 29)
    assert len((await _about(db, shop["id"])).title_bn) <= 80
