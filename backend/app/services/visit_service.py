"""How many people visit the website. Counted without a cookie, and without keeping who it was."""

import hashlib
import re
from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.listing import ListingView
from app.models.user import User
from app.models.visit import Visit
from app.services.metrics_service import CAMPUS_TZ

#: Machines that run the page like a browser. Most others never get as far as asking to be counted.
BOTS = re.compile(r"bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|python|curl|wget", re.I)


def today(now: datetime | None = None) -> date:
    return (now or datetime.now(UTC)).astimezone(ZoneInfo(CAMPUS_TZ)).date()


async def record(db: AsyncSession, user: User | None, ip: str, user_agent: str | None) -> None:
    """Counts somebody once a day. The team is not a visitor."""
    if not user_agent or BOTS.search(user_agent) or (user is not None and user.role.is_staff):
        return
    who = f"user|{user.id}" if user else f"{ip}|{user_agent}"
    digest = hashlib.sha256(f"visit|{who}|{get_settings().JWT_SECRET_KEY}".encode()).hexdigest()
    key = f"{'u' if user else 'a'}:{digest[:60]}"
    await db.execute(insert(Visit).values(day=today(), viewer_key=key).on_conflict_do_nothing())
    await db.commit()


async def numbers(db: AsyncSession, days: int) -> dict:
    """People on the site and people who opened a listing: today, in 7 and 30 days, in all, and day by day.

    Somebody who came on three days is one person in every number but the daily ones."""
    last = today()
    viewed_on = func.date(func.timezone(CAMPUS_TZ, ListingView.created_at))

    async def count(key, day) -> dict:
        people = func.count(key.distinct())
        row = await db.execute(
            select(
                people.filter(day == last),
                people.filter(day > last - timedelta(days=7)),
                people.filter(day > last - timedelta(days=30)),
                people,
            )
        )
        return dict(zip(("today", "week", "month", "all"), row.one(), strict=True))

    async def daily(key, day) -> dict[date, int]:
        rows = await db.execute(
            select(day.label("day"), func.count(key.distinct())).where(day > last - timedelta(days=days)).group_by("day")
        )
        return dict(rows.all())

    site, listings = await daily(Visit.viewer_key, Visit.day), await daily(ListingView.viewer_key, viewed_on)
    return {
        "since": await db.scalar(select(func.min(Visit.day))),
        "site": await count(Visit.viewer_key, Visit.day),
        "listings": await count(ListingView.viewer_key, viewed_on),
        "series": [
            {"date": day, "site": site.get(day, 0), "listings": listings.get(day, 0)}
            for day in (last - timedelta(days=back) for back in reversed(range(days)))
        ],
    }
