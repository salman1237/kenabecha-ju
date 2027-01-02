"""Machine-readable error codes alongside human-readable detail.

The API's `detail` strings are English. Rather than translating them
server-side — which would mean threading a locale through every service and
keeping two copies of every message in the backend — responses carry a
stable `code` that the frontend maps to its own translations.

Every refusal is an `AppError`; scripts/check-rules.mjs refuses a plain
`HTTPException`. `params` carries the numbers of a message, so the translation
can name them too. A code the frontend doesn't know yet degrades to the
English message rather than to a blank error.
"""

import json
from datetime import UTC, datetime, timedelta
from math import ceil
from typing import Any

from fastapi import HTTPException, Request, status
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class ErrorCode:
    """Codes the frontend has translations for. Keep in sync with the
    `errors` block in frontend/messages/en.ts."""

    INVALID_CREDENTIALS = "invalid_credentials"
    EMAIL_NOT_VERIFIED = "email_not_verified"
    EMAIL_TAKEN = "email_taken"
    NOT_A_JU_EMAIL = "not_a_ju_email"
    RATE_LIMITED = "rate_limited"
    UNAUTHORIZED = "unauthorized"
    FORBIDDEN = "forbidden"
    NOT_FOUND = "not_found"
    LISTING_NOT_FOUND = "listing_not_found"
    SHOP_NOT_FOUND = "shop_not_found"
    USER_NOT_FOUND = "user_not_found"
    UNKNOWN_CATEGORY = "unknown_category"
    LISTING_UNAVAILABLE = "listing_unavailable"
    CANNOT_MESSAGE_SELF = "cannot_message_self"
    INVALID_TOKEN = "invalid_token"
    FILE_TOO_LARGE = "file_too_large"
    UNSUPPORTED_IMAGE = "unsupported_image"
    UNSUPPORTED_AUDIO = "unsupported_audio"
    OWN_ACCOUNT = "own_account"
    LAST_ADMIN = "last_admin"
    REPORT_DECIDED = "report_decided"
    UNAVAILABLE = "unavailable"
    INVALID_INPUT = "invalid_input"
    PROFILE_INCOMPLETE = "profile_incomplete"
    ACCOUNT_CLOSED = "account_closed"
    ACCOUNT_CLOSED_FOR = "account_closed_for"
    ACCOUNT_LIMITED = "account_limited"
    STUDENT_ID_TAKEN = "student_id_taken"
    REGISTRATION_NO_TAKEN = "registration_no_taken"
    REGISTRATION_NEEDED = "registration_needed"
    SESSION_NEEDED = "session_needed"
    PHONE_NEEDED = "phone_needed"
    UNKNOWN_HALL = "unknown_hall"
    UNKNOWN_DEPARTMENT = "unknown_department"
    INVALID_CODE = "invalid_code"
    OTP_COOLDOWN = "otp_cooldown"
    GOOGLE_FAILED = "google_failed"
    GOOGLE_EMAIL_UNVERIFIED = "google_email_unverified"
    NOTHING_SELECTED = "nothing_selected"
    TOO_MANY_SELECTED = "too_many_selected"
    LIST_CHANGED = "list_changed"
    CATEGORY_OWN_PARENT = "category_own_parent"
    CATEGORY_TOO_DEEP = "category_too_deep"
    CATEGORY_HAS_CHILDREN = "category_has_children"
    CATEGORY_IN_USE = "category_in_use"
    CATEGORY_MOVE_TARGET = "category_move_target"
    SHOP_LISTINGS_ONLY = "shop_listings_only"
    LISTING_STATUS_CHANGED = "listing_status_changed"
    OWN_LISTING = "own_listing"
    BACK_IN_STOCK = "back_in_stock"
    PRICE_REQUIRED = "price_required"
    CONDITION_REQUIRED = "condition_required"
    PICKUP_ADDRESS_REQUIRED = "pickup_address_required"
    OPTION_NAMES_REPEAT = "option_names_repeat"
    TOO_MANY_OPTIONS = "too_many_options"
    TOO_MANY_IMAGES = "too_many_images"
    EMPTY_FILE = "empty_file"
    POST_FOREIGN_LISTING = "post_foreign_listing"
    NOT_SOLD_YET = "not_sold_yet"
    MESSAGE_FIRST = "message_first"
    ALREADY_RATED = "already_rated"
    OWN_SHOP = "own_shop"
    NO_SUCH_EMAIL = "no_such_email"
    ALREADY_MEMBER = "already_member"
    INVITE_PENDING = "invite_pending"
    INVITE_ANSWERED = "invite_answered"
    WRONG_PASSWORD = "wrong_password"
    NO_PASSWORD_YET = "no_password_yet"
    PERSON_GONE = "person_gone"
    BLOCKED = "blocked"
    BROADCASTS_USED_UP = "broadcasts_used_up"
    BROADCAST_TIME = "broadcast_time"
    BROADCAST_STARTED = "broadcast_started"
    SECOND_STEP_NEEDED = "second_step_needed"
    SECOND_STEP_ON = "second_step_on"
    SETTING_OUT_OF_RANGE = "setting_out_of_range"
    NOT_REMOVED_BY_STAFF = "not_removed_by_staff"


class AppError(HTTPException):
    def __init__(
        self,
        status_code: int,
        code: str,
        detail: str,
        *,
        params: dict[str, int] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(status_code=status_code, detail=detail, headers=headers)
        self.code = code
        self.params = params

    def body(self) -> dict[str, Any]:
        return {"detail": self.detail, "code": self.code} | ({"params": self.params} if self.params else {})


class InputError(ValueError):
    """For validators in schemas: a ValueError that says which text to show."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content=exc.body(),
        headers=exc.headers,
    )


async def input_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    """FastAPI's own answer, plus a code."""
    response = await request_validation_exception_handler(request, exc)
    causes = [e.get("ctx", {}).get("error") for e in exc.errors()]
    code = next((c.code for c in causes if isinstance(c, InputError)), ErrorCode.INVALID_INPUT)
    return JSONResponse(json.loads(response.body) | {"code": code}, status_code=response.status_code)


def not_found(what: str, code: str = ErrorCode.NOT_FOUND) -> AppError:
    return AppError(status.HTTP_404_NOT_FOUND, code, f"{what} not found")


def days_left(until: datetime) -> int:
    """Whole days until then, for a message. The last hours are one day."""
    return max(1, ceil((until - datetime.now(UTC)) / timedelta(days=1)))
