"""A refusal carries a `code`: the web app translates codes, so a missing one shows English to Bangla readers.
scripts/check-rules.mjs sees to it that no refusal in the code goes without."""

import uuid

import pytest

from app.services.auth_service import OTP_RESEND_COOLDOWN_SECONDS
from tests.conftest import login, make_user


async def test_a_missing_listing_has_a_code(client):
    res = await client.get(f"/listings/{uuid.uuid4()}")
    assert res.status_code == 404 and res.json().get("code")


async def test_a_missing_shop_has_a_code(client):
    res = await client.get("/shops/no-such-shop")
    assert res.status_code == 404 and res.json().get("code")


async def test_too_many_attempts_has_a_code(client, db):
    user = await make_user(db)
    for _ in range(11):
        res = await client.post("/auth/login", json={"email": user.email, "password": "wrong-password"})
    assert res.status_code == 429 and res.json().get("code")
    assert int(res.headers["retry-after"]) > 0


async def test_the_numbers_of_a_message_come_along(client, db):
    user = await make_user(db, is_verified=False)
    for _ in range(2):
        res = await client.post("/auth/resend-otp", json={"email": user.email})
    assert (res.status_code, res.json()["code"]) == (429, "otp_cooldown")
    assert 0 < res.json()["params"]["seconds"] <= OTP_RESEND_COOLDOWN_SECONDS


@pytest.mark.parametrize(
    ("change", "code"),
    [
        ({"price": None}, "price_required"),
        ({"condition": None}, "condition_required"),
        ({"pickup_address": None}, "pickup_address_required"),
        ({"title": "x"}, "invalid_input"),
    ],
)
async def test_wrong_input_has_a_code_and_keeps_fastapis_details(client, db, change, code):
    await login(client, await make_user(db))
    body = {"title": "Lamp", "description": "Works", "price": "50", "condition": "new", "pickup_address": "Gate"}
    res = await client.post("/listings", json=body | change)
    assert (res.status_code, res.json()["code"]) == (422, code)
    # The phone app reads these.
    assert {"loc", "msg", "type"} <= res.json()["detail"][0].keys()


async def test_not_logged_in_has_a_code(client):
    res = await client.get("/auth/me")
    assert (res.status_code, res.json()["code"]) == (401, "unauthorized")
