"""What the site tells everybody by itself: a new shop, and a new post. Each is one message in Admin, Notifications,
sent by the same clock as the planned ones, so an admin sees it there and can cancel it while it waits."""

import uuid
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import Select, select, union
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.broadcast import Broadcast, BroadcastAudience
from app.models.follow import ShopFollow
from app.models.post import PostStatus, ShopPost
from app.models.shop import Shop
from app.services import settings_service
from app.services.metrics_service import CAMPUS_TZ
from app.services.settings_service import SETTINGS

#: No phone rings at night. In Bangladesh time. Admin, Settings changes all three.
MORNING, EVENING = SETTINGS["day_begins"].default, SETTINGS["day_ends"].default
#: As long as a title may be (broadcasts.title_en).
_TITLE = 80


def in_daytime(at: datetime, morning_hour: int = MORNING, evening_hour: int = EVENING) -> datetime:
    here = at.astimezone(ZoneInfo(CAMPUS_TZ))
    if morning_hour <= here.hour < evening_hour:
        return at
    morning = here.replace(hour=morning_hour, minute=0, second=0, microsecond=0)
    return (morning if here.hour < morning_hour else morning + timedelta(days=1)).astimezone(UTC)


def _title(words: str) -> str:
    return words if len(words) <= _TITLE else f"{words[: _TITLE - 1].rstrip()}…"


def _tell_shop(broadcast: Broadcast, shop: Shop) -> None:
    broadcast.title_en = _title(f"New shop: {shop.shop_name}")
    broadcast.title_bn = _title(f"নতুন শপ: {shop.shop_name}")
    broadcast.body_en = "It just opened on KenaBecha JU. Have a look around."
    broadcast.body_bn = "কেনাবেচা জাবিতে এইমাত্র খুলেছে। ঘুরে দেখুন।"
    broadcast.image_url = shop.cover_url or shop.logo_url
    broadcast.link_url, broadcast.link_label = f"/shops/{shop.slug}", shop.shop_name


def _tell_post(broadcast: Broadcast, post: ShopPost) -> None:
    broadcast.title_en = _title(f"New post: {post.shop.shop_name}")
    broadcast.title_bn = _title(f"নতুন পোস্ট: {post.shop.shop_name}")
    broadcast.body_en = broadcast.body_bn = post.title
    broadcast.image_url = post.images[0].image_url if post.images else None
    broadcast.link_url, broadcast.link_label = f"/posts/{post.slug}", post.title


def _new(kind: str, thing_id: uuid.UUID, send_at: datetime) -> Broadcast:
    # The thing is the key, so that nothing is announced twice.
    return Broadcast(
        id=uuid.uuid4(),
        key=thing_id,
        automatic=True,
        audience=BroadcastAudience.everybody,
        link_kind=kind,
        link_id=thing_id,
        send_at=send_at,
        people=0,
        phones=0,
        delivered=0,
    )


async def new_shop(db: AsyncSession, shop: Shop) -> None:
    """Only adds it: the caller commits it together with the shop."""
    rules = await settings_service.values(db)
    if not rules["announce_shops"]:
        return
    # Nobody approves a new shop. This leaves its owner time for a logo and the first items, and an admin time to
    # say no.
    at = datetime.now(UTC) + timedelta(minutes=rules["shop_wait_minutes"])
    broadcast = _new("shop", shop.id, in_daytime(at, rules["day_begins"], rules["day_ends"]))
    _tell_shop(broadcast, shop)
    db.add(broadcast)


async def new_post(db: AsyncSession, post: ShopPost) -> None:
    """When staff approve it. One that was changed and approved again is not new."""
    if await db.scalar(select(Broadcast.id).where(Broadcast.key == post.id)) is not None:
        return
    rules = await settings_service.values(db)
    if not rules["announce_posts"]:
        return
    broadcast = _new("post", post.id, in_daytime(datetime.now(UTC), rules["day_begins"], rules["day_ends"]))
    _tell_post(broadcast, post)
    db.add(broadcast)


async def refresh(db: AsyncSession, broadcast: Broadcast) -> bool:
    """The words, the picture and the address of this moment. False when there is nothing to show any more."""
    if broadcast.link_kind == "shop":
        shop = await db.get(Shop, broadcast.link_id)
        if shop is None or not shop.is_active or shop.deleted_at is not None:
            return False
        _tell_shop(broadcast, shop)
        return True
    post = await db.get(ShopPost, broadcast.link_id)
    if post is None or post.deleted_at is not None or post.status != PostStatus.published:
        return False
    if not post.shop.is_active or post.shop.deleted_at is not None:
        return False
    _tell_post(broadcast, post)
    return True


def who_knows(broadcast: Broadcast) -> Select[tuple[uuid.UUID]] | None:
    """The owner, and for a post the followers of the shop: they are told about it anyway."""
    if not broadcast.automatic:
        return None
    if broadcast.link_kind == "shop":
        return select(Shop.owner_id).where(Shop.id == broadcast.link_id)
    shop_id = select(ShopPost.shop_id).where(ShopPost.id == broadcast.link_id).scalar_subquery()
    both = union(
        select(Shop.owner_id.label("user_id")).where(Shop.id == shop_id),
        select(ShopFollow.user_id).where(ShopFollow.shop_id == shop_id),
    ).subquery()
    return select(both.c.user_id)
