import uuid

from sqlalchemy import CheckConstraint, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.mixins import CreatedAtMixin


class UserBlock(CreatedAtMixin, Base):
    """`blocker_id` does not want to hear from `blocked_id`. Neither can write to the other then."""

    __tablename__ = "user_blocks"
    __table_args__ = (CheckConstraint("blocker_id != blocked_id", name="not_oneself"),)

    blocker_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    blocked_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True
    )
