"""Where people stop between signing up and their first sale. The numbers and the list behind them have to agree."""

from datetime import UTC, datetime, timedelta

import pytest

from app.models.listing import ListingStatus
from app.models.shop import Shop
from tests.conftest import login, make_listing, make_user
from tests.test_admin_person import _chat

STEPS = ["signed_up", "confirmed", "details", "listed", "asked", "sold"]


@pytest.fixture
async def admin(client, db):
    """Long here, so that a window of days leaves them out. Their own step is `details`."""
    user = await make_user(db, role="admin", email="boss@juniv.edu")
    user.created_at = datetime.now(UTC) - timedelta(days=400)
    await db.flush()
    await login(client, user)
    return user


async def _path(client, **params) -> dict:
    res = await client.get("/admin/path", params=params)
    assert res.status_code == 200, res.text
    return res.json()


async def _names(client, **params) -> set[str]:
    res = await client.get("/admin/users", params={"limit": 100, **params})
    assert res.status_code == 200, res.text
    return {u["full_name"] for u in res.json()["items"]}


async def _everybody(db) -> dict:
    people = {}
    for name in ("new", "google", "ready", "lister", "asked", "sold", "shop owner", "silent", "gone"):
        people[name] = await make_user(db)
        people[name].full_name = name
    people["new"].is_verified = False
    people["google"].student_id = people["google"].hall_id = None
    people["gone"].deleted_at = datetime.now(UTC)
    await make_listing(db, people["lister"], status=ListingStatus.removed)
    await _chat(db, await make_listing(db, people["asked"]), people["ready"], ("buyer", 30))
    await make_listing(db, people["sold"], status=ListingStatus.sold)
    # A teammate lists for the shop. The way is the owner's as well.
    shop = Shop(owner_id=people["shop owner"].id, shop_name="Batighar", slug="batighar")
    db.add(shop)
    await db.flush()
    await make_listing(db, people["lister"], shop_id=shop.id)
    # Somebody opened the chat and wrote nothing.
    await _chat(db, await make_listing(db, people["silent"]), people["google"])
    await db.flush()
    return people


async def test_only_an_admin_sees_it(client, db):
    for role, status in (("user", 403), ("moderator", 403), ("admin", 200)):
        await login(client, await make_user(db, role=role))
        assert (await client.get("/admin/path")).status_code == status


async def test_everybody_stands_at_the_last_step_they_took(client, db, admin):
    await _everybody(db)
    path = await _path(client, days=30)
    assert [s["step"] for s in path["steps"]] == STEPS
    assert [s["stopped"] for s in path["steps"]] == [1, 1, 1, 3, 1, 1]
    assert [s["reached"] for s in path["steps"]] == [8, 7, 6, 5, 2, 1]
    assert path["buyers"] == 1


async def test_the_list_holds_exactly_who_was_counted(client, db, admin):
    await _everybody(db)
    wanted = {
        "signed_up": {"new"},
        "confirmed": {"google"},
        "details": {"ready"},
        "listed": {"lister", "shop owner", "silent"},
        "asked": {"asked"},
        "sold": {"sold"},
    }
    for step, names in wanted.items():
        assert await _names(client, stopped=step, joined_days=30) == names
    # Without the window the admin is there too.
    assert admin.full_name in await _names(client, stopped="details")
    assert sum(s["stopped"] for s in (await _path(client))["steps"]) == 9


async def test_details_mean_the_same_as_for_selling(client, db, admin):
    """The server lets somebody sell when `profile_complete` says so. The path must not see it differently."""
    for field in ("phone", "student_id", "registration_no", "hall_id", "department_id", "session", "batch"):
        for nothing in (None, *([""] if field in ("phone", "session") else []), *([0] if field == "batch" else [])):
            user = await make_user(db)
            user.full_name = f"{field} {nothing!r}"
            setattr(user, field, nothing)
            await db.flush()
            # A registration number says the session, and nobody asks for a student ID any more.
            complete = field in ("student_id", "session")
            assert user.profile_complete is complete
            assert user.full_name in await _names(client, stopped="details" if complete else "confirmed")
            # A JU email says who somebody is, but not how to call them.
            user.ju_verified = True
            await db.flush()
            complete = field not in ("phone", "department_id", "batch")
            assert user.profile_complete is complete
            assert user.full_name in await _names(client, stopped="details" if complete else "confirmed")


async def test_who_lets_a_buyer_wait(client, db, admin):
    slow, quick, buyer = [await make_user(db) for _ in range(3)]
    slow.full_name, quick.full_name = "slow", "quick"
    await _chat(db, await make_listing(db, slow), buyer, ("seller", 50), ("buyer", 30))
    await _chat(db, await make_listing(db, quick), buyer, ("buyer", 30), ("seller", 29))
    await _chat(db, await make_listing(db, quick), buyer, ("buyer", 3))
    assert await _names(client, unanswered=True) == {"slow"}


async def test_a_window_that_makes_no_sense_is_refused(client, db, admin):
    for path in ("/admin/path?days=0", "/admin/users?joined_days=0", "/admin/users?stopped=nowhere"):
        assert (await client.get(path)).status_code == 422
