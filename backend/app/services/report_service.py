import uuid
from datetime import UTC, datetime

from fastapi import BackgroundTasks, status
from sqlalchemy import ColumnElement, and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode
from app.models.audit import AuditAction
from app.models.listing import Listing
from app.models.notification import NotificationType
from app.models.report import Report, ReportReason, ReportStatus, ReportTargetType
from app.models.shop import Shop
from app.models.user import User
from app.schemas.report import ReportCreate, ResolveReportRequest
from app.services import admin_people_service, admin_service, audit_service, notification_service, sanction_service

RESULTS = {
    "dismiss": ReportStatus.resolved_dismissed,
    "remove": ReportStatus.resolved_removed,
    "warn": ReportStatus.resolved_warned,
    "limit": ReportStatus.resolved_limited,
    "ban": ReportStatus.resolved_banned,
}
settings = get_settings()


async def create_report(
    db: AsyncSession, reporter: User, payload: ReportCreate, background_tasks: BackgroundTasks
) -> Report:
    kwargs: dict = {
        "reporter_id": reporter.id,
        "target_type": payload.target_type,
        "reason_code": payload.reason_code,
        "note": payload.note,
    }

    if payload.target_type == ReportTargetType.listing:
        target = await db.get(Listing, payload.target_id)
        if target is None:
            raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.LISTING_NOT_FOUND, "Listing not found")
        kwargs["target_listing_id"] = payload.target_id
    elif payload.target_type == ReportTargetType.shop:
        target = await db.get(Shop, payload.target_id)
        if target is None:
            raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.SHOP_NOT_FOUND, "Shop not found")
        kwargs["target_shop_id"] = payload.target_id
    else:
        if payload.target_id == reporter.id:
            raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.OWN_ACCOUNT, "You can't report yourself")
        target = await db.get(User, payload.target_id)
        if target is None:
            raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.USER_NOT_FOUND, "User not found")
        kwargs["target_user_id"] = payload.target_id

    report = Report(**kwargs)
    db.add(report)
    await db.commit()
    await db.refresh(report)

    if payload.target_type == ReportTargetType.listing:
        listing: Listing = target
        await notification_service.notify(
            db,
            background_tasks,
            listing.seller_id,
            NotificationType.listing_reported,
            title="Your listing was reported",
            body=f'"{listing.title}" was reported for {payload.reason_code.value.replace("_", " ")}.',
            link_url=f"/listings/{listing.id}",
            email_subject="Your listing was reported on KenaBecha JU",
            email_body=(
                f'Your listing "{listing.title}" was reported by another user for '
                f'{payload.reason_code.value.replace("_", " ")}. It\'s under review by a moderator.\n\n'
                f"View it at: {settings.FRONTEND_URL}/listings/{listing.id}"
            ),
            related_listing_id=listing.id,
        )
    elif payload.target_type == ReportTargetType.shop:
        shop: Shop = target
        await notification_service.notify(
            db,
            background_tasks,
            shop.owner_id,
            NotificationType.shop_reported,
            title="Your shop was reported",
            body=f'"{shop.shop_name}" was reported for {payload.reason_code.value.replace("_", " ")}.',
            link_url=f"/shops/{shop.slug}",
            email_subject="Your shop was reported on KenaBecha JU",
            email_body=(
                f'Your shop "{shop.shop_name}" was reported by another user for '
                f'{payload.reason_code.value.replace("_", " ")}. It\'s under review by a moderator.\n\n'
                f"View it at: {settings.FRONTEND_URL}/shops/{shop.slug}"
            ),
            related_shop_id=shop.id,
        )

    return report


async def list_reports(
    db: AsyncSession, status_filter: ReportStatus | None = None, limit: int = 50, offset: int = 0
) -> list[Report]:
    query = select(Report)
    if status_filter is not None:
        query = query.where(Report.status == status_filter)
    query = query.order_by(Report.created_at.desc(), Report.id).limit(limit).offset(offset)
    return list((await db.execute(query)).scalars().unique().all())


async def get_report(db: AsyncSession, report_id: uuid.UUID) -> Report:
    report = await db.get(Report, report_id)
    if report is None:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.NOT_FOUND, "Report not found")
    return report


def target_id_and_label(report: Report) -> tuple[uuid.UUID, str]:
    if report.target_type == ReportTargetType.listing:
        return report.target_listing_id, report.target_listing.title
    if report.target_type == ReportTargetType.shop:
        return report.target_shop_id, report.target_shop.shop_name
    return report.target_user_id, report.target_user.full_name


def _responsible_id(report: Report) -> uuid.UUID:
    if report.target_type == ReportTargetType.listing:
        return report.target_listing.seller_id
    if report.target_type == ReportTargetType.shop:
        return report.target_shop.owner_id
    return report.target_user_id


def _same_target(report: Report) -> ColumnElement[bool]:
    return and_(
        Report.id != report.id,
        Report.target_listing_id.is_not_distinct_from(report.target_listing_id),
        Report.target_shop_id.is_not_distinct_from(report.target_shop_id),
        Report.target_user_id.is_not_distinct_from(report.target_user_id),
    )


async def history(db: AsyncSession, report: Report) -> dict:
    person = await db.get(User, _responsible_id(report))
    known = await admin_people_service.person_record(db, person.id)
    same = (
        await db.execute(select(Report).where(_same_target(report)).order_by(Report.created_at.desc()).limit(50))
    ).scalars().unique().all()
    seen = {report.id, *(r.id for r in same)}
    return {
        "person_id": person.id,
        "person_name": person.full_name,
        "joined": person.created_at,
        "is_active": person.is_active,
        "limited": person.limited_until is not None and person.limited_until > datetime.now(UTC),
        "same_target": list(same),
        "others": [r for r in known["reports"] if r.id not in seen],
        "record": known["record"],
    }


async def _tell_about_warning(db: AsyncSession, report: Report, background_tasks: BackgroundTasks) -> None:
    """Says what was reported and why, never who reported it or what the admin noted."""
    other = report.reason_code == ReportReason.other
    reason = "" if other else f' for {report.reason_code.value.replace("_", " ")}'
    if report.target_type == ReportTargetType.listing:
        what, link = f'"{report.target_listing.title}" was', f"/listings/{report.target_listing_id}"
    elif report.target_type == ReportTargetType.shop:
        what, link = f'Your shop "{report.target_shop.shop_name}" was', f"/shops/{report.target_shop.slug}"
    else:
        what, link = "You were", "/terms"
    body = (
        f"{what} reported{reason}, and our team agreed. "
        "Please put it right. If it happens again, your account can be closed."
    )
    await notification_service.notify(
        db,
        background_tasks,
        _responsible_id(report),
        NotificationType.warning,
        title="You got a warning",
        body=body,
        link_url=link,
        email_subject="A warning from KenaBecha JU",
        email_body=(
            f"{body}\n\nThe rules: {settings.FRONTEND_URL}/terms\n\n"
            "If you believe this was a mistake, reply to this email."
        ),
        related_listing_id=report.target_listing_id,
        related_shop_id=report.target_shop_id,
    )


async def resolve_report(
    db: AsyncSession,
    report: Report,
    admin: User,
    payload: ResolveReportRequest,
    background_tasks: BackgroundTasks,
) -> Report:
    """Closes the report and carries the decision out.

    One entry in the audit log per decision, in the transaction that closes the report. What admin_service does
    is recorded there, with the report as its detail. It also commits, so the report is changed before it is called:
    when it refuses, nothing was committed and the report stays open.
    """
    if report.status != ReportStatus.pending:
        raise AppError(
            status.HTTP_400_BAD_REQUEST, ErrorCode.REPORT_DECIDED, "This report has already been resolved"
        )
    if payload.action not in RESULTS:
        raise AppError(
            status.HTTP_400_BAD_REQUEST, ErrorCode.INVALID_INPUT, f"action must be one of {sorted(RESULTS)}"
        )
    if payload.action == "remove" and report.target_type == ReportTargetType.user:
        raise AppError(
            status.HTTP_400_BAD_REQUEST,
            ErrorCode.INVALID_INPUT,
            "'remove' only applies to listing or shop reports",
        )

    if payload.action == "limit" and payload.days is None:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.INVALID_INPUT, "'limit' needs a number of days")

    report.status = RESULTS[payload.action]
    report.resolved_by = admin.id
    report.resolved_at = datetime.now(UTC)
    report.resolution_note = payload.resolution_note
    detail = {"report_id": str(report.id), "report_reason": report.reason_code.value}
    if payload.all_of_target:
        # Locked, so that another admin cannot decide one of them differently at the same moment.
        others = (
            await db.execute(
                select(Report)
                .where(_same_target(report), Report.status == ReportStatus.pending)
                .with_for_update(of=Report)
            )
        ).scalars().unique().all()
        for other in others:
            other.status, other.resolved_by = report.status, report.resolved_by
            other.resolved_at, other.resolution_note = report.resolved_at, report.resolution_note
        if others:
            detail["reports"] = len(others) + 1
    if payload.resolution_note:
        detail["note"] = payload.resolution_note

    # The listing or shop may be gone, or the person banned, since the report came in.
    on_sale = report.target_listing or report.target_shop
    person = await db.get(User, _responsible_id(report))
    if payload.action == "remove" and on_sale.deleted_at is None:
        remove = (
            admin_service.admin_remove_listing
            if report.target_type == ReportTargetType.listing
            else admin_service.admin_remove_shop
        )
        await remove(db, on_sale.id, background_tasks, actor=admin, detail=detail)
    elif payload.action == "ban" and person.is_active:
        await sanction_service.close(db, person.id, payload.days, background_tasks, actor=admin, detail=detail)
    elif payload.action == "limit" and person.is_active:
        await sanction_service.limit(db, person.id, payload.days, background_tasks, actor=admin, detail=detail)
    else:
        target_id, target_label = target_id_and_label(report)
        audit_service.record(
            db,
            actor=admin,
            action=AuditAction.REPORT_RESOLVED,
            target_type=report.target_type.value,
            target_id=target_id,
            target_label=target_label,
            detail={**detail, "decision": report.status.value},
        )
        if payload.action == "warn":
            # Commits as well: nobody may count as warned who was not told.
            await _tell_about_warning(db, report, background_tasks)
        else:
            await db.commit()

    await db.refresh(report)
    return report
