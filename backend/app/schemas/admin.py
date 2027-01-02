import uuid
from dataclasses import dataclass
from datetime import date as datetime_date
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StrictStr

from app.models.report import ReportReason
from app.models.user import AuthProvider, UserRole
from app.schemas.listing import ListingOut
from app.schemas.rating import RatingOut
from app.schemas.reference import DepartmentOut, HallOut
from app.schemas.report import ReportOut
from app.schemas.shop import ShopOut


class SetUserRoleIn(BaseModel):
    role: UserRole


@dataclass
class ListAsk:
    """What every list of the admin panel can be asked, in its address."""

    q: str | None = None
    #: From the lowest up. Otherwise from the highest down.
    up: bool = False
    limit: int = 50
    offset: int = 0


class AdminUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    full_name: str
    student_id: str | None
    role: UserRole
    is_active: bool
    is_verified: bool
    created_at: datetime


class AdminStatsOut(BaseModel):
    total_users: int
    total_shops: int
    total_active_listings: int
    total_messages: int
    pending_reports: int


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    # Snapshotted at write time, so the entry stays readable after the actor
    # is renamed or removed.
    actor_email: str
    actor_role: str
    action: str
    target_type: str | None
    target_id: uuid.UUID | None
    target_label: str | None
    detail: dict | None
    created_at: datetime


class PersonCounts(BaseModel):
    listings: int
    active_listings: int
    sold_listings: int
    shops: int
    chats_as_seller: int
    chats_as_buyer: int
    #: Chats about something on sale in which a buyer has waited a day or longer.
    unanswered: int
    messages_sent: int
    reports_about: int
    reports_made: int


class PersonOut(AdminUserOut):
    avatar_url: str | None
    auth_provider: AuthProvider
    hall: HallOut | None
    department: DepartmentOut | None
    session: str | None
    batch: int | None
    limited_until: datetime | None
    closed_until: datetime | None
    #: Since when the admin panel asks them for a code from their phone.
    second_on_at: datetime | None


class AdminPersonOut(BaseModel):
    """Everything about one person on one page. The lists hold the newest ones, the counts all."""

    user: PersonOut
    #: They cannot sell or write right now.
    limited: bool
    #: The JU details that are not filled in yet. With one missing they cannot sell.
    missing: list[str]
    online: bool
    #: The last time a login of theirs was renewed, which happens every 15 minutes while somebody is here.
    last_seen_at: datetime | None
    average_rating: float | None
    rating_count: int
    counts: PersonCounts
    listings: list[ListingOut]
    shops: list[ShopOut]
    reports_about: list[ReportOut]
    reports_made: list[ReportOut]
    ratings: list[RatingOut]
    record: list[AuditLogOut]


class OnlinePersonOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    avatar_url: str | None


class TodayOut(BaseModel):
    now: int
    #: Yesterday until the same time of day. A whole day would always look better.
    before: int


class TodayNumbers(BaseModel):
    signups: TodayOut
    listings: TodayOut
    shops: TodayOut
    chats: TodayOut
    messages: TodayOut
    views: TodayOut
    #: On the website, each person once.
    visitors: TodayOut
    #: Opened a listing, on the website or in the app, each person once.
    lookers: TodayOut


class VisitorNumbers(BaseModel):
    today: int
    #: Today and the six days before. Somebody who came on three of them is one person.
    week: int
    month: int
    all: int


class VisitorDay(BaseModel):
    date: datetime_date
    site: int
    listings: int
    people: int


class VisitorsOut(BaseModel):
    #: The first day on which visitors of the site were counted.
    since: datetime_date | None
    site: VisitorNumbers
    #: Opened a listing. Counted for longer than the visits.
    listings: VisitorNumbers
    #: Both together and everybody who signed up, each one once.
    people: VisitorNumbers
    #: The day of the oldest trace of anybody.
    people_since: datetime_date | None
    series: list[VisitorDay]


class WaitingOut(BaseModel):
    count: int
    #: Since when the oldest one waits, where that says something.
    since: datetime | None = None


class WaitingThings(BaseModel):
    """What needs a look. Each number is the length of the list that the page opens."""

    reports: WaitingOut
    posts: WaitingOut
    unanswered: WaitingOut
    no_category: WaitingOut
    doubles: WaitingOut
    watched: WaitingOut
    no_photo: WaitingOut
    empty_shops: WaitingOut
    #: Parts of the site that do not work, see /admin/health.
    broken: WaitingOut


class HealthPartOut(BaseModel):
    #: database, live, errors, disk, backup or clock. More can come.
    name: str
    ok: bool
    facts: dict[str, float]
    since: datetime | None


class HealthOut(BaseModel):
    parts: list[HealthPartOut]
    #: The last requests that broke, without ids.
    errors: list[str]
    looked_at: datetime | None
    email_ready: bool
    push_ready: bool


#: What the site finds wrong about a listing (services/mark_service.py).
Mark = Literal["watched", "double", "no_category", "no_photo"]


class SettingOut(BaseModel):
    key: str
    value: int | bool | str
    default: int | bool | str
    low: int
    high: int


class SettingChangeOut(BaseModel):
    id: uuid.UUID
    key: str
    before: int | bool | str
    after: int | bool | str
    at: datetime
    by: str


class SettingsOut(BaseModel):
    settings: list[SettingOut]
    history: list[SettingChangeOut]


class SettingIn(BaseModel):
    # Strict, or "true" and 1 would be the same.
    value: StrictBool | StrictInt | StrictStr


class FacebookPostDone(BaseModel):
    key: str
    at: datetime


class FacebookPostsOut(BaseModel):
    done: list[FacebookPostDone]


class FacebookPostIn(BaseModel):
    done: bool


class LatestOut(BaseModel):
    kind: Literal["signup", "listing", "shop", "post", "report", "review"]
    at: datetime
    #: Of the person, listing, shop, post or report. Of a review: the listing.
    id: uuid.UUID
    label: str
    by: str | None = None
    #: Only for a shop.
    slug: str | None = None


class AdminNowOut(BaseModel):
    at: datetime
    online_count: int
    online: list[OnlinePersonOut]
    today: TodayNumbers
    waiting: WaitingThings
    latest: list[LatestOut]


#: The way from signing up to a first sale, in order.
PathStep = Literal["signed_up", "confirmed", "details", "listed", "asked", "sold"]


class PathStepOut(BaseModel):
    step: PathStep
    #: How many came this far or further.
    reached: int
    #: How many of them have not taken the next step. In the last one they are all through.
    stopped: int


class PathOut(BaseModel):
    #: Only who signed up in the last so many days. Null means everybody.
    days: int | None
    steps: list[PathStepOut]
    #: Have nothing listed, but wrote to a seller: they came to buy.
    buyers: int


class DailyPoint(BaseModel):
    """One day's activity. Days with nothing are present with zeroes rather
    than omitted, so a chart cannot skip a quiet day and imply activity."""

    date: datetime_date
    signups: int
    listings: int
    messages: int


class TopListingOut(BaseModel):
    id: uuid.UUID
    title: str
    view_count: int


class DashboardTotals(BaseModel):
    """Each headline count paired with how many arrived inside the window —
    a bare total says how big the site is, not whether anything is happening."""

    total_users: int
    new_users: int
    total_shops: int
    new_shops: int
    total_active_listings: int
    new_listings: int
    total_messages: int
    new_messages: int
    pending_reports: int


class DashboardOut(BaseModel):
    days: int
    totals: DashboardTotals
    series: list[DailyPoint]
    top_listings: list[TopListingOut]


class BulkIdsIn(BaseModel):
    ids: list[uuid.UUID]


class RemoveIn(BaseModel):
    """Why staff take something down. The owner reads both."""

    reason: ReportReason
    note: str | None = Field(default=None, max_length=500)


class ReviewPersonOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    is_deleted: bool


class AdminReviewOut(BaseModel):
    id: uuid.UUID
    listing_id: uuid.UUID
    listing_title: str
    stars: int
    review_text: str | None
    created_at: datetime
    rater: ReviewPersonOut
    #: The shop or the person it is about.
    about: str
    about_user_id: uuid.UUID
    hidden_at: datetime | None


class LimitIn(RemoveIn):
    days: int = Field(ge=1, le=365)


class CloseIn(RemoveIn):
    #: Null: until an admin opens it again.
    days: int | None = Field(default=None, ge=1, le=365)


class RemoveManyIn(BulkIdsIn, RemoveIn):
    pass


class BulkTopIn(BulkIdsIn):
    is_top: bool


class BulkCategoryIn(BulkIdsIn):
    category_id: uuid.UUID


class BulkRejectIn(BulkIdsIn):
    reason: str


class BulkResultOut(BaseModel):
    """Per-item outcome rather than all-or-nothing.

    Items are independent, so a moderator is told exactly which ids failed
    and why — more useful than an error that leaves them guessing what landed.
    """

    succeeded: list[str]
    failed: list[dict]


class AnnouncementOut(BaseModel):
    """The public shape: only what the banner needs to render."""

    message: dict
    variant: str
    dismissible: bool
    #: Bumped when the wording changes, so a dismissal applies to one
    #: announcement rather than silencing every future one.
    version: int


class AnnouncementAdminOut(AnnouncementOut):
    is_active: bool
    starts_at: str | None
    ends_at: str | None


class AnnouncementIn(BaseModel):
    message: dict | None = None
    variant: str | None = None
    is_active: bool | None = None
    starts_at: str | None = None
    ends_at: str | None = None
    dismissible: bool | None = None


class AssistantSettingsOut(BaseModel):
    enabled: bool
    system_prompt: str


class AssistantSettingsIn(BaseModel):
    enabled: bool | None = None
    system_prompt: str | None = Field(default=None, max_length=4000)
