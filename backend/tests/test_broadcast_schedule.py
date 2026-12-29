"""A message to many people that waits for its time."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.models.audit import AuditLog
from app.models.broadcast import Broadcast
from app.models.listing import ListingStatus
from app.models.notification import Notification
from app.models.user import UserRole
from app.services import broadcast_service
from tests.broadcasts import add_phone, admin, google, message, token_of  # noqa: F401 - two are fixtures
from tests.conftest import login, make_listing, make_user

URL = "/admin/broadcasts"


def _in(**time) -> str:
    return (datetime.now(UTC) + timedelta(**time)).isoformat()


async def _plan(client, **more) -> dict:
    res = await client.post(URL, json=message(**{"send_at": _in(hours=2), **more}))
    assert res.status_code == 201, res.text
    return res.json()


async def _time_comes(db, planned: dict, **late) -> int:
    broadcast = await db.get(Broadcast, uuid.UUID(planned["id"]))
    broadcast.send_at = datetime.now(UTC) - timedelta(**(late or {"seconds": 5}))
    await db.flush()
    return await broadcast_service.send_due()


async def _sent(client) -> dict:
    return (await client.get(URL)).json()["items"][0]


async def test_it_waits_and_then_goes_out_once(client, db, admin, google):
    phone = await add_phone(db, "one")
    planned = await _plan(client)
    assert planned["state"] == "waiting"
    assert await broadcast_service.send_due() == 0
    assert google.got == []
    assert await db.scalar(select(Notification).where(Notification.title == planned["title_en"])) is None
    listed = (await client.get(URL)).json()
    assert ([w["id"] for w in listed["waiting"]], listed["items"], listed["total"]) == ([planned["id"]], [], 0)

    assert await _time_comes(db, planned) == 1
    assert google.tokens == {phone}
    assert await db.scalar(select(Notification).where(Notification.user_id == admin.id)) is not None
    assert (await _sent(client))["state"] == "sent"
    assert (await client.get(URL)).json()["waiting"] == []
    assert await broadcast_service.send_due() == 0
    assert len(google.got) == 1


async def test_the_audit_log_names_who_planned_it(client, db, admin, google):
    planned = await _plan(client)
    await _time_comes(db, planned)
    entries = await db.execute(select(AuditLog).where(AuditLog.target_id == uuid.UUID(planned["id"])))
    assert {(e.action, e.actor_id) for e in entries.scalars()} == {
        ("broadcast.scheduled", admin.id),
        ("broadcast.sent", admin.id),
    }


async def test_people_who_come_until_then_get_it_too(client, db, admin, google):
    planned = await _plan(client)
    late = await add_phone(db, "late")
    await _time_comes(db, planned)
    assert late in google.tokens
    assert (await _sent(client))["phones"] == planned["phones"] + 1


async def test_it_can_be_changed_while_it_waits(client, db, admin, google):
    phone = await add_phone(db, "one")
    planned = await _plan(client)
    changed = await client.put(f"{URL}/{planned['id']}", json=message(title_en="Better words", send_at=_in(hours=5)))
    assert (changed.status_code, changed.json()["title_en"], changed.json()["state"]) == (200, "Better words", "waiting")
    await _time_comes(db, planned)
    assert google.to(phone).notification.title == "Better words"


async def test_changing_it_to_now_sends_it(client, db, admin, google):
    phone = await add_phone(db, "one")
    planned = await _plan(client)
    sent = await client.put(f"{URL}/{planned['id']}", json=message())
    assert sent.status_code == 200
    assert google.tokens == {phone}
    assert (await _sent(client))["id"] == planned["id"]
    assert await broadcast_service.send_due() == 0


async def test_a_cancelled_one_never_goes_out(client, db, admin, google):
    await add_phone(db, "one")
    planned = await _plan(client)
    assert (await client.delete(f"{URL}/{planned['id']}")).status_code == 204
    assert await broadcast_service.send_due() == 0
    listed = (await client.get(URL)).json()
    assert (listed["waiting"], listed["items"], google.got) == ([], [], [])
    entry = await db.scalar(select(AuditLog).where(AuditLog.action == "broadcast.cancelled"))
    assert entry.target_label == planned["title_en"]


async def test_what_is_sent_cannot_be_changed_or_cancelled(client, db, admin, google):
    planned = await _plan(client)
    await _time_comes(db, planned)
    for res in (
        await client.put(f"{URL}/{planned['id']}", json=message()),
        await client.delete(f"{URL}/{planned['id']}"),
    ):
        assert (res.status_code, res.json()["code"]) == (409, "broadcast_started")
    assert (await client.delete(f"{URL}/{uuid.uuid4()}")).status_code == 404


@pytest.mark.parametrize("wrong", [{"minutes": -5}, {"days": 61}])
async def test_only_a_time_within_sixty_days(client, admin, google, wrong):
    res = await client.post(URL, json=message(send_at=_in(**wrong)))
    assert (res.status_code, res.json()["code"], res.json()["params"]) == (400, "broadcast_time", {"days": 60})


async def test_a_time_without_a_zone_is_refused(client, admin, google):
    assert (await client.post(URL, json=message(send_at="2027-01-01T10:00:00"))).status_code == 422


async def test_three_in_any_24_hours_counting_the_waiting_ones(client, admin, google):
    for hours in (30, 34, 38):
        await _plan(client, send_at=_in(hours=hours))
    # In between, a little before and a little after there would be four in one day.
    for hours in (20, 36, 50):
        refused = await client.post(URL, json=message(send_at=_in(hours=hours)))
        assert (refused.status_code, refused.json()["code"]) == (429, "broadcasts_used_up"), hours
    for hours in (13, 63):
        await _plan(client, send_at=_in(hours=hours))
    # The one in 13 hours belongs to the same day as one that would go out now.
    assert (await client.get(URL)).json()["left_today"] == 2


async def test_changing_one_does_not_count_it_twice(client, admin, google):
    planned = [await _plan(client, send_at=_in(hours=h)) for h in (30, 34, 38)]
    moved = await client.put(f"{URL}/{planned[0]['id']}", json=message(send_at=_in(hours=31)))
    assert moved.status_code == 200, moved.text


async def test_the_day_is_free_again_after_a_cancel(client, admin, google):
    planned = [await _plan(client, send_at=_in(hours=h)) for h in (30, 34, 38)]
    await client.delete(f"{URL}/{planned[1]['id']}")
    await _plan(client, send_at=_in(hours=36))


async def test_not_sent_when_the_item_is_sold_by_then(client, db, admin, google):
    await add_phone(db, "one")
    item = await make_listing(db, await make_user(db))
    planned = await _plan(client, link={"kind": "listing", "id": str(item.id)})
    assert (planned["link_kind"], planned["link_id"]) == ("listing", str(item.id))
    item.status = ListingStatus.sold
    await _time_comes(db, planned)
    row = await _sent(client)
    assert (row["state"], row["skipped"], google.got) == ("skipped", "link_gone", [])
    # It reached nobody, so it does not use up the day.
    assert (await client.get(URL)).json()["left_today"] == 3


async def test_not_sent_when_the_person_is_gone(client, db, admin, google):
    reader = await make_user(db)
    planned = await _plan(client, audience="person", person_email=reader.email)
    reader.is_active = False
    await _time_comes(db, planned)
    assert (await _sent(client))["skipped"] == "person_gone"


async def test_not_sent_when_the_writer_is_no_admin_any_more(client, db, admin, google):
    planned = await _plan(client)
    admin.role = UserRole.user
    await _time_comes(db, planned)
    await login(client, await make_user(db, role="admin"))
    assert (await _sent(client))["skipped"] == "sender_gone"


async def test_after_a_long_outage_it_stays_unsent(client, db, admin, google):
    await add_phone(db, "one")
    await _time_comes(db, await _plan(client), hours=2)
    assert ((await _sent(client))["skipped"], google.got) == ("too_late", [])


async def test_only_admins_plan(client, db, admin, google):
    planned = await _plan(client)
    await login(client, await make_user(db, role="moderator"))
    assert (await client.put(f"{URL}/{planned['id']}", json=message())).status_code == 403
    assert (await client.delete(f"{URL}/{planned['id']}")).status_code == 403


async def test_two_processes_do_not_send_the_same_one(db, client, admin):
    """The real thing with two connections: the row is locked by the first, and the second passes it by."""
    from sqlalchemy import delete, text

    from app.db.session import async_session_maker

    key = uuid.uuid4()
    async with async_session_maker() as setup:
        setup.add(
            Broadcast(
                key=key, audience="everybody", title_en="a", title_bn="a", body_en="a", body_bn="a", people=0, phones=0,
                delivered=0, send_at=datetime.now(UTC) - timedelta(hours=3),
            )
        )  # fmt: skip
        await setup.commit()
    try:
        async with async_session_maker() as first:
            await first.execute(text("SELECT 1 FROM broadcasts WHERE key = :key FOR UPDATE"), {"key": key})
            assert await broadcast_service.send_due() == 0
        # Free again. It is hours too late, so it is only marked.
        assert await broadcast_service.send_due() == 1
        assert await broadcast_service.send_due() == 0
    finally:
        async with async_session_maker() as tidy:
            await tidy.execute(delete(Broadcast).where(Broadcast.key == key))
            await tidy.commit()
