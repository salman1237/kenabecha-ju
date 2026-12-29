import uuid

from fastapi import Cookie, Depends, Header, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, ErrorCode
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.user import User, UserRole

ACCESS_TOKEN_COOKIE = "access_token"
REFRESH_TOKEN_COOKIE = "refresh_token"


def resolve_access_token(cookie_token: str | None, authorization: str | None) -> str | None:
    """The cookie is checked first — byte-for-byte the web app's own behavior,
    unchanged — with `Authorization: Bearer <token>` as a fallback for native
    clients, which have no browser cookie jar to rely on. A request carrying
    both (shouldn't normally happen) trusts the cookie, same reasoning."""
    if cookie_token is not None:
        return cookie_token
    if authorization is not None and authorization.lower().startswith("bearer "):
        return authorization[7:].strip() or None
    return None


async def get_current_user(
    access_token: str | None = Cookie(default=None, alias=ACCESS_TOKEN_COOKIE),
    authorization: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
) -> User:
    credentials_error = AppError(status.HTTP_401_UNAUTHORIZED, ErrorCode.UNAUTHORIZED, "Not authenticated")
    token = resolve_access_token(access_token, authorization)
    if token is None:
        raise credentials_error

    user_id = decode_access_token(token)
    if user_id is None:
        raise credentials_error

    user = await db.get(User, uuid.UUID(user_id))
    if user is None or not user.is_active:
        raise credentials_error
    return user


async def get_optional_user(
    access_token: str | None = Cookie(default=None, alias=ACCESS_TOKEN_COOKIE),
    authorization: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    """For public endpoints that personalise when a viewer happens to be
    logged in (e.g. "are you following this shop?") but must still serve
    anonymous callers. Never raises — an invalid token is just `None`."""
    token = resolve_access_token(access_token, authorization)
    if token is None:
        return None

    user_id = decode_access_token(token)
    if user_id is None:
        return None

    user = await db.get(User, uuid.UUID(user_id))
    return user if user is not None and user.is_active else None


async def get_user_or_visitor(
    access_token: str | None = Cookie(default=None, alias=ACCESS_TOKEN_COOKIE),
    authorization: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    """None only for a caller who claims no login. One that ran out is refused, so that the caller renews it instead
    of being written down as a visitor."""
    if resolve_access_token(access_token, authorization) is None:
        return None
    return await get_current_user(access_token, authorization, db)


async def get_seller(user: User = Depends(get_current_user)) -> User:
    """Gate for actions that require the full JU-verification profile — opening a
    shop or listing an item. Google-lite buyers hit this until they complete it."""
    if not user.profile_complete:
        raise AppError(
            status.HTTP_403_FORBIDDEN,
            ErrorCode.PROFILE_INCOMPLETE,
            "Complete your JU profile before opening a shop or listing an item",
        )
    return user


async def get_current_staff(user: User = Depends(get_current_user)) -> User:
    """Moderation surface: reports, removing listings and shops.

    Admins and moderators both pass. Separate from get_current_admin so a
    moderator can act on a reported listing without also being able to grant
    themselves permissions or rewrite the site.
    """
    if not user.role.is_staff:
        raise AppError(status.HTTP_403_FORBIDDEN, ErrorCode.FORBIDDEN, "Moderator access required")
    return user


async def get_current_admin(user: User = Depends(get_current_user)) -> User:
    """Administration: user management, role changes, site content.

    Admin only — deliberately narrower than get_current_staff.
    """
    if user.role != UserRole.admin:
        raise AppError(status.HTTP_403_FORBIDDEN, ErrorCode.FORBIDDEN, "Admin access required")
    return user


async def get_current_user_ws(
    access_token: str | None,
    db: AsyncSession,
) -> User | None:
    """Same as get_current_user but returns None instead of raising, since WebSocket
    endpoints close the connection with a code rather than returning an HTTP error."""
    if access_token is None:
        return None
    user_id = decode_access_token(access_token)
    if user_id is None:
        return None
    user = await db.get(User, uuid.UUID(user_id))
    if user is None or not user.is_active:
        return None
    return user
