from fastapi import APIRouter, BackgroundTasks, Depends, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_admin
from app.core.rate_limit import LIMIT_UPLOADS
from app.db.session import get_db
from app.models.broadcast import BroadcastAudience
from app.models.user import User
from app.schemas.broadcast import (
    BroadcastImageOut,
    BroadcastIn,
    BroadcastList,
    BroadcastOut,
    BroadcastReach,
    BroadcastTestOut,
    BroadcastWords,
)
from app.services import broadcast_service, media_service

# Speaks to everybody in the name of the site, so it is for admins and not for moderators.
router = APIRouter(prefix="/admin/broadcasts", tags=["admin"], dependencies=[Depends(get_current_admin)])


@router.get("", response_model=BroadcastList)
async def list_broadcasts(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> BroadcastList:
    found, total = await broadcast_service.history(db, limit, offset)
    return BroadcastList(
        items=[broadcast_service.as_out(b) for b in found],
        total=total,
        left_today=await broadcast_service.left_today(db),
    )


@router.get("/reach", response_model=BroadcastReach)
async def get_reach(
    audience: BroadcastAudience, person_email: str | None = None, db: AsyncSession = Depends(get_db)
) -> BroadcastReach:
    return await broadcast_service.reach(db, audience, person_email)


@router.post("/image", response_model=BroadcastImageOut, dependencies=[LIMIT_UPLOADS])
async def upload_image(file: UploadFile) -> BroadcastImageOut:
    return BroadcastImageOut(image_url=await media_service.save_image(file, "broadcasts"))


@router.post("/test", response_model=BroadcastTestOut)
async def send_test(
    payload: BroadcastWords, actor: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)
) -> BroadcastTestOut:
    return await broadcast_service.send_test(db, payload, actor=actor)


@router.post("", response_model=BroadcastOut, status_code=status.HTTP_201_CREATED)
async def send_broadcast(
    payload: BroadcastIn,
    background_tasks: BackgroundTasks,
    actor: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
) -> BroadcastOut:
    broadcast, rows = await broadcast_service.create(db, payload, actor=actor)
    # Sent before with the same key: the page asked twice, and people hear it once.
    if broadcast.finished_at is None and rows:
        background_tasks.add_task(broadcast_service.deliver, broadcast.id, rows)
    return await broadcast_service.to_out(db, broadcast)
