from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.dependencies import ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, get_current_user
from app.core.errors import AppError, ErrorCode
from app.core.rate_limit import LIMIT_DELETE_ACCOUNT, LIMIT_UPLOADS, rate_limit
from app.core.security import create_access_token
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    CompleteProfileRequest,
    DeleteAccountRequest,
    ForgotPasswordRequest,
    GoogleLoginRequest,
    LoginRequest,
    ResendOtpRequest,
    ResetPasswordRequest,
    SignupRequest,
    TokenResponse,
    UpdateProfileRequest,
    UpdateWhatsAppRequest,
    VerifyOtpRequest,
)
from app.schemas.user import UserPublic
from app.services import account_service, auth_service, media_service

router = APIRouter(prefix="/auth", tags=["auth"])
settings = get_settings()

REFRESH_COOKIE_PATH = "/auth"


def set_access_cookie(response: Response, access_token: str) -> None:
    response.set_cookie(
        ACCESS_TOKEN_COOKIE,
        access_token,
        httponly=True,
        secure=settings.ENV != "development",
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )


def _set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    set_access_cookie(response, access_token)
    response.set_cookie(
        REFRESH_TOKEN_COOKIE,
        refresh_token,
        httponly=True,
        secure=settings.ENV != "development",
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path=REFRESH_COOKIE_PATH,
    )


def _clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(ACCESS_TOKEN_COOKIE, path="/")
    response.delete_cookie(REFRESH_TOKEN_COOKIE, path=REFRESH_COOKIE_PATH)


def _token_response(user: User, access_token: str, refresh_token: str) -> TokenResponse:
    """The web app never reads these two fields — it relies on the cookies
    `_set_auth_cookies` already set — but a native client has no cookie jar
    to fall back on, so every session-establishing endpoint carries them in
    the body too."""
    return TokenResponse(
        **UserPublic.model_validate(user).model_dump(),
        access_token=access_token,
        refresh_token=refresh_token,
    )


@router.post(
    "/signup",
    response_model=UserPublic,
    status_code=status.HTTP_201_CREATED,
    # Mass account creation.
    dependencies=[Depends(rate_limit("signup", times=5, seconds=3600))],
)
async def signup(
    payload: SignupRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
) -> User:
    return await auth_service.signup(db, payload, background_tasks)


@router.post(
    "/verify-email",
    response_model=UserPublic,
    # OTP guessing across accounts (per-token attempts are capped separately).
    dependencies=[Depends(rate_limit("verify_email", times=20, seconds=900))],
)
async def verify_email(
    payload: VerifyOtpRequest, background_tasks: BackgroundTasks, db: AsyncSession = Depends(get_db)
) -> User:
    return await auth_service.verify_email(db, payload.email, payload.otp, background_tasks)


@router.post(
    "/resend-otp",
    status_code=status.HTTP_204_NO_CONTENT,
    # Complements the existing per-account 60s cooldown with a per-IP cap.
    dependencies=[Depends(rate_limit("resend_otp", times=10, seconds=3600))],
)
async def resend_otp(
    payload: ResendOtpRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
) -> None:
    await auth_service.resend_otp(db, payload.email, background_tasks)


@router.post(
    "/login",
    response_model=TokenResponse,
    # Credential brute force. Generous enough for a genuine user fumbling
    # their password, far too tight to sweep a password list.
    dependencies=[Depends(rate_limit("login", times=10, seconds=300))],
)
async def login(
    payload: LoginRequest, request: Request, response: Response, db: AsyncSession = Depends(get_db)
) -> TokenResponse:
    user = await auth_service.authenticate(db, payload)
    access_token = create_access_token(str(user.id))
    refresh_token = await auth_service.issue_refresh_token(
        db, user, request.headers.get("user-agent"), request.client.host if request.client else None
    )
    _set_auth_cookies(response, access_token, refresh_token)
    return _token_response(user, access_token, refresh_token)


@router.post(
    "/google",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit("google", times=20, seconds=300))],
)
async def google_login(
    payload: GoogleLoginRequest, request: Request, response: Response, db: AsyncSession = Depends(get_db)
) -> TokenResponse:
    user = await auth_service.google_login(db, payload.credential)
    access_token = create_access_token(str(user.id))
    refresh_token = await auth_service.issue_refresh_token(
        db, user, request.headers.get("user-agent"), request.client.host if request.client else None
    )
    _set_auth_cookies(response, access_token, refresh_token)
    return _token_response(user, access_token, refresh_token)


@router.patch("/complete-profile", response_model=UserPublic)
async def complete_profile(
    payload: CompleteProfileRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    return await auth_service.complete_profile(db, user, payload)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(
    request: Request, response: Response, db: AsyncSession = Depends(get_db)
) -> TokenResponse:
    # Cookie first (the web app's only path), Authorization header as the
    # native-client fallback — same precedence as every other endpoint,
    # since refresh has no cookie-vs-header dependency of its own to reuse.
    raw_refresh_token = request.cookies.get(REFRESH_TOKEN_COOKIE)
    if raw_refresh_token is None:
        auth_header = request.headers.get("authorization")
        if auth_header is not None and auth_header.lower().startswith("bearer "):
            raw_refresh_token = auth_header[7:].strip() or None
    if raw_refresh_token is None:
        raise AppError(status.HTTP_401_UNAUTHORIZED, ErrorCode.UNAUTHORIZED, "Not authenticated")

    user, new_refresh_token, passed = await auth_service.rotate_refresh_token(
        db, raw_refresh_token, request.headers.get("user-agent"), request.client.host if request.client else None
    )
    access_token = create_access_token(str(user.id), second_step=passed)
    _set_auth_cookies(response, access_token, new_refresh_token)
    return _token_response(user, access_token, new_refresh_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(request: Request, response: Response, db: AsyncSession = Depends(get_db)) -> None:
    raw_refresh_token = request.cookies.get(REFRESH_TOKEN_COOKIE)
    if raw_refresh_token is None:
        auth_header = request.headers.get("authorization")
        if auth_header is not None and auth_header.lower().startswith("bearer "):
            raw_refresh_token = auth_header[7:].strip() or None
    if raw_refresh_token is not None:
        await auth_service.revoke_refresh_token(db, raw_refresh_token)
    _clear_auth_cookies(response)


@router.get("/me", response_model=UserPublic)
async def me(user: User = Depends(get_current_user)) -> User:
    return user


@router.post("/me/delete", status_code=status.HTTP_204_NO_CONTENT, dependencies=[LIMIT_DELETE_ACCOUNT])
async def delete_my_account(
    payload: DeleteAccountRequest,
    response: Response,
    background_tasks: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await account_service.delete_own_account(db, user, payload.password, background_tasks)
    _clear_auth_cookies(response)


@router.patch("/whatsapp", response_model=UserPublic)
async def update_whatsapp(
    payload: UpdateWhatsAppRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    return await auth_service.update_whatsapp_number(db, user, payload.whatsapp_number)


@router.patch("/profile", response_model=UserPublic)
async def update_profile(
    payload: UpdateProfileRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    return await auth_service.update_profile(db, user, payload.full_name, payload.bio)


@router.post(
    "/avatar",
    response_model=UserPublic,
    dependencies=[LIMIT_UPLOADS],
)
async def update_avatar(
    file: UploadFile,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    avatar_url = await media_service.save_image(file, "avatars")
    return await auth_service.update_avatar(db, user, avatar_url)


@router.post(
    "/forgot-password",
    status_code=status.HTTP_204_NO_CONTENT,
    # Email bombing a third party via our SMTP.
    dependencies=[Depends(rate_limit("forgot_password", times=5, seconds=3600))],
)
async def forgot_password(
    payload: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
) -> None:
    await auth_service.request_password_reset(db, payload.email, background_tasks)


@router.post(
    "/reset-password",
    status_code=status.HTTP_204_NO_CONTENT,
    # Guessing reset tokens.
    dependencies=[Depends(rate_limit("reset_password", times=10, seconds=3600))],
)
async def reset_password(payload: ResetPasswordRequest, db: AsyncSession = Depends(get_db)) -> None:
    await auth_service.reset_password(db, payload.token, payload.new_password)
