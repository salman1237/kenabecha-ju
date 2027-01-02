"""What the admin panel knows about people. Chats are only counted here: what was said in them is never read."""

import uuid
from datetime import UTC, datetime, timedelta
from typing import get_args

from fastapi import status
from sqlalchemy import ColumnElement, Select, and_, case, exists, func, or_, select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, ErrorCode
from app.models.audit import AuditLog
from app.models.conversation import Conversation, Message
from app.models.listing import Listing, ListingStatus
from app.models.rating import Rating
from app.models.report import Report
from app.models.shop import Shop
from app.models.token import RefreshToken
from app.models.user import User
from app.schemas.admin import PathStep
from app.services import settings_service
from app.websocket.manager import manager

#: Of each kind, on the page of one person. The long lists have search.
ROWS = 20

#: What `User.profile_complete` asks for, under the names that the page translates.
DETAILS = {
    "phone": "phone",
    "registration_no": "registration_no",
    "hall": "hall_id",
    "department": "department_id",
    "batch": "batch",
}
#: A JU email says who they are. The number may belong to another account of theirs, and the hall nobody knows.
NOT_ASKED = {"registration_no", "hall"}


def missing_details(user: User) -> list[str]:
    return [
        name
        for name, field in DETAILS.items()
        if not getattr(user, field) and not (user.ju_verified and name in NOT_ASKED)
    ]


_filled = [
    func.coalesce(User.phone, "") != "",
    User.department_id.is_not(None),
    func.coalesce(User.batch, 0) != 0,
    or_(User.ju_verified, and_(func.coalesce(User.registration_no, "") != "", User.hall_id.is_not(None))),
]
_their_shops = select(Shop.id).where(Shop.owner_id == User.id).correlate(User)
_listed = exists().where(or_(Listing.seller_id == User.id, Listing.shop_id.in_(_their_shops)))
#: The last step somebody took on the way from signing up to a first sale. Looked at from the end: who sold something
#: outside the chat is not somebody whom nobody asked.
STEP = case(
    (_listed.where(Listing.status.in_([ListingStatus.sold, ListingStatus.out_of_stock])), "sold"),
    (
        exists().where(
            Conversation.seller_id == User.id,
            Message.conversation_id == Conversation.id,
            Message.sender_id == Conversation.buyer_id,
        ),
        "asked",
    ),
    (_listed, "listed"),
    # The form asks for them before the email is confirmed, and nobody gets in without that.
    (and_(User.is_verified, *_filled), "details"),
    (User.is_verified, "confirmed"),
    else_="signed_up",
)


def joined_within(days: int) -> ColumnElement[bool]:
    return User.created_at >= datetime.now(UTC) - timedelta(days=days)


async def path(db: AsyncSession, days: int | None = None) -> dict:
    """How many people came to each step, and how many of them went no further."""
    who = [User.deleted_at.is_(None)]
    if days is not None:
        who.append(joined_within(days))
    people = select(User.id, STEP.label("step")).where(*who).subquery()
    stopped = dict((await db.execute(select(people.c.step, func.count()).group_by(people.c.step))).all())
    counts = [stopped.get(step, 0) for step in get_args(PathStep)]
    wrote = exists().where(
        Conversation.buyer_id == people.c.id,
        Message.conversation_id == Conversation.id,
        Message.sender_id == people.c.id,
    )
    return {
        "days": days,
        "steps": [
            {"step": step, "reached": sum(counts[i:]), "stopped": counts[i]} for i, step in enumerate(get_args(PathStep))
        ],
        "buyers": await db.scalar(
            select(func.count())
            .select_from(people)
            .where(people.c.step.in_(["signed_up", "confirmed", "details"]), wrote)
        ),
    }


async def unanswered_chats(db: AsyncSession) -> Select:
    """Chats about something still on sale in which the buyer had the last word, and that a while ago (Admin,
    Settings)."""
    hours = await settings_service.get(db, "answer_hours")
    last = (
        select(Message.conversation_id, Message.sender_id, Message.created_at)
        .ext(distinct_on(Message.conversation_id))
        .order_by(Message.conversation_id, Message.created_at.desc())
        .subquery()
    )
    return (
        select(Conversation.id, Conversation.seller_id, last.c.created_at.label("since"))
        .join(last, last.c.conversation_id == Conversation.id)
        .join(Listing, Listing.id == Conversation.listing_id)
        .join(User, User.id == Conversation.buyer_id)
        .where(
            last.c.sender_id == Conversation.buyer_id,
            last.c.created_at < datetime.now(UTC) - timedelta(hours=hours),
            Listing.status == ListingStatus.active,
            User.deleted_at.is_(None),
        )
    )


def listings_of(user_id: uuid.UUID) -> ColumnElement[bool]:
    """What somebody put on sale, and everything in their shops, whoever of the team put it there."""
    return or_(Listing.seller_id == user_id, Listing.shop_id.in_(select(Shop.id).where(Shop.owner_id == user_id)))


async def _count(db: AsyncSession, query: Select) -> int:
    return await db.scalar(select(func.count()).select_from(query.order_by(None).subquery())) or 0


async def _newest(db: AsyncSession, model, *where) -> tuple[list, int]:
    """The newest rows of a kind, and how many there are."""
    query = select(model).where(*where)
    rows = await db.execute(query.order_by(model.created_at.desc(), model.id).limit(ROWS))
    return list(rows.scalars().unique().all()), await _count(db, query.with_only_columns(model.id))


def _shops_of(user_id: uuid.UUID) -> Select:
    return select(Shop.id).where(Shop.owner_id == user_id)


def _listings_of(user_id: uuid.UUID) -> Select:
    return select(Listing.id).where(listings_of(user_id))


def _reports_about(user_id: uuid.UUID) -> ColumnElement[bool]:
    """Also about what they sell and about their shops."""
    return or_(
        Report.target_user_id == user_id,
        Report.target_shop_id.in_(_shops_of(user_id)),
        Report.target_listing_id.in_(_listings_of(user_id)),
    )


def _record_of(user_id: uuid.UUID) -> ColumnElement[bool]:
    return or_(
        AuditLog.target_id == user_id,
        AuditLog.target_id.in_(_shops_of(user_id)),
        AuditLog.target_id.in_(_listings_of(user_id)),
    )


async def person_record(db: AsyncSession, user_id: uuid.UUID) -> dict:
    """What was reported about somebody, and what the team did about it."""
    reports, _ = await _newest(db, Report, _reports_about(user_id))
    record, _ = await _newest(db, AuditLog, _record_of(user_id))
    return {"reports": reports, "record": record}


async def person(db: AsyncSession, user_id: uuid.UUID) -> dict:
    user = await db.get(User, user_id)
    if user is None or user.is_deleted:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.USER_NOT_FOUND, "User not found")

    shop_ids = _shops_of(user_id)
    theirs = listings_of(user_id)

    listings, listing_count = await _newest(db, Listing, theirs)
    shops, shop_count = await _newest(db, Shop, Shop.owner_id == user_id)
    about, about_count = await _newest(db, Report, _reports_about(user_id))
    made, made_count = await _newest(db, Report, Report.reporter_id == user_id)
    about_them = and_(
        Rating.hidden_at.is_(None), or_(Rating.target_user_id == user_id, Rating.target_shop_id.in_(shop_ids))
    )
    ratings, rating_count = await _newest(db, Rating, about_them)
    record, _ = await _newest(db, AuditLog, _record_of(user_id))

    by_status = dict(
        (await db.execute(select(Listing.status, func.count()).where(theirs).group_by(Listing.status))).all()
    )
    waiting = (await unanswered_chats(db)).subquery()
    # A chat opens with the first look at the "message" button. Only one in which somebody wrote is a chat.
    written = select(Conversation.id).where(Conversation.id.in_(select(Message.conversation_id)))
    average = await db.scalar(select(func.avg(Rating.stars)).where(about_them))
    return {
        "user": user,
        "limited": user.limited_until is not None and user.limited_until > datetime.now(UTC),
        "missing": missing_details(user),
        "online": await manager.is_online(user_id),
        "last_seen_at": await db.scalar(
            select(func.max(RefreshToken.issued_at)).where(RefreshToken.user_id == user_id)
        ),
        "average_rating": None if average is None else float(average),
        "rating_count": rating_count,
        "counts": {
            "listings": listing_count,
            "active_listings": by_status.get(ListingStatus.active, 0),
            "sold_listings": by_status.get(ListingStatus.sold, 0) + by_status.get(ListingStatus.out_of_stock, 0),
            "shops": shop_count,
            "chats_as_seller": await _count(db, written.where(Conversation.seller_id == user_id)),
            "chats_as_buyer": await _count(db, written.where(Conversation.buyer_id == user_id)),
            "unanswered": await _count(db, select(waiting.c.id).where(waiting.c.seller_id == user_id)),
            "messages_sent": await _count(db, select(Message.id).where(Message.sender_id == user_id)),
            "reports_about": about_count,
            "reports_made": made_count,
        },
        "listings": listings,
        "shops": shops,
        "reports_about": about,
        "reports_made": made,
        "ratings": ratings,
        "record": record,
    }
