"""Whether the parts of the site work. Looked at every minute; when one breaks, every admin gets a push and an email.

What this cannot tell: that the whole server is gone. Nobody is left to say so then. Only a look from outside can."""

import asyncio
import logging
import re
import shutil
import time
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime, timedelta
from pathlib import Path

from fastapi import BackgroundTasks
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.session import async_session_maker
from app.models.broadcast import Broadcast
from app.models.navigation import SiteSetting
from app.models.notification import NotificationType
from app.models.user import User, UserRole
from app.services import notification_service, push_service
from app.websocket.manager import manager

logger = logging.getLogger(__name__)

KEY = "site_health"
LOOK_EVERY = 60
#: One look can hit a restart. Two in a row are a problem.
BAD_LOOKS = 2
#: Any number will do. It keeps the four processes from all looking and all sending.
_ONE_LOOKS = 7_346_102

SLOW_DATABASE_MS = 500
LOW_DISK_PERCENT = 10
ERRORS_KEY = "health:errors"
ERRORS_WITHIN = 10 * 60
MANY_ERRORS = 5
BACKUP_KEY = "backup"
BACKUP_MAX_AGE = timedelta(hours=26)
#: Ids in an address would make a list of people out of the list of errors.
_ID = re.compile(r"/([0-9a-f]{8}-[0-9a-f-]{27}|[^/]*\d[^/]*)", re.I)


async def note_error(method: str, path: str) -> None:
    """Remembers a request that broke. Never the reason for another error."""
    try:
        redis = manager.redis()
        if redis is None:
            return
        now = time.time()
        where = f"{method} {_ID.sub('/…', path)}"
        pipe = redis.pipeline(transaction=False)
        pipe.zadd(ERRORS_KEY, {f"{now}|{where}": now})
        pipe.zremrangebyscore(ERRORS_KEY, 0, now - 24 * 3600)
        pipe.zremrangebyrank(ERRORS_KEY, 0, -501)
        await pipe.execute()
    except Exception as exc:  # noqa: BLE001 - see above
        logger.warning("Redis did not take an error: %r", exc)


async def _database(db: AsyncSession) -> tuple[bool, dict]:
    began = time.perf_counter()
    await db.execute(select(1))
    took = round((time.perf_counter() - began) * 1000)
    size = await db.scalar(select(func.pg_database_size(func.current_database())))
    return took < SLOW_DATABASE_MS, {"ms": took, "mb": round(size / 1_000_000)}


async def _live(_db: AsyncSession) -> tuple[bool, dict]:
    redis = manager.redis()
    if redis is None:
        return False, {}
    await redis.ping()
    return True, {"online": len(await manager.online_ids())}


async def _disk(_db: AsyncSession) -> tuple[bool, dict]:
    total, _, free = await asyncio.to_thread(shutil.disk_usage, get_settings().MEDIA_ROOT)
    percent = round(free / total * 100)
    return percent >= LOW_DISK_PERCENT, {"percent": percent, "gb": round(free / 1e9, 1)}


async def _errors(_db: AsyncSession) -> tuple[bool, dict]:
    redis = manager.redis()
    if redis is None:
        return True, {}
    now = time.time()
    try:
        lately = await redis.zcount(ERRORS_KEY, now - ERRORS_WITHIN, "+inf")
        day = await redis.zcount(ERRORS_KEY, now - 24 * 3600, "+inf")
    except Exception:  # noqa: BLE001 - "live" says that Redis is away. One cause is one alert
        return True, {}
    return lately < MANY_ERRORS, {"count": lately, "day": day}


async def _clock(db: AsyncSession) -> tuple[bool, dict]:
    """A planned notification whose time is long over means that nobody looks at the clock any more."""
    late = await db.scalar(
        select(func.count()).where(
            Broadcast.started_at.is_(None), Broadcast.send_at < datetime.now(UTC) - timedelta(minutes=5)
        )
    )
    return late == 0, {"count": late}


async def _backup(_db: AsyncSession) -> tuple[bool, dict]:
    """The container that makes the backups puts them where only it writes; this one may look."""
    folder = Path(get_settings().BACKUP_ROOT)
    files = await asyncio.to_thread(lambda: sorted((f.stat().st_mtime, f.stat().st_size) for f in folder.glob("*.sql.gz")))
    if not files:
        return False, {}
    made, size = files[-1]
    hours = round((time.time() - made) / 3600)
    return hours < BACKUP_MAX_AGE / timedelta(hours=1) and size > 1000, {"hours": hours, "count": len(files)}


Check = Callable[[AsyncSession], Awaitable[tuple[bool, dict]]]
CHECKS: dict[str, Check] = {
    "database": _database,
    "live": _live,
    "errors": _errors,
    "disk": _disk,
    "backup": _backup,
    "clock": _clock,
}


def _checks() -> dict[str, Check]:
    """A development site has no backups, and nobody wants an alert about that."""
    here = dict(CHECKS)
    if not get_settings().BACKUP_ROOT:
        del here["backup"]
    return here


async def look(db: AsyncSession) -> dict[str, dict]:
    """Every part: whether it works, and the numbers behind that. One that cannot be asked does not work."""
    found = {}
    for name, check in _checks().items():
        try:
            async with db.begin_nested():
                # Nobody waits longer than this for an answer about one part.
                async with asyncio.timeout(5):
                    ok, facts = await check(db)
        except Exception as exc:  # noqa: BLE001 - that is the finding
            logger.warning("Health: %s cannot be asked: %r", name, exc)
            ok, facts = False, {}
        found[name] = {"ok": ok, "facts": facts}
    return found


async def _state(db: AsyncSession) -> SiteSetting:
    row = await db.scalar(select(SiteSetting).where(SiteSetting.key == KEY))
    if row is None:
        row = SiteSetting(key=KEY, value={})
        db.add(row)
        await db.flush()
    return row


async def report(db: AsyncSession) -> dict:
    """For the page: how it is right now, since when something is broken, and what can only be set up by hand."""
    found = await look(db)
    row = await db.scalar(select(SiteSetting).where(SiteSetting.key == KEY))
    known = (row.value if row else {}).get("parts", {})
    for name, part in found.items():
        part["since"] = None if part["ok"] else known.get(name, {}).get("since")
    errors: list[str] = []
    redis = manager.redis()
    if redis is not None:
        try:
            errors = [e.split("|", 1)[1] for e in await redis.zrevrange(ERRORS_KEY, 0, 9)]
        except Exception:  # noqa: BLE001 - "live" says that Redis is away
            errors = []
    return {
        "parts": [{"name": name, **part} for name, part in found.items()],
        "errors": errors,
        "looked_at": (row.value if row else {}).get("looked_at"),
        "email_ready": bool(get_settings().SMTP_HOST),
        "push_ready": push_service.is_ready(),
    }


async def broken(db: AsyncSession) -> dict:
    """How many parts the last looks found broken, and since when. From memory: the Overview asks often."""
    row = await db.scalar(select(SiteSetting).where(SiteSetting.key == KEY))
    told = [p for p in (row.value if row else {}).get("parts", {}).values() if p.get("told")]
    return {"count": len(told), "since": min((p["since"] for p in told), default=None)}


NAMES = {
    "database": "the database",
    "live": "live chat (Redis)",
    "errors": "the site (many requests fail)",
    "disk": "the disk (almost full)",
    "backup": "the nightly backup",
    "clock": "planned notifications",
}


async def watch(db: AsyncSession, background_tasks: BackgroundTasks) -> list[tuple[str, bool]]:
    """Looks once, remembers, and tells every admin what broke and what works again. Returns what it told."""
    found = await look(db)
    row = await _state(db)
    before = row.value.get("parts", {})
    now = datetime.now(UTC).isoformat()
    parts, news = {}, []
    for name, part in found.items():
        old = before.get(name, {})
        if part["ok"]:
            if old.get("told"):
                news.append((name, True))
            continue
        bad = old.get("bad", 0) + 1
        told = old.get("told", False)
        if bad >= BAD_LOOKS and not told:
            news.append((name, False))
            told = True
        parts[name] = {"bad": bad, "told": told, "since": old.get("since", now)}
    row.value = {"parts": parts, "looked_at": now}
    await db.commit()
    for name, works in news:
        await _tell(db, background_tasks, name, works)
    return news


async def _tell(db: AsyncSession, background_tasks: BackgroundTasks, name: str, works: bool) -> None:
    title = f"Works again: {NAMES[name]}" if works else f"Something is broken: {NAMES[name]}"
    body = "Nothing to do any more." if works else "Open Admin, Health to see what it is."
    admins = await db.scalars(
        select(User.id).where(User.role == UserRole.admin, User.is_active.is_(True), User.deleted_at.is_(None))
    )
    for admin_id in admins.all():
        await notification_service.notify(
            db,
            background_tasks,
            admin_id,
            NotificationType.restored if works else NotificationType.warning,
            title=title,
            body=body,
            link_url="/admin/health",
            email_subject=f"KenaBecha JU: {title}",
            email_body=f"{body}\n\n{get_settings().FRONTEND_URL}/admin/health",
        )


async def watch_the_clock() -> None:
    """Runs for as long as the process lives. One of the processes looks, the others find the lock taken."""
    while True:
        await asyncio.sleep(LOOK_EVERY)
        try:
            async with async_session_maker() as lock:
                if not await lock.scalar(select(func.pg_try_advisory_xact_lock(_ONE_LOOKS))):
                    continue
                async with async_session_maker() as db:
                    row = await db.scalar(select(SiteSetting).where(SiteSetting.key == KEY))
                    last = row and row.value.get("looked_at")
                    # Another process did it a moment ago.
                    if last and datetime.now(UTC) - datetime.fromisoformat(last) < timedelta(seconds=LOOK_EVERY - 5):
                        continue
                    tasks = BackgroundTasks()
                    await watch(db, tasks)
                await tasks()
        except Exception:  # noqa: BLE001 - tried again in a moment
            logger.exception("Looking after the health of the site failed")
