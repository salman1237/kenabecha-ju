"""The team hears that something broke, once, and once more when it works again."""

import os
import time
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import BackgroundTasks
from sqlalchemy import select

from app.models.broadcast import Broadcast, BroadcastAudience
from app.models.notification import Notification
from app.services import health_service
from app.websocket.manager import manager
from tests.conftest import login, make_user


class FakeRedis:
    def __init__(self):
        self.errors: dict[str, float] = {}

    def pipeline(self, transaction):
        return self

    def zadd(self, key, values):
        self.errors |= values

    def zremrangebyscore(self, key, low, high): ...

    def zremrangebyrank(self, key, low, high): ...

    async def execute(self): ...

    async def ping(self): ...

    async def zcount(self, key, low, high):
        return sum(at >= low for at in self.errors.values())

    async def zrevrange(self, key, first, last):
        return sorted(self.errors, key=self.errors.get, reverse=True)[first : last + 1]


@pytest.fixture
def redis(monkeypatch):
    fake = FakeRedis()
    monkeypatch.setattr(manager, "redis", lambda: fake)
    return fake


@pytest.fixture(autouse=True)
def half_empty_disk(monkeypatch):
    """The disk of the computer that runs the tests must not decide."""
    monkeypatch.setattr(health_service.shutil, "disk_usage", lambda _path: (100e9, 50e9, 50e9))


@pytest.fixture
def parts(monkeypatch):
    """Two parts that a test can break."""
    works = {"disk": True, "live": True}

    def check(name):
        async def ask(_db):
            return works[name], {"n": 1}

        return ask

    monkeypatch.setattr(health_service, "_checks", lambda: {name: check(name) for name in works})
    return works


@pytest.fixture
async def admin(client, db):
    user = await make_user(db, role="admin", email="boss@juniv.edu")
    await login(client, user)
    return user


async def _look(db):
    return await health_service.watch(db, BackgroundTasks())


async def test_only_an_admin_sees_it(client, db, redis):
    for role, status in (("user", 403), ("moderator", 403), ("admin", 200)):
        await login(client, await make_user(db, role=role))
        assert (await client.get("/admin/health")).status_code == status


async def test_told_once_when_it_breaks_and_once_when_it_works(client, db, admin, parts):
    second, moderator = await make_user(db, role="admin"), await make_user(db, role="moderator")
    assert await _look(db) == []
    parts["disk"] = False
    assert await _look(db) == [], "one bad look can be a restart"
    assert await _look(db) == [("disk", False)]
    assert await _look(db) == [], "not every minute"
    assert (await client.get("/admin/now")).json()["waiting"]["broken"]["count"] == 1
    parts["disk"] = True
    assert await _look(db) == [("disk", True)]
    assert await _look(db) == []
    assert (await client.get("/admin/now")).json()["waiting"]["broken"] == {"count": 0, "since": None}
    told = (await db.execute(select(Notification))).scalars().all()
    for who in (admin, second):
        assert sorted(n.type.value for n in told if n.user_id == who.id) == ["restored", "warning"]
    assert not [n for n in told if n.user_id == moderator.id]
    assert all(n.link_url == "/admin/health" for n in told)


async def test_a_short_gap_is_not_news(db, admin, parts):
    for works in (False, True, False, True):
        parts["live"] = works
        assert await _look(db) == []


async def test_since_when(client, db, admin, parts):
    parts["live"] = False
    await _look(db)
    first = (await client.get("/admin/health")).json()
    await _look(db)
    again = (await client.get("/admin/health")).json()
    live = [next(p for p in page["parts"] if p["name"] == "live") for page in (first, again)]
    assert live[0]["ok"] is False and live[0]["since"] == live[1]["since"] is not None


async def test_a_part_that_cannot_be_asked_does_not_work_and_spoils_nothing(db, admin, monkeypatch):
    async def explodes(_db):
        raise RuntimeError("gone")

    async def fine(_db):
        return True, {}

    monkeypatch.setattr(health_service, "_checks", lambda: {"disk": explodes, "live": fine})
    found = await health_service.look(db)
    assert found == {"disk": {"ok": False, "facts": {}}, "live": {"ok": True, "facts": {}}}


async def test_broken_requests_are_counted_without_ids(client, db, admin, redis):
    for n in range(health_service.MANY_ERRORS):
        await health_service.note_error("GET", "/users/0b0c6a3e-5a5c-4a53-9a3e-1d1f0d5f4a11/photos/2019331234")
    page = (await client.get("/admin/health")).json()
    errors = next(p for p in page["parts"] if p["name"] == "errors")
    assert (errors["ok"], errors["facts"]["count"]) == (False, health_service.MANY_ERRORS)
    assert set(page["errors"]) == {"GET /users/…/photos/…"}
    for key in redis.errors:
        redis.errors[key] = time.time() - 3600
    page = (await client.get("/admin/health")).json()
    errors = next(p for p in page["parts"] if p["name"] == "errors")
    assert (errors["ok"], errors["facts"]) == (True, {"count": 0, "day": health_service.MANY_ERRORS})


async def test_redis_away_is_one_problem_not_two(db, admin, monkeypatch):
    class Away:
        def __getattr__(self, name):
            async def fails(*_args):
                raise ConnectionError("away")

            return fails

    monkeypatch.setattr(manager, "redis", Away)
    found = await health_service.look(db)
    assert [name for name, part in found.items() if not part["ok"]] == ["live"]


async def test_a_disk_that_is_almost_full(db, monkeypatch):
    assert await health_service._disk(db) == (True, {"percent": 50, "gb": 50.0})
    monkeypatch.setattr(health_service.shutil, "disk_usage", lambda _path: (100e9, 91e9, 9e9))
    assert await health_service._disk(db) == (False, {"percent": 9, "gb": 9.0})


async def test_the_age_of_the_last_backup(db, tmp_path, monkeypatch):
    settings = health_service.get_settings()
    assert "backup" not in health_service._checks(), "a development site has none"
    monkeypatch.setattr(settings, "BACKUP_ROOT", str(tmp_path))
    assert "backup" in health_service._checks()
    assert await health_service._backup(db) == (False, {})
    dump = tmp_path / "kenabecha-1.sql.gz"
    dump.write_bytes(b"x" * 2000)
    assert (await health_service._backup(db))[0] is True
    (tmp_path / "kenabecha-2.sql.gz.part").write_bytes(b"x")
    assert (await health_service._backup(db))[0] is True, "one that is still being written does not count"
    old = time.time() - 30 * 3600
    os.utime(dump, (old, old))
    assert await health_service._backup(db) == (False, {"hours": 30, "count": 1})


async def test_a_planned_notification_that_nobody_sent(db):
    assert (await health_service._clock(db))[0] is True
    db.add(Broadcast(key=uuid.uuid4(), audience=BroadcastAudience.everybody, title_en="a", title_bn="a", body_en="a", body_bn="a", people=0, phones=0, send_at=datetime.now(UTC) - timedelta(minutes=9)))
    await db.flush()
    assert (await health_service._clock(db))[0] is False
