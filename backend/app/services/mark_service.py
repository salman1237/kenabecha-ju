"""What looks wrong about a listing. The site only marks it: nobody loses anything because a rule was wrong."""

import uuid

from sqlalchemy import ColumnElement, and_, exists, false, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.core.search import LIKE_ESCAPE, like_contains
from app.models.audit import AuditAction
from app.models.listing import Listing, ListingImage, ListingStatus
from app.models.user import User
from app.services import audit_service, listing_service, settings_service

MOST_WORDS = 100

_same = aliased(Listing)
#: On sale twice under the same name, by the same person in the same place. Both of them, so that staff can compare.
DOUBLE = exists().where(
    _same.id != Listing.id,
    _same.status == ListingStatus.active,
    _same.seller_id == Listing.seller_id,
    _same.shop_id.is_not_distinct_from(Listing.shop_id),
    func.lower(func.trim(_same.title)) == func.lower(func.trim(Listing.title)),
)


async def _rules(db: AsyncSession) -> dict[str, ColumnElement[bool]]:
    lines = str(await settings_service.get(db, "watched_words")).splitlines()
    words = [word for line in lines if (word := line.strip())][:MOST_WORDS]
    return {
        "watched": or_(
            false(),
            *(
                column.ilike(like_contains(word), escape=LIKE_ESCAPE)
                for word in words
                for column in (Listing.title, Listing.description)
            ),
        ),
        "double": DOUBLE,
        "no_category": Listing.category_id.is_(None),
        "no_photo": ~exists().where(ListingImage.listing_id == Listing.id),
    }


async def marked(db: AsyncSession, mark: str) -> ColumnElement[bool]:
    """On sale, with this mark, and not yet seen by staff."""
    rule = (await _rules(db))[mark]
    return and_(Listing.status == ListingStatus.active, Listing.checked_at.is_(None), rule)


async def of(db: AsyncSession, ids: list[uuid.UUID]) -> dict[uuid.UUID, list[str]]:
    """The marks of these listings."""
    rules = await _rules(db)
    rows = await db.execute(
        select(Listing.id, *(rule.label(name) for name, rule in rules.items())).where(
            Listing.id.in_(ids), Listing.status == ListingStatus.active, Listing.checked_at.is_(None)
        )
    )
    return {row.id: [name for name in rules if getattr(row, name)] for row in rows}


async def check(db: AsyncSession, listing_id: uuid.UUID, *, actor: User) -> Listing:
    """Somebody of the team looked at it, and it is fine."""
    listing = await listing_service.get_listing(db, listing_id)
    if listing.checked_at is None:
        listing.checked_at = func.now()
        audit_service.record(
            db,
            actor=actor,
            action=AuditAction.LISTING_CHECKED,
            target_type="listing",
            target_id=listing.id,
            target_label=listing.title,
        )
        await db.commit()
        await db.refresh(listing)
    return listing
