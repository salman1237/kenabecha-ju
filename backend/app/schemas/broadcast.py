import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, EmailStr, Field, StringConstraints

from app.models.broadcast import BroadcastAudience

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Body = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]


class BroadcastLinkIn(BaseModel):
    """What opens on a touch. The server makes the address, so it always leads to something that is there."""

    kind: Literal["shop", "listing"]
    id: uuid.UUID


class BroadcastWords(BaseModel):
    title_en: Title
    title_bn: Title
    body_en: Body
    body_bn: Body
    #: One of our own uploads. Phones load it from our server only.
    image_url: str | None = Field(default=None, max_length=300, pattern=r"^/media/[\w-]+/[\w-]+\.(jpg|jpeg|png|webp)$")
    link: BroadcastLinkIn | None = None


class BroadcastIn(BroadcastWords):
    key: uuid.UUID
    audience: BroadcastAudience
    person_email: EmailStr | None = None


class BroadcastOut(BaseModel):
    id: uuid.UUID
    created_at: datetime
    audience: BroadcastAudience
    person_email: str | None
    sender_email: str | None
    title_en: str
    title_bn: str
    body_en: str
    body_bn: str
    image_url: str | None
    link_url: str | None
    link_label: str | None
    people: int
    phones: int
    delivered: int
    state: Literal["sending", "sent", "stopped"]


class BroadcastList(BaseModel):
    items: list[BroadcastOut]
    total: int
    #: How many more may go to a group today.
    left_today: int


class BroadcastReach(BaseModel):
    people: int
    phones: int
    #: Of these phones, the ones where nobody is logged in.
    visitors: int


class BroadcastTestOut(BaseModel):
    phones: int
    delivered: int


class BroadcastImageOut(BaseModel):
    image_url: str
