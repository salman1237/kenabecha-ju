import re
import uuid
from datetime import UTC, datetime

from fastapi import status
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.bangla import to_latin
from app.core.errors import AppError, ErrorCode
from app.core.search import LIKE_ESCAPE, like_contains
from app.models.follow import ShopFollow
from app.models.listing import Listing, ListingImage, ListingStatus
from app.models.rating import Rating
from app.models.shop import Shop, ShopOldSlug
from app.models.shop_collaborator import ShopCollaborator, ShopCollaboratorStatus
from app.models.user import User
from app.schemas.shop import ShopCreate, ShopUpdate
from app.services import announce_service, media_service

SLUG_INVALID_CHARS = re.compile(r"[^a-z0-9]+")


#: Pages of the website and routes of the API that stand where the link of a shop would.
_PAGES = {"mine", "dashboard", "invites"}


def _slugify(name: str) -> str:
    # "দ্যুতি-Duti" has chosen its link already. Only a name without English letters is spelled out.
    words = name if re.search("[a-zA-Z]", name) else to_latin(name)
    # Room for the number that keeps two shops apart.
    slug = SLUG_INVALID_CHARS.sub("-", words.lower())[:150].strip("-")
    return slug or "shop"


async def _is_free(db: AsyncSession, slug: str, shop_id: uuid.UUID | None) -> bool:
    """An old link of another shop is not free: people shared it. One of its own a shop may take back."""
    if slug in _PAGES:
        return False
    if await db.scalar(select(Shop.id).where(Shop.slug == slug)):
        return False
    owner = await db.scalar(select(ShopOldSlug.shop_id).where(ShopOldSlug.slug == slug))
    return owner is None or owner == shop_id


async def _unique_slug(db: AsyncSession, base_slug: str, shop_id: uuid.UUID | None = None) -> str:
    slug = base_slug
    suffix = 1
    while not await _is_free(db, slug, shop_id):
        suffix += 1
        slug = f"{base_slug}-{suffix}"
    return slug


async def _follow_the_name(db: AsyncSession, shop: Shop, name: str) -> None:
    """A new name gives a new link. The one before keeps leading here."""
    base = _slugify(name)
    if re.fullmatch(rf"{re.escape(base)}(-\d+)?", shop.slug):
        return
    before, shop.slug = shop.slug, await _unique_slug(db, base, shop.id)
    await db.execute(delete(ShopOldSlug).where(ShopOldSlug.slug == shop.slug))
    db.add(ShopOldSlug(slug=before, shop_id=shop.id))


async def create_shop(db: AsyncSession, owner: User, payload: ShopCreate) -> Shop:
    slug = await _unique_slug(db, _slugify(payload.shop_name))
    shop = Shop(
        owner_id=owner.id,
        shop_name=payload.shop_name,
        slug=slug,
        description=payload.description,
        shop_type=payload.shop_type,
    )
    db.add(shop)
    await db.flush()
    await announce_service.new_shop(db, shop)
    await db.commit()
    await db.refresh(shop)
    return shop


async def listing_counts(db: AsyncSession, shop_ids: list[uuid.UUID]) -> dict[uuid.UUID, int]:
    """Listings on sale per shop, in one grouped query."""
    if not shop_ids:
        return {}
    result = await db.execute(
        select(Listing.shop_id, func.count(Listing.id))
        .where(Listing.shop_id.in_(shop_ids), Listing.status == ListingStatus.active)
        .group_by(Listing.shop_id)
    )
    return dict(result.all())


async def list_shops(
    db: AsyncSession, skip: int = 0, limit: int = 50, q: str | None = None
) -> list[tuple[Shop, int]]:
    query = select(Shop).where(Shop.is_active.is_(True))
    if q:
        like = like_contains(q)
        query = query.where(
            Shop.shop_name.ilike(like, escape=LIKE_ESCAPE) | Shop.description.ilike(like, escape=LIKE_ESCAPE)
        )
    result = await db.execute(query.order_by(Shop.created_at.desc()).offset(skip).limit(limit))
    shops = list(result.scalars().all())
    counts = await listing_counts(db, [s.id for s in shops])
    return [(shop, counts.get(shop.id, 0)) for shop in shops]


async def list_my_shops(db: AsyncSession, user_id: uuid.UUID) -> list[tuple[Shop, int]]:
    """A user's own dashboard: shops they own, plus shops they've been
    accepted onto as a collaborator -- both belong on "my shops", just
    with different actions available once there (enforced by
    get_owned_shop/get_shop_with_access, not by this listing)."""
    collaborator_shop_ids = select(ShopCollaborator.shop_id).where(
        ShopCollaborator.user_id == user_id, ShopCollaborator.status == ShopCollaboratorStatus.accepted
    )
    result = await db.execute(
        select(Shop)
        .where(
            Shop.is_active.is_(True),
            (Shop.owner_id == user_id) | (Shop.id.in_(collaborator_shop_ids)),
        )
        .order_by(Shop.created_at)
    )
    shops = list(result.scalars().all())
    counts = await listing_counts(db, [s.id for s in shops])
    return [(shop, counts.get(shop.id, 0)) for shop in shops]


async def get_shop_by_slug(db: AsyncSession, slug: str) -> tuple[Shop, int]:
    result = await db.execute(select(Shop).where(Shop.slug == slug, Shop.is_active.is_(True)))
    shop = result.scalar_one_or_none()
    if shop is None:
        # The answer carries the link of today, so whoever asks can go there.
        old = select(Shop).join(ShopOldSlug, ShopOldSlug.shop_id == Shop.id)
        shop = await db.scalar(old.where(ShopOldSlug.slug == slug, Shop.is_active.is_(True)))
    if shop is None:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.SHOP_NOT_FOUND, "Shop not found")
    counts = await listing_counts(db, [shop.id])
    return shop, counts.get(shop.id, 0)


async def get_shops_follower_counts(
    db: AsyncSession, shop_ids: list[uuid.UUID]
) -> dict[uuid.UUID, int]:
    """Follower count per shop, in one grouped query.

    A card that shows followers must not cost one query per card — that's the
    N+1 pattern already removed from the per-shop rating lookups.
    """
    if not shop_ids:
        return {}
    result = await db.execute(
        select(ShopFollow.shop_id, func.count())
        .where(ShopFollow.shop_id.in_(shop_ids))
        .group_by(ShopFollow.shop_id)
    )
    return {row[0]: row[1] for row in result.all()}


async def get_shops_preview_images(
    db: AsyncSession, shop_ids: list[uuid.UUID], per_shop: int = 3
) -> dict[uuid.UUID, list[str]]:
    """The first photo of the goods a shop puts first, for its card. One query for all shops."""
    if not shop_ids:
        return {}
    first_photo = (
        select(Listing.id, Listing.shop_id, Listing.sort_order, Listing.created_at, ListingImage.image_url)
        .join(ListingImage, ListingImage.listing_id == Listing.id)
        .where(Listing.shop_id.in_(shop_ids), Listing.status == ListingStatus.active)
        .distinct(Listing.id)
        .order_by(Listing.id, ListingImage.sort_order)
        .subquery()
    )
    place = func.row_number().over(
        partition_by=first_photo.c.shop_id,
        order_by=(first_photo.c.sort_order, first_photo.c.created_at.desc()),
    )
    numbered = select(first_photo.c.shop_id, first_photo.c.image_url, place.label("place")).subquery()
    rows = await db.execute(
        select(numbered.c.shop_id, numbered.c.image_url)
        .where(numbered.c.place <= per_shop)
        .order_by(numbered.c.place)
    )
    images: dict[uuid.UUID, list[str]] = {}
    for shop_id, image_url in rows:
        images.setdefault(shop_id, []).append(image_url)
    return images


async def get_shop_stats(db: AsyncSession, shop: Shop) -> dict:
    """Public storefront figures. `sold_count` is a real trust signal
    (this shop completes trades), which a raw active-listing count isn't."""
    active = (
        await db.execute(
            select(func.count())
            .select_from(Listing)
            .where(
                Listing.shop_id == shop.id,
                Listing.status == ListingStatus.active,
                Listing.deleted_at.is_(None),
            )
        )
    ).scalar_one()

    sold = (
        await db.execute(
            select(func.count())
            .select_from(Listing)
            .where(
                Listing.shop_id == shop.id,
                Listing.status.in_([ListingStatus.sold, ListingStatus.out_of_stock]),
                Listing.deleted_at.is_(None),
            )
        )
    ).scalar_one()

    followers = (
        await db.execute(
            select(func.count()).select_from(ShopFollow).where(ShopFollow.shop_id == shop.id)
        )
    ).scalar_one()

    reviews = (
        await db.execute(select(func.count()).select_from(Rating).where(Rating.target_shop_id == shop.id, Rating.hidden_at.is_(None)))
    ).scalar_one()

    return {
        "active_listings": active,
        "sold_count": sold,
        "followers": followers,
        "review_count": reviews,
    }


async def toggle_follow(db: AsyncSession, user: User, shop: Shop) -> bool:
    """Follows/unfollows, returning the resulting state. A shop owner
    following their own shop is pointless, so it's rejected outright."""
    if shop.owner_id == user.id:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.OWN_SHOP, "You can't follow your own shop")

    existing = (
        await db.execute(
            select(ShopFollow).where(ShopFollow.user_id == user.id, ShopFollow.shop_id == shop.id)
        )
    ).scalar_one_or_none()

    if existing is not None:
        await db.delete(existing)
        await db.commit()
        return False

    db.add(ShopFollow(user_id=user.id, shop_id=shop.id))
    await db.commit()
    return True


async def is_following(db: AsyncSession, user_id: uuid.UUID, shop_id: uuid.UUID) -> bool:
    row = await db.execute(
        select(ShopFollow.id).where(ShopFollow.user_id == user_id, ShopFollow.shop_id == shop_id)
    )
    return row.scalar_one_or_none() is not None


async def followed_among(db: AsyncSession, user_id: uuid.UUID, shop_ids: list[uuid.UUID]) -> set[uuid.UUID]:
    rows = await db.execute(
        select(ShopFollow.shop_id).where(ShopFollow.user_id == user_id, ShopFollow.shop_id.in_(shop_ids))
    )
    return set(rows.scalars())


async def get_owned_shop(db: AsyncSession, shop_id: uuid.UUID, owner: User) -> Shop:
    """Strictly the owner -- deleting the shop and managing its
    collaborators stay owner-only, unlike day-to-day operation."""
    shop = await db.get(Shop, shop_id)
    if shop is None or not shop.is_active:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.SHOP_NOT_FOUND, "Shop not found")
    if shop.owner_id != owner.id:
        raise AppError(status.HTTP_403_FORBIDDEN, ErrorCode.FORBIDDEN, "You don't own this shop")
    return shop


async def has_shop_access(db: AsyncSession, shop_id: uuid.UUID, user_id: uuid.UUID) -> bool:
    """Owner or accepted collaborator. Pending/declined invites grant nothing.
    Checks ownership too (not just the collaborator table) so callers like
    get_owned_listing can use this as the one true "can this person operate
    on this shop" check -- including for content a *different* collaborator
    created, which is the whole point of sharing shop management."""
    result = await db.execute(select(Shop.owner_id).where(Shop.id == shop_id))
    owner_id = result.scalar_one_or_none()
    if owner_id is None:
        return False
    if owner_id == user_id:
        return True
    result = await db.execute(
        select(ShopCollaborator.id).where(
            ShopCollaborator.shop_id == shop_id,
            ShopCollaborator.user_id == user_id,
            ShopCollaborator.status == ShopCollaboratorStatus.accepted,
        )
    )
    return result.scalar_one_or_none() is not None


def managed_shop_ids_select(user_id: uuid.UUID):
    """Shops this user can operate on: owns, or is an accepted collaborator
    of. A composable Select (mirrors the collaborator-half of
    list_my_shops's own query) -- callers either fold it straight into
    another query's `.in_(...)` or execute it directly to materialize the
    ids, e.g. for widening chat's conversation list beyond the single
    `seller_id` a conversation happens to be stamped with."""
    collaborator_shop_ids = select(ShopCollaborator.shop_id).where(
        ShopCollaborator.user_id == user_id, ShopCollaborator.status == ShopCollaboratorStatus.accepted
    )
    return select(Shop.id).where((Shop.owner_id == user_id) | (Shop.id.in_(collaborator_shop_ids)))


async def team_member_ids(db: AsyncSession, shop_id: uuid.UUID) -> list[uuid.UUID]:
    """Everyone who should hear about something happening to this shop: the
    owner plus every accepted collaborator. Used to fan out chat
    notifications so a buyer's message reaches the whole team, not just
    whichever one person a conversation happens to be stamped with as
    `seller_id`."""
    result = await db.execute(select(Shop.owner_id).where(Shop.id == shop_id))
    owner_id = result.scalar_one_or_none()
    if owner_id is None:
        return []
    result = await db.execute(
        select(ShopCollaborator.user_id).where(
            ShopCollaborator.shop_id == shop_id,
            ShopCollaborator.status == ShopCollaboratorStatus.accepted,
        )
    )
    return [owner_id, *result.scalars().all()]


async def get_shop_with_access(db: AsyncSession, shop_id: uuid.UUID, user: User) -> Shop:
    """Owner or accepted collaborator -- day-to-day shop operation (editing
    the shop, its listings, its posts). Everything a collaborator does
    routes through this instead of get_owned_shop."""
    shop = await db.get(Shop, shop_id)
    if shop is None or not shop.is_active:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.SHOP_NOT_FOUND, "Shop not found")
    if shop.owner_id == user.id or await has_shop_access(db, shop_id, user.id):
        return shop
    raise AppError(status.HTTP_403_FORBIDDEN, ErrorCode.FORBIDDEN, "You don't have access to this shop")


async def invite_collaborator(db: AsyncSession, shop: Shop, inviter: User, email: str) -> tuple[ShopCollaborator, User]:
    """Invite by exact email match only -- see ShopCollaboratorInviteIn for
    why this isn't a fuzzy search. Re-inviting someone who previously
    declined resets their row to pending rather than creating a second one,
    since (shop_id, user_id) is unique."""
    result = await db.execute(select(User).where(User.email == email))
    target = result.scalar_one_or_none()
    if target is None:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.NO_SUCH_EMAIL, "No user found with that email")
    if target.id == shop.owner_id:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.ALREADY_MEMBER, "That's already the shop owner")

    existing = (
        await db.execute(
            select(ShopCollaborator).where(
                ShopCollaborator.shop_id == shop.id, ShopCollaborator.user_id == target.id
            )
        )
    ).scalar_one_or_none()

    if existing is not None:
        if existing.status == ShopCollaboratorStatus.accepted:
            raise AppError(
                status.HTTP_400_BAD_REQUEST, ErrorCode.ALREADY_MEMBER, "This person already manages the shop"
            )
        if existing.status == ShopCollaboratorStatus.pending:
            raise AppError(
                status.HTTP_400_BAD_REQUEST,
                ErrorCode.INVITE_PENDING,
                "An invite is already pending for this person",
            )
        existing.status = ShopCollaboratorStatus.pending
        existing.invited_by = inviter.id
        existing.responded_at = None
        collaborator = existing
    else:
        collaborator = ShopCollaborator(shop_id=shop.id, user_id=target.id, invited_by=inviter.id)
        db.add(collaborator)

    await db.commit()
    await db.refresh(collaborator)
    return collaborator, target


async def list_collaborators(db: AsyncSession, shop_id: uuid.UUID) -> list[ShopCollaborator]:
    result = await db.execute(
        select(ShopCollaborator)
        .where(ShopCollaborator.shop_id == shop_id, ShopCollaborator.status != ShopCollaboratorStatus.declined)
        .order_by(ShopCollaborator.created_at)
    )
    return list(result.scalars().all())


async def list_pending_invites_for_user(db: AsyncSession, user_id: uuid.UUID) -> list[ShopCollaborator]:
    # ShopCollaborator.shop is selectin-eager by default, but that doesn't
    # cascade to shop.owner -- the router needs the inviting shop's owner
    # name, so that hop is loaded explicitly here rather than lazily
    # (which would raise outside an active sync context under asyncpg).
    result = await db.execute(
        select(ShopCollaborator)
        .where(ShopCollaborator.user_id == user_id, ShopCollaborator.status == ShopCollaboratorStatus.pending)
        .options(selectinload(ShopCollaborator.shop).selectinload(Shop.owner))
        .order_by(ShopCollaborator.created_at.desc())
    )
    return list(result.scalars().all())


async def get_own_invite(db: AsyncSession, invite_id: uuid.UUID, user: User) -> ShopCollaborator:
    invite = await db.get(ShopCollaborator, invite_id)
    if invite is None or invite.user_id != user.id:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.NOT_FOUND, "Invite not found")
    if invite.status != ShopCollaboratorStatus.pending:
        raise AppError(
            status.HTTP_400_BAD_REQUEST,
            ErrorCode.INVITE_ANSWERED,
            "This invite has already been responded to",
        )
    return invite


async def respond_to_invite(db: AsyncSession, invite: ShopCollaborator, accept: bool) -> ShopCollaborator:
    invite.status = ShopCollaboratorStatus.accepted if accept else ShopCollaboratorStatus.declined
    invite.responded_at = datetime.now(UTC)
    await db.commit()
    await db.refresh(invite)
    return invite


async def get_shop_collaborator(db: AsyncSession, shop_id: uuid.UUID, collaborator_id: uuid.UUID) -> ShopCollaborator:
    collaborator = await db.get(ShopCollaborator, collaborator_id)
    if collaborator is None or collaborator.shop_id != shop_id:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.NOT_FOUND, "Collaborator not found")
    return collaborator


async def get_own_membership(db: AsyncSession, shop_id: uuid.UUID, user: User) -> ShopCollaborator:
    result = await db.execute(
        select(ShopCollaborator).where(
            ShopCollaborator.shop_id == shop_id,
            ShopCollaborator.user_id == user.id,
            ShopCollaborator.status == ShopCollaboratorStatus.accepted,
        )
    )
    membership = result.scalar_one_or_none()
    if membership is None:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.NOT_FOUND, "Collaborator not found")
    return membership


async def remove_collaborator(db: AsyncSession, collaborator: ShopCollaborator) -> None:
    await db.delete(collaborator)
    await db.commit()


async def update_shop(db: AsyncSession, shop: Shop, payload: ShopUpdate) -> Shop:
    data = payload.model_dump(exclude_unset=True)
    if "shop_name" in data and data["shop_name"] != shop.shop_name:
        await _follow_the_name(db, shop, data["shop_name"])
    for field, value in data.items():
        setattr(shop, field, value)
    await db.commit()
    await db.refresh(shop)
    return shop


async def set_logo(db: AsyncSession, shop: Shop, image_url: str) -> Shop:
    previous = shop.logo_url
    shop.logo_url = image_url
    await db.commit()
    await db.refresh(shop)
    # After commit: a failed commit must not leave the row pointing at a
    # file that's already been unlinked.
    media_service.delete_media(previous)
    return shop


async def set_cover(db: AsyncSession, shop: Shop, image_url: str) -> Shop:
    previous = shop.cover_url
    shop.cover_url = image_url
    await db.commit()
    await db.refresh(shop)
    media_service.delete_media(previous)
    return shop


async def delete_shop(db: AsyncSession, shop: Shop) -> None:
    shop.is_active = False
    shop.deleted_at = datetime.now(UTC)
    await db.commit()
