import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user, get_user_or_visitor
from app.core.rate_limit import rate_limit
from app.db.session import get_db
from app.models.user import User
from app.schemas.notification import DeviceTokenIn, NotificationList, NotificationOut, OpenedIn, PhoneIn
from app.services import notification_service, open_service

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=NotificationList)
async def list_notifications(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> NotificationList:
    items, unread_count = await notification_service.list_notifications(db, user)
    return NotificationList(items=[NotificationOut.model_validate(n) for n in items], unread_count=unread_count)


@router.post("/{notification_id}/read", response_model=NotificationOut)
async def mark_notification_read(
    notification_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> NotificationOut:
    notification = await notification_service.mark_read(db, notification_id, user)
    return NotificationOut.model_validate(notification)


@router.post("/read-all", status_code=status.HTTP_204_NO_CONTENT)
async def mark_all_read(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> None:
    await notification_service.mark_all_read(db, user)


@router.post("/device-token", status_code=status.HTTP_204_NO_CONTENT)
async def register_device_token(
    payload: DeviceTokenIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> None:
    await notification_service.register_device_token(db, user, payload.fcm_token, payload.platform)


@router.delete("/device-token", status_code=status.HTTP_204_NO_CONTENT)
async def unregister_device_token(
    token: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> None:
    await notification_service.unregister_device_token(db, user, token)


# A whole campus can share one address, so this only stops a script that fills the table.
@router.put(
    "/phone",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(rate_limit("phone", times=1000, seconds=3600))],
)
async def save_phone(
    payload: PhoneIn, user: User | None = Depends(get_user_or_visitor), db: AsyncSession = Depends(get_db)
) -> None:
    """Also without a login: such a phone gets what goes to everybody, and nothing about a person."""
    await notification_service.save_phone(
        db, user, payload.fcm_token, payload.platform, language=payload.language, news=payload.news
    )


@router.delete("/phone", status_code=status.HTTP_204_NO_CONTENT)
async def forget_phone(token: str, db: AsyncSession = Depends(get_db)) -> None:
    """Whoever knows the token is the phone itself, so no login is needed."""
    await notification_service.forget_phone(db, token)


@router.post(
    "/opened",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(rate_limit("opened", times=1000, seconds=3600))],
)
async def message_opened(
    payload: OpenedIn, user: User | None = Depends(get_user_or_visitor), db: AsyncSession = Depends(get_db)
) -> None:
    await open_service.opened_on_phone(db, user, payload.broadcast_id, payload.fcm_token)
