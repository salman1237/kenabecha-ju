"""Nobody is logged out without asking for it.

A refresh token is replaced each time it is used. The answer with the new one
can get lost (a phone without a signal), and two tabs or the chat can ask at
the same moment. Both look like a second use of the old token. They must not
end the login, while a stolen token that is really behind must.
"""

from datetime import UTC, datetime, timedelta

from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import hash_token
from app.models.token import RefreshToken
from tests.conftest import TEST_PASSWORD, make_user


async def _login(client, user) -> str:
    res = await client.post("/auth/login", json={"email": user.email, "password": TEST_PASSWORD})
    assert res.status_code == 200, res.text
    client.cookies.clear()
    return res.json()["refresh_token"]


async def _renew(client, token: str):
    res = await client.post("/auth/refresh", headers={"Authorization": f"Bearer {token}"})
    client.cookies.clear()
    return res


async def _ok(client, token: str) -> str:
    res = await _renew(client, token)
    assert res.status_code == 200, res.text
    return res.json()["refresh_token"]


async def _age(db, token: str, minutes: int) -> None:
    """As if the token had been replaced that long ago."""
    row = (await db.execute(select(RefreshToken).where(RefreshToken.token_hash == hash_token(token)))).scalar_one()
    row.revoked_at = datetime.now(UTC) - timedelta(minutes=minutes)
    await db.commit()


async def test_a_lost_answer_does_not_end_the_login_even_hours_later(client, db):
    first = await _login(client, await make_user(db))
    await _ok(client, first)  # this answer never arrived
    await _age(db, first, 600)
    again = await _ok(client, first)
    await _ok(client, again)


async def test_two_tabs_at_the_same_moment_both_stay_logged_in(client, db):
    first = await _login(client, await make_user(db))
    a = await _ok(client, first)
    b = await _ok(client, first)
    # Whichever cookie the browser kept works.
    c = await _ok(client, a)
    await _ok(client, c)
    await _ok(client, b)


async def test_many_tabs_within_a_minute(client, db):
    first = await _login(client, await make_user(db))
    for _ in range(4):
        last = await _ok(client, first)
    await _ok(client, last)


async def test_an_old_token_that_is_far_behind_still_ends_that_login(client, db):
    first = await _login(client, await make_user(db))
    second = await _ok(client, first)
    third = await _ok(client, second)
    await _age(db, first, 10)
    assert (await _renew(client, first)).status_code == 401
    assert (await _renew(client, third)).status_code == 401


async def test_other_devices_stay_logged_in_when_one_login_is_ended(client, db):
    user = await make_user(db)
    phone = await _login(client, user)
    first = await _login(client, user)
    await _ok(client, await _ok(client, first))
    await _age(db, first, 10)
    assert (await _renew(client, first)).status_code == 401
    await _ok(client, phone)


async def test_logging_out_ends_the_login_for_older_tokens_too(client, db):
    first = await _login(client, await make_user(db))
    second = await _ok(client, first)
    res = await client.post("/auth/logout", headers={"Authorization": f"Bearer {second}"})
    assert res.status_code == 204
    client.cookies.clear()
    assert (await _renew(client, first)).status_code == 401
    assert (await _renew(client, second)).status_code == 401


async def test_every_use_starts_the_time_over(client, db):
    days = get_settings().REFRESH_TOKEN_EXPIRE_DAYS
    new = await _ok(client, await _login(client, await make_user(db)))
    row = (await db.execute(select(RefreshToken).where(RefreshToken.token_hash == hash_token(new)))).scalar_one()
    assert row.expires_at - datetime.now(UTC) > timedelta(days=days - 1)
