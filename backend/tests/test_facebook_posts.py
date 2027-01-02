"""Admin, Facebook posts: what was posted is ticked off for the whole team, on record, and can be taken back."""

from sqlalchemy import select

from app.models.audit import AuditLog
from tests.conftest import login, make_user


async def _tick(client, key, done=True):
    return await client.put(f"/admin/facebook-posts/{key}", json={"done": done})


async def test_only_an_admin(client, db):
    for role, status in (("user", 403), ("moderator", 403), ("admin", 200)):
        await login(client, await make_user(db, role=role))
        assert (await client.get("/admin/facebook-posts")).status_code == status
        assert (await _tick(client, "free-shop")).status_code == status


async def test_ticked_off_for_everybody_and_taken_back(client, db):
    await login(client, await make_user(db, role="admin"))
    assert (await client.get("/admin/facebook-posts")).json() == {"done": []}
    [first] = (await _tick(client, "free-shop")).json()["done"]
    assert first["key"] == "free-shop" and first["at"]
    await _tick(client, "ju-day")

    await login(client, await make_user(db, role="admin"))
    # The same again changes nothing, not even the time.
    assert (await _tick(client, "free-shop")).json()["done"][0] == first
    assert [d["key"] for d in (await _tick(client, "free-shop", False)).json()["done"]] == ["ju-day"]
    assert [d["key"] for d in (await _tick(client, "free-shop", False)).json()["done"]] == ["ju-day"]

    record = (await db.scalars(select(AuditLog).order_by(AuditLog.created_at))).all()
    assert [(e.action, e.target_label) for e in record] == [
        ("facebook_post.done", "free-shop"),
        ("facebook_post.done", "ju-day"),
        ("facebook_post.undone", "free-shop"),
    ]


async def test_a_strange_name_is_refused(client, db):
    await login(client, await make_user(db, role="admin"))
    for key in ("Free Shop", "a" * 41, "<b>"):
        assert (await _tick(client, key)).status_code == 422
