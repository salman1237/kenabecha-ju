"""What the site reminds people of by itself. Both are off until an admin switches them on in Settings.

Each person hears the same thing once. Nothing goes out at night."""

import asyncio
import logging
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import BackgroundTasks
from sqlalchemy import exists, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import async_session_maker
from app.models.conversation import Conversation
from app.models.listing import Listing
from app.models.notification import NotificationType
from app.models.reminder import Reminder
from app.models.user import User
from app.services import admin_people_service, announce_service, notification_service, settings_service

logger = logging.getLogger(__name__)

LOOK_EVERY = 5 * 60
#: Of each kind in one look. The next ones come five minutes later, and the server is not busy with a hundred at once.
AT_ONCE = 20
#: Who signed up longer ago is not reminded: switching it on must not wake up everybody at once.
FORGET_AFTER = timedelta(days=30)


def _not_yet(kind: str, user_id, about):
    return ~exists().where(Reminder.user_id == user_id, Reminder.kind == kind, Reminder.about == about)


async def _claim(db: AsyncSession, user_id: uuid.UUID, kind: str, about: uuid.UUID) -> bool:
    """Whether this process is the one that sends it. Every process asks."""
    claimed = await db.execute(
        insert(Reminder)
        .values(user_id=user_id, kind=kind, about=about)
        .on_conflict_do_nothing()
        .returning(Reminder.user_id)
    )
    return claimed.first() is not None


async def _details(db: AsyncSession, tasks: BackgroundTasks, days: int) -> int:
    now = datetime.now(UTC)
    due = await db.scalars(
        select(User.id)
        .where(
            admin_people_service.STEP == "confirmed",
            User.is_active.is_(True),
            User.deleted_at.is_(None),
            User.created_at.between(now - FORGET_AFTER, now - timedelta(days=days)),
            _not_yet("details", User.id, User.id),
        )
        .order_by(User.created_at)
        .limit(AT_ONCE)
    )
    sent = 0
    for user_id in due.all():
        if not await _claim(db, user_id, "details", user_id):
            continue
        await notification_service.notify(
            db,
            tasks,
            user_id,
            NotificationType.announcement,
            title="One step before you can sell",
            body="Say who you are at JU. It takes a minute, and then you can put something on sale.",
            words_bn=("বিক্রির আগে আর একটি ধাপ", "জাবিতে আপনার পরিচয় দিন। এক মিনিট লাগবে, তারপরই বিক্রি করতে পারবেন।"),
            link_url="/complete-profile",
            email_subject="",
            email_body="",
            with_email=False,
            only_news=True,
        )
        sent += 1
    return sent


async def _answers(db: AsyncSession, tasks: BackgroundTasks) -> int:
    waiting = (await admin_people_service.unanswered_chats(db)).subquery()
    due = await db.execute(
        select(waiting.c.seller_id, waiting.c.id, Listing.title)
        .join(Conversation, Conversation.id == waiting.c.id)
        .join(Listing, Listing.id == Conversation.listing_id)
        .join(User, User.id == waiting.c.seller_id)
        .where(
            User.is_active.is_(True),
            waiting.c.since > datetime.now(UTC) - FORGET_AFTER,
            _not_yet("answer", waiting.c.seller_id, waiting.c.id),
        )
        .order_by(waiting.c.since)
        .limit(AT_ONCE)
    )
    sent = 0
    for seller_id, chat_id, title in due.all():
        if not await _claim(db, seller_id, "answer", chat_id):
            continue
        await notification_service.notify(
            db,
            tasks,
            seller_id,
            NotificationType.new_message,
            title="A buyer waits for your answer",
            body=f'Somebody asked about "{title}".',
            words_bn=("একজন ক্রেতা আপনার উত্তরের অপেক্ষায়", f"“{title}” নিয়ে কেউ জানতে চেয়েছেন।"),
            link_url=f"/inbox/{chat_id}",
            email_subject="",
            email_body="",
            with_email=False,
            related_conversation_id=chat_id,
        )
        sent += 1
    return sent


async def remind(db: AsyncSession, tasks: BackgroundTasks) -> int:
    rules = await settings_service.values(db)
    now = datetime.now(UTC)
    if announce_service.in_daytime(now, rules["day_begins"], rules["day_ends"]) != now:
        return 0
    sent = 0
    if rules["remind_details"]:
        sent += await _details(db, tasks, rules["remind_details_days"])
    if rules["remind_answer"]:
        sent += await _answers(db, tasks)
    return sent


async def watch_the_clock() -> None:
    """Runs for as long as the process lives. Nothing that goes wrong once may end it."""
    while True:
        await asyncio.sleep(LOOK_EVERY)
        try:
            tasks = BackgroundTasks()
            async with async_session_maker() as db:
                await remind(db, tasks)
            await tasks()
        except Exception:  # noqa: BLE001 - tried again in a moment
            logger.exception("Reminding people failed")
