from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.reference import Department, Hall
from app.schemas.reference import DepartmentOut, HallOut, RegistrationOut, SessionOption
from app.services import ju_service
from app.services.reference_service import list_session_options

router = APIRouter(prefix="/reference", tags=["reference"])


@router.get("/halls", response_model=list[HallOut])
async def list_halls(db: AsyncSession = Depends(get_db)) -> list[Hall]:
    result = await db.execute(select(Hall).order_by(Hall.name))
    return list(result.scalars().all())


@router.get("/departments", response_model=list[DepartmentOut])
async def list_departments(db: AsyncSession = Depends(get_db)) -> list[Department]:
    result = await db.execute(select(Department).order_by(Department.faculty, Department.name))
    return list(result.scalars().all())


@router.get("/sessions", response_model=list[SessionOption])
async def list_sessions() -> list[dict]:
    return list_session_options()


@router.get("/registration/{number}", response_model=RegistrationOut)
async def read_registration_number(number: str, db: AsyncSession = Depends(get_db)) -> RegistrationOut:
    """Fills in the form while somebody types. It says nothing about whether such a student exists."""
    session = ju_service.session_of(number)
    department = await ju_service.department_of(db, number) if session else None
    return RegistrationOut(
        session=session,
        batch=ju_service.batch_of(session) if session else None,
        department_id=department.id if department else None,
    )
