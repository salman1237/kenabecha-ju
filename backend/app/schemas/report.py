import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.report import ReportReason, ReportStatus, ReportTargetType
from app.schemas.listing import ListingSellerOut


class ReportCreate(BaseModel):
    target_type: ReportTargetType
    target_id: uuid.UUID
    reason_code: ReportReason
    note: str | None = Field(default=None, max_length=1000)


class ResolveReportRequest(BaseModel):
    action: str = Field(description="one of: dismiss, remove, warn, limit, ban")
    #: For `limit` and `ban`. A ban without it lasts until an admin ends it.
    days: int | None = Field(default=None, ge=1, le=365)
    resolution_note: str | None = Field(default=None, max_length=1000)
    #: Closes every other open report about the same thing with the same answer.
    all_of_target: bool = False


class ReportOut(BaseModel):
    id: uuid.UUID
    reporter: ListingSellerOut
    target_type: ReportTargetType
    target_id: uuid.UUID
    target_label: str
    reason_code: ReportReason
    note: str | None
    status: ReportStatus
    resolved_by: ListingSellerOut | None
    resolved_at: datetime | None
    resolution_note: str | None
    created_at: datetime


class HistoryEntryOut(BaseModel):
    """What the team did before. Without who did it: moderators do not read the audit log."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    action: str
    target_label: str | None
    detail: dict | None
    created_at: datetime


class ReportHistoryOut(BaseModel):
    """Everything staff should know about the person behind a report before they decide."""

    person_id: uuid.UUID
    person_name: str
    joined: datetime
    is_active: bool
    #: They cannot sell or write right now.
    limited: bool
    #: Other reports about the same listing, shop or person, open and decided.
    same_target: list[ReportOut]
    #: Reports about other things of theirs.
    others: list[ReportOut]
    record: list[HistoryEntryOut]
