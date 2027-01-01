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
from app.core.errors import AppError, ErrorCode, not_found
from app.db.session import async_session_maker
from app.models.audit import AuditAction
from app.models.broadcast import Broadcast, BroadcastAudience
from app.models.device_token import DeviceToken
from app.models.listing import Listing, ListingStatus
from app.models.notification import Notification, NotificationType
from app.models.shop import Shop
from app.models.token import RefreshToken
from app.models.user import User, UserRole
from app.schemas.broadcast import BroadcastIn, BroadcastLinkIn, BroadcastOut, BroadcastReach, BroadcastTestOut, BroadcastWords
from app.schemas.notification import NotificationOut
from app.services import admin_people_service, announce_service, audit_service, listing_service, push_service, settings_service
from app.websocket.manager import manager

logger = logging.getLogger(__name__)
settings = get_settings()

#: More than this and people switch everything off. A message to one person does not count. Admin, Settings changes it.
MOST_A_DAY = settings_service.SETTINGS["broadcasts_a_day"].default
#: A send that takes longer than this was cut off, for example by a deploy.
CUT_OFF = timedelta(minutes=15)
DAY = timedelta(days=1)
LATEST = timedelta(days=60)
AWAY = timedelta(days=30)
#: After a longer outage "only today" may be wrong by now, so it stays unsent.
TOO_LATE = timedelta(hours=1)
#: Seconds.
LOOK_EVERY = 15
#: Any fixed number: whoever sends waits for it, so that two at once cannot both be the last one of the day.
_ONE_AT_A_TIME = 4013


def _people(
    audience: BroadcastAudience, person: User | None, but: Select[tuple[uuid.UUID]] | None = None
) -> Select[tuple[uuid.UUID]]:
    """`but` are people who know it already."""
    here = select(User.id).where(User.is_active.is_(True), User.deleted_at.is_(None), User.is_verified.is_(True))
    if but is not None:
        here = here.where(User.id.not_in(but))
    if audience == BroadcastAudience.shop_owners:
        return here.where(
            User.id.in_(select(Shop.owner_id).where(Shop.is_active.is_(True), Shop.deleted_at.is_(None)))
        )
    if audience == BroadcastAudience.no_details:
        return here.where(admin_people_service.STEP == "confirmed")
    if audience == BroadcastAudience.nothing_listed:
        return here.where(admin_people_service.STEP == "details")
    if audience == BroadcastAudience.sellers:
        on_sale = select(Listing.seller_id).where(Listing.status == ListingStatus.active)
        return here.where(User.id.in_(on_sale))
    if audience == BroadcastAudience.away:
        lately = select(RefreshToken.user_id).where(RefreshToken.issued_at > datetime.now(UTC) - AWAY)
        return here.where(User.id.not_in(lately), User.created_at < datetime.now(UTC) - AWAY)
    if audience == BroadcastAudience.person:
        return here.where(User.id == (person.id if person else None))
    return here


async def _phones(
    db: AsyncSession,
    audience: BroadcastAudience,
    person: User | None,
    but: Select[tuple[uuid.UUID]] | None = None,
) -> list[DeviceToken]:
    """Phones that want news. One without a login belongs to no group, so only a message to everybody reaches it."""
    whose = DeviceToken.user_id.in_(_people(audience, person, but))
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


def _news(words: BroadcastWords | Broadcast, link_url: str | None, broadcast_id: str = "") -> push_service.News:
    image = None
    if words.image_url:
        # Phones refuse pictures above 1 MB, and uploads may have 5. The site makes a smaller one.
        image = f"{settings.FRONTEND_URL.rstrip('/')}/_next/image?url={quote(words.image_url, safe='')}&w=828&q=75"
    return push_service.News(
        title={"en": words.title_en, "bn": words.title_bn},
        body={"en": words.body_en, "bn": words.body_bn},
        link_url=link_url,
        image=image,
        broadcast_id=broadcast_id,
    )


async def _group_times(db: AsyncSession, but: uuid.UUID | None = None) -> list[datetime]:
    """When messages to a group went out in the last day, and when the waiting ones will."""
    at = func.coalesce(Broadcast.started_at, Broadcast.send_at)
    found = await db.execute(
        select(at).where(
            at > datetime.now(UTC) - DAY,
            Broadcast.audience != BroadcastAudience.person,
            Broadcast.automatic.is_(False),
            Broadcast.skipped.is_(None),
            Broadcast.id != (but or uuid.uuid4()),
        )
    )
    return list(found.scalars().all())


def _too_many(times: list[datetime], at: datetime, most: int) -> bool:
    """Whether one more at this time makes too many within any 24 hours, before or after it."""
    line = sorted([*times, at])
    runs = (line[i : i + most + 1] for i in range(len(line) - most))
    return any(run[0] <= at <= run[-1] and run[-1] - run[0] < DAY for run in runs)


async def left_today(db: AsyncSession) -> int:
    most = await settings_service.get(db, "broadcasts_a_day")
    times, now, left = await _group_times(db), datetime.now(UTC), 0
    while left < most and not _too_many(times, now, most):
        times.append(now)
        left += 1
    return left


async def reach(db: AsyncSession, audience: BroadcastAudience, email: str | None) -> BroadcastReach:
    person = await _person(db, audience, email)
    people = await db.scalar(select(func.count()).select_from(_people(audience, person).subquery()))
    phones = await _phones(db, audience, person)
    return BroadcastReach(people=people or 0, phones=len(phones), visitors=sum(p.user_id is None for p in phones))


async def _fill(db: AsyncSession, broadcast: Broadcast, payload: BroadcastIn, *, actor: User) -> None:
    """Puts what the admin wrote into the row, after looking whether it can be sent like that."""
    now = datetime.now(UTC)
    if payload.send_at is not None and not now < payload.send_at <= now + LATEST:
        raise AppError(
            status.HTTP_400_BAD_REQUEST,
            ErrorCode.BROADCAST_TIME,
            f"Choose a time within the next {LATEST.days} days",
            params={"days": LATEST.days},
        )
    most = await settings_service.get(db, "broadcasts_a_day")
    if payload.audience != BroadcastAudience.person and _too_many(
        await _group_times(db, but=broadcast.id), payload.send_at or now, most
    ):
        raise AppError(
            status.HTTP_429_TOO_MANY_REQUESTS,
            ErrorCode.BROADCASTS_USED_UP,
            f"At most {most} messages to a group in 24 hours",
            params={"max": most},
        )
    person = await _person(db, payload.audience, payload.person_email)
    broadcast.link_url, broadcast.link_label = await _link(db, payload.link)
    broadcast.link_kind = payload.link.kind if payload.link else None
    broadcast.link_id = payload.link.id if payload.link else None
    broadcast.sender_id = actor.id
    # Changed by a person, it is theirs.
    broadcast.automatic = False
    broadcast.audience = payload.audience
    broadcast.person_id = person.id if person else None
    for field in ("title_en", "title_bn", "body_en", "body_bn", "image_url", "send_at"):
        setattr(broadcast, field, getattr(payload, field))
    await _count(db, broadcast, person)


async def _count(db: AsyncSession, broadcast: Broadcast, person: User | None) -> list[uuid.UUID]:
    know = announce_service.who_knows(broadcast)
    people = list((await db.execute(_people(broadcast.audience, person, know))).scalars().all())
    broadcast.people = len(people)
    broadcast.phones = len(await _phones(db, broadcast.audience, person, know))
    return people


def _audit(db: AsyncSession, broadcast: Broadcast, action: str, actor: User) -> None:
    detail = {"audience": broadcast.audience.value, "people": broadcast.people, "phones": broadcast.phones}
    if broadcast.send_at is not None:
        detail["send_at"] = broadcast.send_at.isoformat()
    audit_service.record(
        db,
        actor=actor,
        action=action,
        target_type="broadcast",
        target_id=broadcast.id,
        target_label=broadcast.title_en,
        detail=detail,
    )


async def _start(db: AsyncSession, broadcast: Broadcast, *, actor: User | None) -> list[Notification]:
    """Puts it into every bell and marks it as on its way. The phones follow in `deliver`, after the commit."""
    person = await db.get(User, broadcast.person_id) if broadcast.person_id else None
    people = await _count(db, broadcast, person)
    broadcast.started_at = datetime.now(UTC)
    rows = [
        Notification(
            user_id=user_id,
            type=NotificationType.announcement,
            title=broadcast.title_en,
            body=broadcast.body_en,
            title_bn=broadcast.title_bn,
            body_bn=broadcast.body_bn,
            image_url=broadcast.image_url,
            link_url=broadcast.link_url,
            broadcast_id=broadcast.id,
            is_read=False,
        )
        for user_id in people
    ]
    db.add_all(rows)
    if actor is not None:
        _audit(db, broadcast, AuditAction.BROADCAST_SENT, actor)
    return rows


async def create(db: AsyncSession, payload: BroadcastIn, *, actor: User) -> tuple[Broadcast, list[Notification] | None]:
    """Sends it, or keeps it until its time. The rows are for `deliver`. None: nothing has to be sent now."""
    await db.execute(select(func.pg_advisory_xact_lock(_ONE_AT_A_TIME)))
    before = await db.scalar(select(Broadcast).where(Broadcast.key == payload.key))
    if before is not None:
        return before, None
    broadcast = Broadcast(id=uuid.uuid4(), key=payload.key, delivered=0)
    await _fill(db, broadcast, payload, actor=actor)
    db.add(broadcast)
    await db.flush()
    rows = None
    if broadcast.send_at is None:
        rows = await _start(db, broadcast, actor=actor)
    else:
        _audit(db, broadcast, AuditAction.BROADCAST_SCHEDULED, actor)
    await db.commit()
    return broadcast, rows


async def _waiting(db: AsyncSession, broadcast_id: uuid.UUID) -> Broadcast:
    """Locks it, so that its time cannot come while an admin changes it."""
    await db.execute(select(func.pg_advisory_xact_lock(_ONE_AT_A_TIME)))
    found = await db.execute(
        select(Broadcast)
        .where(Broadcast.id == broadcast_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    broadcast = found.scalar_one_or_none()
    if broadcast is None:
        raise not_found("Notification")
    if broadcast.started_at is not None:
        raise AppError(status.HTTP_409_CONFLICT, ErrorCode.BROADCAST_STARTED, "It has already been sent")
    return broadcast


async def change(
    db: AsyncSession, broadcast_id: uuid.UUID, payload: BroadcastIn, *, actor: User
) -> tuple[Broadcast, list[Notification] | None]:
    broadcast = await _waiting(db, broadcast_id)
    await _fill(db, broadcast, payload, actor=actor)
    rows = None
    if broadcast.send_at is None:
        rows = await _start(db, broadcast, actor=actor)
    else:
        _audit(db, broadcast, AuditAction.BROADCAST_CHANGED, actor)
    await db.commit()
    return broadcast, rows


async def cancel(db: AsyncSession, broadcast_id: uuid.UUID, *, actor: User) -> None:
    broadcast = await _waiting(db, broadcast_id)
    _audit(db, broadcast, AuditAction.BROADCAST_CANCELLED, actor)
    await db.delete(broadcast)
    await db.commit()


async def _why_not(db: AsyncSession, broadcast: Broadcast, sender: User | None) -> str | None:
    """What changed since it was written, so that it must not go out."""
    late = datetime.now(UTC) - broadcast.send_at if broadcast.send_at is not None else timedelta()
    if broadcast.automatic:
        # A new shop is still new some hours later.
        if late > DAY:
            return "too_late"
        return None if await announce_service.refresh(db, broadcast) else "link_gone"
    if late > TOO_LATE:
        return "too_late"
    if sender is None or not sender.is_active or sender.role != UserRole.admin:
        return "sender_gone"
    if broadcast.audience == BroadcastAudience.person:
        person = await db.get(User, broadcast.person_id) if broadcast.person_id else None
        if person is None or not person.is_active or person.is_deleted:
            return "person_gone"
    if broadcast.link_kind is not None and broadcast.link_id is not None:
        try:
            link = BroadcastLinkIn(kind=broadcast.link_kind, id=broadcast.link_id)
            broadcast.link_url, broadcast.link_label = await _link(db, link)
        except AppError:
            return "link_gone"
    return None


async def send_due() -> int:
    """Sends what waited for a time that has come. Every process asks; the lock on the row gives each one to one of
    them, and it is marked as started in the same transaction, so none goes out twice."""
    done = 0
    while True:
        async with async_session_maker() as db:
            broadcast = await db.scalar(
                select(Broadcast)
                .where(Broadcast.started_at.is_(None), Broadcast.send_at <= datetime.now(UTC))
                .order_by(Broadcast.send_at)
                .limit(1)
                .with_for_update(skip_locked=True)
            )
            if broadcast is None:
                return done
            sender = await db.get(User, broadcast.sender_id) if broadcast.sender_id else None
            broadcast.skipped = await _why_not(db, broadcast, sender)
            rows = []
            if broadcast.skipped:
                broadcast.started_at = datetime.now(UTC)
            else:
                rows = await _start(db, broadcast, actor=sender)
            broadcast_id, skipped = broadcast.id, broadcast.skipped
            await db.commit()
        if not skipped:
            await deliver(broadcast_id, rows)
        done += 1


async def watch_the_clock() -> None:
    """Runs for as long as the process lives. Nothing that goes wrong once may end it."""
    while True:
        try:
            await send_due()
        except Exception:  # noqa: BLE001 - tried again in a moment
            logger.exception("Looking for scheduled notifications failed")
        await asyncio.sleep(LOOK_EVERY)


async def deliver(broadcast_id: uuid.UUID, rows: list[Notification]) -> None:
    """After the answer to the admin: first the people who are online, then the phones."""
    delivered = 0
    async with async_session_maker() as db:
        broadcast = await db.get(Broadcast, broadcast_id)
        if broadcast is None:
            return
        person = await db.get(User, broadcast.person_id) if broadcast.person_id else None
        phones = [
            (p.fcm_token, p.language)
            for p in await _phones(db, broadcast.audience, person, announce_service.who_knows(broadcast))
        ]
        news = _news(broadcast, broadcast.link_url, str(broadcast.id))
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
    total = await db.scalar(select(func.count()).select_from(Broadcast).where(Broadcast.started_at.is_not(None)))
    found = await db.execute(
        _with_names()
        .where(Broadcast.started_at.is_not(None))
        .order_by(Broadcast.started_at.desc())
        .limit(limit)
        .offset(offset)
    )
    return list(found.scalars().all()), total or 0


async def waiting(db: AsyncSession) -> list[Broadcast]:
    found = await db.execute(_with_names().where(Broadcast.started_at.is_(None)).order_by(Broadcast.send_at))
    return list(found.scalars().all())


def _with_names() -> Select[tuple[Broadcast]]:
    return select(Broadcast).options(selectinload(Broadcast.sender), selectinload(Broadcast.person))


async def to_out(db: AsyncSession, broadcast: Broadcast) -> BroadcastOut:
    await db.refresh(broadcast, ["sender", "person"])
    return as_out(broadcast)


def _state(b: Broadcast) -> str:
    if b.started_at is None:
        return "waiting"
    if b.skipped:
        return "skipped"
    if b.finished_at:
        return "sent"
    return "stopped" if datetime.now(UTC) - b.started_at > CUT_OFF else "sending"


def as_out(b: Broadcast, opened: int = 0) -> BroadcastOut:
    same = (
        "id created_at audience title_en title_bn body_en body_bn image_url link_url link_label link_kind link_id "
        "people phones delivered send_at started_at skipped automatic"
    )
    return BroadcastOut(
        **{field: getattr(b, field) for field in same.split()},
        person_email=b.person.email if b.person else None,
        sender_email=b.sender.email if b.sender else None,
        state=_state(b),
        opened=opened,
    )
