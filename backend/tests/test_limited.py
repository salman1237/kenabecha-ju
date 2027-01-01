"""An admin stops somebody for some days: from reaching others, or from coming in at all. It ends by itself."""

from datetime import UTC, datetime, timedelta

import pytest
from fastapi import BackgroundTasks
from sqlalchemy import select

from app.models.audit import AuditAction, AuditLog
from app.models.listing import ListingStatus
from app.models.notification import Notification
from app.models.report import Report, ReportReason, ReportTargetType
from app.services import sanction_service
from tests.conftest import TEST_PASSWORD, login, make_listing, make_user

WHY = {"reason": "spam", "note": "Ten times the same."}


@pytest.fixture
async def admin(client, db):
    user = await make_user(db, role="admin", email="boss@juniv.edu")
    await login(client, user)
    return user


async def _actions(db, user) -> list[str]:
    return [e.action for e in (await db.execute(select(AuditLog).where(AuditLog.target_id == user.id))).scalars()]


async def _login(client, user):
    return await client.post("/auth/login", json={"email": user.email, "password": TEST_PASSWORD})


def _listing() -> dict:
    return {"title": "A lamp", "description": "Bright", "price": "90", "condition": "new", "fulfillment_type": "pickup", "pickup_address": "Gate", "custom_category": "Lamps"}


async def test_a_limited_person_reads_but_reaches_nobody(client, db, admin):
    user, other = await make_user(db), await make_user(db)
    mine, theirs = await make_listing(db, user), await make_listing(db, other)
    sold = await make_listing(db, user, status=ListingStatus.sold)
    await login(client, user)
    chat = (await client.post(f"/listings/{theirs.id}/contact")).json()["id"]
    await login(client, admin)
    assert (await client.post(f"/admin/users/{user.id}/limit", json={"days": 3, **WHY})).status_code == 200

    assert (await _login(client, user)).status_code == 200
    for path, body in (
        ("/listings", _listing()),
        (f"/listings/{sold.id}/relist", None),
        ("/shops", {"shop_name": "Batighar"}),
        (f"/listings/{theirs.id}/contact", None),
        (f"/conversations/{chat}/messages", {"content": "Hi"}),
        (f"/listings/{theirs.id}/ratings", {"stars": 1}),
    ):
        res = await client.post(path, json=body)
        assert (res.status_code, res.json()["code"], res.json()["params"]) == (403, "account_limited", {"days": 3}), path
    assert (await client.get("/conversations")).status_code == 200
    # Nobody has to keep something on sale that they cannot answer for.
    assert (await client.post(f"/listings/{mine.id}/pause")).status_code == 200


async def test_told_why_on_record_and_taken_back(client, db, admin):
    user = await make_user(db)
    await client.post(f"/admin/users/{user.id}/limit", json={"days": 3, **WHY})
    [notice] = (await db.execute(select(Notification).where(Notification.user_id == user.id))).scalars().all()
    assert notice.type.value == "warning"
    assert "Reason: spam. They wrote: Ten times the same." in notice.body
    person = (await client.get(f"/admin/users/{user.id}")).json()
    assert datetime.fromisoformat(person["user"]["limited_until"]) > datetime.now(UTC) + timedelta(days=2)
    for _ in range(2):  # a second click changes nothing
        assert (await client.delete(f"/admin/users/{user.id}/limit")).status_code == 200
    assert sorted(await _actions(db, user)) == [AuditAction.USER_LIMIT_ENDED, AuditAction.USER_LIMITED]
    await login(client, user)
    assert (await client.post("/listings", json=_listing())).status_code == 201


async def test_a_limit_ends_by_itself(client, db, admin):
    user = await make_user(db)
    user.limited_until = datetime.now(UTC) - timedelta(seconds=1)
    await db.flush()
    await login(client, user)
    assert (await client.post("/listings", json=_listing())).status_code == 201


async def test_closed_for_some_days_says_so_and_opens_again(client, db, admin):
    user, for_good = await make_user(db), await make_user(db)
    assert (await client.post(f"/admin/users/{user.id}/close", json={"days": 7, **WHY})).status_code == 200
    assert (await client.post(f"/admin/users/{for_good.id}/close", json=WHY)).status_code == 200
    res = await _login(client, user)
    assert (res.status_code, res.json()["code"], res.json()["params"]) == (403, "account_closed_for", {"days": 7})
    assert (await _login(client, for_good)).json()["code"] == "account_closed"

    assert await sanction_service.reopen_due(db) == 0
    user.closed_until = datetime.now(UTC) - timedelta(seconds=1)
    await db.flush()
    assert await sanction_service.reopen_due(db) == 1
    assert (await _login(client, user)).status_code == 200
    assert (await _login(client, for_good)).status_code == 403
    entries = (await db.execute(select(AuditLog).where(AuditLog.target_id == user.id, AuditLog.action == AuditAction.USER_REACTIVATED))).scalars().all()
    assert [(e.actor_id, e.actor_email, e.detail) for e in entries] == [(None, "KenaBecha", {"time_over": True})]


async def test_opened_by_hand_forgets_the_day(client, db, admin):
    user = await make_user(db)
    await client.post(f"/admin/users/{user.id}/close", json={"days": 7, **WHY})
    await client.patch(f"/admin/users/{user.id}/active?is_active=true")
    await db.refresh(user)
    assert user.is_active and user.closed_until is None
    # And the old way of closing has no day at all.
    await client.patch(f"/admin/users/{user.id}/active?is_active=false")
    await db.refresh(user)
    assert not user.is_active and user.closed_until is None


async def test_an_account_that_its_owner_deleted_is_not_opened(client, db, admin):
    user = await make_user(db, is_active=False)
    user.closed_until = user.deleted_at = datetime.now(UTC) - timedelta(days=1)
    await db.flush()
    assert await sanction_service.reopen_due(db) == 0


async def test_who_may_and_what_is_refused(client, db, admin):
    user = await make_user(db)
    for path in ("limit", "close"):
        own = await client.post(f"/admin/users/{admin.id}/{path}", json={"days": 3, **WHY})
        assert own.json()["code"] == "own_account"
        for body in ({"days": 3}, {"days": 0, **WHY}, {"days": 400, **WHY}):
            assert (await client.post(f"/admin/users/{user.id}/{path}", json=body)).status_code == 422
    assert (await client.post(f"/admin/users/{user.id}/limit", json=WHY)).status_code == 422
    await login(client, await make_user(db, role="moderator"))
    for path in ("limit", "close"):
        assert (await client.post(f"/admin/users/{user.id}/{path}", json={"days": 3, **WHY})).status_code == 403


async def test_the_last_admin_stays(client, db, admin):
    with pytest.raises(Exception) as refused:
        await sanction_service.close(db, admin.id, 3, BackgroundTasks(), actor=await make_user(db), detail={})
    assert refused.value.code == "last_admin"


@pytest.mark.parametrize(("action", "status", "field"), [("limit", "resolved_limited", "limited_until"), ("ban", "resolved_banned", "closed_until")])
async def test_from_a_report(client, db, admin, action, status, field):
    seller, reporter = await make_user(db), await make_user(db)
    listing = await make_listing(db, seller)
    report = Report(reporter_id=reporter.id, target_type=ReportTargetType.listing, target_listing_id=listing.id, reason_code=ReportReason.spam)
    db.add(report)
    await db.flush()
    if action == "limit":
        assert (await client.post(f"/admin/reports/{report.id}/resolve", json={"action": action})).status_code == 400
    res = await client.post(f"/admin/reports/{report.id}/resolve", json={"action": action, "days": 5})
    assert res.json()["status"] == status, res.text
    await db.refresh(seller)
    assert timedelta(days=4) < getattr(seller, field) - datetime.now(UTC) < timedelta(days=5)
    assert len(await _actions(db, seller)) == 1
