import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.dependencies import get_current_user, get_optional_user, get_seller
from app.core.errors import AppError, ErrorCode
from app.core.rate_limit import LIMIT_UPLOADS
from app.db.session import get_db
from app.models.notification import NotificationType
from app.models.shop import Shop
from app.models.user import User
from app.schemas.rating import RatingOut
from app.schemas.shop import (
    RateableListingOut,
    ShopCollaboratorInviteIn,
    ShopCollaboratorOut,
    ShopCollaboratorRespondIn,
    ShopCreate,
    ShopInviteOut,
    ShopOut,
    ShopStatsOut,
    ShopUpdate,
)
from app.services import media_service, notification_service, rating_service, shop_service

router = APIRouter(prefix="/shops", tags=["shops"])
settings = get_settings()


def _collaborator_to_out(collaborator) -> ShopCollaboratorOut:
    return ShopCollaboratorOut(
        id=collaborator.id,
        shop_id=collaborator.shop_id,
        user_id=collaborator.user_id,
        status=collaborator.status.value,
        created_at=collaborator.created_at,
        responded_at=collaborator.responded_at,
        user_full_name=collaborator.user.full_name,
        user_email=collaborator.user.email,
        user_avatar_url=collaborator.user.avatar_url,
    )


def _to_out(
    shop,
    listing_count: int = 0,
    average_rating: float | None = None,
    rating_count: int = 0,
    follower_count: int = 0,
    preview_images: list[str] | None = None,
    is_following: bool | None = None,
) -> ShopOut:
    return ShopOut.model_validate(shop, from_attributes=True).model_copy(
        update={
            "listing_count": listing_count,
            "average_rating": average_rating,
            "rating_count": rating_count,
            "follower_count": follower_count,
            "preview_images": preview_images or [],
            "is_following": is_following,
        }
    )


@router.post("", response_model=ShopOut, status_code=status.HTTP_201_CREATED)
async def create_shop(
    payload: ShopCreate, user: User = Depends(get_seller), db: AsyncSession = Depends(get_db)
) -> ShopOut:
    shop = await shop_service.create_shop(db, user, payload)
    return _to_out(shop)


@router.get("", response_model=list[ShopOut])
async def list_shops(
    skip: int = 0,
    limit: int = 50,
    q: str | None = None,
    user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
) -> list[ShopOut]:
    shops = await shop_service.list_shops(db, skip, limit, q)
    result = []
    shop_ids = [shop.id for shop, _ in shops]
    ratings = await rating_service.get_shops_rating_summaries(db, shop_ids)
    followers = await shop_service.get_shops_follower_counts(db, shop_ids)
    previews = await shop_service.get_shops_preview_images(db, shop_ids)
    followed = await shop_service.followed_among(db, user.id, shop_ids) if user else None
    for shop, count in shops:
        avg, rcount = ratings.get(shop.id, (None, 0))
        result.append(
            _to_out(
                shop,
                count,
                avg,
                rcount,
                followers.get(shop.id, 0),
                previews.get(shop.id, []),
                None if followed is None else shop.id in followed,
            )
        )
    return result


@router.get("/mine", response_model=list[ShopOut])
async def list_my_shops(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[ShopOut]:
    shops = await shop_service.list_my_shops(db, user.id)
    result = []
    shop_ids = [shop.id for shop, _ in shops]
    ratings = await rating_service.get_shops_rating_summaries(db, shop_ids)
    followers = await shop_service.get_shops_follower_counts(db, shop_ids)
    for shop, count in shops:
        avg, rcount = ratings.get(shop.id, (None, 0))
        result.append(_to_out(shop, count, avg, rcount, followers.get(shop.id, 0)))
    return result


@router.get("/{slug}", response_model=ShopOut)
async def get_shop(slug: str, db: AsyncSession = Depends(get_db)) -> ShopOut:
    shop, count = await shop_service.get_shop_by_slug(db, slug)
    avg, rcount = await rating_service.get_shop_rating_summary(db, shop.id)
    followers = await shop_service.get_shops_follower_counts(db, [shop.id])
    return _to_out(shop, count, avg, rcount, followers.get(shop.id, 0))


@router.get("/{slug}/stats", response_model=ShopStatsOut)
async def get_shop_stats(
    slug: str,
    user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
) -> ShopStatsOut:
    shop, _ = await shop_service.get_shop_by_slug(db, slug)
    stats = await shop_service.get_shop_stats(db, shop)
    avg, _count = await rating_service.get_shop_rating_summary(db, shop.id)

    rateable = (
        await rating_service.find_rateable_listing_for_shop(db, shop.id, user) if user else None
    )

    return ShopStatsOut(
        **stats,
        average_rating=avg,
        # None (not False) when anonymous, so the UI can prompt a login
        # rather than render a misleading "Following" state.
        is_following=(await shop_service.is_following(db, user.id, shop.id)) if user else None,
        rateable_listing=RateableListingOut(id=rateable.id, title=rateable.title) if rateable else None,
    )


@router.post("/{shop_id}/follow", response_model=dict)
async def toggle_follow(
    shop_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    shop = await db.get(Shop, shop_id)
    if shop is None or not shop.is_active:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.SHOP_NOT_FOUND, "Shop not found")
    following = await shop_service.toggle_follow(db, user, shop)
    return {"following": following}


@router.get("/{slug}/reviews", response_model=list[RatingOut])
async def get_shop_reviews(slug: str, db: AsyncSession = Depends(get_db)) -> list[RatingOut]:
    shop, _ = await shop_service.get_shop_by_slug(db, slug)
    reviews = await rating_service.list_shop_ratings(db, shop.id)
    return [RatingOut.model_validate(r) for r in reviews]


@router.patch("/{shop_id}", response_model=ShopOut)
async def update_shop(
    shop_id: uuid.UUID,
    payload: ShopUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ShopOut:
    shop = await shop_service.get_shop_with_access(db, shop_id, user)
    shop = await shop_service.update_shop(db, shop, payload)
    return _to_out(shop)


@router.post(
    "/{shop_id}/logo",
    response_model=ShopOut,
    dependencies=[LIMIT_UPLOADS],
)
async def upload_shop_logo(
    shop_id: uuid.UUID,
    file: UploadFile,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ShopOut:
    shop = await shop_service.get_shop_with_access(db, shop_id, user)
    image_url = await media_service.save_image(file, "shops")
    shop = await shop_service.set_logo(db, shop, image_url)
    return _to_out(shop)


@router.post(
    "/{shop_id}/cover",
    response_model=ShopOut,
    dependencies=[LIMIT_UPLOADS],
)
async def upload_shop_cover(
    shop_id: uuid.UUID,
    file: UploadFile,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ShopOut:
    shop = await shop_service.get_shop_with_access(db, shop_id, user)
    image_url = await media_service.save_image(file, "shops")
    shop = await shop_service.set_cover(db, shop, image_url)
    return _to_out(shop)


@router.delete("/{shop_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_shop(
    shop_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> None:
    shop = await shop_service.get_owned_shop(db, shop_id, user)
    await shop_service.delete_shop(db, shop)


# --- Collaborators: inviting other registered users to co-manage a shop ---
# Owner-only (matching get_owned_shop, not get_shop_with_access): a
# collaborator can run the shop day to day, but can't decide who else gets
# that same access, and can't invite themselves a permanent seat.


@router.get("/{shop_id}/collaborators", response_model=list[ShopCollaboratorOut])
async def list_collaborators(
    shop_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[ShopCollaboratorOut]:
    await shop_service.get_shop_with_access(db, shop_id, user)
    collaborators = await shop_service.list_collaborators(db, shop_id)
    return [_collaborator_to_out(c) for c in collaborators]


@router.post(
    "/{shop_id}/collaborators", response_model=ShopCollaboratorOut, status_code=status.HTTP_201_CREATED
)
async def invite_collaborator(
    shop_id: uuid.UUID,
    payload: ShopCollaboratorInviteIn,
    background_tasks: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ShopCollaboratorOut:
    shop = await shop_service.get_owned_shop(db, shop_id, user)
    collaborator, target = await shop_service.invite_collaborator(db, shop, user, payload.email)

    await notification_service.notify(
        db,
        background_tasks,
        target.id,
        NotificationType.shop_collaborator_invite,
        title=f"{user.full_name} invited you to help manage {shop.shop_name}",
        body="Open your invites to accept or decline.",
        link_url="/shops/invites",
        related_shop_id=shop.id,
        email_subject=f"You've been invited to help manage {shop.shop_name} on KenaBecha JU",
        email_body=(
            f"{user.full_name} invited you to help manage their shop \"{shop.shop_name}\" on KenaBecha JU.\n\n"
            f"Accept or decline at: {settings.FRONTEND_URL}/shops/invites"
        ),
    )
    return _collaborator_to_out(collaborator)


# Above the route with an id, which would otherwise read "me" as one.
@router.delete("/{shop_id}/collaborators/me", status_code=status.HTTP_204_NO_CONTENT)
async def leave_shop(
    shop_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> None:
    collaborator = await shop_service.get_own_membership(db, shop_id, user)
    await shop_service.remove_collaborator(db, collaborator)


@router.delete("/{shop_id}/collaborators/{collaborator_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_collaborator(
    shop_id: uuid.UUID,
    collaborator_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await shop_service.get_owned_shop(db, shop_id, user)
    collaborator = await shop_service.get_shop_collaborator(db, shop_id, collaborator_id)
    await shop_service.remove_collaborator(db, collaborator)
