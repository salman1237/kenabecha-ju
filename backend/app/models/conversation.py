import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, SmallInteger, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import CreatedAtMixin, TimestampMixin, UUIDPKMixin

if TYPE_CHECKING:
    from app.models.listing import Listing
    from app.models.shop import Shop
    from app.models.user import User


class Conversation(UUIDPKMixin, TimestampMixin, Base):
    __tablename__ = "conversations"
    __table_args__ = (
        UniqueConstraint("listing_id", "buyer_id", name="uq_conversations_listing_buyer"),
        CheckConstraint("buyer_id != seller_id", name="buyer_seller_distinct"),
        Index("ix_conversations_last_message_at", "last_message_at"),
    )

    listing_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("listings.id", ondelete="CASCADE"), nullable=False
    )
    buyer_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    seller_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    shop_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("shops.id", ondelete="SET NULL"), index=True
    )
    last_message_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    listing: Mapped["Listing"] = relationship(lazy="selectin")
    buyer: Mapped["User"] = relationship(foreign_keys=[buyer_id], lazy="selectin")
    seller: Mapped["User"] = relationship(foreign_keys=[seller_id], lazy="selectin")
    shop: Mapped["Shop | None"] = relationship(lazy="selectin")
    messages: Mapped[list["Message"]] = relationship(
        back_populates="conversation", cascade="all, delete-orphan", order_by="Message.created_at"
    )


class Message(UUIDPKMixin, CreatedAtMixin, Base):
    __tablename__ = "messages"
    __table_args__ = (
        Index("ix_messages_conversation_id_created_at", "conversation_id", "created_at"),
        Index(
            "ix_messages_receiver_unread",
            "receiver_id",
            postgresql_where="read_at IS NULL",
        ),
    )

    conversation_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False
    )
    sender_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    receiver_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    # Attachment on a message. Content stays required (the UI sends a short
    # caption like "Sent a photo" when there's no typed text) so existing
    # readers of `content` — previews, notification bodies, emails — keep
    # working without needing to special-case image-only messages.
    image_url: Mapped[str | None] = mapped_column(Text)
    #: A voice message, and how long it is: a browser cannot say that before it has loaded all of it.
    audio_url: Mapped[str | None] = mapped_column(Text)
    audio_seconds: Mapped[int | None] = mapped_column(SmallInteger)
    #: The message this one answers, always of the same conversation.
    reply_to_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("messages.id", ondelete="SET NULL"), index=True)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    conversation: Mapped["Conversation"] = relationship(back_populates="messages")
    # One step back and no further: a quote shows no quote of its own.
    reply_to: Mapped["Message | None"] = relationship(remote_side="Message.id", lazy="selectin", join_depth=1)
