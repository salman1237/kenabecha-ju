import uuid
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_admin, get_current_staff
from app.db.session import get_db
from app.models.listing import ListingStatus
from app.models.post import PostStatus
from app.models.report import ReportStatus
from app.models.user import User, UserRole
from app.schemas.admin import (
    AdminStatsOut,
    AdminUserOut,
    AnnouncementAdminOut,
    AnnouncementIn,
    AssistantSettingsIn,
    AssistantSettingsOut,
    AuditLogOut,
    BulkIdsIn,
    BulkRejectIn,
    BulkResultOut,
    BulkCategoryIn,
    BulkTopIn,
    DashboardOut,
    ListAsk,
    SetUserRoleIn,
)
from app.schemas.common import Page
from app.schemas.listing import ListingOut
from app.schemas.post import PostOut, PostRejectIn
from app.schemas.report import ReportOut, ResolveReportRequest
from app.schemas.shop import ShopOut
from app.services import (
    admin_list_service,
    admin_service,
    announcement_service,
    assistant_settings_service,
    audit_service,
    metrics_service,
    report_service,
    shop_service,
)

# Router-level guard is the lower bar — moderators reach the moderation
# surface. Routes that manage users, roles or site content add
# Depends(get_current_admin) individually to require the higher one.
router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(get_current_staff)])


@router.get("/stats", response_model=AdminStatsOut)
async def get_stats(db: AsyncSession = Depends(get_db)) -> AdminStatsOut:
    return await admin_service.get_stats(db)


@router.get("/users", response_model=Page[AdminUserOut], dependencies=[Depends(get_current_admin)])
async def list_users(
    ask: ListAsk = Depends(),
    sort: Literal["name", "student", "role", "status", "joined"] | None = None,
    role: UserRole | None = None,
    db: AsyncSession = Depends(get_db),
) -> Page[AdminUserOut]:
    users, total = await admin_list_service.users(db, ask, sort=sort, role=role)
    return Page(items=[AdminUserOut.model_validate(u) for u in users], total=total, limit=ask.limit, offset=ask.offset)


@router.patch("/users/{user_id}/active", response_model=AdminUserOut)
async def set_user_active(
    user_id: uuid.UUID,
    is_active: bool,
    actor: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminUserOut:
    user = await admin_service.set_user_active(db, user_id, is_active, actor=actor)
    return AdminUserOut.model_validate(user)


@router.patch("/users/{user_id}/role", response_model=AdminUserOut)
async def set_user_role(
    user_id: uuid.UUID,
    payload: SetUserRoleIn,
    actor: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminUserOut:
    """Grant or revoke moderator/admin. Admin only — a moderator promoting
    people would make the split meaningless."""
    user = await admin_service.set_user_role(db, user_id, payload.role, actor=actor)
    return AdminUserOut.model_validate(user)


@router.get("/listings", response_model=Page[ListingOut])
async def list_listings(
    ask: ListAsk = Depends(),
    sort: Literal["title", "price", "category", "status", "views"] | None = None,
    status_filter: ListingStatus | None = Query(default=None, alias="status"),
    promoted: bool = False,
    category_id: uuid.UUID | None = Query(default=None, description="Includes its subcategories"),
    uncategorized: bool = False,
    db: AsyncSession = Depends(get_db),
) -> Page[ListingOut]:
    listings, total = await admin_list_service.listings(
        db, ask, sort=sort, status=status_filter, promoted=promoted, category_id=category_id, uncategorized=uncategorized
    )
    return Page(items=[ListingOut.model_validate(l) for l in listings], total=total, limit=ask.limit, offset=ask.offset)


@router.delete("/listings/{listing_id}", response_model=ListingOut)
async def remove_listing(
    listing_id: uuid.UUID, background_tasks: BackgroundTasks, db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> ListingOut:
    listing = await admin_service.admin_remove_listing(db, listing_id, background_tasks, actor=actor)
    return ListingOut.model_validate(listing)


@router.patch("/listings/{listing_id}/top", response_model=ListingOut)
async def set_listing_top(
    listing_id: uuid.UUID, is_top: bool, db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> ListingOut:
    listing = await admin_service.toggle_listing_top(db, listing_id, is_top, actor=actor)
    return ListingOut.model_validate(listing)


@router.get("/shops", response_model=Page[ShopOut])
async def list_shops(
    ask: ListAsk = Depends(),
    sort: Literal["name", "type", "listings", "opened", "status"] | None = None,
    shop_type: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> Page[ShopOut]:
    shops, total = await admin_list_service.shops(db, ask, sort=sort, shop_type=shop_type)
    counts = await shop_service.listing_counts(db, [s.id for s in shops])
    return Page(
        items=[
            ShopOut.model_validate(s, from_attributes=True).model_copy(update={"listing_count": counts.get(s.id, 0)})
            for s in shops
        ],
        total=total,
        limit=ask.limit,
        offset=ask.offset,
    )


@router.get("/shops/types", response_model=list[str])
async def list_shop_types(db: AsyncSession = Depends(get_db)) -> list[str]:
    return await admin_list_service.shop_types(db)


@router.delete("/shops/{shop_id}", response_model=ShopOut)
async def remove_shop(
    shop_id: uuid.UUID, background_tasks: BackgroundTasks, db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> ShopOut:
    shop = await admin_service.admin_remove_shop(db, shop_id, background_tasks, actor=actor)
    return ShopOut.model_validate(shop, from_attributes=True)


def _report_to_out(report) -> ReportOut:
    target_id, target_label = report_service.target_id_and_label(report)
    return ReportOut(
        id=report.id,
        reporter=report.reporter,
        target_type=report.target_type,
        target_id=target_id,
        target_label=target_label,
        reason_code=report.reason_code,
        note=report.note,
        status=report.status,
        resolved_by=report.resolver,
        resolved_at=report.resolved_at,
        resolution_note=report.resolution_note,
        created_at=report.created_at,
    )


@router.get("/audit", response_model=Page[AuditLogOut], dependencies=[Depends(get_current_admin)])
async def list_audit(
    ask: ListAsk = Depends(),
    sort: Literal["when", "who", "action", "target"] | None = None,
    actor_id: uuid.UUID | None = None,
    action: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> Page[AuditLogOut]:
    """Read-only. There is no create, update or delete counterpart anywhere —
    an audit trail an admin can edit is not a trail."""
    entries, total = await admin_list_service.audit(db, ask, sort=sort, actor_id=actor_id, action=action)
    return Page(
        items=[AuditLogOut.model_validate(e) for e in entries],
        total=total,
        limit=ask.limit,
        offset=ask.offset,
    )


@router.get("/audit/actions", response_model=list[str], dependencies=[Depends(get_current_admin)])
async def list_audit_actions(db: AsyncSession = Depends(get_db)) -> list[str]:
    return await audit_service.list_actions(db)


@router.get("/reports", response_model=list[ReportOut])
async def list_reports(
    status_filter: ReportStatus | None = Query(default=None, alias="status"),
    db: AsyncSession = Depends(get_db),
) -> list[ReportOut]:
    reports = await report_service.list_reports(db, status_filter)
    return [_report_to_out(r) for r in reports]


@router.post("/reports/{report_id}/resolve", response_model=ReportOut)
async def resolve_report(
    report_id: uuid.UUID,
    payload: ResolveReportRequest,
    background_tasks: BackgroundTasks,
    admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
) -> ReportOut:
    report = await report_service.get_report(db, report_id)
    report = await report_service.resolve_report(db, report, admin, payload, background_tasks)
    return _report_to_out(report)


# --- dashboard ---------------------------------------------------------------


@router.get("/dashboard", response_model=DashboardOut, dependencies=[Depends(get_current_admin)])
async def get_dashboard(
    days: int = Query(30, ge=1, le=365),
    db: AsyncSession = Depends(get_db),
) -> DashboardOut:
    """Headline counts, daily activity and the most-viewed listings.

    Admin-only rather than staff: it aggregates over the whole platform,
    which is a different thing from the moderation queues a moderator works.
    """
    return DashboardOut.model_validate(await metrics_service.dashboard(db, days))


# --- bulk moderation ---------------------------------------------------------


@router.post("/listings/bulk-remove", response_model=BulkResultOut)
async def bulk_remove_listings(
    payload: BulkIdsIn,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> BulkResultOut:
    return BulkResultOut.model_validate(
        await admin_service.bulk_remove_listings(db, payload.ids, background_tasks, actor=actor)
    )


@router.post("/listings/bulk-top", response_model=BulkResultOut)
async def bulk_set_listing_top(
    payload: BulkTopIn,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> BulkResultOut:
    return BulkResultOut.model_validate(
        await admin_service.bulk_set_listing_top(db, payload.ids, payload.is_top, actor=actor)
    )


@router.post("/listings/bulk-category", response_model=BulkResultOut)
async def bulk_set_listing_category(
    payload: BulkCategoryIn,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> BulkResultOut:
    return BulkResultOut.model_validate(
        await admin_service.bulk_set_listing_category(db, payload.ids, payload.category_id, actor=actor)
    )


@router.post("/shops/bulk-remove", response_model=BulkResultOut)
async def bulk_remove_shops(
    payload: BulkIdsIn,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> BulkResultOut:
    return BulkResultOut.model_validate(
        await admin_service.bulk_remove_shops(db, payload.ids, background_tasks, actor=actor)
    )


# --- post moderation ----------------------------------------------------------


@router.get("/posts", response_model=Page[PostOut])
async def list_posts(
    ask: ListAsk = Depends(),
    sort: Literal["title", "shop", "status", "items", "sent"] | None = None,
    status_filter: PostStatus | None = Query(default=None, alias="status"),
    db: AsyncSession = Depends(get_db),
) -> Page[PostOut]:
    posts, total = await admin_list_service.posts(db, ask, sort=sort, status=status_filter)
    return Page(items=[PostOut.model_validate(p) for p in posts], total=total, limit=ask.limit, offset=ask.offset)


@router.post("/posts/{post_id}/approve", response_model=PostOut)
async def approve_post(
    post_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> PostOut:
    post = await admin_service.admin_approve_post(db, post_id, background_tasks, actor=actor)
    return PostOut.model_validate(post)


@router.post("/posts/{post_id}/reject", response_model=PostOut)
async def reject_post(
    post_id: uuid.UUID,
    payload: PostRejectIn,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> PostOut:
    post = await admin_service.admin_reject_post(db, post_id, payload.reason, background_tasks, actor=actor)
    return PostOut.model_validate(post)


@router.post("/posts/{post_id}/unpublish", response_model=PostOut)
async def unpublish_post(
    post_id: uuid.UUID, db: AsyncSession = Depends(get_db), actor: User = Depends(get_current_staff),
) -> PostOut:
    post = await admin_service.admin_unpublish_post(db, post_id, actor=actor)
    return PostOut.model_validate(post)


@router.delete("/posts/{post_id}", response_model=PostOut)
async def remove_post(
    post_id: uuid.UUID, db: AsyncSession = Depends(get_db), actor: User = Depends(get_current_staff),
) -> PostOut:
    post = await admin_service.admin_delete_post(db, post_id, actor=actor)
    return PostOut.model_validate(post)


@router.post("/posts/bulk-approve", response_model=BulkResultOut)
async def bulk_approve_posts(
    payload: BulkIdsIn,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> BulkResultOut:
    return BulkResultOut.model_validate(
        await admin_service.bulk_approve_posts(db, payload.ids, background_tasks, actor=actor)
    )


@router.post("/posts/bulk-reject", response_model=BulkResultOut)
async def bulk_reject_posts(
    payload: BulkRejectIn,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> BulkResultOut:
    return BulkResultOut.model_validate(
        await admin_service.bulk_reject_posts(db, payload.ids, payload.reason, background_tasks, actor=actor)
    )


@router.post("/posts/bulk-unpublish", response_model=BulkResultOut)
async def bulk_unpublish_posts(
    payload: BulkIdsIn,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> BulkResultOut:
    return BulkResultOut.model_validate(await admin_service.bulk_unpublish_posts(db, payload.ids, actor=actor))


@router.post("/posts/bulk-delete", response_model=BulkResultOut)
async def bulk_delete_posts(
    payload: BulkIdsIn,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> BulkResultOut:
    return BulkResultOut.model_validate(await admin_service.bulk_delete_posts(db, payload.ids, actor=actor))


# --- announcement ------------------------------------------------------------


@router.get(
    "/announcement", response_model=AnnouncementAdminOut, dependencies=[Depends(get_current_admin)]
)
async def get_announcement(db: AsyncSession = Depends(get_db)) -> AnnouncementAdminOut:
    """The stored announcement, live or not — the admin edits the schedule, so
    they need to see one that has not started yet."""
    return AnnouncementAdminOut.model_validate(
        await announcement_service.get_announcement(db)
    )


@router.put(
    "/announcement", response_model=AnnouncementAdminOut, dependencies=[Depends(get_current_admin)]
)
async def set_announcement(
    payload: AnnouncementIn,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_admin),
) -> AnnouncementAdminOut:
    updated = await announcement_service.set_announcement(
        db, payload.model_dump(exclude_unset=True), actor=actor
    )
    return AnnouncementAdminOut.model_validate(updated)


# --- AI assistant --------------------------------------------------------


@router.get(
    "/assistant", response_model=AssistantSettingsOut, dependencies=[Depends(get_current_admin)]
)
async def get_assistant_config(db: AsyncSession = Depends(get_db)) -> AssistantSettingsOut:
    return AssistantSettingsOut.model_validate(
        await assistant_settings_service.get_assistant_settings(db)
    )


@router.put(
    "/assistant", response_model=AssistantSettingsOut, dependencies=[Depends(get_current_admin)]
)
async def set_assistant_config(
    payload: AssistantSettingsIn,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_admin),
) -> AssistantSettingsOut:
    updated = await assistant_settings_service.set_assistant_settings(
        db, payload.model_dump(exclude_unset=True), actor=actor
    )
    return AssistantSettingsOut.model_validate(updated)
