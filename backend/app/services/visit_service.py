"""How many people visit the website. Counted without a cookie, and without keeping who it was."""

import hashlib
import re
import uuid
from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.listing import ListingView
from app.models.user import User, UserRole
from app.models.visit import Visit
from app.services.metrics_service import CAMPUS_TZ

#: Machines that run the page like a browser. Most others never get as far as asking to be counted.
BOTS = re.compile(r"bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|python|curl|wget", re.I)


#: The website itself, which asks for a listing to build its page, and machines that only read.
NOBODY = re.compile(r"^node$|bot|crawl|spider|slurp|facebookexternalhit", re.I)
#: Rows of the website itself from before that was known.
BY_SOMEBODY = ListingView.viewer_key.not_like("s:%")


def today(now: datetime | None = None) -> date:
    return (now or datetime.now(UTC)).astimezone(ZoneInfo(CAMPUS_TZ)).date()


def anonymous_key(ip: str | None, user_agent: str | None) -> str:
    """Somebody without a login. The same for a visit and for a listing that was opened, or they would be two people."""
    raw = f"{ip or ''}|{user_agent or ''}|{get_settings().JWT_SECRET_KEY}"
    return "a:" + hashlib.sha256(raw.encode()).hexdigest()[:60]


def _person_key(user_id: uuid.UUID | str) -> str:
    """Somebody with a login, in a way that the row does not say who."""
    digest = hashlib.sha256(f"visit|user|{user_id}|{get_settings().JWT_SECRET_KEY}".encode()).hexdigest()
    return f"u:{digest[:60]}"


async def record(db: AsyncSession, user: User | None, ip: str, user_agent: str | None) -> None:
    """Counts somebody once a day. The team is not a visitor."""
    if not user_agent or BOTS.search(user_agent) or (user is not None and user.role.is_staff):
        return
    key = _person_key(user.id) if user else anonymous_key(ip, user_agent)
    await db.execute(insert(Visit).values(day=today(), viewer_key=key).on_conflict_do_nothing())
    await db.commit()


async def everybody(db: AsyncSession, days: int) -> dict:
    """Everybody of whom there is a trace: on the website, opened a listing (also in the phone app), or signed up.

    Visits are only counted since 2027-01-02. For the time before, the other two are all there is."""
    last = today()
    viewed_on = func.date(func.timezone(CAMPUS_TZ, ListingView.created_at))
    joined_on = func.date(func.timezone(CAMPUS_TZ, User.created_at))
    team = {str(i) for i in await db.scalars(select(User.id).where(User.role != UserRole.user))}

    def key_of(viewer: str) -> str | None:
        # A listing remembers the account itself.
        if not viewer.startswith("u:"):
            return viewer
        return None if viewer[2:] in team else _person_key(viewer[2:])

    joined = [(_person_key(i), day) for i, day in await db.execute(select(User.id, joined_on)) if str(i) not in team]
    last_seen: dict[str, date] = {}
    first = [day for _, day in joined]
    for viewer, begin, end in [
        *((key, day, day) for key, day in joined),
        *(await db.execute(select(Visit.viewer_key, func.min(Visit.day), func.max(Visit.day)).group_by(Visit.viewer_key))),
        *(
            (key_of(viewer), begin, end)
            for viewer, begin, end in await db.execute(
                select(ListingView.viewer_key, func.min(viewed_on), func.max(viewed_on))
                .where(BY_SOMEBODY)
                .group_by(ListingView.viewer_key)
            )
        ),
    ]:
        if viewer is not None:
            first.append(begin)
            last_seen[viewer] = max(end, last_seen.get(viewer, end))

    came: dict[date, set[str]] = {}
    from_day = last - timedelta(days=days - 1)
    for viewer, day in [
        *joined,
        *(await db.execute(select(Visit.viewer_key, Visit.day).where(Visit.day >= from_day))),
        *(
            (key_of(viewer), day)
            for viewer, day in await db.execute(
                select(ListingView.viewer_key, viewed_on).where(viewed_on >= from_day, BY_SOMEBODY).distinct()
            )
        ),
    ]:
        if viewer is not None and day >= from_day:
            came.setdefault(day, set()).add(viewer)

    def since(back: int) -> int:
        return sum(day > last - timedelta(days=back) for day in last_seen.values())

    return {
        "since": min(first, default=None),
        "numbers": {"today": since(1), "week": since(7), "month": since(30), "all": len(last_seen)},
        "daily": {day: len(people) for day, people in came.items()},
    }


async def numbers(db: AsyncSession, days: int) -> dict:
    """People on the site and people who opened a listing: today, in 7 and 30 days, in all, and day by day.

    Somebody who came on three days is one person in every number but the daily ones."""
    last = today()
    viewed_on = func.date(func.timezone(CAMPUS_TZ, ListingView.created_at))

    async def count(key, day, *only) -> dict:
        people = func.count(key.distinct())
        row = await db.execute(
            select(
                people.filter(day == last),
                people.filter(day > last - timedelta(days=7)),
                people.filter(day > last - timedelta(days=30)),
                people,
            ).where(*only)
        )
        return dict(zip(("today", "week", "month", "all"), row.one(), strict=True))

    async def daily(key, day, *only) -> dict[date, int]:
        rows = await db.execute(
            select(day.label("day"), func.count(key.distinct())).where(day > last - timedelta(days=days), *only).group_by("day")
        )
        return dict(rows.all())

    people = await everybody(db, days)
    site, listings = await daily(Visit.viewer_key, Visit.day), await daily(ListingView.viewer_key, viewed_on, BY_SOMEBODY)
    return {
        "since": await db.scalar(select(func.min(Visit.day))),
        "site": await count(Visit.viewer_key, Visit.day),
        "listings": await count(ListingView.viewer_key, viewed_on, BY_SOMEBODY),
        "people": people["numbers"],
        "people_since": people["since"],
        "series": [
            {
                "date": day,
                "site": site.get(day, 0),
                "listings": listings.get(day, 0),
                "people": people["daily"].get(day, 0),
            }
            for day in (last - timedelta(days=back) for back in reversed(range(days)))
        ],
    }
