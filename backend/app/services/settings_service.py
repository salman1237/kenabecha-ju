"""The numbers and switches the site works with, which an admin can change without a deploy.

They lie in one row of `site_settings`. What is not in it has the default written here, so an empty row is a working
site. Each change is an entry in the audit log, and that is also their history."""

from dataclasses import dataclass

from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, ErrorCode
from app.models.audit import AuditAction, AuditLog
from app.models.navigation import SiteSetting
from app.models.user import User
from app.services import audit_service

KEY = "settings"

Value = int | bool | str


@dataclass(frozen=True)
class Setting:
    default: Value
    #: For a number: the smallest and the largest that make sense. For words: the longest.
    low: int = 0
    high: int = 0

    def fits(self, value: object) -> bool:
        if isinstance(self.default, bool):
            return isinstance(value, bool)
        if isinstance(self.default, int):
            return isinstance(value, int) and not isinstance(value, bool) and self.low <= value <= self.high
        return isinstance(value, str) and len(value) <= self.high


SETTINGS: dict[str, Setting] = {
    # Photos of one listing. The phone app stops at 8 by itself, so more only helps on the website.
    "listing_photos": Setting(8, 3, 12),
    "featured_days": Setting(7, 1, 60),
    # After how long a buyer without an answer is something to look at.
    "answer_hours": Setting(24, 1, 168),
    "broadcasts_a_day": Setting(3, 1, 10),
    # One on each line. A listing with one of them in its title or text is marked for staff, and nothing else happens.
    # Off until somebody switches them on: they write to people without an admin (services/reminder_service.py).
    "remind_details": Setting(False),
    "remind_details_days": Setting(3, 1, 14),
    "remind_answer": Setting(False),
    "watched_words": Setting("", high=2000),
    "announce_shops": Setting(True),
    "announce_posts": Setting(True),
    "shop_wait_minutes": Setting(30, 5, 1440),
    # Announcements only go out between these hours, in Bangladesh time.
    "day_begins": Setting(9, 5, 12),
    "day_ends": Setting(22, 15, 24),
}
#: What the browser needs to know before the server refuses.
PUBLIC = ("listing_photos", "featured_days", "broadcasts_a_day")


async def _stored(db: AsyncSession) -> SiteSetting | None:
    return await db.scalar(select(SiteSetting).where(SiteSetting.key == KEY))


async def values(db: AsyncSession) -> dict[str, Value]:
    row = await _stored(db)
    stored = row.value if row else {}
    # One that no longer fits, after a release with other limits, counts as not set.
    return {
        key: stored[key] if key in stored and setting.fits(stored[key]) else setting.default
        for key, setting in SETTINGS.items()
    }


async def get(db: AsyncSession, key: str) -> Value:
    return (await values(db))[key]


async def public(db: AsyncSession) -> dict[str, int]:
    found = await values(db)
    return {key: int(found[key]) for key in PUBLIC}


async def change(db: AsyncSession, key: str, value: object, *, actor: User) -> None:
    setting = SETTINGS.get(key)
    if setting is None or not setting.fits(value):
        raise AppError(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            ErrorCode.SETTING_OUT_OF_RANGE,
            f"This setting goes from {setting.low} to {setting.high}" if setting else "There is no such setting",
            params={"low": setting.low, "high": setting.high} if setting else None,
        )
    before = await get(db, key)
    if before == value:
        return
    row = await db.scalar(select(SiteSetting).where(SiteSetting.key == KEY).with_for_update())
    if row is None:
        row = SiteSetting(key=KEY, value={})
        db.add(row)
    # A new object: a change inside the old one would not be noticed.
    row.value = {**row.value, key: value}
    audit_service.record(
        db,
        actor=actor,
        action=AuditAction.SETTING_CHANGED,
        target_type="setting",
        target_label=key,
        detail={"from": before, "to": value},
    )
    await db.commit()


async def history(db: AsyncSession, limit: int = 30) -> list[AuditLog]:
    found = await db.scalars(
        select(AuditLog)
        .where(AuditLog.action == AuditAction.SETTING_CHANGED)
        .order_by(AuditLog.created_at.desc())
        .limit(limit)
    )
    return list(found.unique().all())
