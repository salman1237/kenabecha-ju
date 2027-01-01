from datetime import date

from sqlalchemy import Date, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.mixins import CreatedAtMixin


class Visit(CreatedAtMixin, Base):
    """One row for each visitor and day on campus, however many pages they opened. `created_at` is their first page.

    Only good for counting: `viewer_key` is a salted hash, and there is no address, name or page in it."""

    __tablename__ = "visits"
    __table_args__ = (Index("ix_visits_created_at", "created_at"),)

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    viewer_key: Mapped[str] = mapped_column(String(64), primary_key=True)
