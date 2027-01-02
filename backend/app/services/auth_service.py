import asyncio
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import BackgroundTasks, status
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from sqlalchemy import exists, literal, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, ErrorCode, days_left
from app.core.config import get_settings
from app.core.security import (
    generate_otp,
    generate_refresh_token,
    generate_secure_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.listing import Listing
from app.models.reference import Department, Hall
from app.models.shop import Shop
from app.models.token import AuthToken, AuthTokenPurpose, RefreshToken
from app.models.user import AuthProvider, User, UserRole
from app.schemas.auth import CompleteProfileRequest, JUProfileFields, LoginRequest, SignupRequest
from app.services import ju_service, media_service
from app.services.email_service import send_email, send_otp_email
from app.services.reference_service import compute_batch

settings = get_settings()

OTP_EXPIRE_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_COOLDOWN_SECONDS = 60
PASSWORD_RESET_EXPIRE_MINUTES = 60
PASSWORD_RESET_RESEND_COOLDOWN_SECONDS = 60
# Tabs that renew the same login within this time belong together.
REFRESH_TOGETHER = timedelta(seconds=60)


def _closed(user: User) -> AppError:
    """Says for how long, when an admin closed the account for some days."""
    if user.closed_until is None:
        return AppError(status.HTTP_403_FORBIDDEN, ErrorCode.ACCOUNT_CLOSED, "This account has been deactivated")
    days = days_left(user.closed_until)
    return AppError(
        status.HTTP_403_FORBIDDEN,
        ErrorCode.ACCOUNT_CLOSED_FOR,
        f"This account is closed for {days} more day{'s' if days > 1 else ''}",
        params={"days": days},
    )


async def _get_user_by_email(db: AsyncSession, email: str) -> User | None:
    result = await db.execute(select(User).where(User.email == email))
    return result.scalar_one_or_none()


async def _create_otp(db: AsyncSession, user: User, background_tasks: BackgroundTasks) -> None:
    otp = generate_otp()
    auth_token = AuthToken(
        user_id=user.id,
        token_hash=hash_token(otp),
        purpose=AuthTokenPurpose.email_verification,
        expires_at=datetime.now(UTC) + timedelta(minutes=OTP_EXPIRE_MINUTES),
    )
    db.add(auth_token)
    background_tasks.add_task(send_otp_email, user.email, otp)


def _admin_emails() -> set[str]:
    """Normalised ADMIN_EMAILS. Case-insensitive and whitespace-tolerant, because
    this is typed into a deployment UI by hand."""
    return {e.strip().lower() for e in settings.ADMIN_EMAILS.split(",") if e.strip()}


def apply_admin_bootstrap(user: User) -> None:
    """Grant admin to a configured address.

    Applied on login as well as signup, so adding an address to ADMIN_EMAILS
    promotes an account that already exists — otherwise the setting would only
    ever work if configured before the very first signup.

    Deliberately one-way: removing an address does not demote anyone. Revoking
    admin is a deliberate act that should leave an audit trail, not something
    that happens silently because an env var was edited.
    """
    if user.role != UserRole.admin and user.email.lower() in _admin_emails():
        user.role = UserRole.admin


async def _claim_numbers(
    db: AsyncSession, student_id: str | None, registration_no: str | None, claimant: User | None = None
) -> None:
    """One account for each student. But one that nobody ever got into, because its email was not confirmed, lets go of
    its numbers: people mistype an address or get no code, come back with Google, and would be locked out by themselves.
    Whoever confirms that email later is asked for the details again."""
    for column, number, code, name in (
        (User.student_id, student_id, ErrorCode.STUDENT_ID_TAKEN, "student ID"),
        (User.registration_no, registration_no, ErrorCode.REGISTRATION_NO_TAKEN, "registration number"),
    ):
        holder = number and await db.scalar(select(User).where(column == number).with_for_update(of=User))
        if not holder or holder is claimant:
            continue
        used = select(
            or_(
                exists().where(RefreshToken.user_id == holder.id),
                exists().where(Listing.seller_id == holder.id),
                exists().where(Shop.owner_id == holder.id),
            )
        )
        # One that the team closed keeps them as well, or a new account would be the way around it.
        if holder.is_verified or not holder.is_active or await db.scalar(used):
            raise AppError(status.HTTP_409_CONFLICT, code, f"An account with this {name} already exists")
        holder.student_id = holder.registration_no = None
        await db.flush()


async def _take_details(db: AsyncSession, payload: JUProfileFields, user: User) -> None:
    """Puts what somebody typed about JU on their account, and reads the rest from their registration number."""
    if not payload.registration_no and not user.ju_verified:
        raise AppError(
            status.HTTP_422_UNPROCESSABLE_ENTITY, ErrorCode.REGISTRATION_NEEDED, "Give your registration number"
        )
    if not (payload.phone or user.phone):
        raise AppError(status.HTTP_422_UNPROCESSABLE_ENTITY, ErrorCode.PHONE_NEEDED, "Give your phone number")
    await _claim_numbers(db, payload.student_id, payload.registration_no, user)
    # Somebody with a JU email is known without it.
    if (payload.hall_id or not user.ju_verified) and (not payload.hall_id or await db.get(Hall, payload.hall_id) is None):
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.UNKNOWN_HALL, "Invalid hall")
    number = payload.registration_no or user.registration_no or ""
    said = await ju_service.department_of(db, number)
    department_id = payload.department_id or user.department_id or (said and said.id)
    if department_id is None or await db.get(Department, department_id) is None:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.UNKNOWN_DEPARTMENT, "Invalid department")
    session = payload.session or user.session or ju_service.session_of(number)
    if session is None:
        raise AppError(status.HTTP_422_UNPROCESSABLE_ENTITY, ErrorCode.SESSION_NEEDED, "Give your session")

    user.department_id = department_id
    user.session, user.batch = session, compute_batch(session)
    for field in ("phone", "student_id", "registration_no", "hall_id"):
        if (value := getattr(payload, field)) is not None:
            setattr(user, field, value)


async def signup(db: AsyncSession, payload: SignupRequest, background_tasks: BackgroundTasks) -> User:
    if await _get_user_by_email(db, payload.email) is not None:
        raise AppError(
            status.HTTP_409_CONFLICT, ErrorCode.EMAIL_TAKEN, "An account with this email already exists"
        )

    user = User(
        email=payload.email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
    )
    # With a JU email, or for somebody who only wants to buy, there is nothing more to type.
    if payload.registration_no:
        await _take_details(db, payload, user)
    else:
        user.phone = payload.phone
    apply_admin_bootstrap(user)
    db.add(user)
    await db.flush()

    await _create_otp(db, user, background_tasks)
    await db.commit()
    await db.refresh(user)
    return user


async def resend_otp(db: AsyncSession, email: str, background_tasks: BackgroundTasks) -> None:
    user = await _get_user_by_email(db, email)
    if user is None or user.is_verified:
        # Don't leak whether the account exists or is already verified.
        return

    result = await db.execute(
        select(AuthToken)
        .where(
            AuthToken.user_id == user.id,
            AuthToken.purpose == AuthTokenPurpose.email_verification,
            AuthToken.used_at.is_(None),
        )
        .order_by(AuthToken.created_at.desc())
        .limit(1)
    )
    latest = result.scalar_one_or_none()
    if latest is not None:
        age = datetime.now(UTC) - latest.created_at
        if age < timedelta(seconds=OTP_RESEND_COOLDOWN_SECONDS):
            wait = OTP_RESEND_COOLDOWN_SECONDS - int(age.total_seconds())
            raise AppError(
                status.HTTP_429_TOO_MANY_REQUESTS,
                ErrorCode.OTP_COOLDOWN,
                f"Please wait {wait}s before requesting another code",
                params={"seconds": wait},
            )
        latest.used_at = datetime.now(UTC)  # invalidate the old code

    await _create_otp(db, user, background_tasks)
    await db.commit()


async def verify_email(
    db: AsyncSession, email: str, otp: str, background_tasks: BackgroundTasks
) -> User:
    user = await _get_user_by_email(db, email)
    invalid_error = AppError(
        status.HTTP_400_BAD_REQUEST, ErrorCode.INVALID_CODE, "Invalid or expired verification code"
    )
    if user is None:
        raise invalid_error
    if user.is_verified:
        return user

    result = await db.execute(
        select(AuthToken)
        .where(
            AuthToken.user_id == user.id,
            AuthToken.purpose == AuthTokenPurpose.email_verification,
            AuthToken.used_at.is_(None),
        )
        .order_by(AuthToken.created_at.desc())
        .limit(1)
    )
    token = result.scalar_one_or_none()
    if token is None or token.expires_at < datetime.now(UTC) or token.attempts >= OTP_MAX_ATTEMPTS:
        raise invalid_error

    if hash_token(otp) != token.token_hash:
        token.attempts += 1
        await db.commit()
        raise invalid_error

    token.used_at = datetime.now(UTC)
    user.is_verified = True
    await ju_service.welcome(db, user)
    await db.commit()
    await db.refresh(user)

    background_tasks.add_task(
        send_email,
        user.email,
        "Welcome to KenaBecha JU",
        (
            f"Hi {user.full_name},\n\n"
            "Your email is verified and your account is ready to go. "
            "Browse listings, list something to sell, or set up a shop:\n\n"
            f"{settings.FRONTEND_URL}"
        ),
    )
    return user


async def google_login(db: AsyncSession, credential: str) -> User:
    if not settings.GOOGLE_CLIENT_ID:
        raise AppError(
            status.HTTP_503_SERVICE_UNAVAILABLE, ErrorCode.UNAVAILABLE, "Google sign-in is not configured"
        )

    try:
        idinfo = await asyncio.to_thread(
            google_id_token.verify_oauth2_token,
            credential,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID,
        )
    except ValueError:
        raise AppError(status.HTTP_401_UNAUTHORIZED, ErrorCode.GOOGLE_FAILED, "Invalid Google credential") from None

    if not idinfo.get("email_verified"):
        raise AppError(
            status.HTTP_401_UNAUTHORIZED,
            ErrorCode.GOOGLE_EMAIL_UNVERIFIED,
            "Google account email is not verified",
        )

    google_id = idinfo["sub"]
    email = idinfo["email"]

    result = await db.execute(select(User).where(User.google_id == google_id))
    user = result.scalar_one_or_none()

    if user is None:
        user = await _get_user_by_email(db, email)
        if user is not None:
            # Existing local/JU account signing in with Google for the first time — link it
            # rather than creating a duplicate account for the same email.
            user.google_id = google_id
            if not user.is_verified:
                # Google has just proved whose address it is. Whoever typed a password before had proved nothing.
                user.is_verified = True
                user.hashed_password = None
        else:
            user = User(
                email=email,
                full_name=idinfo.get("name") or email.split("@")[0],
                avatar_url=idinfo.get("picture"),
                auth_provider=AuthProvider.google,
                google_id=google_id,
                is_verified=True,
                # mapped_column(default=True) only applies at flush/insert time, not at
                # construction — the is_active check right below reads the Python
                # attribute before this row is ever flushed, so it must be set explicitly
                # here or every brand-new Google signup gets rejected as "deactivated".
                is_active=True,
            )
            db.add(user)

    if not user.is_active:
        raise _closed(user)

    await ju_service.welcome(db, user)
    # Google is the third way into an account, alongside signup and password
    # login, so the bootstrap has to run here too. It was missed the first
    # time, which left ADMIN_EMAILS silently ineffective for anyone signing in
    # with Google — the likely case, since a configured address is often a
    # personal Gmail rather than a university one.
    apply_admin_bootstrap(user)

    await db.commit()
    await db.refresh(user)
    return user


async def complete_profile(db: AsyncSession, user: User, payload: CompleteProfileRequest) -> User:
    await _take_details(db, payload, user)
    await db.commit()
    await db.refresh(user)
    return user


async def update_whatsapp_number(db: AsyncSession, user: User, whatsapp_number: str | None) -> User:
    user.whatsapp_number = whatsapp_number
    await db.commit()
    await db.refresh(user)
    return user


async def update_profile(db: AsyncSession, user: User, full_name: str, bio: str | None) -> User:
    user.full_name = full_name
    user.bio = bio
    await db.commit()
    await db.refresh(user)
    return user


async def update_avatar(db: AsyncSession, user: User, avatar_url: str) -> User:
    previous = user.avatar_url
    user.avatar_url = avatar_url
    await db.commit()
    await db.refresh(user)
    # Only after the new URL is durably committed — otherwise a failed commit
    # would leave the row pointing at a file we'd already deleted.
    # delete_media ignores external URLs, so Google avatars are left alone.
    media_service.delete_media(previous)
    return user


async def authenticate(db: AsyncSession, payload: LoginRequest) -> User:
    invalid_error = AppError(
        status.HTTP_401_UNAUTHORIZED, ErrorCode.INVALID_CREDENTIALS, "Incorrect email or password"
    )
    user = await _get_user_by_email(db, payload.email)
    if user is None or user.hashed_password is None:
        raise invalid_error
    if not verify_password(payload.password, user.hashed_password):
        raise invalid_error
    if not user.is_active:
        raise _closed(user)
    if not user.is_verified:
        raise AppError(
            status.HTTP_403_FORBIDDEN,
            ErrorCode.EMAIL_NOT_VERIFIED,
            "Please verify your email before logging in",
        )

    # After the credential and status checks, never before: promotion must not
    # be reachable by anyone who cannot already log in as that account.
    apply_admin_bootstrap(user)
    await db.commit()
    return user


async def issue_refresh_token(
    db: AsyncSession, user: User, user_agent: str | None, ip_address: str | None
) -> str:
    raw_token = generate_refresh_token()
    refresh_token = RefreshToken(
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=datetime.now(UTC) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        user_agent=user_agent,
        ip_address=ip_address,
    )
    db.add(refresh_token)
    await db.commit()
    return raw_token


async def rotate_refresh_token(
    db: AsyncSession, raw_token: str, user_agent: str | None, ip_address: str | None
) -> tuple[User, str, bool]:
    """The person, the next refresh token, and whether the code from the phone still counts on this device."""
    invalid_error = AppError(
        status.HTTP_401_UNAUTHORIZED, ErrorCode.UNAUTHORIZED, "Invalid session, please log in again"
    )
    # Locked, so that two tabs asking at the same moment come one after the other.
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw_token)).with_for_update()
    )
    token = result.scalar_one_or_none()
    if token is None:
        raise invalid_error

    if token.revoked_at is not None:
        # Used before. Either the answer got lost, or somebody else has it.
        successor = await _successor_to_continue_from(db, token)
        if successor is None:
            await _end_login(db, token)
            await db.commit()
            raise invalid_error
        token = successor

    if token.expires_at < datetime.now(UTC):
        raise invalid_error

    user = await db.get(User, token.user_id)
    if user is None or not user.is_active:
        raise invalid_error

    token.revoked_at = datetime.now(UTC)
    new_raw_token = generate_refresh_token()
    new_token = RefreshToken(
        user_id=user.id,
        token_hash=hash_token(new_raw_token),
        expires_at=datetime.now(UTC) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        second_until=token.second_until,
        user_agent=user_agent,
        ip_address=ip_address,
    )
    db.add(new_token)
    await db.flush()
    token.replaced_by_token_id = new_token.id
    await db.commit()
    passed = new_token.second_until is not None and new_token.second_until > datetime.now(UTC)
    return user, new_raw_token, passed


async def _login_chain(db: AsyncSession, token: RefreshToken) -> list[RefreshToken]:
    """The tokens that replaced this one, one after the other. The last one is the login as it is now."""
    step = (
        select(RefreshToken.id, RefreshToken.replaced_by_token_id, literal(0).label("depth"))
        .where(RefreshToken.id == token.id)
        .cte(recursive=True)
    )
    step = step.union_all(
        select(RefreshToken.id, RefreshToken.replaced_by_token_id, step.c.depth + 1).join(
            step, RefreshToken.id == step.c.replaced_by_token_id
        )
    )
    result = await db.execute(
        select(RefreshToken)
        .join(step, RefreshToken.id == step.c.id)
        .where(step.c.depth > 0)
        .order_by(step.c.depth)
        .with_for_update(of=RefreshToken)
        .execution_options(populate_existing=True)
    )
    return list(result.scalars().all())


async def _successor_to_continue_from(db: AsyncSession, token: RefreshToken) -> RefreshToken | None:
    """An already used refresh token is fine in two cases: nobody has used the one that replaced it, so its
    answer never arrived, or it was replaced a moment ago, so a second tab asked together with the first.
    Anything else means that two parties have the same login, and None ends it."""
    chain = await _login_chain(db, token)
    if chain and chain[-1].replaced_by_token_id is not None:
        # Another tab renewed the last one while we waited for its lock. Look once more.
        chain = await _login_chain(db, token)
    if not chain:
        return None  # ended by a logout, a new password or an admin, not replaced
    now = datetime.now(UTC)
    last = chain[-1]
    if last.revoked_at is not None or last.expires_at < now:
        return None
    just_now = token.revoked_at is not None and now - token.revoked_at < REFRESH_TOGETHER
    return last if len(chain) == 1 or just_now else None


async def _end_login(db: AsyncSession, token: RefreshToken) -> None:
    """Ends this one login. The other devices of the person keep theirs."""
    for t in await _login_chain(db, token):
        if t.revoked_at is None:
            t.revoked_at = datetime.now(UTC)


async def revoke_all_user_tokens(db: AsyncSession, user_id: uuid.UUID) -> None:
    """Revokes every outstanding refresh token for a user — used on ban/deactivate
    so an admin action takes effect immediately instead of waiting for token expiry."""
    result = await db.execute(select(RefreshToken).where(RefreshToken.user_id == user_id))
    for t in result.scalars().all():
        if t.revoked_at is None:
            t.revoked_at = datetime.now(UTC)


async def revoke_refresh_token(db: AsyncSession, raw_token: str) -> None:
    result = await db.execute(select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw_token)))
    token = result.scalar_one_or_none()
    if token is not None and token.revoked_at is None:
        token.revoked_at = datetime.now(UTC)
        await db.commit()


async def request_password_reset(db: AsyncSession, email: str, background_tasks: BackgroundTasks) -> None:
    user = await _get_user_by_email(db, email)
    if user is None:
        # Don't leak whether an account exists for this email.
        return

    result = await db.execute(
        select(AuthToken)
        .where(
            AuthToken.user_id == user.id,
            AuthToken.purpose == AuthTokenPurpose.password_reset,
            AuthToken.used_at.is_(None),
        )
        .order_by(AuthToken.created_at.desc())
        .limit(1)
    )
    latest = result.scalar_one_or_none()
    if latest is not None:
        age = datetime.now(UTC) - latest.created_at
        if age < timedelta(seconds=PASSWORD_RESET_RESEND_COOLDOWN_SECONDS):
            return  # silently ignore rapid re-requests rather than leaking timing info
        latest.used_at = datetime.now(UTC)  # invalidate the previous link

    raw_token = generate_secure_token()
    auth_token = AuthToken(
        user_id=user.id,
        token_hash=hash_token(raw_token),
        purpose=AuthTokenPurpose.password_reset,
        expires_at=datetime.now(UTC) + timedelta(minutes=PASSWORD_RESET_EXPIRE_MINUTES),
    )
    db.add(auth_token)
    await db.commit()

    reset_link = f"{settings.FRONTEND_URL}/reset-password?token={raw_token}"
    background_tasks.add_task(
        send_email,
        user.email,
        "Reset your KenaBecha JU password",
        (
            f"We received a request to reset your password.\n\n"
            f"Reset it here (expires in {PASSWORD_RESET_EXPIRE_MINUTES} minutes): {reset_link}\n\n"
            "If you didn't request this, you can safely ignore this email."
        ),
    )


async def reset_password(db: AsyncSession, raw_token: str, new_password: str) -> None:
    invalid_error = AppError(
        status.HTTP_400_BAD_REQUEST, ErrorCode.INVALID_TOKEN, "Invalid or expired reset link"
    )
    result = await db.execute(
        select(AuthToken).where(
            AuthToken.token_hash == hash_token(raw_token),
            AuthToken.purpose == AuthTokenPurpose.password_reset,
        )
    )
    token = result.scalar_one_or_none()
    if token is None or token.used_at is not None or token.expires_at < datetime.now(UTC):
        raise invalid_error

    user = await db.get(User, token.user_id)
    if user is None:
        raise invalid_error

    user.hashed_password = hash_password(new_password)
    token.used_at = datetime.now(UTC)
    # A password reset is a strong signal to end every other active session.
    await revoke_all_user_tokens(db, user.id)
    await db.commit()
