"""The admin panel behind a code from the phone. A stolen password alone must not open it, and nothing else may change."""

import hashlib
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.core import qr
from app.models.audit import AuditLog
from app.models.token import RefreshToken
from app.services import second_step_service
from app.services.second_step_service import STEP_SECONDS, code_at
from tests.conftest import TEST_PASSWORD, login, make_user


class Clock:
    def __init__(self):
        self.now = 1_800_000_000.0

    def time(self):
        return self.now


@pytest.fixture
def clock(monkeypatch):
    clock = Clock()
    monkeypatch.setattr(second_step_service, "time", clock)
    return clock


@pytest.fixture
async def admin(client, db):
    user = await make_user(db, role="admin", email="boss@juniv.edu")
    await login(client, user)
    return user


def _code(secret: str, clock: Clock, away: int = 0) -> str:
    return code_at(secret, int(clock.now) // STEP_SECONDS + away)


async def _on(client, clock) -> tuple[str, list[str]]:
    secret = (await client.post("/auth/second-step/start")).json()["secret"]
    res = await client.post("/auth/second-step/confirm", json={"code": _code(secret, clock)})
    assert res.status_code == 200, res.text
    clock.now += 60
    return secret, res.json()["spare_codes"]


async def _panel(client) -> tuple[int, str | None]:
    res = await client.get("/admin/stats")
    return res.status_code, res.json().get("code")


SHUT = (403, "second_step_needed")
OPEN = (200, None)


async def _pass(client, code: str) -> int:
    return (await client.post("/auth/second-step/pass", json={"code": code})).status_code


def test_the_codes_are_those_of_every_authenticator_app():
    """The examples of RFC 6238, appendix B, with the last six of their eight digits."""
    secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
    for at, code in ((59, "287082"), (1111111109, "081804"), (1234567890, "005924"), (20000000000, "353130")):
        assert code_at(secret, at // STEP_SECONDS) == code


def test_the_picture_is_a_qr_code():
    """The same as the library segno makes of it (version 6, level L, mask 0), compared on 2027-01-01."""
    text = ("otpauth://totp/KenaBecha%20JU:" + "a" * 200)[: qr.MOST_BYTES]
    picture = "".join("01"[cell] for row in qr.matrix(text) for cell in row)
    assert hashlib.sha256(picture.encode()).hexdigest() == "a859decd508c6c11c4b8ffffb9834e8fee1c6ea0672fb4cbd729d19723b8f120"
    with pytest.raises(ValueError):
        qr.matrix("a" * (qr.MOST_BYTES + 1))


async def test_without_it_nothing_changes(client, db, admin, clock):
    assert await _panel(client) == OPEN
    await client.post("/auth/second-step/start")
    assert await _panel(client) == OPEN, "a start without a right code locks nobody out"
    assert (await client.post("/auth/second-step/confirm", json={"code": "000000"})).status_code == 400
    assert await _panel(client) == OPEN


async def test_a_new_login_has_to_give_the_code(client, db, admin, clock):
    secret, _ = await _on(client, clock)
    assert await _panel(client) == OPEN, "this login proved it a moment ago"
    await login(client, admin)
    assert await _panel(client) == SHUT
    # Their own account works as before: the phone app does not know this step.
    assert (await client.get("/auth/me")).status_code == 200
    assert (await client.get("/conversations")).status_code == 200
    assert (await client.get("/auth/second-step")).json()["needed"] is True
    assert await _pass(client, "000000") == 400
    assert await _panel(client) == SHUT
    assert await _pass(client, _code(secret, clock)) == 204
    assert await _panel(client) == OPEN
    assert (await client.get("/auth/second-step")).json()["needed"] is False


async def test_every_door_of_staff_is_shut(client, db, admin, clock):
    await _on(client, clock)
    await login(client, admin)
    listing = "00000000-0000-0000-0000-000000000000"
    for method, path in (("GET", "/admin/users"), ("GET", "/admin/broadcasts"), ("GET", "/admin/navigation"), ("GET", "/admin/settings"), ("POST", f"/listings/{listing}/feature")):
        res = await client.request(method, path, json={"days": 3} if method == "POST" else None)
        assert (res.status_code, res.json()["code"]) == SHUT, path


async def test_it_lasts_a_week_through_every_renewal(client, db, admin, clock):
    secret, _ = await _on(client, clock)
    for _ in range(2):
        assert (await client.post("/auth/refresh")).status_code == 200
        assert await _panel(client) == OPEN
    for token in (await db.scalars(select(RefreshToken).where(RefreshToken.user_id == admin.id))).all():
        token.second_until = datetime.now(UTC) - timedelta(seconds=1)
    await db.flush()
    assert (await client.post("/auth/refresh")).status_code == 200
    assert await _panel(client) == SHUT
    assert await _pass(client, _code(secret, clock)) == 204
    assert await _panel(client) == OPEN


async def test_each_code_once_and_only_around_now(client, db, admin, clock):
    secret, _ = await _on(client, clock)
    for away, status in ((-2, 400), (2, 400), (-1, 204), (-1, 400), (0, 204), (0, 400), (1, 204)):
        assert await _pass(client, _code(secret, clock, away)) == status, away


async def test_spare_codes_work_once_however_they_are_written(client, db, admin, clock):
    _, spare = await _on(client, clock)
    assert len(set(spare)) == 8
    await login(client, admin)
    assert await _pass(client, spare[0].upper().replace("-", " ")) == 204
    assert await _panel(client) == OPEN
    assert await _pass(client, spare[0]) == 400
    assert (await client.get("/auth/second-step")).json()["spare_left"] == 7


async def test_guessing_is_stopped(client, db, admin, clock):
    secret, _ = await _on(client, clock)
    await login(client, admin)
    answers = [await _pass(client, f"{n:06d}") for n in range(12)]
    assert answers[-1] == 429
    assert await _pass(client, _code(secret, clock)) == 429


async def test_switched_off_only_with_a_code(client, db, admin, clock):
    secret, _ = await _on(client, clock)
    await login(client, admin)
    assert (await client.post("/auth/second-step/start")).json()["code"] == "second_step_on"
    assert (await client.post("/auth/second-step/off", json={"code": "000000"})).status_code == 400
    assert await _panel(client) == SHUT
    assert (await client.post("/auth/second-step/off", json={"code": _code(secret, clock)})).status_code == 204
    assert await _panel(client) == OPEN


async def test_a_colleague_resets_it_and_nobody_their_own(client, db, admin, clock):
    await _on(client, clock)
    assert (await client.delete(f"/admin/users/{admin.id}/second-step")).json()["code"] == "own_account"
    await login(client, await make_user(db, role="moderator"))
    assert (await client.delete(f"/admin/users/{admin.id}/second-step")).status_code == 403
    await login(client, await make_user(db, role="admin", email="second@juniv.edu"))
    assert (await client.get(f"/admin/users/{admin.id}")).json()["user"]["second_on_at"]
    assert (await client.delete(f"/admin/users/{admin.id}/second-step")).status_code == 200
    await login(client, admin)
    assert await _panel(client) == OPEN
    actions = (await db.scalars(select(AuditLog.action).where(AuditLog.target_id == admin.id))).all()
    assert sorted(actions) == ["second_step.on", "second_step.reset"]


async def test_the_secret_is_not_readable_in_the_database_or_an_answer(client, db, admin, clock):
    secret, spare = await _on(client, clock)
    await db.refresh(admin)
    assert secret not in admin.second_secret
    assert not set(spare) & set(admin.second_spare)
    for path in ("/auth/me", "/auth/second-step", f"/admin/users/{admin.id}"):
        text = (await client.get(path)).text
        assert secret not in text and admin.second_secret not in text


async def test_only_for_staff(client, db):
    await login(client, await make_user(db))
    assert (await client.get("/auth/second-step")).status_code == 403
    assert (await client.post("/auth/second-step/start")).status_code == 403


async def test_the_phone_app_with_a_token_in_the_header(client, db, admin, clock):
    await _on(client, clock)
    client.cookies.clear()
    tokens = (await client.post("/auth/login", json={"email": admin.email, "password": TEST_PASSWORD})).json()
    client.cookies.clear()
    headers = {"authorization": f"Bearer {tokens['access_token']}"}
    assert (await client.get("/auth/me", headers=headers)).status_code == 200
    assert (await client.get("/admin/stats", headers=headers)).json()["code"] == "second_step_needed"
