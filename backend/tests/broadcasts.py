"""What the tests about messages to many people share: words, phones, and a Google that keeps what it gets."""

import uuid
from contextlib import asynccontextmanager

import pytest
from firebase_admin import messaging

from app.models.device_token import DeviceToken
from app.models.shop import Shop
from app.models.user import UserRole
from app.services import broadcast_service, push_service
from tests.conftest import login, make_user

WORDS = {
    "title_en": "Sale at DeshLet",
    "title_bn": "দেশলেটে ছাড়",
    "body_en": "20% off today",
    "body_bn": "আজ ২০% ছাড়",
}


def token_of(name: str) -> str:
    return f"{name}-".ljust(40, "x")


def message(**more) -> dict:
    return {**WORDS, "key": str(uuid.uuid4()), "audience": "everybody", **more}


class Google:
    """Stands in for Google. Keeps what it got, and refuses the phones in `gone`."""

    def __init__(self) -> None:
        self.got: list[messaging.Message] = []
        self.gone: set[str] = set()

    def send_each(self, messages, app=None):
        self.got += messages
        return messaging.BatchResponse(
            [
                messaging.SendResponse(None, messaging.UnregisteredError("gone"))
                if m.token in self.gone
                else messaging.SendResponse({"name": "x"}, None)
                for m in messages
            ]
        )

    @property
    def tokens(self) -> set[str]:
        return {m.token for m in self.got}

    def to(self, token: str) -> messaging.Message:
        return next(m for m in self.got if m.token == token)


@pytest.fixture
def google(monkeypatch, db) -> Google:
    fake = Google()
    monkeypatch.setattr(push_service, "_get_app", lambda: object())
    monkeypatch.setattr(push_service.messaging, "send_each", fake.send_each)

    @asynccontextmanager
    async def same_session():
        yield db

    # The work after the answer opens its own session, which could not see what this test has not really committed.
    monkeypatch.setattr(broadcast_service, "async_session_maker", same_session)
    return fake


@pytest.fixture
async def admin(client, db):
    user = await make_user(db, role=UserRole.admin)
    await login(client, user)
    return user


async def add_phone(db, name: str, user=None, **more) -> str:
    db.add(DeviceToken(fcm_token=token_of(name), user_id=user.id if user else None, **more))
    await db.flush()
    return token_of(name)


async def add_shop(db, owner, **more) -> Shop:
    slug = f"shop-{uuid.uuid4().hex[:8]}"
    shop = Shop(owner_id=owner.id, shop_name="DeshLet", slug=slug, **more)
    db.add(shop)
    await db.flush()
    return shop
