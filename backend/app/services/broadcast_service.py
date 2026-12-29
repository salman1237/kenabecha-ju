"""What an admin writes to many people at once: into the bell of everybody it is for, and to their phones."""

import asyncio
import logging
import uuid
from datetime import UTC, datetime, timedelta
from urllib.parse import quote

from fastapi import status
from sqlalchemy import Select, delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode
from app.db.session import async_session_maker
from app.models.audit import AuditAction
from app.models.broadcast import Broadcast, BroadcastAudience
from app.models.device_token import DeviceToken
from app.models.notification import Notification, NotificationType
from app.models.shop import Shop
from app.models.user import User
from app.schemas.broadcast import BroadcastIn, BroadcastLinkIn, BroadcastOut, BroadcastReach, BroadcastTestOut, BroadcastWords
from app.schemas.notification import NotificationOut
from app.services import audit_service, listing_service, push_service
from app.websocket.manager import manager

logger = logging.getLogger(__name__)
settings = get_settings()

#: More than this and people switch everything off. A message to one person does not count.
MOST_A_DAY = 3
#: A send that takes longer than this was cut off, for example by a deploy.
CUT_OFF = timedelta(minutes=15)
#: Any fixed number: whoever sends waits for it, so that two at once cannot both be the last one of the day.
_ONE_AT_A_TIME = 4013


def _people(audience: BroadcastAudience, person: User | None) -> Select[tuple[uuid.UUID]]:
    here = select(User.id).where(User.is_active.is_(True), User.deleted_at.is_(None), User.is_verified.is_(True))
    if audience == BroadcastAudience.shop_owners:
        return here.where(
            User.id.in_(select(Shop.owner_id).where(Shop.is_active.is_(True), Shop.deleted_at.is_(None)))
        )
    if audience == BroadcastAudience.person:
        return here.where(User.id == (person.id if person else None))
    return here


async def _phones(db: AsyncSession, audience: BroadcastAudience, person: User | None) -> list[DeviceToken]:
    """Phones that want news. One without a login belongs to no group, so only a message to everybody reaches it."""
    whose = DeviceToken.user_id.in_(_people(audience, person))
    if audience == BroadcastAudience.everybody:
        whose = or_(whose, DeviceToken.user_id.is_(None))
    return list((await db.execute(select(DeviceToken).where(DeviceToken.news.is_(True), whose))).scalars().all())


async def _person(db: AsyncSession, audience: BroadcastAudience, email: str | None) -> User | None:
    if audience != BroadcastAudience.person:
        return None
    found = await db.execute(
        select(User).where(
            func.lower(User.email) == (email or "").lower(), User.is_active.is_(True), User.deleted_at.is_(None)
        )
    )
    person = found.scalars().first()
    if person is None:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.NO_SUCH_EMAIL, "No user found with that email")
    return person


async def _link(db: AsyncSession, link: BroadcastLinkIn | None) -> tuple[str | None, str | None]:
    """The address and the name of what opens. Refuses what a buyer could not open."""
    if link is None:
        return None, None
    if link.kind == "listing":
        found = await listing_service.get_by_ids(db, [link.id])
        if not found:
            raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.LISTING_NOT_FOUND, "Listing not found")
        return f"/listings/{link.id}", found[0].title
    shop = await db.get(Shop, link.id)
    if shop is None or not shop.is_active or shop.deleted_at is not None:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.SHOP_NOT_FOUND, "Shop not found")
    return f"/shops/{shop.slug}", shop.shop_name


def _news(words: BroadcastWords | Broadcast, link_url: str | None) -> push_service.News:
    image = None
    if words.image_url:
        # Phones refuse pictures above 1 MB, and uploads may have 5. The site makes a smaller one.
        image = f"{settings.FRONTEND_URL.rstrip('/')}/_next/image?url={quote(words.image_url, safe='')}&w=828&q=75"
    return push_service.News(
        title={"en": words.title_en, "bn": words.title_bn},
        body={"en": words.body_en, "bn": words.body_bn},
        link_url=link_url,
        image=image,
    )


async def left_today(db: AsyncSession) -> int:
    since = datetime.now(UTC) - timedelta(days=1)
    used = await db.scalar(
        select(func.count())
        .select_from(Broadcast)
        .where(Broadcast.created_at > since, Broadcast.audience != BroadcastAudience.person)
    )
    return max(0, MOST_A_DAY - (used or 0))


async def reach(db: AsyncSession, audience: BroadcastAudience, email: str | None) -> BroadcastReach:
    person = await _person(db, audience, email)
    people = await db.scalar(select(func.count()).select_from(_people(audience, person).subquery()))
    phones = await _phones(db, audience, person)
    return BroadcastReach(people=people or 0, phones=len(phones), visitors=sum(p.user_id is None for p in phones))


async def create(db: AsyncSession, payload: BroadcastIn, *, actor: User) -> tuple[Broadcast, list[Notification]]:
    """Writes it down and puts it into every bell. The phones follow in `deliver`. No rows back: it was sent before."""
    await db.execute(select(func.pg_advisory_xact_lock(_ONE_AT_A_TIME)))
    before = await db.scalar(select(Broadcast).where(Broadcast.key == payload.key))
    if before is not None:
        return before, []

    if payload.audience != BroadcastAudience.person and await left_today(db) == 0:
        raise AppError(
            status.HTTP_429_TOO_MANY_REQUESTS,
            ErrorCode.BROADCASTS_USED_UP,
            f"At most {MOST_A_DAY} messages to a group in 24 hours",
            params={"max": MOST_A_DAY},
        )
    person = await _person(db, payload.audience, payload.person_email)
    link_url, link_label = await _link(db, payload.link)
    people = (await db.execute(_people(payload.audience, person))).scalars().all()
    phones = await _phones(db, payload.audience, person)

    broadcast = Broadcast(
        key=payload.key,
        sender_id=actor.id,
        audience=payload.audience,
        person_id=person.id if person else None,
        title_en=payload.title_en,
        title_bn=payload.title_bn,
        body_en=payload.body_en,
        body_bn=payload.body_bn,
        image_url=payload.image_url,
        link_url=link_url,
        link_label=link_label,
        people=len(people),
        phones=len(phones),
        delivered=0,
    )
    rows = [
        Notification(
            user_id=user_id,
            type=NotificationType.announcement,
            title=payload.title_en,
            body=payload.body_en,
            title_bn=payload.title_bn,
            body_bn=payload.body_bn,
            image_url=payload.image_url,
            link_url=link_url,
            is_read=False,
        )
        for user_id in people
    ]
    db.add_all([broadcast, *rows])
    await db.flush()
    audit_service.record(
        db,
        actor=actor,
        action=AuditAction.BROADCAST_SENT,
        target_type="broadcast",
        target_id=broadcast.id,
        target_label=payload.title_en,
        detail={"audience": payload.audience.value, "people": len(people), "phones": len(phones)},
    )
    await db.commit()
    return broadcast, rows


async def deliver(broadcast_id: uuid.UUID, rows: list[Notification]) -> None:
    """After the answer to the admin: first the people who are online, then the phones."""
    delivered = 0
    async with async_session_maker() as db:
        broadcast = await db.get(Broadcast, broadcast_id)
        if broadcast is None:
            return
        person = await db.get(User, broadcast.person_id) if broadcast.person_id else None
        phones = [(p.fcm_token, p.language) for p in await _phones(db, broadcast.audience, person)]
        news = _news(broadcast, broadcast.link_url)
        # Sending can take a while, and a connection to the database is not needed for it.
        await db.commit()
        for row in rows:
            out = NotificationOut.model_validate(row).model_dump(mode="json")
            await manager.send_to_user(row.user_id, {"type": "notification", "notification": out})
        try:
            delivered = await _send(db, phones, news)
        except Exception:  # noqa: BLE001 - the history has to say that it ended, whatever Google answers
            logger.exception("A message to many phones failed")
        broadcast.delivered = delivered
        broadcast.finished_at = datetime.now(UTC)
        await db.commit()


async def _send(db: AsyncSession, phones: list[tuple[str, str]], news: push_service.News) -> int:
    if not phones:
        return 0
    delivered, gone = await asyncio.to_thread(push_service.send_news, phones, news)
    if gone:
        await db.execute(delete(DeviceToken).where(DeviceToken.fcm_token.in_(gone)))
        await db.commit()
    return delivered


async def send_test(db: AsyncSession, words: BroadcastWords, *, actor: User) -> BroadcastTestOut:
    """To the phones of the admin who asks, also when they switched news off there."""
    link_url, _ = await _link(db, words.link)
    found = await db.execute(select(DeviceToken).where(DeviceToken.user_id == actor.id))
    phones = [(p.fcm_token, p.language) for p in found.scalars().all()]
    return BroadcastTestOut(phones=len(phones), delivered=await _send(db, phones, _news(words, link_url)))


async def history(db: AsyncSession, limit: int, offset: int) -> tuple[list[Broadcast], int]:
    total = await db.scalar(select(func.count()).select_from(Broadcast))
    found = await db.execute(
        select(Broadcast)
        .options(selectinload(Broadcast.sender), selectinload(Broadcast.person))
        .order_by(Broadcast.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    return list(found.scalars().all()), total or 0


async def to_out(db: AsyncSession, broadcast: Broadcast) -> BroadcastOut:
    await db.refresh(broadcast, ["sender", "person"])
    return as_out(broadcast)


def as_out(b: Broadcast) -> BroadcastOut:
    state = "sent" if b.finished_at else "stopped" if datetime.now(UTC) - b.created_at > CUT_OFF else "sending"
    return BroadcastOut(
        id=b.id,
        created_at=b.created_at,
        audience=b.audience,
        person_email=b.person.email if b.person else None,
        sender_email=b.sender.email if b.sender else None,
        title_en=b.title_en,
        title_bn=b.title_bn,
        body_en=b.body_en,
        body_bn=b.body_bn,
        image_url=b.image_url,
        link_url=b.link_url,
        link_label=b.link_label,
        people=b.people,
        phones=b.phones,
        delivered=b.delivered,
        state=state,
    )
