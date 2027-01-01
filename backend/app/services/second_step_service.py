"""A code from the phone before the admin panel opens (TOTP, RFC 6238), for staff who switched it on.

Only the admin panel asks for it. Logging in, and the phone app, work as before: what a stolen password must not open is
the part that can do harm to others. A login that passed stays open for a week on its device."""

import base64
import hashlib
import hmac
import secrets
import struct
import time
import uuid
from datetime import UTC, datetime, timedelta
from urllib.parse import quote

from cryptography.fernet import Fernet, InvalidToken
from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import qr
from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode
from app.core.security import hash_token
from app.models.audit import AuditAction
from app.models.token import RefreshToken
from app.models.user import User
from app.services import audit_service

LASTS = timedelta(days=7)
STEP_SECONDS = 30
SPARE_CODES = 8
ISSUER = "KenaBecha JU"


def _box() -> Fernet:
    """The secret has to be read again for every code, so it is locked and not hashed: a copy of the database alone
    opens nothing."""
    key = hashlib.sha256(f"second step|{get_settings().JWT_SECRET_KEY}".encode()).digest()
    return Fernet(base64.urlsafe_b64encode(key))


def code_at(secret: str, step: int) -> str:
    digest = hmac.new(base64.b32decode(secret), struct.pack(">Q", step), hashlib.sha1).digest()
    at = digest[-1] & 0x0F
    return f"{(struct.unpack('>I', digest[at : at + 4])[0] & 0x7FFFFFFF) % 1_000_000:06d}"


def _wrong() -> AppError:
    return AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.INVALID_CODE, "This code is wrong or too old")


def _secret(user: User) -> str | None:
    if user.second_secret is None:
        return None
    try:
        return _box().decrypt(user.second_secret.encode()).decode()
    except InvalidToken:  # JWT_SECRET_KEY was changed. The spare codes still work.
        return None


def _step_of(user: User, code: str) -> int | None:
    """Which half minute the code is of, one before and one after included: clocks differ."""
    secret = _secret(user)
    if secret is None:
        return None
    now = int(time.time()) // STEP_SECONDS
    for step in (now, now - 1, now + 1):
        # Each one works once: somebody may have looked over a shoulder.
        if step > user.second_last_step and hmac.compare_digest(code_at(secret, step), code):
            return step
    return None


async def _locked(db: AsyncSession, user: User) -> User:
    """Two requests with the same code come one after the other."""
    return (
        await db.scalars(select(User).where(User.id == user.id).with_for_update(of=User).execution_options(populate_existing=True))
    ).unique().one()


async def _spend(db: AsyncSession, user: User, code: str) -> None:
    """Refuses a wrong code. Uses up a right one, from the phone or a spare one."""
    code = code.replace(" ", "").replace("-", "").lower()
    if (step := _step_of(user, code)) is not None:
        user.second_last_step = step
        return
    spare = hash_token(code)
    if spare not in (user.second_spare or []):
        raise _wrong()
    user.second_spare = [h for h in user.second_spare if h != spare]


async def start(db: AsyncSession, user: User) -> dict:
    """A new secret, which counts only after the first right code."""
    if user.second_on_at is not None:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.SECOND_STEP_ON, "The second step is already on")
    secret = base64.b32encode(secrets.token_bytes(20)).decode()
    user.second_secret = _box().encrypt(secret.encode()).decode()
    user.second_last_step = 0
    await db.commit()
    address = f"otpauth://totp/{quote(ISSUER)}:{quote(user.email)}?secret={secret}&issuer={quote(ISSUER)}"
    if len(address) > qr.MOST_BYTES:
        address = f"otpauth://totp/{quote(ISSUER)}?secret={secret}"
    return {"secret": secret, "address": address, "picture": ["".join("01"[cell] for cell in row) for row in qr.matrix(address)]}


async def confirm(db: AsyncSession, user: User, code: str) -> list[str]:
    """Switches it on, and gives the spare codes, this one time."""
    user = await _locked(db, user)
    if user.second_on_at is not None:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.SECOND_STEP_ON, "The second step is already on")
    step = _step_of(user, code.replace(" ", ""))
    if step is None:
        raise _wrong()
    spare = [secrets.token_hex(5) for _ in range(SPARE_CODES)]
    user.second_last_step = step
    user.second_on_at = datetime.now(UTC)
    user.second_spare = [hash_token(c) for c in spare]
    _record(db, user, user, AuditAction.SECOND_STEP_ON)
    await db.commit()
    return [f"{c[:5]}-{c[5:]}" for c in spare]


async def passed(db: AsyncSession, user: User, code: str) -> None:
    user = await _locked(db, user)
    if user.second_on_at is None:
        return
    await _spend(db, user, code)
    await db.commit()


async def remember(db: AsyncSession, raw_refresh_token: str | None) -> None:
    """This login passed, and stays open for a week. Without a refresh token only until its access token ends."""
    if raw_refresh_token is None:
        return
    token = await db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw_refresh_token)))
    if token is not None:
        token.second_until = datetime.now(UTC) + LASTS
        await db.commit()


def _clear(user: User) -> None:
    user.second_secret = user.second_on_at = user.second_spare = None
    user.second_last_step = 0


def _record(db: AsyncSession, actor: User, user: User, action: str) -> None:
    audit_service.record(db, actor=actor, action=action, target_type="user", target_id=user.id, target_label=user.email)


async def switch_off(db: AsyncSession, user: User, code: str) -> None:
    user = await _locked(db, user)
    if user.second_on_at is None:
        return
    await _spend(db, user, code)
    _clear(user)
    _record(db, user, user, AuditAction.SECOND_STEP_OFF)
    await db.commit()


async def reset(db: AsyncSession, user_id: uuid.UUID, *, actor: User) -> User:
    """For a colleague whose phone and spare codes are gone. Nobody does it for themselves: that is what the code is for."""
    user = await db.get(User, user_id)
    if user is None or user.is_deleted:
        raise AppError(status.HTTP_404_NOT_FOUND, ErrorCode.USER_NOT_FOUND, "User not found")
    if user.id == actor.id:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.OWN_ACCOUNT, "Ask another admin")
    if user.second_on_at is not None:
        _clear(user)
        _record(db, actor, user, AuditAction.SECOND_STEP_RESET)
        await db.commit()
    return user
