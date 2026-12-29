"""Who does not want to hear from whom."""

import uuid

from fastapi import status
from sqlalchemy import and_, delete, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, ErrorCode
from app.models.block import UserBlock
from app.models.conversation import Conversation
from app.models.listing import Listing
from app.models.user import User
from app.services import shop_service


async def block(db: AsyncSession, user: User, other_id: uuid.UUID) -> None:
    if other_id == user.id:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.OWN_ACCOUNT, "You cannot block yourself")
    other = await db.get(User, other_id)
    if other is None or other.is_deleted:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.USER_NOT_FOUND, "User not found")
    await db.execute(insert(UserBlock).values(blocker_id=user.id, blocked_id=other_id).on_conflict_do_nothing())
    await db.commit()


async def unblock(db: AsyncSession, user: User, other_id: uuid.UUID) -> None:
    await db.execute(delete(UserBlock).where(UserBlock.blocker_id == user.id, UserBlock.blocked_id == other_id))
    await db.commit()


async def list_blocked(db: AsyncSession, user: User) -> list[User]:
    found = await db.execute(
        select(User)
        .join(UserBlock, UserBlock.blocked_id == User.id)
        .where(UserBlock.blocker_id == user.id)
        .order_by(UserBlock.created_at.desc())
    )
    return list(found.scalars().unique().all())


async def _between(db: AsyncSession, one: uuid.UUID, others: set[uuid.UUID]) -> bool:
    """In either direction: who blocks somebody does not write to them either."""
    found = await db.scalar(
        select(UserBlock.blocker_id)
        .where(
            or_(
                and_(UserBlock.blocker_id == one, UserBlock.blocked_id.in_(others)),
                and_(UserBlock.blocked_id == one, UserBlock.blocker_id.in_(others)),
            )
        )
        .limit(1)
    )
    return found is not None


async def _seller_side(db: AsyncSession, seller_id: uuid.UUID, shop_id: uuid.UUID | None) -> set[uuid.UUID]:
    """A shop answers as one, so a block by anybody on its team counts for the shop."""
    team = await shop_service.team_member_ids(db, shop_id) if shop_id is not None else []
    return {seller_id, *team}


async def closes_chat(db: AsyncSession, conversation: Conversation) -> bool:
    return await _between(
        db, conversation.buyer_id, await _seller_side(db, conversation.seller_id, conversation.shop_id)
    )


async def closes_listing(db: AsyncSession, listing: Listing, buyer: User) -> bool:
    return await _between(db, buyer.id, await _seller_side(db, listing.seller_id, listing.shop_id))


def refusal() -> AppError:
    """Says that it is so, and not who did it: the person who was blocked should not be able to tell."""
    return AppError(status.HTTP_403_FORBIDDEN, ErrorCode.BLOCKED, "You can't write to each other")
