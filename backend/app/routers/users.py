import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user
from app.core.errors import AppError, ErrorCode
from app.db.session import get_db
from app.models.user import User
from app.schemas.rating import RatingOut
from app.schemas.shop import ShopOut
from app.schemas.user import BlockedUserOut, UserProfileOut
from app.services import block_service, rating_service, shop_service

router = APIRouter(prefix="/users", tags=["users"])


# Above the route with the hole, which would take "blocked" for an id.
@router.get("/blocked", response_model=list[BlockedUserOut])
async def list_blocked(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> list[User]:
    """Whom I blocked, the newest first."""
    return await block_service.list_blocked(db, user)


@router.put("/{user_id}/block", status_code=status.HTTP_204_NO_CONTENT)
async def block_user(
    user_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> None:
    await block_service.block(db, user, user_id)


@router.delete("/{user_id}/block", status_code=status.HTTP_204_NO_CONTENT)
async def unblock_user(
    user_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> None:
    await block_service.unblock(db, user, user_id)


@router.get("/{user_id}", response_model=UserProfileOut)
async def get_user_profile(user_id: uuid.UUID, db: AsyncSession = Depends(get_db)) -> UserProfileOut:
    user = await db.get(User, user_id)
    if user is None or not user.is_active:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.USER_NOT_FOUND, "User not found")

    average_rating, rating_count = await rating_service.get_user_rating_summary(db, user.id)
    recent_ratings = await rating_service.list_user_ratings(db, user.id)
    shops = await shop_service.list_my_shops(db, user.id)

    shop_outs = []
    shop_ids = [shop.id for shop, _ in shops]
    shop_ratings = await rating_service.get_shops_rating_summaries(db, shop_ids)
    
    for shop, listing_count in shops:
        shop_avg, shop_rating_count = shop_ratings.get(shop.id, (None, 0))
        shop_outs.append(
            ShopOut.model_validate(shop, from_attributes=True).model_copy(
                update={
                    "listing_count": listing_count,
                    "average_rating": shop_avg,
                    "rating_count": shop_rating_count,
                }
            )
        )

    return UserProfileOut(
        id=user.id,
        full_name=user.full_name,
        avatar_url=user.avatar_url,
        email=user.email,
        phone=user.phone,
        whatsapp_number=user.whatsapp_number,
        student_id=user.student_id,
        registration_no=user.registration_no,
        hall=user.hall,
        session=user.session,
        bio=user.bio,
        department=user.department,
        batch=user.batch,
        profile_complete=user.profile_complete,
        ju_verified=user.ju_verified,
        created_at=user.created_at,
        average_rating=average_rating,
        rating_count=rating_count,
        recent_ratings=[RatingOut.model_validate(r) for r in recent_ratings],
        shops=shop_outs,
    )
