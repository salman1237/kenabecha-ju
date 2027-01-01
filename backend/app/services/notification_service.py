import uuid

from fastapi import BackgroundTasks, status
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, ErrorCode
from app.models.device_token import DeviceToken
from app.models.notification import Notification, NotificationType
from app.models.user import User
from app.schemas.notification import NotificationOut
from app.services import open_service, push_service
from app.services.email_service import send_email
from app.websocket.manager import manager


async def _create(
    db: AsyncSession,
    user_id: uuid.UUID,
    ntype: NotificationType,
    title: str,
    body: str | None,
    link_url: str | None,
    related_listing_id: uuid.UUID | None = None,
    related_shop_id: uuid.UUID | None = None,
    related_conversation_id: uuid.UUID | None = None,
    related_post_id: uuid.UUID | None = None,
    words_bn: tuple[str, str] | None = None,
) -> Notification:
    notification = Notification(
        user_id=user_id,
        type=ntype,
        title=title,
        body=body,
        link_url=link_url,
        related_listing_id=related_listing_id,
        related_shop_id=related_shop_id,
        related_conversation_id=related_conversation_id,
        related_post_id=related_post_id,
        title_bn=words_bn[0] if words_bn else None,
        body_bn=words_bn[1] if words_bn else None,
    )
    db.add(notification)
    await db.commit()
    await db.refresh(notification)
    return notification


async def notify(
    db: AsyncSession,
    background_tasks: BackgroundTasks,
    user_id: uuid.UUID,
    ntype: NotificationType,
    title: str,
    body: str | None,
    link_url: str | None,
    email_subject: str,
    email_body: str,
    *,
    email_if_offline_only: bool = False,
    related_listing_id: uuid.UUID | None = None,
    related_shop_id: uuid.UUID | None = None,
    related_conversation_id: uuid.UUID | None = None,
    related_post_id: uuid.UUID | None = None,
    words_bn: tuple[str, str] | None = None,
    with_email: bool = True,
    only_news: bool = False,
) -> Notification | None:
    """Creates the in-app notification row, pushes it live over the recipient's
    WebSocket connection if they have one open, and queues an email unless this is
    a message notification and the recipient is currently online (the spec only
    asks for message emails "if user is offline" — other notification types always
    email regardless of online status).

    `words_bn`: title and body for who reads Bangla. `only_news`: not to a phone that has news switched off."""
    recipient = await db.get(User, user_id)
    if recipient is None or recipient.is_deleted:
        # Nobody is left to read it. Callers count on the commit for what they changed before.
        await db.commit()
        return None

    notification = await _create(
        db,
        user_id,
        ntype,
        title,
        body,
        link_url,
        related_listing_id,
        related_shop_id,
        related_conversation_id,
        related_post_id,
        words_bn,
    )

    is_online = await manager.is_online(user_id)
    await manager.send_to_user(
        user_id,
        {"type": "notification", "notification": NotificationOut.model_validate(notification).model_dump(mode="json")},
    )

    if with_email and not (email_if_offline_only and is_online):
        background_tasks.add_task(send_email, recipient.email, email_subject, email_body)

    phones = select(DeviceToken.fcm_token, DeviceToken.language).where(DeviceToken.user_id == user_id)
    if only_news:
        phones = phones.where(DeviceToken.news.is_(True))
    by_words: dict[tuple[str, str | None], list[str]] = {}
    for token, language in (await db.execute(phones)).all():
        words = words_bn if words_bn and language == "bn" else (title, body)
        by_words.setdefault(words, []).append(token)
    for (heading, text), tokens in by_words.items():
        background_tasks.add_task(push_service.send_push_to_tokens, tokens, heading, text, link_url)

    return notification


async def save_phone(
    db: AsyncSession,
    user: User | None,
    fcm_token: str,
    platform: str,
    *,
    language: str | None = None,
    news: bool | None = None,
) -> None:
    """By token, not by person: after another login, or none, the same phone must not get the messages of the one
    before. In one statement, because an app can tell its address twice at the same moment."""
    values = {"user_id": user.id if user else None, "platform": platform}
    if language is not None:
        values["language"] = language
    if news is not None:
        values["news"] = news
    await db.execute(
        insert(DeviceToken)
        .values(id=uuid.uuid4(), fcm_token=fcm_token, **values)
        .on_conflict_do_update(constraint="uq_device_tokens_fcm_token", set_=values)
    )
    await db.commit()


async def register_device_token(db: AsyncSession, user: User, fcm_token: str, platform: str) -> None:
    await save_phone(db, user, fcm_token, platform)


async def forget_phone(db: AsyncSession, fcm_token: str) -> None:
    await db.execute(delete(DeviceToken).where(DeviceToken.fcm_token == fcm_token))
    await db.commit()


async def unregister_device_token(db: AsyncSession, user: User, fcm_token: str) -> None:
    await db.execute(delete(DeviceToken).where(DeviceToken.fcm_token == fcm_token, DeviceToken.user_id == user.id))
    await db.commit()


async def list_notifications(db: AsyncSession, user: User, limit: int = 30) -> tuple[list[Notification], int]:
    result = await db.execute(
        select(Notification)
        .where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
    )
    items = list(result.scalars().all())
    unread_count = (
        await db.execute(
            select(func.count()).where(Notification.user_id == user.id, Notification.is_read.is_(False))
        )
    ).scalar_one()
    return items, unread_count


async def mark_read(db: AsyncSession, notification_id: uuid.UUID, user: User) -> Notification:
    notification = await db.get(Notification, notification_id)
    if notification is None or notification.user_id != user.id:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.NOT_FOUND, "Notification not found")
    notification.is_read = True
    if notification.broadcast_id is not None:
        await open_service.record(db, notification.broadcast_id, user.id)
    await db.commit()
    await db.refresh(notification)
    return notification


async def mark_all_read(db: AsyncSession, user: User) -> None:
    result = await db.execute(
        select(Notification).where(Notification.user_id == user.id, Notification.is_read.is_(False))
    )
    for n in result.scalars().all():
        n.is_read = True
    await db.commit()
