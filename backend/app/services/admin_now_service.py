"""What is going on right now, for the Overview. It is asked again every few seconds, so it stays small."""

from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.conversation import Conversation, Message
from app.models.listing import Listing, ListingStatus, ListingView
from app.models.post import PostStatus, ShopPost
from app.models.rating import Rating
from app.models.report import Report, ReportStatus
from app.models.shop import Shop
from app.models.user import User
from app.models.visit import Visit
from app.services import admin_list_service, admin_people_service, health_service, mark_service, report_service
from app.services.metrics_service import CAMPUS_TZ
from app.websocket.manager import manager
from app.services.visit_service import BY_SOMEBODY

#: Faces on the page. The number beside them says how many there are.
FACES = 12
NEWEST = 12


def _utc_now() -> datetime:
    return datetime.now(UTC)


async def _online(db: AsyncSession) -> list[User]:
    found = await db.execute(
        select(User).where(User.id.in_(await manager.online_ids()), User.deleted_at.is_(None)).order_by(User.full_name)
    )
    return list(found.scalars().unique().all())


async def _today(db: AsyncSession, now: datetime) -> dict:
    """Since midnight on campus, and the same hours of yesterday."""
    midnight = now.astimezone(ZoneInfo(CAMPUS_TZ)).replace(hour=0, minute=0, second=0, microsecond=0)
    day = timedelta(days=1)

    async def count(column, *where, each=None) -> dict:
        """`each`: what to count once, such as a person."""
        number = func.count() if each is None else func.count(each.distinct())
        row = await db.execute(
            select(
                number.filter(column >= midnight),
                number.filter(column < now - day),
            ).where(column >= midnight - day, *where)
        )
        today, before = row.one()
        return {"now": today, "before": before}

    return {
        "signups": await count(User.created_at),
        "listings": await count(Listing.created_at),
        "shops": await count(Shop.created_at),
        # Looking at the "message" button opens a chat. It is one when somebody wrote.
        "chats": await count(Conversation.created_at, Conversation.id.in_(select(Message.conversation_id))),
        "messages": await count(Message.created_at),
        "views": await count(ListingView.created_at, BY_SOMEBODY),
        "visitors": await count(Visit.created_at, each=Visit.viewer_key),
        "lookers": await count(ListingView.created_at, BY_SOMEBODY, each=ListingView.viewer_key),
    }


async def _waiting(db: AsyncSession) -> dict:
    async def part(model, *where, since=None) -> dict:
        count, oldest = (await db.execute(select(func.count(), func.min(model.created_at)).where(*where))).one()
        return {"count": count, "since": oldest if since else None}

    chats = (await admin_people_service.unanswered_chats(db)).subquery()
    # People, not chats: that is what the list behind it shows.
    count, since = (await db.execute(select(func.count(chats.c.seller_id.distinct()), func.min(chats.c.since)))).one()
    return {
        "reports": await part(Report, Report.status == ReportStatus.pending, since=True),
        "posts": await part(ShopPost, ShopPost.status == PostStatus.pending, ShopPost.deleted_at.is_(None), since=True),
        "unanswered": {"count": count, "since": since},
        "no_category": await part(Listing, await mark_service.marked(db, "no_category")),
        "doubles": await part(Listing, await mark_service.marked(db, "double")),
        "watched": await part(Listing, await mark_service.marked(db, "watched")),
        "no_photo": await part(Listing, await mark_service.marked(db, "no_photo")),
        "empty_shops": await part(Shop, admin_list_service.empty_shop()),
        "broken": await health_service.broken(db),
    }


async def _latest(db: AsyncSession) -> list[dict]:
    async def newest(model, *where) -> list:
        query = select(model).where(*where).order_by(model.created_at.desc()).limit(NEWEST)
        return list((await db.execute(query)).scalars().unique().all())

    def event(kind, row, label, **more) -> dict:
        return {"kind": kind, "at": row.created_at, "id": row.id, "label": label, **more}

    events = [
        *(event("signup", u, u.full_name) for u in await newest(User, User.deleted_at.is_(None))),
        *(
            event("listing", l, l.title, by=l.shop.shop_name if l.shop else l.seller.full_name)
            for l in await newest(Listing, Listing.status != ListingStatus.removed)
        ),
        *(event("shop", s, s.shop_name, slug=s.slug) for s in await newest(Shop, Shop.is_active)),
        *(
            event("post", p, p.title, by=p.shop.shop_name)
            for p in await newest(ShopPost, ShopPost.deleted_at.is_(None))
        ),
        *(event("report", r, report_service.target_id_and_label(r)[1]) for r in await newest(Report)),
    ]
    for rating, title in await db.execute(
        select(Rating, Listing.title)
        .join(Rating.listing)
        .where(Rating.hidden_at.is_(None))
        .order_by(Rating.created_at.desc()).limit(NEWEST)
    ):
        events.append({**event("review", rating, title), "id": rating.listing_id})
    return sorted(events, key=lambda e: e["at"], reverse=True)[:NEWEST]


async def now(db: AsyncSession) -> dict:
    at = _utc_now()
    online = await _online(db)
    return {
        "at": at,
        "online_count": len(online),
        "online": online[:FACES],
        "today": await _today(db, at),
        "waiting": await _waiting(db),
        "latest": await _latest(db),
    }
