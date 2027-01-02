"""One account for each student, and nobody is locked out by an account that never came to life."""

import pytest
from sqlalchemy import text

from app.models.shop import Shop
from app.services import auth_service
from tests.conftest import login, make_user


async def _details(db, **more) -> dict:
    hall = (await db.execute(text("SELECT id FROM halls LIMIT 1"))).scalar_one()
    department = (await db.execute(text("SELECT id FROM departments LIMIT 1"))).scalar_one()
    return {
        "phone": "01712345678",
        "student_id": "20251961829",
        "registration_no": "20251961829",
        "hall_id": str(hall),
        "department_id": str(department),
        "session": "2024-25",
        **more,
    }


async def _holder(db, **more):
    user = await make_user(db, **more)
    user.student_id = user.registration_no = "20251961829"
    await db.flush()
    return user


async def _by_google(client, db):
    """Somebody who came with Google: confirmed, and without JU details."""
    user = await make_user(db, email="jhum@gmail.com")
    user.student_id = user.registration_no = user.batch = user.session = user.hall_id = user.department_id = None
    await db.flush()
    await login(client, user)
    return user


async def test_coming_back_with_google(client, db):
    first = await _holder(db, is_verified=False)
    second = await _by_google(client, db)
    res = await client.patch("/auth/complete-profile", json=await _details(db))
    assert res.status_code == 200, res.text
    assert res.json()["profile_complete"] is True
    await db.refresh(first)
    await db.refresh(second)
    assert (first.student_id, first.registration_no) == (None, None)
    assert (second.student_id, second.registration_no) == ("20251961829", "20251961829")
    # Whoever confirms the first one after all is asked for the details again.
    assert first.profile_complete is False


async def test_signing_up_again_with_the_right_address(client, db):
    first = await _holder(db, is_verified=False)
    body = await _details(db, email="right@juniv.edu", password="AnotherPass123!", full_name="Muntaha")
    assert (await client.post("/auth/signup", json=body)).status_code == 201
    await db.refresh(first)
    assert first.student_id is None


@pytest.mark.parametrize("what", ["confirmed", "closed", "has a shop", "has logged in"])
async def test_an_account_that_lives_keeps_its_numbers(client, db, what):
    first = await _holder(db, is_verified=what in ("confirmed", "has logged in"), is_active=what != "closed")
    if what == "has a shop":
        db.add(Shop(owner_id=first.id, shop_name="Henna", slug="henna"))
        await db.flush()
    if what == "has logged in":
        await login(client, first)
        first.is_verified = False
        await db.flush()
    await _by_google(client, db)
    res = await client.patch("/auth/complete-profile", json=await _details(db))
    assert (res.status_code, res.json()["code"]) == (409, "student_id_taken")
    # The same for the registration number alone.
    res = await client.patch("/auth/complete-profile", json=await _details(db, student_id="another"))
    assert (res.status_code, res.json()["code"]) == (409, "registration_no_taken")


async def test_changing_ones_own_details(client, db):
    await _by_google(client, db)
    for phone in ("01712345678", "01812345678"):
        assert (await client.patch("/auth/complete-profile", json=await _details(db, phone=phone))).status_code == 200


async def test_google_under_the_same_address_confirms_the_account(client, db, monkeypatch):
    """Signed up, never typed the code, came back with Google: one account, confirmed, with the details of the first."""
    first = await _holder(db, is_verified=False, email="same@gmail.com")
    monkeypatch.setattr(auth_service.settings, "GOOGLE_CLIENT_ID", "test")
    said = {"sub": "google-1", "email": "same@gmail.com", "email_verified": True, "name": "Same"}
    monkeypatch.setattr(auth_service.google_id_token, "verify_oauth2_token", lambda *_: said)
    user = await auth_service.google_login(db, "any")
    assert (user.id, user.is_verified, user.student_id) == (first.id, True, "20251961829")
    # Nobody had proved who chose that password.
    assert user.hashed_password is None

    # Somebody who was confirmed keeps theirs.
    second = await make_user(db, email="confirmed@gmail.com")
    said.update(sub="google-2", email="confirmed@gmail.com")
    assert (await auth_service.google_login(db, "any")).hashed_password == second.hashed_password is not None
