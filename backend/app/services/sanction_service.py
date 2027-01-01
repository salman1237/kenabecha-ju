"""What an admin does to a person for a while: no selling and writing, or no login at all. Both end by themselves."""

import asyncio
import logging
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import BackgroundTasks, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, ErrorCode
from app.db.session import async_session_maker
from app.models.audit import AuditAction, AuditLog
from app.models.notification import NotificationType
from app.models.user import User
from app.services import admin_service, audit_service, notification_service
from app.services.email_service import send_email

logger = logging.getLogger(__name__)

LOOK_EVERY = 60
APPEAL = "If you believe this was a mistake, reply to this email."


def _reason(detail: dict) -> str:
    return f"Reason: {admin_service.why(detail).removeprefix(' for ')}"


def _day(until: datetime) -> str:
    return f"{until:%-d %B %Y}"


async def _person(db: AsyncSession, user_id: uuid.UUID, actor: User) -> User:
    user = await db.get(User, user_id)
    if user is None or user.is_deleted:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.USER_NOT_FOUND, "User not found")
    if user.id == actor.id:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.OWN_ACCOUNT, "You cannot do this to your own account")
    return user


async def limit(
    db: AsyncSession, user_id: uuid.UUID, days: int, background_tasks: BackgroundTasks, *, actor: User, detail: dict
) -> User:
    """They can log in and read, but not sell, post, review or write until then."""
    user = await _person(db, user_id, actor)
    until = datetime.now(UTC) + timedelta(days=days)
    user.limited_until = until
    audit_service.record(
        db,
        actor=actor,
        action=AuditAction.USER_LIMITED,
        target_type="user",
        target_id=user.id,
        target_label=user.email,
        detail={"until": until.isoformat(), **detail},
    )
    body = (
        f"Until {_day(until)} you cannot sell, post, review or write messages. {_reason(detail)} "
        "You can still log in and read, and what you have on sale stays."
    )
    # Commits: nobody is limited who was not told.
    await notification_service.notify(
        db,
        background_tasks,
        user.id,
        NotificationType.warning,
        title="Your account is limited",
        body=body,
        link_url="/terms",
        email_subject="Your KenaBecha JU account is limited",
        email_body=f"{body}\n\n{APPEAL}",
    )
    return user


async def end_limit(db: AsyncSession, user_id: uuid.UUID, *, actor: User) -> User:
    user = await _person(db, user_id, actor)
    if user.limited_until is not None:
        user.limited_until = None
        audit_service.record(
            db,
            actor=actor,
            action=AuditAction.USER_LIMIT_ENDED,
            target_type="user",
            target_id=user.id,
            target_label=user.email,
        )
        await db.commit()
    return user


async def close(
    db: AsyncSession,
    user_id: uuid.UUID,
    days: int | None,
    background_tasks: BackgroundTasks,
    *,
    actor: User,
    detail: dict,
) -> User:
    """Logged out everywhere, and no login until then. Without days until an admin opens it again."""
    user = await _person(db, user_id, actor)
    until = datetime.now(UTC) + timedelta(days=days) if days else None
    user = await admin_service.set_user_active(db, user.id, False, actor=actor, until=until, detail=detail)
    how_long = f"is closed until {_day(until)}" if until else "is closed"
    # Only by email: they cannot open the bell any more.
    background_tasks.add_task(
        send_email,
        user.email,
        "Your KenaBecha JU account is closed",
        f"Your account {how_long}. {_reason(detail)}\n\n{APPEAL}",
    )
    return user


async def reopen_due(db: AsyncSession) -> int:
    """Opens the accounts whose time is over. Locked row by row, because every process asks."""
    due = (
        await db.execute(
            select(User)
            .where(User.closed_until <= datetime.now(UTC), User.is_active.is_(False), User.deleted_at.is_(None))
            .with_for_update(skip_locked=True, of=User)
        )
    ).scalars().all()
    for user in due:
        user.is_active = True
        user.closed_until = None
        # No actor: nobody did it. The record says so instead of naming the admin who closed it.
        db.add(
            AuditLog(
                actor_email="KenaBecha",
                actor_role="system",
                action=AuditAction.USER_REACTIVATED,
                target_type="user",
                target_id=user.id,
                target_label=user.email,
                detail={"time_over": True},
            )
        )
    await db.commit()
    return len(due)


async def watch_the_clock() -> None:
    """Runs for as long as the process lives. Nothing that goes wrong once may end it."""
    while True:
        try:
            async with async_session_maker() as db:
                await reopen_due(db)
        except Exception:  # noqa: BLE001 - tried again in a moment
            logger.exception("Looking for accounts to open again failed")
        await asyncio.sleep(LOOK_EVERY)
