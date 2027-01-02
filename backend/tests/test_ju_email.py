"""A JU email begins with the registration number: it proves who somebody is, and says their batch and department."""

import pytest
from sqlalchemy import text

from app.core.security import hash_password
from app.models.reference import Department
from app.models.user import User
from app.services import auth_service, ju_service
from tests.conftest import TEST_PASSWORD, login, make_user

PHONE = "01712345678"


@pytest.fixture
def google(db, monkeypatch):
    monkeypatch.setattr(auth_service.settings, "GOOGLE_CLIENT_ID", "test")

    async def come(email: str) -> User:
        said = {"sub": f"sub {email}", "email": email, "email_verified": True, "name": "Nusrat"}
        monkeypatch.setattr(auth_service.google_id_token, "verify_oauth2_token", lambda *_: said)
        user = await auth_service.google_login(db, "any")
        # Only so that the test can log in without Google.
        user.hashed_password = user.hashed_password or hash_password(TEST_PASSWORD)
        await db.flush()
        return user

    return come


async def _hall(db) -> str:
    return str((await db.execute(text("SELECT id FROM halls LIMIT 1"))).scalar_one())


@pytest.mark.parametrize(
    ("email", "number"),
    [
        ("20251961829@juniv.edu", "20251961829"),
        ("20210752919mishu@juniv.edu", "20210752919"),
        ("20221655582Ariful@JUNIV.EDU", "20221655582"),
        ("sidratulmuntaha@juniv.edu", None),  # no number, no badge
        ("2025196182@juniv.edu", None),
        ("20991961829@juniv.edu", None),  # a year that has not come
        ("20251961829@gmail.com", None),
        ("20251961829@juniv.edu.example.com", None),
        ("20251961829@mail.juniv.edu", None),
    ],
)
def test_which_emails_are_from_ju(email, number):
    assert ju_service.number_in(email) == number


async def test_every_code_is_a_department(db):
    names = set((await db.execute(text("SELECT name FROM departments"))).scalars())
    assert set(ju_service.DEPARTMENTS.values()) <= names
    assert len(set(ju_service.DEPARTMENTS.values())) == len(ju_service.DEPARTMENTS)


async def test_google_with_a_ju_email_is_verified_at_once(client, db, google):
    user = await google("20251961829@juniv.edu")
    await db.refresh(user, ["department"])
    assert user.ju_verified
    assert (user.registration_no, user.session, user.batch, user.department.name) == (
        "20251961829", "2024-25", 54, "Archaeology",
    )  # fmt: skip
    # Buyers call sellers, so a number is the one thing left to type.
    assert not user.profile_complete
    await login(client, user)
    me = (await client.patch("/auth/complete-profile", json={"phone": PHONE})).json()
    assert (me["profile_complete"], me["ju_verified"], me["hall"]) == (True, True, None)


async def test_a_code_with_a_ju_email_does_the_same(client, db, monkeypatch):
    monkeypatch.setattr(auth_service, "generate_otp", lambda: "246810")
    body = {"email": "20230657095@juniv.edu", "password": "AnotherPass123!", "full_name": "Alishah"}
    assert (await client.post("/auth/signup", json=body)).status_code == 201
    user = await auth_service._get_user_by_email(db, body["email"])
    # Anybody can type such an address. The badge waits for the code.
    assert not user.ju_verified and user.batch is None
    res = await client.post("/auth/verify-email", json={"email": user.email, "otp": "246810"})
    assert res.status_code == 200, res.text
    await db.refresh(user)
    assert user.ju_verified and user.batch == 52


async def test_a_department_that_the_number_does_not_tell(client, db, google):
    user = await google("20251861829@juniv.edu")
    assert user.ju_verified and user.batch == 54 and user.department_id is None
    await login(client, user)
    res = await client.patch("/auth/complete-profile", json={"phone": PHONE})
    assert (res.status_code, res.json()["code"]) == (400, "unknown_department")
    department = (await db.execute(text("SELECT id FROM departments WHERE name = 'Fine Art'"))).scalar_one()
    res = await client.patch("/auth/complete-profile", json={"phone": PHONE, "department_id": str(department)})
    assert res.json()["profile_complete"] is True


async def test_what_somebody_typed_stays(db, google):
    user = await make_user(db, email="20251961829@juniv.edu")
    before = (user.registration_no, user.department_id, user.session, user.batch)
    user = await google("20251961829@juniv.edu")
    assert user.ju_verified
    assert (user.registration_no, user.department_id, user.session, user.batch) == before


async def test_two_accounts_of_one_student(db, google):
    """They sold with a Gmail account before. It keeps the number, and the JU one works without."""
    old = await make_user(db, email="nusrat@gmail.com")
    old.registration_no = "20251961829"
    await db.flush()
    new = await google("20251961829@juniv.edu")
    new.phone = PHONE
    assert new.ju_verified and new.registration_no is None and new.profile_complete
    assert old.registration_no == "20251961829" and old.profile_complete


async def test_another_email_needs_number_hall_and_phone(client, db, google):
    user = await google("nusrat@gmail.com")
    assert not user.ju_verified and not user.profile_complete
    await login(client, user)
    full = {"phone": PHONE, "registration_no": "20251961829", "hall_id": await _hall(db)}
    for without, code in (("phone", "phone_needed"), ("registration_no", "registration_needed"), ("hall_id", "unknown_hall")):
        res = await client.patch("/auth/complete-profile", json={k: v for k, v in full.items() if k != without})
        assert res.json()["code"] == code, without
    me = (await client.patch("/auth/complete-profile", json=full)).json()
    assert (me["profile_complete"], me["ju_verified"]) == (True, False)
    assert (me["batch"], me["department"]["name"], me["student_id"]) == (54, "Archaeology", None)


async def test_a_number_of_another_shape(client, db, google):
    await login(client, await google("old.student@gmail.com"))
    department = (await db.execute(text("SELECT id FROM departments LIMIT 1"))).scalar_one()
    body = {"phone": PHONE, "registration_no": "31245", "hall_id": await _hall(db), "department_id": str(department)}
    res = await client.patch("/auth/complete-profile", json=body)
    assert (res.status_code, res.json()["code"]) == (422, "session_needed")
    res = await client.patch("/auth/complete-profile", json={**body, "session": "2015-16"})
    assert (res.json()["profile_complete"], res.json()["batch"]) == (True, 45)


async def test_the_form_reads_the_number(client, db):
    archaeology = (await db.execute(text("SELECT id FROM departments WHERE name = 'Archaeology'"))).scalar_one()
    for number, said in (
        ("20251961829", {"session": "2024-25", "batch": 54, "department_id": str(archaeology)}),
        ("20252261829", {"session": "2024-25", "batch": 54, "department_id": None}),
        ("31245", {"session": None, "batch": None, "department_id": None}),
    ):
        assert (await client.get(f"/reference/registration/{number}")).json() == said


async def test_the_badge_is_on_the_profile(client, db, google):
    user = await google("20251961829@juniv.edu")
    other = await make_user(db)
    await db.refresh(other)
    assert (await client.get(f"/users/{user.id}")).json()["ju_verified"] is True
    assert (await client.get(f"/users/{other.id}")).json()["ju_verified"] is False
    assert await db.get(Department, user.department_id) is not None
