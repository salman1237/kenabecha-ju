import uuid
from datetime import datetime

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.user import UserPublic
from app.services.reference_service import parse_session_start_year

PHONE_PATTERN = r"^(?:\+?880|0)1[3-9]\d{8}$"


class JUProfileFields(BaseModel):
    """Where somebody belongs at JU. A JU email says it all, and a registration number says all but the hall. The phone
    app from before sends every field."""

    phone: str | None = Field(default=None, pattern=PHONE_PATTERN)
    student_id: str | None = Field(default=None, min_length=1, max_length=30)
    registration_no: str | None = Field(default=None, min_length=1, max_length=30)
    hall_id: uuid.UUID | None = None
    department_id: uuid.UUID | None = None
    #: Only needed when the registration number does not say it.
    session: str | None = None

    @field_validator("session")
    @classmethod
    def validate_session(cls, value: str | None) -> str | None:
        if value is not None:
            parse_session_start_year(value)  # raises ValueError on bad format
        return value


class SignupRequest(JUProfileFields):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=150)


class CompleteProfileRequest(JUProfileFields):
    """The same fields, given later by somebody who came without them and wants to sell."""


class GoogleLoginRequest(BaseModel):
    credential: str


class UpdateWhatsAppRequest(BaseModel):
    whatsapp_number: str | None = Field(default=None, pattern=PHONE_PATTERN)


class UpdateProfileRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    bio: str | None = Field(default=None, max_length=1000)


class VerifyOtpRequest(BaseModel):
    email: EmailStr
    otp: str = Field(pattern=r"^\d{6}$")


class ResendOtpRequest(BaseModel):
    email: EmailStr


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class DeleteAccountRequest(BaseModel):
    password: str = Field(max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class TokenResponse(UserPublic):
    """Returned by every endpoint that establishes a session (login, Google
    sign-in, refresh) alongside the existing httpOnly cookies — a native
    client has no browser cookie jar to lean on, so it reads these two
    fields and sends `Authorization: Bearer <access_token>` itself.
    Harmless for the web client, which never reads them from the body."""

    access_token: str
    refresh_token: str


class SecondStepOut(BaseModel):
    on: bool
    #: It is on, and this login has not given the code yet.
    needed: bool
    since: datetime | None
    spare_left: int


class SecondStepStart(BaseModel):
    #: To type into the authenticator app where the picture cannot be scanned.
    secret: str
    address: str
    #: The QR code of the address, row by row: "1" is dark.
    picture: list[str]


class SecondStepCode(BaseModel):
    #: Six digits from the phone, or a spare code.
    code: str = Field(min_length=6, max_length=20)


class SecondStepOn(BaseModel):
    #: Shown this one time.
    spare_codes: list[str]
