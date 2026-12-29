import uuid
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Index, String, UniqueConstraint, true
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import CreatedAtMixin, UUIDPKMixin

if TYPE_CHECKING:
    from app.models.user import User


class DeviceToken(UUIDPKMixin, CreatedAtMixin, Base):
    __tablename__ = "device_tokens"
    __table_args__ = (
        # A physical device's FCM token is unique across the whole system —
        # registering it again (re-login as a different account on the same
        # device) re-points the existing row rather than accumulating
        # duplicates that would double-push or notify the wrong owner.
        UniqueConstraint("fcm_token", name="uq_device_tokens_fcm_token"),
        Index("ix_device_tokens_user_id", "user_id"),
    )

    # Empty: the app is on this phone, but nobody is logged in. It gets only what goes to everybody.
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    fcm_token: Mapped[str] = mapped_column(String(300), nullable=False)
    platform: Mapped[str] = mapped_column(String(20), nullable=False, default="android")
    language: Mapped[str] = mapped_column(String(2), nullable=False, default="en", server_default="en")
    #: Whether this phone wants news and offers. Chats and the like come either way.
    news: Mapped[bool] = mapped_column(nullable=False, default=True, server_default=true())

    user: Mapped["User | None"] = relationship()
