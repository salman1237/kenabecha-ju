"""Deleting one's own account."""

import uuid
from datetime import UTC, datetime

from fastapi import BackgroundTasks, status
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, ErrorCode
from app.core.security import verify_password
from app.models.conversation import Conversation
from app.models.block import UserBlock
from app.models.device_token import DeviceToken
from app.models.follow import ShopFollow
from app.models.listing import Listing, ListingImage, ListingRestockRequest, ListingStatus
from app.models.newsletter import NewsletterSubscriber
from app.models.notification import Notification
from app.models.post import ShopPost, ShopPostImage
from app.models.saved import SavedListing
from app.models.shop import Shop
from app.models.shop_collaborator import ShopCollaborator, ShopCollaboratorStatus
from app.models.token import AuthToken, RefreshToken
from app.models.user import User, UserRole
from app.services import admin_service, media_service
from app.services.email_service import send_email

#: What the other person reads in an old chat or rating. The web app and the phone app translate it (`is_deleted`).
DELETED_NAME = "Deleted account"


async def delete_own_account(
    db: AsyncSession, user: User, password: str, background_tasks: BackgroundTasks
) -> None:
    """The person goes, the other side of their deals stays.

    The row is emptied instead of removed: every chat and rating hangs on it, and they belong to somebody else as
    well. Nothing in it tells who it was, so the email and the student number are free for a new account.

    Everything lands in one commit. Files go after it, because a rollback cannot bring a file back.
    """
    if user.hashed_password is None:
        raise AppError(
            status.HTTP_400_BAD_REQUEST, ErrorCode.NO_PASSWORD_YET, "Set a password first, then delete your account"
        )
    if not verify_password(password, user.hashed_password):
        # Not 401: both apps take that as an expired session and log the person out.
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.WRONG_PASSWORD, "That is not your password")
    await admin_service.guard_last_admin(db, user)

    now = datetime.now(UTC)
    email, name = user.email, user.full_name
    files = [user.avatar_url]

    await _hand_over_team_listings(db, user.id)
    shop_ids = list((await db.execute(select(Shop.id).where(Shop.owner_id == user.id))).scalars())
    files += await _take_down_shops(db, shop_ids, now)
    files += await _take_down_listings(db, user.id, shop_ids, now)
    await _forget_name_in_notifications(db, user.id, shop_ids, name)

    for table, owner in (
        (SavedListing, SavedListing.user_id),
        (ShopFollow, ShopFollow.user_id),
        (ListingRestockRequest, ListingRestockRequest.buyer_id),
        (ShopCollaborator, ShopCollaborator.user_id),
        (Notification, Notification.user_id),
        (DeviceToken, DeviceToken.user_id),
        (UserBlock, UserBlock.blocker_id),
        (UserBlock, UserBlock.blocked_id),
        (AuthToken, AuthToken.user_id),
        (RefreshToken, RefreshToken.user_id),
    ):
        await db.execute(delete(table).where(owner == user.id))
    await db.execute(delete(NewsletterSubscriber).where(func.lower(NewsletterSubscriber.email) == email.lower()))

    # ".invalid" can never receive mail (RFC 2606). The column has to hold something unique.
    user.email = f"deleted-{user.id}@deleted.invalid"
    user.full_name = DELETED_NAME
    user.role = UserRole.user
    user.is_verified = user.is_active = user.ju_verified = False
    user.deleted_at = now
    for field in (
        "hashed_password", "google_id", "avatar_url", "phone", "whatsapp_number", "bio",
        "student_id", "registration_no", "hall_id", "department_id", "session", "batch",
        "second_secret", "second_on_at", "second_spare",
    ):  # fmt: skip
        setattr(user, field, None)
    await db.commit()

    for url in files:
        media_service.delete_media(url)
    background_tasks.add_task(
        send_email,
        email,
        "Your KenaBecha JU account is deleted",
        (
            f"Hi {name},\n\n"
            "Your account is deleted. Your listings and shops are offline, and your name is gone from chats and "
            "ratings.\n\n"
            "If you did not do this, somebody knew your password. Change it wherever else you use it."
        ),
    )


async def _hand_over_team_listings(db: AsyncSession, user_id: uuid.UUID) -> None:
    """What they put up for somebody else's shop belongs to that shop, so it stays online under its owner."""
    owner_id = select(Shop.owner_id).where(Shop.id == Listing.shop_id).scalar_subquery()
    others_shops = select(Shop.id).where(Shop.owner_id != user_id)
    await db.execute(
        update(Listing)
        .where(Listing.seller_id == user_id, Listing.shop_id.in_(others_shops))
        .values(seller_id=owner_id)
        .execution_options(synchronize_session=False)
    )


async def _take_down_shops(db: AsyncSession, shop_ids: list[uuid.UUID], now: datetime) -> list[str | None]:
    """The names stay: buyers wrote to these shops, and their chats have to make sense."""
    files: list[str | None] = []
    for shop in (await db.execute(select(Shop).where(Shop.id.in_(shop_ids)))).scalars():
        files += [shop.logo_url, shop.cover_url]
        shop.logo_url = shop.cover_url = shop.description = None
        shop.is_active = False
        shop.deleted_at = shop.deleted_at or now
    posts = select(ShopPost.id).where(ShopPost.shop_id.in_(shop_ids))
    files += (await db.execute(select(ShopPostImage.image_url).where(ShopPostImage.post_id.in_(posts)))).scalars()
    await db.execute(delete(ShopPost).where(ShopPost.shop_id.in_(shop_ids)))
    # Nobody can join a shop that is gone. Who was on the team keeps its old chats.
    await db.execute(
        delete(ShopCollaborator).where(
            ShopCollaborator.shop_id.in_(shop_ids), ShopCollaborator.status == ShopCollaboratorStatus.pending
        )
    )
    return files


async def _take_down_listings(
    db: AsyncSession, user_id: uuid.UUID, shop_ids: list[uuid.UUID], now: datetime
) -> list[str | None]:
    """Titles and prices stay for the chats about them. Descriptions, addresses and photos go."""
    listings = (
        (await db.execute(select(Listing).where(or_(Listing.seller_id == user_id, Listing.shop_id.in_(shop_ids)))))
        .scalars()
        .unique()
        .all()
    )
    for listing in listings:
        listing.status = ListingStatus.removed
        listing.is_active = False
        listing.deleted_at = listing.deleted_at or now
        listing.description = ""
        listing.pickup_address = None
    ids = [listing.id for listing in listings]
    photos = (await db.execute(select(ListingImage).where(ListingImage.listing_id.in_(ids)))).scalars().all()
    files: list[str | None] = [photo.image_url for photo in photos]
    for photo in photos:
        await db.delete(photo)
    await db.execute(
        delete(ListingRestockRequest).where(
            ListingRestockRequest.listing_id.in_(ids), ListingRestockRequest.fulfilled_at.is_(None)
        )
    )
    return files


async def _forget_name_in_notifications(
    db: AsyncSession, user_id: uuid.UUID, shop_ids: list[uuid.UUID], name: str
) -> None:
    """'New message from Rahim' and 'Rahim invited you ...' are finished texts in somebody else's list."""
    chats = select(Conversation.id).where(or_(Conversation.buyer_id == user_id, Conversation.seller_id == user_id))
    teams = select(ShopCollaborator.shop_id).where(ShopCollaborator.user_id == user_id)
    await db.execute(
        update(Notification)
        .where(
            or_(
                Notification.related_conversation_id.in_(chats),
                Notification.related_shop_id.in_(teams),
                Notification.related_shop_id.in_(shop_ids),
            ),
            or_(
                Notification.title.endswith(f" from {name}", autoescape=True),
                Notification.title.startswith(f"{name} ", autoescape=True),
            ),
        )
        .values(title=func.replace(Notification.title, name, DELETED_NAME))
        .execution_options(synchronize_session=False)
    )
