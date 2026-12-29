import enum
import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Enum, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import CreatedAtMixin, UUIDPKMixin

if TYPE_CHECKING:
    from app.models.user import User


class BroadcastAudience(str, enum.Enum):
    everybody = "everybody"
    shop_owners = "shop_owners"
    person = "person"


class Broadcast(UUIDPKMixin, CreatedAtMixin, Base):
    """A message that an admin sent to many people at once."""

    __tablename__ = "broadcasts"
    __table_args__ = (Index("ix_broadcasts_created_at", "created_at"),)

    #: Chosen by the page before sending, so that a second press or a retry finds the first one.
    key: Mapped[uuid.UUID] = mapped_column(unique=True, nullable=False)
    sender_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    audience: Mapped[BroadcastAudience] = mapped_column(
        Enum(BroadcastAudience, name="broadcast_audience"), nullable=False
    )
    person_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    title_en: Mapped[str] = mapped_column(String(80), nullable=False)
    title_bn: Mapped[str] = mapped_column(String(80), nullable=False)
    body_en: Mapped[str] = mapped_column(Text, nullable=False)
    body_bn: Mapped[str] = mapped_column(Text, nullable=False)
    image_url: Mapped[str | None] = mapped_column(Text)
    link_url: Mapped[str | None] = mapped_column(Text)
    #: The name of the shop or the item as it was then.
    link_label: Mapped[str | None] = mapped_column(String(200))
    people: Mapped[int] = mapped_column(nullable=False)
    phones: Mapped[int] = mapped_column(nullable=False)
    #: How many phones Google took it for.
    delivered: Mapped[int] = mapped_column(nullable=False, default=0)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    sender: Mapped["User | None"] = relationship(foreign_keys=[sender_id])
    person: Mapped["User | None"] = relationship(foreign_keys=[person_id])
