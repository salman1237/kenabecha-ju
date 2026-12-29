"""How many people opened a message of the team."""

import hashlib
import uuid

from sqlalchemy import func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.broadcast import Broadcast, BroadcastOpen
from app.models.device_token import DeviceToken
from app.models.notification import Notification
from app.models.user import User


async def record(db: AsyncSession, broadcast_id: uuid.UUID, viewer: uuid.UUID | str) -> None:
    """In the caller's transaction. The same viewer counts once, from the phone and from the bell."""
    hashed = hashlib.sha256(f"{broadcast_id}:{viewer}".encode()).hexdigest()
    await db.execute(insert(BroadcastOpen).values(broadcast_id=broadcast_id, viewer=hashed).on_conflict_do_nothing())


async def opened_on_phone(db: AsyncSession, user: User | None, broadcast_id: uuid.UUID, fcm_token: str | None) -> None:
    """Quiet about what it does not know: the person has opened something and wants to see that, not an error."""
    if await db.get(Broadcast, broadcast_id) is None:
        return
    if user is not None:
        await record(db, broadcast_id, user.id)
        mine = (Notification.broadcast_id == broadcast_id, Notification.user_id == user.id)
        await db.execute(update(Notification).where(*mine).values(is_read=True))
    elif fcm_token and await db.scalar(select(DeviceToken.id).where(DeviceToken.fcm_token == fcm_token)):
        # Only a phone that we know, so that nobody can push the number up from outside.
        await record(db, broadcast_id, fcm_token)
    await db.commit()


async def counts(db: AsyncSession, broadcast_ids: list[uuid.UUID]) -> dict[uuid.UUID, int]:
    found = await db.execute(
        select(BroadcastOpen.broadcast_id, func.count())
        .where(BroadcastOpen.broadcast_id.in_(broadcast_ids))
        .group_by(BroadcastOpen.broadcast_id)
    )
    return {broadcast_id: n for broadcast_id, n in found.all()}
