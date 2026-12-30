"""A phone without the app any more: its address goes, and the connections of everybody else stay sound.

On 2026-12-30 the clean-up ran in an event loop of its own and took a connection from the pool of the server's loop.
That connection went back in the middle of a transaction, kept its locks, and every message waited behind it."""

from fastapi import BackgroundTasks
from firebase_admin import messaging
from sqlalchemy import func, select, text

from app.db.session import async_session_maker, engine
from app.models.device_token import DeviceToken
from app.services import push_service

GONE, THERE = "phone-without-the-app-" + "x" * 20, "phone-with-the-app-" + "x" * 20


async def test_an_address_that_is_gone_is_deleted_on_the_loop_of_the_server(monkeypatch):
    async with async_session_maker() as db:
        db.add_all([DeviceToken(fcm_token=t, platform="android") for t in (GONE, THERE)])
        await db.commit()

    def send(message, app):
        if message.token == GONE:
            raise messaging.UnregisteredError("not registered")

    monkeypatch.setattr(push_service, "_get_app", lambda: object())
    monkeypatch.setattr(push_service.messaging, "send", send)
    try:
        # As the server does it after an answer, with a used connection waiting in the pool.
        tasks = BackgroundTasks()
        tasks.add_task(push_service.send_push_to_tokens, [GONE, THERE], "Title", "Body", "/inbox")
        await tasks()

        async with async_session_maker() as db:
            left = (await db.execute(select(DeviceToken.fcm_token).where(DeviceToken.fcm_token.in_([GONE, THERE])))).scalars().all()
            assert left == [THERE]
            # Nobody is left standing in the middle of a transaction.
            stuck = select(func.count()).select_from(text("pg_stat_activity")).where(
                text("datname = current_database() AND state LIKE 'idle in transaction%' AND pid <> pg_backend_pid()")
            )
            assert (await db.execute(stuck)).scalar_one() == 0
    finally:
        await engine.dispose()
        async with async_session_maker() as db:
            await db.execute(text("DELETE FROM device_tokens WHERE fcm_token = ANY(:t)"), {"t": [GONE, THERE]})
            await db.commit()
