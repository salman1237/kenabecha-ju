import uuid
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Path, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_admin, get_current_staff
from app.db.session import get_db
from app.models.listing import Listing, ListingStatus
from app.models.post import PostStatus
from app.models.rating import Rating
from app.models.report import ReportStatus
from app.models.shop import Shop
from app.models.user import User, UserRole
from app.schemas.admin import (
    AdminReviewOut,
    RemoveIn,
    RemoveManyIn,
    AdminNowOut,
    AdminPersonOut,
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
    FacebookPostIn,
    FacebookPostsOut,
    CloseIn,
    HealthOut,
    LimitIn,
    ListAsk,
    Mark,
    PathOut,
    PathStep,
    SettingChangeOut,
    SettingIn,
    SettingOut,
    SettingsOut,
    SetUserRoleIn,
    VisitorsOut,
)
from app.schemas.common import Page
from app.schemas.listing import ListingOut
from app.schemas.post import PostOut, PostRejectIn
from app.schemas.report import ReportHistoryOut, ReportOut, ResolveReportRequest
from app.schemas.shop import ShopOut
from app.services import (
    admin_list_service,
    admin_now_service,
    admin_people_service,
    admin_service,
    announcement_service,
    assistant_settings_service,
    facebook_post_service,
    audit_service,
    health_service,
    mark_service,
    metrics_service,
    report_service,
    sanction_service,
    second_step_service,
    settings_service,
    shop_service,
    visit_service,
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
    stopped: PathStep | None = Query(default=None, description="The last step of `/admin/path` they took"),
    joined_days: int | None = Query(default=None, ge=1, le=3650),
    unanswered: bool = Query(default=False, description="A buyer waits for their answer for a day or longer"),
    db: AsyncSession = Depends(get_db),
) -> Page[AdminUserOut]:
    users, total = await admin_list_service.users(
        db, ask, sort=sort, role=role, stopped=stopped, joined_days=joined_days, unanswered=unanswered
    )
    return Page(items=[AdminUserOut.model_validate(u) for u in users], total=total, limit=ask.limit, offset=ask.offset)


@router.get("/users/{user_id}", response_model=AdminPersonOut, dependencies=[Depends(get_current_admin)])
async def get_person(user_id: uuid.UUID, db: AsyncSession = Depends(get_db)) -> AdminPersonOut:
    found = await admin_people_service.person(db, user_id)
    return AdminPersonOut(
        **{
            **found,
            "shops": await _shops_to_out(db, found["shops"]),
            "reports_about": [_report_to_out(r) for r in found["reports_about"]],
            "reports_made": [_report_to_out(r) for r in found["reports_made"]],
        }
    )


@router.patch("/users/{user_id}/active", response_model=AdminUserOut)
async def set_user_active(
    user_id: uuid.UUID,
    is_active: bool,
    actor: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminUserOut:
    user = await admin_service.set_user_active(db, user_id, is_active, actor=actor)
    return AdminUserOut.model_validate(user)


@router.post("/users/{user_id}/limit", response_model=AdminUserOut)
async def limit_user(
    user_id: uuid.UUID,
    payload: LimitIn,
    background_tasks: BackgroundTasks,
    actor: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminUserOut:
    """No selling, posting, reviewing and writing for some days."""
    detail = admin_service.removal(payload.reason, payload.note)
    user = await sanction_service.limit(db, user_id, payload.days, background_tasks, actor=actor, detail=detail)
    return AdminUserOut.model_validate(user)


@router.delete("/users/{user_id}/limit", response_model=AdminUserOut)
async def end_user_limit(
    user_id: uuid.UUID, actor: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)
) -> AdminUserOut:
    return AdminUserOut.model_validate(await sanction_service.end_limit(db, user_id, actor=actor))


@router.post("/users/{user_id}/close", response_model=AdminUserOut)
async def close_user(
    user_id: uuid.UUID,
    payload: CloseIn,
    background_tasks: BackgroundTasks,
    actor: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminUserOut:
    """No login, for some days or until an admin opens the account again (`PATCH .../active`)."""
    detail = admin_service.removal(payload.reason, payload.note)
    user = await sanction_service.close(db, user_id, payload.days, background_tasks, actor=actor, detail=detail)
    return AdminUserOut.model_validate(user)


@router.delete("/users/{user_id}/second-step", response_model=AdminUserOut)
async def reset_second_step(
    user_id: uuid.UUID, actor: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)
) -> AdminUserOut:
    """For a colleague who lost the phone and the spare codes."""
    return AdminUserOut.model_validate(await second_step_service.reset(db, user_id, actor=actor))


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


async def _listings_to_admin(db: AsyncSession, listings: list[Listing]) -> list[ListingOut]:
    gone = await admin_service.removed_by_staff(db, [l.id for l in listings if l.deleted_at])
    marks = await mark_service.of(db, [l.id for l in listings])
    return [
        ListingOut.model_validate(l).model_copy(update={"can_restore": l.id in gone, "marks": marks.get(l.id, [])})
        for l in listings
    ]


async def _shops_to_admin(db: AsyncSession, shops: list[Shop]) -> list[ShopOut]:
    gone = await admin_service.removed_by_staff(db, [s.id for s in shops if s.deleted_at])
    return [s.model_copy(update={"can_restore": s.id in gone}) for s in await _shops_to_out(db, shops)]


@router.get("/listings", response_model=Page[ListingOut])
async def list_listings(
    ask: ListAsk = Depends(),
    sort: Literal["title", "price", "category", "status", "views"] | None = None,
    status_filter: ListingStatus | None = Query(default=None, alias="status"),
    promoted: bool = False,
    category_id: uuid.UUID | None = Query(default=None, description="Includes its subcategories"),
    uncategorized: bool = False,
    doubles: bool = Query(default=False, description="On sale twice under the same name, by the same person in the same place"),
    mark: Mark | None = Query(default=None, description="On sale, marked with this by the site, not yet seen by staff"),
    person_id: uuid.UUID | None = Query(default=None, description="Theirs, and everything in their shops"),
    db: AsyncSession = Depends(get_db),
) -> Page[ListingOut]:
    listings, total = await admin_list_service.listings(
        db,
        ask,
        sort=sort,
        status=status_filter,
        promoted=promoted,
        category_id=category_id,
        uncategorized=uncategorized,
        doubles=doubles,
        mark=mark,
        person_id=person_id,
    )
    return Page(items=await _listings_to_admin(db, listings), total=total, limit=ask.limit, offset=ask.offset)


@router.delete("/listings/{listing_id}", response_model=ListingOut)
async def remove_listing(
    listing_id: uuid.UUID, background_tasks: BackgroundTasks, db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> ListingOut:
    listing = await admin_service.admin_remove_listing(db, listing_id, background_tasks, actor=actor)
    return ListingOut.model_validate(listing)


@router.post("/listings/{listing_id}/remove", response_model=ListingOut)
async def remove_listing_with_reason(
    listing_id: uuid.UUID,
    payload: RemoveIn,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> ListingOut:
    listing = await admin_service.admin_remove_listing(
        db, listing_id, background_tasks, actor=actor, detail=admin_service.removal(payload.reason, payload.note)
    )
    return (await _listings_to_admin(db, [listing]))[0]


@router.post("/listings/{listing_id}/checked", response_model=ListingOut)
async def check_listing(
    listing_id: uuid.UUID, db: AsyncSession = Depends(get_db), actor: User = Depends(get_current_staff)
) -> ListingOut:
    """It is fine: the site stops marking it until somebody changes it."""
    return (await _listings_to_admin(db, [await mark_service.check(db, listing_id, actor=actor)]))[0]


@router.post("/listings/{listing_id}/restore", response_model=ListingOut)
async def restore_listing(
    listing_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> ListingOut:
    """Takes a removal by staff back. What the owner deleted stays deleted."""
    listing = await admin_service.restore_listing(db, listing_id, background_tasks, actor=actor)
    return (await _listings_to_admin(db, [listing]))[0]


@router.patch("/listings/{listing_id}/top", response_model=ListingOut)
async def set_listing_top(
    listing_id: uuid.UUID, is_top: bool, db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> ListingOut:
    listing = await admin_service.toggle_listing_top(db, listing_id, is_top, actor=actor)
    return ListingOut.model_validate(listing)


async def _shops_to_out(db: AsyncSession, shops: list[Shop]) -> list[ShopOut]:
    counts = await shop_service.listing_counts(db, [s.id for s in shops])
    return [ShopOut.model_validate(s).model_copy(update={"listing_count": counts.get(s.id, 0)}) for s in shops]


@router.get("/shops", response_model=Page[ShopOut])
async def list_shops(
    ask: ListAsk = Depends(),
    sort: Literal["name", "type", "listings", "opened", "status"] | None = None,
    shop_type: str | None = None,
    empty: bool = Query(default=False, description="Open for more than a day, with nothing on sale"),
    db: AsyncSession = Depends(get_db),
) -> Page[ShopOut]:
    shops, total = await admin_list_service.shops(db, ask, sort=sort, shop_type=shop_type, empty=empty)
    return Page(items=await _shops_to_admin(db, shops), total=total, limit=ask.limit, offset=ask.offset)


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


@router.post("/shops/{shop_id}/remove", response_model=ShopOut)
async def remove_shop_with_reason(
    shop_id: uuid.UUID,
    payload: RemoveIn,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> ShopOut:
    shop = await admin_service.admin_remove_shop(
        db, shop_id, background_tasks, actor=actor, detail=admin_service.removal(payload.reason, payload.note)
    )
    return (await _shops_to_admin(db, [shop]))[0]


@router.post("/shops/{shop_id}/restore", response_model=ShopOut)
async def restore_shop(
    shop_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> ShopOut:
    """Takes a removal by staff back. What the owner deleted stays deleted."""
    shop = await admin_service.restore_shop(db, shop_id, background_tasks, actor=actor)
    return (await _shops_to_admin(db, [shop]))[0]


def _review_to_out(review: Rating) -> AdminReviewOut:
    shop = review.target_shop
    return AdminReviewOut(
        id=review.id,
        listing_id=review.listing_id,
        listing_title=review.listing.title,
        stars=review.stars,
        review_text=review.review_text,
        created_at=review.created_at,
        rater=review.rater,
        about=shop.shop_name if shop else review.target_user.full_name,
        about_user_id=shop.owner_id if shop else review.target_user_id,
        hidden_at=review.hidden_at,
    )


@router.get("/reviews", response_model=Page[AdminReviewOut])
async def list_reviews(
    ask: ListAsk = Depends(),
    sort: Literal["stars", "sent"] | None = None,
    stars: int | None = Query(default=None, ge=1, le=5),
    hidden: bool | None = None,
    db: AsyncSession = Depends(get_db),
) -> Page[AdminReviewOut]:
    reviews, total = await admin_list_service.reviews(db, ask, sort=sort, stars=stars, hidden=hidden)
    return Page(items=[_review_to_out(r) for r in reviews], total=total, limit=ask.limit, offset=ask.offset)


@router.post("/reviews/{review_id}/hide", response_model=AdminReviewOut)
async def hide_review(
    review_id: uuid.UUID,
    payload: RemoveIn,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> AdminReviewOut:
    detail = admin_service.removal(payload.reason, payload.note)
    return _review_to_out(
        await admin_service.set_review_hidden(db, review_id, True, background_tasks, actor=actor, detail=detail)
    )


@router.post("/reviews/{review_id}/show", response_model=AdminReviewOut)
async def show_review(
    review_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> AdminReviewOut:
    return _review_to_out(await admin_service.set_review_hidden(db, review_id, False, background_tasks, actor=actor))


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
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> list[ReportOut]:
    reports = await report_service.list_reports(db, status_filter, limit, offset)
    return [_report_to_out(r) for r in reports]


@router.get("/reports/{report_id}/history", response_model=ReportHistoryOut)
async def get_report_history(report_id: uuid.UUID, db: AsyncSession = Depends(get_db)) -> ReportHistoryOut:
    """The other reports about the same thing, and what happened with this person before."""
    found = await report_service.history(db, await report_service.get_report(db, report_id))
    reports = {key: [_report_to_out(r) for r in found[key]] for key in ("same_target", "others")}
    return ReportHistoryOut(**{**found, **reports})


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


@router.get("/now", response_model=AdminNowOut, dependencies=[Depends(get_current_admin)])
async def get_now(db: AsyncSession = Depends(get_db)) -> AdminNowOut:
    """What the Overview asks for every few seconds while somebody looks at it."""
    return AdminNowOut.model_validate(await admin_now_service.now(db))


@router.get("/visitors", response_model=VisitorsOut, dependencies=[Depends(get_current_admin)])
async def get_visitors(
    days: int = Query(default=30, ge=1, le=365), db: AsyncSession = Depends(get_db)
) -> VisitorsOut:
    return VisitorsOut.model_validate(await visit_service.numbers(db, days))


@router.get("/health", response_model=HealthOut, dependencies=[Depends(get_current_admin)])
async def get_site_health(db: AsyncSession = Depends(get_db)) -> HealthOut:
    """Looks at every part now, not at what the last look found."""
    return HealthOut.model_validate(await health_service.report(db))


@router.get("/settings", response_model=SettingsOut, dependencies=[Depends(get_current_admin)])
async def get_settings(db: AsyncSession = Depends(get_db)) -> SettingsOut:
    values = await settings_service.values(db)
    return SettingsOut(
        settings=[
            SettingOut(key=key, value=values[key], default=s.default, low=s.low, high=s.high)
            for key, s in settings_service.SETTINGS.items()
        ],
        history=[
            SettingChangeOut(
                id=e.id, key=e.target_label, before=e.detail["from"], after=e.detail["to"], at=e.created_at, by=e.actor_email
            )
            for e in await settings_service.history(db)
        ],
    )


@router.put("/settings/{key}", response_model=SettingsOut)
async def change_setting(
    key: str, payload: SettingIn, actor: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)
) -> SettingsOut:
    await settings_service.change(db, key, payload.value, actor=actor)
    return await get_settings(db)


@router.get("/path", response_model=PathOut, dependencies=[Depends(get_current_admin)])
async def get_path(
    days: int | None = Query(default=None, ge=1, le=3650), db: AsyncSession = Depends(get_db)
) -> PathOut:
    """How far people come on the way from signing up to a first sale."""
    return PathOut.model_validate(await admin_people_service.path(db, days))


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


@router.post("/listings/remove-many", response_model=BulkResultOut)
async def remove_many_listings(
    payload: RemoveManyIn,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> BulkResultOut:
    return BulkResultOut.model_validate(
        await admin_service.bulk_remove_listings(
            db,
            payload.ids,
            background_tasks,
            actor=actor,
            detail=admin_service.removal(payload.reason, payload.note),
        )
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


@router.post("/shops/remove-many", response_model=BulkResultOut)
async def remove_many_shops(
    payload: RemoveManyIn,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_staff),
) -> BulkResultOut:
    return BulkResultOut.model_validate(
        await admin_service.bulk_remove_shops(
            db,
            payload.ids,
            background_tasks,
            actor=actor,
            detail=admin_service.removal(payload.reason, payload.note),
        )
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


# --- posters for the Facebook page -------------------------------------------


@router.get("/facebook-posts", response_model=FacebookPostsOut, dependencies=[Depends(get_current_admin)])
async def get_facebook_posts(db: AsyncSession = Depends(get_db)) -> FacebookPostsOut:
    return FacebookPostsOut(done=await facebook_post_service.done(db))


@router.put("/facebook-posts/{key}", response_model=FacebookPostsOut)
async def tick_facebook_post(
    payload: FacebookPostIn,
    key: str = Path(pattern=r"^[a-z0-9-]{1,40}$"),
    db: AsyncSession = Depends(get_db),
    actor: User = Depends(get_current_admin),
) -> FacebookPostsOut:
    await facebook_post_service.tick(db, key, payload.done, actor=actor)
    return FacebookPostsOut(done=await facebook_post_service.done(db))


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
