import uuid

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.mixins import CreatedAtMixin


class Reminder(CreatedAtMixin, Base):
    """That the site reminded somebody of something, so that it never does it twice."""

    __tablename__ = "reminders"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    #: "details" or "answer".
    kind: Mapped[str] = mapped_column(String(20), primary_key=True)
    #: The chat, or the person where it is about nothing else.
    about: Mapped[uuid.UUID] = mapped_column(primary_key=True)
