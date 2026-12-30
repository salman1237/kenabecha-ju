"""Anyone signed in can report; an admin decides; the decision is carried out, told and recorded."""

import pytest
from sqlalchemy import select

from app.models.audit import AuditLog
from app.models.notification import Notification
from app.models.report import Report
from app.services import notification_service
from tests.conftest import TEST_PASSWORD, login, make_listing, make_user

async def _file(client, db, about: str, target) -> str:
    """Someone reports `target`. Returns the id of the report."""
    await login(client, await make_user(db))
    body = {"target_type": about, "target_id": str(target.id), "reason_code": "scam_fraud"}
    res = await client.post("/reports", json=body)
    if res.status_code != 201:
        raise RuntimeError(res.text)
    return str((await db.execute(select(Report.id))).scalar_one())


async def _report(client, db):
    seller = await make_user(db)
    listing = await make_listing(db, seller)
    return await _file(client, db, "listing", listing), seller, listing


async def _decide(client, db, report_id: str, action: str):
    await login(client, await make_user(db, role="admin"))
    return await client.post(f"/admin/reports/{report_id}/resolve", json={"action": action})


async def _entries(db) -> list[AuditLog]:
    return list((await db.execute(select(AuditLog))).scalars())


async def test_a_report_reaches_the_admins(client, db):
    report_id, *_ = await _report(client, db)
    await login(client, await make_user(db, role="admin"))
    assert report_id in [r["id"] for r in (await client.get("/admin/reports")).json()]


async def test_visitors_cannot_report(client, db):
    listing = await make_listing(db, await make_user(db))
    res = await client.post(
        "/reports", json={"target_type": "listing", "target_id": str(listing.id), "reason_code": "spam"}
    )
    assert res.status_code == 401


async def test_moderators_see_reports_but_admins_decide(client, db):
    report_id, *_ = await _report(client, db)
    await login(client, await make_user(db, role="moderator"))
    assert (await client.get("/admin/reports")).status_code == 200
    res = await client.post(f"/admin/reports/{report_id}/resolve", json={"action": "dismiss"})
    assert res.status_code == 403


async def test_dismiss_closes_the_report_and_leaves_the_listing(client, db):
    report_id, _, listing = await _report(client, db)
    assert (await _decide(client, db, report_id, "dismiss")).status_code == 200
    assert (await client.get(f"/listings/{listing.id}")).status_code == 200
    assert (await _decide(client, db, report_id, "dismiss")).status_code == 400


async def test_ban_deactivates_the_seller(client, db):
    report_id, seller, _ = await _report(client, db)
    assert (await _decide(client, db, report_id, "ban")).status_code == 200
    await db.refresh(seller)
    assert seller.is_active is False


async def test_remove_takes_the_listing_down_and_is_recorded(client, db):
    report_id, _, listing = await _report(client, db)
    res = await _decide(client, db, report_id, "remove")
    assert res.status_code == 200, res.text
    assert (await client.get(f"/listings/{listing.id}")).status_code == 404
    assert len(await _entries(db)) == 1


async def test_warn_tells_the_person(client, db):
    seller = await make_user(db)
    report_id = await _file(client, db, "user", seller)
    assert (await _decide(client, db, report_id, "warn")).status_code == 200
    told = (await db.execute(select(Notification).where(Notification.user_id == seller.id))).scalars().all()
    assert told, "the warned person was never told"


async def test_ban_is_recorded(client, db):
    report_id, *_ = await _report(client, db)
    assert (await _decide(client, db, report_id, "ban")).status_code == 200
    assert len(await _entries(db)) == 1


async def test_ban_cannot_lock_out_the_last_admin(client, db):
    admin = await make_user(db, role="admin")
    report_id = await _file(client, db, "user", admin)
    await login(client, admin)
    res = await client.post(f"/admin/reports/{report_id}/resolve", json={"action": "ban"})
    assert res.status_code == 400, res.text
    assert res.json()["code"] == "own_account"


async def _told(db, person) -> list[Notification]:
    # Without the note that somebody reported something, which comes earlier.
    query = select(Notification).where(Notification.user_id == person.id, Notification.type != "listing_reported")
    return list((await db.execute(query)).scalars())


@pytest.mark.parametrize(
    ("action", "status", "entry"),
    [
        ("dismiss", "resolved_dismissed", "report.resolved"),
        ("warn", "resolved_warned", "report.resolved"),
        ("remove", "resolved_removed", "listing.removed"),
        ("ban", "resolved_banned", "user.deactivated"),
    ],
)
async def test_every_decision_closes_the_report_and_leaves_one_entry(client, db, action, status, entry):
    report_id, *_ = await _report(client, db)
    await login(client, admin := await make_user(db, role="admin"))
    res = await client.post(
        f"/admin/reports/{report_id}/resolve", json={"action": action, "resolution_note": "Seen twice"}
    )
    assert (res.status_code, res.json()["status"]) == (200, status)
    assert res.json()["resolved_by"]["id"] == str(admin.id)
    [recorded] = await _entries(db)
    assert (recorded.action, recorded.actor_email) == (entry, admin.email)
    assert recorded.detail["report_id"] == report_id
    assert (recorded.detail["report_reason"], recorded.detail["note"]) == ("scam_fraud", "Seen twice")


async def test_a_warning_says_what_and_why_but_not_who(client, db):
    report_id, seller, listing = await _report(client, db)
    await login(client, await make_user(db, role="admin"))
    body = {"action": "warn", "resolution_note": "Only for the team"}
    assert (await client.post(f"/admin/reports/{report_id}/resolve", json=body)).status_code == 200
    [warning] = await _told(db, seller)
    assert (warning.type.value, warning.link_url) == ("warning", f"/listings/{listing.id}")
    assert listing.title in warning.body and "scam fraud" in warning.body
    reporter = (await db.execute(select(Report))).scalars().one().reporter
    assert reporter.full_name not in warning.body and "Only for the team" not in warning.body
    # The listing stays, and the person can go on.
    assert (await client.get(f"/listings/{listing.id}")).status_code == 200
    await login(client, seller)
    # A whole test has one moment, so the order of what was written in it is left to the database.
    assert [n["type"] for n in (await client.get("/notifications")).json()["items"]].count("warning") == 1


async def test_the_owner_is_told_about_a_removal_once(client, db):
    report_id, seller, listing = await _report(client, db)
    admin = await make_user(db, role="admin")
    await login(client, admin)
    # Somebody of the team was faster, in the list of listings.
    await client.delete(f"/admin/listings/{listing.id}")
    assert (await _decide(client, db, report_id, "remove")).status_code == 200
    assert [n.type.value for n in await _told(db, seller)] == ["listing_removed"]
    assert sorted(e.action for e in await _entries(db)) == ["listing.removed", "report.resolved"]


async def test_remove_takes_a_shop_down(client, db):
    owner = await make_user(db)
    await login(client, owner)
    shop = (await client.post("/shops", json={"shop_name": "Corner"})).json()
    report_id = await _file(client, db, "shop", type("Shop", (), {"id": shop["id"]}))
    assert (await _decide(client, db, report_id, "remove")).status_code == 200
    assert (await client.get(f"/shops/{shop['slug']}")).status_code == 404
    assert [e.action for e in await _entries(db)] == ["shop.removed"]


async def test_a_person_cannot_be_removed_and_the_report_stays_open(client, db):
    report_id = await _file(client, db, "user", await make_user(db))
    assert (await _decide(client, db, report_id, "remove")).status_code == 400
    assert (await client.get("/admin/reports?status=pending")).json()[0]["id"] == report_id


async def test_a_refused_ban_changes_nothing(client, db):
    admin = await make_user(db, role="admin")
    report_id = await _file(client, db, "user", admin)
    await login(client, admin)
    await client.post(f"/admin/reports/{report_id}/resolve", json={"action": "ban"})
    await db.rollback()
    assert (await client.get("/admin/reports?status=pending")).json()[0]["id"] == report_id
    assert not await _entries(db)


async def test_a_banned_person_is_logged_out(client, db):
    report_id, seller, _ = await _report(client, db)
    assert (await _decide(client, db, report_id, "ban")).status_code == 200
    client.cookies.clear()
    res = await client.post("/auth/login", json={"email": seller.email, "password": TEST_PASSWORD})
    assert res.status_code in (401, 403)


@pytest.mark.parametrize("action", ["warn", "remove"])
async def test_without_the_message_nothing_is_decided(client, db, monkeypatch, action):
    report_id, _, listing = await _report(client, db)
    await login(client, await make_user(db, role="admin"))

    async def broken(*args, **kwargs):
        raise RuntimeError("the message cannot be saved")

    monkeypatch.setattr(notification_service, "_create", broken)
    with pytest.raises(RuntimeError):
        await client.post(f"/admin/reports/{report_id}/resolve", json={"action": action})
    await db.rollback()
    assert (await client.get("/admin/reports?status=pending")).json()[0]["id"] == report_id
    assert (await client.get(f"/listings/{listing.id}")).status_code == 200
    assert not await _entries(db)
