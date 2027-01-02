import uuid

from pydantic import BaseModel, ConfigDict


class HallOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str


class DepartmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    faculty: str


class RegistrationOut(BaseModel):
    """What a registration number says. Nothing of what it does not."""

    session: str | None
    batch: int | None
    department_id: uuid.UUID | None


class SessionOption(BaseModel):
    session: str
    batch: int
