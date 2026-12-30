import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AwareDatetime, BaseModel, EmailStr, Field, StringConstraints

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
    #: Empty means now.
    send_at: AwareDatetime | None = None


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
    state: Literal["waiting", "sending", "sent", "stopped", "skipped"]
    #: What `link` was, to fill the form again.
    link_kind: Literal["shop", "listing", "post"] | None = None
    link_id: uuid.UUID | None = None
    #: The site wrote it by itself, about a new shop or post.
    automatic: bool = False
    send_at: datetime | None = None
    started_at: datetime | None = None
    skipped: Literal["link_gone", "person_gone", "sender_gone", "too_late"] | None = None
    #: People, and phones without a login, that opened it.
    opened: int = 0


class BroadcastList(BaseModel):
    items: list[BroadcastOut]
    #: Not sent yet, the next one first. `items` and `total` leave these out.
    waiting: list[BroadcastOut] = []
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
