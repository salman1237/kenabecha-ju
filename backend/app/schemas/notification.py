import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.notification import NotificationType


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    type: NotificationType
    title: str
    body: str | None
    link_url: str | None
    title_bn: str | None = None
    body_bn: str | None = None
    image_url: str | None = None
    is_read: bool
    created_at: datetime


class NotificationList(BaseModel):
    items: list[NotificationOut]
    unread_count: int


class DeviceTokenIn(BaseModel):
    fcm_token: str
    platform: str = "android"


class PhoneIn(BaseModel):
    """A phone with the app on it, logged in or not."""

    fcm_token: str = Field(min_length=20, max_length=300)
    platform: Literal["android", "ios"] = "android"
    language: Literal["en", "bn"] = "en"
    news: bool = True


class OpenedIn(BaseModel):
    """Somebody touched a message of the team on their phone."""

    broadcast_id: uuid.UUID
    #: Only needed when nobody is logged in.
    fcm_token: str | None = Field(default=None, max_length=300)
