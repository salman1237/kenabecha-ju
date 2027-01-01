"""The long lists of the admin panel. The page shows a part at a time, so searching, filtering and putting in order
happen here, over everything: a page that does it itself says "not there" about all it has not loaded."""

import uuid
from dataclasses import replace
from datetime import UTC, datetime, timedelta

from sqlalchemy import ColumnElement, Select, String, and_, cast, exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased, selectinload

from app.core.search import words_in
from app.models.audit import AuditLog
from app.models.category import Category
from app.models.listing import Listing, ListingStatus
from app.models.post import PostStatus, ShopPost, post_listings
from app.models.rating import Rating
from app.models.shop import Shop
from app.models.user import User, UserRole
from app.schemas.admin import ListAsk, PathStep
from app.services import admin_people_service, category_service, mark_service

# What each list can be put in order by, under the name that the API has for it. Small and big letters are the same.
LISTING_ORDER = {
    "title": func.lower(Listing.title),
    "price": func.coalesce(Listing.price, 0),
    "category": func.lower(Category.name),
    "status": cast(Listing.status, String),
    "views": Listing.view_count,
}
SHOP_ORDER = {
    "name": func.lower(Shop.shop_name),
    "type": func.lower(Shop.shop_type),
    "listings": select(func.count(Listing.id))
    .where(Listing.shop_id == Shop.id, Listing.status == ListingStatus.active)
    .correlate(Shop)
    .scalar_subquery(),
    "opened": Shop.created_at,
    "status": Shop.is_active,
}
USER_ORDER = {
    "name": func.lower(User.full_name),
    "student": User.student_id,
    "role": cast(User.role, String),
    "status": User.is_active,
    "joined": User.created_at,
}
POST_ORDER = {
    "title": func.lower(ShopPost.title),
    "shop": func.lower(Shop.shop_name),
    "status": cast(ShopPost.status, String),
    "items": select(func.count())
    .where(post_listings.c.post_id == ShopPost.id)
    .correlate(ShopPost)
    .scalar_subquery(),
    "sent": ShopPost.created_at,
}
REVIEW_ORDER = {"stars": Rating.stars, "sent": Rating.created_at}
AUDIT_ORDER = {
    "when": AuditLog.created_at,
    "who": func.lower(AuditLog.actor_email),
    "action": AuditLog.action,
    "target": func.lower(AuditLog.target_label),
}

def empty_shop() -> ColumnElement[bool]:
    """Open for more than a day, with nothing on sale."""
    return and_(
        Shop.is_active,
        Shop.created_at < datetime.now(UTC) - timedelta(days=1),
        ~exists().where(Listing.shop_id == Shop.id, Listing.status == ListingStatus.active),
    )


async def _part(
    db: AsyncSession, query: Select, ask: ListAsk, model, order: ColumnElement | None
) -> tuple[list, int]:
    """One part of the answer, and how many there are in all. Newest first, unless another order was asked for."""
    total = await db.scalar(select(func.count()).select_from(query.with_only_columns(model.id).subquery()))
    if order is not None:
        query = query.order_by((order.asc() if ask.up else order.desc()).nulls_last())
    # The id last, so that two rows of the same moment never change places between one part and the next.
    query = query.order_by(model.created_at.desc(), model.id).limit(ask.limit).offset(ask.offset)
    return list((await db.execute(query)).scalars().unique().all()), total or 0


async def listings(
    db: AsyncSession,
    ask: ListAsk,
    *,
    sort: str | None = None,
    status: ListingStatus | None = None,
    promoted: bool = False,
    category_id: uuid.UUID | None = None,
    uncategorized: bool = False,
    doubles: bool = False,
    mark: str | None = None,
    person_id: uuid.UUID | None = None,
) -> tuple[list[Listing], int]:
    """Also what is removed: this is for moderation, not for buyers."""
    query = (
        select(Listing)
        .join(Listing.seller)
        .outerjoin(Listing.shop)
        .outerjoin(Listing.category)
        .where(words_in(ask.q, Listing.title, User.full_name, Shop.shop_name))
    )
    if status is not None:
        query = query.where(Listing.status == status)
    if promoted:
        query = query.where(Listing.is_top | (Listing.featured_until > func.now()))
    if category_id is not None:
        category = await category_service.get(db, category_id)
        query = query.where(Listing.category_id.in_(await category_service.descendant_ids(db, category)))
    if uncategorized:
        query = query.where(Listing.category_id.is_(None))
    if doubles:
        query = query.where(Listing.status == ListingStatus.active, mark_service.DOUBLE)
    if mark is not None:
        query = query.where(await mark_service.marked(db, mark))
    if person_id is not None:
        query = query.where(admin_people_service.listings_of(person_id))
    return await _part(db, query, ask, Listing, LISTING_ORDER.get(sort))


async def shops(
    db: AsyncSession, ask: ListAsk, *, sort: str | None = None, shop_type: str | None = None, empty: bool = False
) -> tuple[list[Shop], int]:
    """Also what is removed."""
    query = select(Shop).where(words_in(ask.q, Shop.shop_name, Shop.shop_type))
    if shop_type:
        query = query.where(Shop.shop_type == shop_type)
    if empty:
        query = query.where(empty_shop())
    return await _part(db, query, ask, Shop, SHOP_ORDER.get(sort))


async def shop_types(db: AsyncSession) -> list[str]:
    """For the filter, from the shops themselves, so that it only offers what finds something."""
    found = await db.execute(select(Shop.shop_type).where(Shop.shop_type > "").distinct().order_by(Shop.shop_type))
    return list(found.scalars().all())


async def users(
    db: AsyncSession,
    ask: ListAsk,
    *,
    sort: str | None = None,
    role: UserRole | None = None,
    stopped: PathStep | None = None,
    joined_days: int | None = None,
    unanswered: bool = False,
) -> tuple[list[User], int]:
    # A deleted account is an empty row that only old chats and ratings need.
    query = select(User).where(
        User.deleted_at.is_(None), words_in(ask.q, User.full_name, User.email, User.student_id)
    )
    if role is not None:
        query = query.where(User.role == role)
    if stopped is not None:
        query = query.where(admin_people_service.STEP == stopped)
    if joined_days is not None:
        query = query.where(admin_people_service.joined_within(joined_days))
    if unanswered:
        query = query.where(User.id.in_(select((await admin_people_service.unanswered_chats(db)).subquery().c.seller_id)))
    return await _part(db, query, ask, User, USER_ORDER.get(sort))


async def posts(
    db: AsyncSession, ask: ListAsk, *, sort: str | None = None, status: PostStatus | None = None
) -> tuple[list[ShopPost], int]:
    query = (
        select(ShopPost)
        .join(ShopPost.shop)
        .where(ShopPost.deleted_at.is_(None), words_in(ask.q, ShopPost.title, Shop.shop_name))
    )
    if status is not None:
        query = query.where(ShopPost.status == status)
    return await _part(db, query, ask, ShopPost, POST_ORDER.get(sort))


async def reviews(
    db: AsyncSession, ask: ListAsk, *, sort: str | None = None, stars: int | None = None, hidden: bool | None = None
) -> tuple[list[Rating], int]:
    about = aliased(User)
    query = (
        select(Rating)
        .join(Rating.rater)
        .join(Rating.listing)
        .outerjoin(Rating.target_shop)
        .outerjoin(about, about.id == Rating.target_user_id)
        .where(words_in(ask.q, Rating.review_text, User.full_name, Listing.title, Shop.shop_name, about.full_name))
        .options(selectinload(Rating.listing), selectinload(Rating.target_shop), selectinload(Rating.target_user))
    )
    if stars is not None:
        query = query.where(Rating.stars == stars)
    if hidden is not None:
        query = query.where(Rating.hidden_at.is_not(None) if hidden else Rating.hidden_at.is_(None))
    return await _part(db, query, ask, Rating, REVIEW_ORDER.get(sort))


async def audit(
    db: AsyncSession,
    ask: ListAsk,
    *,
    sort: str | None = None,
    actor_id: uuid.UUID | None = None,
    action: str | None = None,
) -> tuple[list[AuditLog], int]:
    query = select(AuditLog).where(words_in(ask.q, AuditLog.actor_email, AuditLog.target_label))
    if actor_id is not None:
        query = query.where(AuditLog.actor_id == actor_id)
    if action:
        query = query.where(AuditLog.action == action)
    return await _part(db, query, replace(ask, limit=min(ask.limit, 200)), AuditLog, AUDIT_ORDER.get(sort))
