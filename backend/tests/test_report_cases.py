"""Five people report the same thing: staff look at one case, with the past of the person behind it, and decide once."""

import pytest
from sqlalchemy import select

from app.models.audit import AuditLog
from app.models.report import Report, ReportReason, ReportTargetType
from app.models.shop import Shop
from tests.conftest import login, make_listing, make_user

REASONS = [ReportReason.spam, ReportReason.scam_fraud, ReportReason.counterfeit]


@pytest.fixture
async def case(client, db):
    """Three reports about one lamp, one about another item of the same person, and one about somebody else."""
    seller, other = await make_user(db), await make_user(db)
    shop = Shop(owner_id=seller.id, shop_name="Batighar", slug="batighar")
    db.add(shop)
    lamp, bag, far = [await make_listing(db, who, title=t) for who, t in ((seller, "Lamp"), (seller, "Bag"), (other, "Far"))]
    reports = {}
    for name, listing, reason in (("a", lamp, 0), ("b", lamp, 1), ("c", lamp, 2), ("bag", bag, 0), ("far", far, 0)):
        reports[name] = Report(
            reporter_id=(await make_user(db)).id, target_type=ReportTargetType.listing, target_listing_id=listing.id, reason_code=REASONS[reason]
        )
        db.add(reports[name])
    reports["shop"] = Report(reporter_id=other.id, target_type=ReportTargetType.shop, target_shop_id=shop.id, reason_code=ReportReason.spam)
    db.add(reports["shop"])
    await db.flush()
    for report in reports.values():
        await db.refresh(report)  # with what it is about, as every request reads it
    await login(client, await make_user(db, role="admin"))
    return {"seller": seller, "lamp": lamp, **reports}


async def _resolve(client, report, **body):
    return await client.post(f"/admin/reports/{report.id}/resolve", json={"action": "dismiss", **body})


async def _states(db, case, *names) -> list[str]:
    for name in names:
        await db.refresh(case[name])
    return [case[name].status.value for name in names]


async def test_one_decision_closes_the_case_and_nothing_else(client, db, case):
    assert (await _resolve(client, case["a"], action="remove", all_of_target=True, resolution_note="Fake")).status_code == 200
    assert await _states(db, case, "a", "b", "c") == ["resolved_removed"] * 3
    assert await _states(db, case, "bag", "far", "shop") == ["pending"] * 3
    assert case["b"].resolution_note == "Fake" and case["b"].resolved_by == case["a"].resolved_by
    entries = (await db.execute(select(AuditLog).where(AuditLog.target_id == case["lamp"].id))).scalars().all()
    assert [e.detail["reports"] for e in entries] == [3], "one decision is one entry"


async def test_without_asking_for_it_only_one_is_closed(client, db, case):
    await _resolve(client, case["a"])
    assert await _states(db, case, "a", "b", "c") == ["resolved_dismissed", "pending", "pending"]


async def test_what_was_decided_before_keeps_its_answer(client, db, case):
    await _resolve(client, case["a"])
    await _resolve(client, case["b"], action="warn", all_of_target=True)
    assert await _states(db, case, "a", "b", "c") == ["resolved_dismissed", "resolved_warned", "resolved_warned"]


async def test_a_refusal_leaves_all_of_them_open(client, db, case):
    assert (await _resolve(client, case["a"], action="limit", all_of_target=True)).status_code == 400
    assert await _states(db, case, "a", "b", "c") == ["pending"] * 3


async def test_the_past_of_the_person(client, db, case):
    await _resolve(client, case["bag"], action="warn")
    seen = (await client.get(f"/admin/reports/{case['a'].id}/history")).json()
    assert seen["person_id"] == str(case["seller"].id)
    assert {r["id"] for r in seen["same_target"]} == {str(case[n].id) for n in ("b", "c")}
    assert {r["id"] for r in seen["others"]} == {str(case[n].id) for n in ("bag", "shop")}
    assert [(e["action"], e["target_label"]) for e in seen["record"]] == [("report.resolved", "Bag")]


async def test_moderators_read_it_without_who_decided(client, db, case):
    await _resolve(client, case["bag"])
    await login(client, await make_user(db, role="moderator"))
    res = await client.get(f"/admin/reports/{case['a'].id}/history")
    assert res.status_code == 200
    assert "actor_email" not in res.text
    await login(client, case["seller"])
    assert (await client.get(f"/admin/reports/{case['a'].id}/history")).status_code == 403


async def test_more_than_one_page(client, db, case):
    pages = [(await client.get("/admin/reports", params={"limit": 4, "offset": n})).json() for n in (0, 4)]
    assert [len(p) for p in pages] == [4, 2]
    assert len({r["id"] for p in pages for r in p}) == 6
