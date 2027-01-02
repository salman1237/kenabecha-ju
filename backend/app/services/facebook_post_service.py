"""Which posters went out on the Facebook page. The posters and their captions are files of the website
(frontend/content/facebook-posts.json). Here is only what was ticked off, in one row of `site_settings`."""

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit import AuditAction
from app.models.navigation import SiteSetting
from app.models.user import User
from app.services import audit_service

KEY = "facebook_posts"


async def done(db: AsyncSession) -> list[dict]:
    row = await db.scalar(select(SiteSetting).where(SiteSetting.key == KEY))
    entries = (row.value if row else {}).items()
    return sorted(({"key": key, **entry} for key, entry in entries), key=lambda entry: entry["at"])


async def tick(db: AsyncSession, key: str, is_done: bool, *, actor: User) -> None:
    row = await db.scalar(select(SiteSetting).where(SiteSetting.key == KEY).with_for_update())
    if row is None:
        row = SiteSetting(key=KEY, value={})
        db.add(row)
    if (key in row.value) == is_done:
        return
    # A new object: a change inside the old one would not be noticed.
    rest = {k: entry for k, entry in row.value.items() if k != key}
    row.value = {**rest, key: {"at": datetime.now(UTC).isoformat()}} if is_done else rest
    audit_service.record(
        db,
        actor=actor,
        action=AuditAction.FACEBOOK_POST_DONE if is_done else AuditAction.FACEBOOK_POST_UNDONE,
        target_type="facebook_post",
        target_label=key,
    )
    await db.commit()
