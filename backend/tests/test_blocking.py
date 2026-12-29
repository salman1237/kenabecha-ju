"""Blocking a person: neither can write to the other, and the one who was blocked is not told who did it."""

import uuid

from sqlalchemy import select

from app.models.block import UserBlock
from app.models.conversation import Conversation, Message
from app.models.shop import Shop
from app.models.shop_collaborator import ShopCollaborator, ShopCollaboratorStatus
from app.routers import ws
from tests.conftest import TEST_PASSWORD, login, make_listing, make_user

PNG = {"file": ("photo.png", b"\x89PNG\r\n\x1a\n" + b"0" * 64, "image/png")}


async def _chat(client, db, **listing):
    buyer, seller = await make_user(db), await make_user(db)
    item = await make_listing(db, seller, **listing)
    await login(client, buyer)
    chat = (await client.post(f"/listings/{item.id}/contact")).json()["id"]
    return buyer, seller, item, f"/conversations/{chat}"


async def _block(client, who, whom) -> None:
    await login(client, who)
    assert (await client.put(f"/users/{whom.id}/block")).status_code == 204


async def _refused(res) -> None:
    assert (res.status_code, res.json()["code"]) == (403, "blocked"), res.text


async def test_neither_can_write_and_both_can_still_read(client, db):
    buyer, seller, _, chat = await _chat(client, db)
    assert (await client.get(chat)).json()["blocked"] is False
    await client.post(f"{chat}/messages", json={"content": "Hello"})
    await _block(client, seller, buyer)
    for person in (seller, buyer):
        await login(client, person)
        await _refused(await client.post(f"{chat}/messages", json={"content": "Hello again"}))
        await _refused(await client.post(f"{chat}/attachments", files=PNG))
        assert (await client.get(chat)).json()["blocked"] is True
        assert [m["content"] for m in (await client.get(f"{chat}/messages")).json()] == ["Hello"]


async def test_the_person_is_not_told_who_did_it(client, db):
    buyer, seller, _, chat = await _chat(client, db)
    await _block(client, buyer, seller)
    texts = []
    for person in (buyer, seller):
        await login(client, person)
        texts.append((await client.post(f"{chat}/messages", json={"content": "Hello"})).json()["detail"])
    assert texts[0] == texts[1]
    # And cannot look it up: the list is only my own.
    assert (await client.get("/users/blocked")).json() == []


async def test_no_new_chat_about_another_item(client, db):
    buyer, seller, _, _ = await _chat(client, db)
    other = await make_listing(db, seller)
    await _block(client, seller, buyer)
    await login(client, buyer)
    await _refused(await client.post(f"/listings/{other.id}/contact"))
    assert await db.scalar(select(Conversation).where(Conversation.listing_id == other.id)) is None


async def test_unblocking_opens_the_chat_again(client, db):
    buyer, seller, _, chat = await _chat(client, db)
    await _block(client, seller, buyer)
    listed = (await client.get("/users/blocked")).json()
    assert listed == [{"id": str(buyer.id), "full_name": buyer.full_name, "avatar_url": None}]
    for _ in range(2):
        assert (await client.delete(f"/users/{buyer.id}/block")).status_code == 204
    assert (await client.get("/users/blocked")).json() == []
    assert (await client.post(f"{chat}/messages", json={"content": "Hello"})).status_code == 201


async def test_blocking_twice_is_once_and_others_are_not_touched(client, db):
    buyer, seller, _, chat = await _chat(client, db)
    stranger = await make_user(db)
    await _block(client, buyer, stranger)
    await _block(client, buyer, stranger)
    assert len((await client.get("/users/blocked")).json()) == 1
    assert (await client.post(f"{chat}/messages", json={"content": "Hello"})).status_code == 201


async def test_not_oneself_nor_somebody_who_is_not_there(client, db):
    user = await make_user(db)
    await login(client, user)
    own = await client.put(f"/users/{user.id}/block")
    assert (own.status_code, own.json()["code"]) == (400, "own_account")
    assert (await client.put(f"/users/{uuid.uuid4()}/block")).status_code == 404


async def test_it_needs_a_login(client, db):
    user = await make_user(db)
    assert (await client.put(f"/users/{user.id}/block")).status_code == 401
    assert (await client.delete(f"/users/{user.id}/block")).status_code == 401
    assert (await client.get("/users/blocked")).status_code == 401


async def test_a_shop_is_one_side(client, db):
    owner, helper, buyer = [await make_user(db) for _ in range(3)]
    shop = Shop(owner_id=owner.id, shop_name="DeshLet", slug=f"shop-{uuid.uuid4().hex[:8]}")
    db.add(shop)
    await db.flush()
    db.add(ShopCollaborator(shop_id=shop.id, user_id=helper.id, invited_by=owner.id, status=ShopCollaboratorStatus.accepted))
    item = await make_listing(db, owner, shop_id=shop.id)
    await db.refresh(item, ["shop"])
    await login(client, buyer)
    chat = f"/conversations/{(await client.post(f'/listings/{item.id}/contact')).json()['id']}"
    await _block(client, helper, buyer)
    for person in (buyer, owner, helper):
        await login(client, person)
        await _refused(await client.post(f"{chat}/messages", json={"content": "Hello"}))


async def test_typing_is_not_shown_either(client, db, monkeypatch):
    buyer, seller, _, chat = await _chat(client, db)
    sent = []

    class Session:
        async def __aenter__(self):
            return db

        async def __aexit__(self, *_):
            return None

    async def keep(user_id, data):
        sent.append(data["type"])

    monkeypatch.setattr(ws, "async_session_maker", Session)
    monkeypatch.setattr(ws.manager, "send_to_user", keep)
    typing = {"conversation_id": chat.rsplit("/", 1)[1]}
    await ws._relay_typing(buyer.id, typing)
    assert sent == ["typing"]
    await _block(client, seller, buyer)
    await ws._relay_typing(buyer.id, typing)
    assert sent == ["typing"]


async def test_a_refused_photo_is_not_kept(client, db):
    buyer, seller, _, chat = await _chat(client, db)
    await _block(client, buyer, seller)
    await _refused(await client.post(f"{chat}/attachments", files=PNG))
    assert await db.scalar(select(Message)) is None


async def test_deleting_the_account_takes_the_blocks_along(client, db):
    one, two, three = [await make_user(db) for _ in range(3)]
    await _block(client, two, one)
    await _block(client, one, three)
    assert (await client.post("/auth/me/delete", json={"password": TEST_PASSWORD})).status_code < 300
    assert (await db.execute(select(UserBlock))).scalars().all() == []
