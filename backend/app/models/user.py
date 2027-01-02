import enum
import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Enum, ForeignKey, Index, Integer, SmallInteger, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import SoftDeleteMixin, TimestampMixin, UUIDPKMixin

if TYPE_CHECKING:
    from app.models.reference import Department, Hall


class UserRole(str, enum.Enum):
    user = "user"
    # Can act on reports and remove listings and shops, but cannot manage
    # users, grant roles, or edit site content. Moderating and administering
    # are different jobs, and conflating them means every volunteer helper
    # also gets the ability to lock the owner out.
    moderator = "moderator"
    admin = "admin"

    @property
    def is_staff(self) -> bool:
        """Whether this role may use the moderation surface."""
        return self in (UserRole.moderator, UserRole.admin)


class AuthProvider(str, enum.Enum):
    local = "local"
    google = "google"


class User(UUIDPKMixin, TimestampMixin, SoftDeleteMixin, Base):
    __tablename__ = "users"
    __table_args__ = (
        Index(
            "uq_users_google_id",
            "google_id",
            unique=True,
            postgresql_where="google_id IS NOT NULL",
        ),
    )

    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    hashed_password: Mapped[str | None] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(Text)
    phone: Mapped[str | None] = mapped_column(String(30))
    whatsapp_number: Mapped[str | None] = mapped_column(String(30))
    bio: Mapped[str | None] = mapped_column(Text)

    # JU student identity — required to sell (create a shop/listing), optional at
    # signup for Google-lite buyers. See User.profile_complete.
    student_id: Mapped[str | None] = mapped_column(String(30), unique=True)
    registration_no: Mapped[str | None] = mapped_column(String(30), unique=True)
    hall_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("halls.id", ondelete="RESTRICT"), index=True
    )
    department_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("departments.id", ondelete="RESTRICT"), index=True
    )
    session: Mapped[str | None] = mapped_column(String(7))
    batch: Mapped[int | None] = mapped_column(SmallInteger)

    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, name="user_role"), default=UserRole.user, nullable=False
    )
    auth_provider: Mapped[AuthProvider] = mapped_column(
        Enum(AuthProvider, name="auth_provider"), default=AuthProvider.local, nullable=False
    )
    google_id: Mapped[str | None] = mapped_column(String(255))
    is_verified: Mapped[bool] = mapped_column(default=False, nullable=False)
    #: The badge. Their confirmed email is one that JU gave them (services/ju_service.py). Those who had filled in the
    #: form before 2027-01-02, when nobody looked, keep it.
    ju_verified: Mapped[bool] = mapped_column(default=False, nullable=False, server_default="false")
    #: The second step of staff (services/second_step_service.py): the locked secret, since when it is on, the last half
    #: minute whose code was used, and the hashes of the spare codes.
    second_secret: Mapped[str | None] = mapped_column(String(255))
    second_on_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    second_last_step: Mapped[int] = mapped_column(Integer, default=0, nullable=False, server_default="0")
    second_spare: Mapped[list[str] | None] = mapped_column(JSONB(none_as_null=True))
    #: Until then they can read, but not sell, post, review or write.
    limited_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    #: With `is_active` false: when the account opens again by itself. Null means when an admin opens it.
    closed_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    hall: Mapped["Hall | None"] = relationship(lazy="selectin")
    department: Mapped["Department | None"] = relationship(lazy="selectin")

    @property
    def is_deleted(self) -> bool:
        """The person deleted the account. The row is empty and stays for the chats and ratings of others."""
        return self.deleted_at is not None

    @property
    def has_password(self) -> bool:
        """False for somebody who only ever came in with Google."""
        return self.hashed_password is not None

    @property
    def profile_complete(self) -> bool:
        """Whether somebody may sell: buyers can call them, and it is known where they belong at JU. Their JU email
        says that, or they did."""
        return bool(
            self.phone
            and self.department_id
            and self.batch
            and (self.ju_verified or (self.registration_no and self.hall_id))
        )
