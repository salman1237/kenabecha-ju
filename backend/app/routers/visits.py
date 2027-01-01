from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_user_or_visitor
from app.core.rate_limit import client_identifier, rate_limit
from app.db.session import get_db
from app.models.user import User
from app.services import visit_service

router = APIRouter(tags=["visits"])


@router.post(
    "/visits",
    status_code=status.HTTP_204_NO_CONTENT,
    # A hall shares one address. Everybody asks once for each page they load from outside.
    dependencies=[Depends(rate_limit("visit", times=2000, seconds=3600))],
)
async def count_visit(
    request: Request, user: User | None = Depends(get_user_or_visitor), db: AsyncSession = Depends(get_db)
) -> None:
    await visit_service.record(db, user, client_identifier(request), request.headers.get("user-agent"))
