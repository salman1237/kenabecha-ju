import enum
import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Enum, ForeignKey, Index, String, Text, column, false
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import CreatedAtMixin, UUIDPKMixin

if TYPE_CHECKING:
    from app.models.user import User


class BroadcastAudience(str, enum.Enum):
    everybody = "everybody"
    shop_owners = "shop_owners"
    person = "person"
    #: Their JU details are missing, so they cannot sell.
    no_details = "no_details"
    #: They could sell, and never put anything on sale.
    nothing_listed = "nothing_listed"
    #: They have something on sale now.
    sellers = "sellers"
    #: Nobody used their login for a month.
    away = "away"


class Broadcast(UUIDPKMixin, CreatedAtMixin, Base):
    """A message to many people at once: written by an admin, or by the site about something new."""

    __tablename__ = "broadcasts"
    __table_args__ = (
        Index("ix_broadcasts_created_at", "created_at"),
        Index("ix_broadcasts_waiting", "send_at", postgresql_where=column("started_at").is_(None)),
    )

    #: Chosen by the page before sending, so that a second press or a retry finds the first one.
    key: Mapped[uuid.UUID] = mapped_column(unique=True, nullable=False)
    #: The site wrote it (announce_service). It has no sender and does not count as one of the day.
    automatic: Mapped[bool] = mapped_column(nullable=False, default=False, server_default=false())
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
    link_kind: Mapped[str | None] = mapped_column(String(10))
    link_id: Mapped[uuid.UUID | None] = mapped_column()
    #: Empty: it went out at once.
    send_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    #: Empty: it still waits, and can be changed or cancelled.
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    #: Why it did not go out when its time came. One of `SKIPPED` in the schema.
    skipped: Mapped[str | None] = mapped_column(String(20))
    people: Mapped[int] = mapped_column(nullable=False)
    phones: Mapped[int] = mapped_column(nullable=False)
    #: How many phones Google took it for.
    delivered: Mapped[int] = mapped_column(nullable=False, default=0)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    sender: Mapped["User | None"] = relationship(foreign_keys=[sender_id])
    person: Mapped["User | None"] = relationship(foreign_keys=[person_id])


class BroadcastOpen(CreatedAtMixin, Base):
    """One person, or one phone without a login, opened it. Counted once, whether from the phone or from the bell."""

    __tablename__ = "broadcast_opens"

    broadcast_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("broadcasts.id", ondelete="CASCADE"), primary_key=True)
    #: A hash, because only the number is wanted and not who it was.
    viewer: Mapped[str] = mapped_column(String(64), primary_key=True)
