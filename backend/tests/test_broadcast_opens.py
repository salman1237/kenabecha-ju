"""How many people opened a message of the team. Each counts once, and nobody can see who it was."""

import uuid

from sqlalchemy import select

from app.models.broadcast import BroadcastOpen
from app.models.notification import Notification
from tests.broadcasts import add_phone, admin, google, message, token_of  # noqa: F401 - two are fixtures
from tests.conftest import login, make_user

URL = "/admin/broadcasts"
OPENED = "/notifications/opened"


async def _send(client) -> str:
    return (await client.post(URL, json=message())).json()["id"]


async def _opened(client, admin) -> int:
    await login(client, admin)
    return (await client.get(URL)).json()["items"][0]["opened"]


async def test_the_push_says_which_message_it_is(client, db, admin, google):
    phone = await add_phone(db, "one")
    sent = await _send(client)
    assert google.to(phone).data["broadcast_id"] == sent


async def test_a_person_counts_once_from_the_phone_and_the_bell(client, db, admin, google):
    reader = await make_user(db)
    sent = await _send(client)
    await login(client, reader)
    mine = (await client.get("/notifications")).json()["items"][0]
    for _ in range(2):
        assert (await client.post(OPENED, json={"broadcast_id": sent})).status_code == 204
    # Opened on the phone means read in the bell.
    assert (await client.get("/notifications")).json()["unread_count"] == 0
    await client.post(f"/notifications/{mine['id']}/read")
    assert await _opened(client, admin) == 1


async def test_opening_it_in_the_bell_counts(client, db, admin, google):
    await _send(client)
    for _ in range(2):
        await login(client, await make_user_who_got_it(client, db))
        mine = (await client.get("/notifications")).json()["items"][0]
        await client.post(f"/notifications/{mine['id']}/read")
    assert await _opened(client, admin) == 2


async def make_user_who_got_it(client, db):
    reader = await make_user(db)
    row = await db.scalar(select(Notification).where(Notification.broadcast_id.is_not(None)))
    db.add(Notification(user_id=reader.id, type=row.type, title=row.title, broadcast_id=row.broadcast_id, is_read=False))
    await db.flush()
    return reader


async def test_reading_everything_at_once_is_not_opening(client, db, admin, google):
    await _send(client)
    await client.post("/notifications/read-all")
    assert await _opened(client, admin) == 0


async def test_a_phone_without_a_login_counts_once(client, db, admin, google):
    phone = await add_phone(db, "visitor")
    sent = await _send(client)
    client.cookies.clear()
    for _ in range(2):
        assert (await client.post(OPENED, json={"broadcast_id": sent, "fcm_token": phone})).status_code == 204
    # Made up from outside: accepted, but not counted.
    for body in ({"broadcast_id": sent}, {"broadcast_id": sent, "fcm_token": token_of("unknown")}):
        assert (await client.post(OPENED, json=body)).status_code == 204
    assert (await client.post(OPENED, json={"broadcast_id": str(uuid.uuid4()), "fcm_token": phone})).status_code == 204
    assert await _opened(client, admin) == 1


async def test_nobody_can_read_who_it_was(client, db, admin, google):
    reader = await make_user(db)
    sent = await _send(client)
    await login(client, reader)
    await client.post(OPENED, json={"broadcast_id": sent})
    viewer = (await db.execute(select(BroadcastOpen.viewer))).scalar_one()
    assert len(viewer) == 64
    assert str(reader.id) not in viewer
