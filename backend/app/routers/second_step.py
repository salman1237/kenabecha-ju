from fastapi import APIRouter, Cookie, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import REFRESH_TOKEN_COOKIE, get_staff_before_code, passed_second_step
from app.core.rate_limit import RateLimit, enforce
from app.core.security import create_access_token
from app.db.session import get_db
from app.models.user import User
from app.routers.auth import set_access_cookie
from app.schemas.auth import SecondStepCode, SecondStepOn, SecondStepOut, SecondStepStart
from app.services import second_step_service

# Below /auth, because only there the browser sends the refresh token, which remembers that this login passed.
router = APIRouter(prefix="/auth/second-step", tags=["auth"])

#: A million codes, three of them right at any moment. By person, not by address: the address is easy to change.
TRIES = RateLimit("second_step", times=10, seconds=900)


@router.get("", response_model=SecondStepOut)
async def get_second_step(
    user: User = Depends(get_staff_before_code), passed: bool = Depends(passed_second_step)
) -> SecondStepOut:
    on = user.second_on_at is not None
    return SecondStepOut(on=on, needed=on and not passed, since=user.second_on_at, spare_left=len(user.second_spare or []))


@router.post("/start", response_model=SecondStepStart)
async def start_second_step(
    user: User = Depends(get_staff_before_code), db: AsyncSession = Depends(get_db)
) -> SecondStepStart:
    return SecondStepStart(**await second_step_service.start(db, user))


@router.post("/confirm", response_model=SecondStepOn)
async def confirm_second_step(
    payload: SecondStepCode,
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_TOKEN_COOKIE),
    user: User = Depends(get_staff_before_code),
    db: AsyncSession = Depends(get_db),
) -> SecondStepOn:
    await enforce(db, TRIES, str(user.id))
    spare = await second_step_service.confirm(db, user, payload.code)
    await _open(response, db, user, refresh_token)
    return SecondStepOn(spare_codes=spare)


@router.post("/pass", status_code=204)
async def pass_second_step(
    payload: SecondStepCode,
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_TOKEN_COOKIE),
    user: User = Depends(get_staff_before_code),
    db: AsyncSession = Depends(get_db),
) -> None:
    await enforce(db, TRIES, str(user.id))
    await second_step_service.passed(db, user, payload.code)
    await _open(response, db, user, refresh_token)


@router.post("/off", status_code=204)
async def switch_second_step_off(
    payload: SecondStepCode, user: User = Depends(get_staff_before_code), db: AsyncSession = Depends(get_db)
) -> None:
    await enforce(db, TRIES, str(user.id))
    await second_step_service.switch_off(db, user, payload.code)


async def _open(response: Response, db: AsyncSession, user: User, refresh_token: str | None) -> None:
    await second_step_service.remember(db, refresh_token)
    set_access_cookie(response, create_access_token(str(user.id), second_step=True))
