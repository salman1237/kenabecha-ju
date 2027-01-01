import logging
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)

# Anyone reading this repo knows this value, so a deployment still using it
# has an effectively public signing key — tokens for any account could be
# forged. Refused outright outside development.
INSECURE_JWT_SECRET = "change-me-in-env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    ENV: str = "development"
    PROJECT_NAME: str = "KenaBecha JU"

    DATABASE_URL: str = "postgresql+asyncpg://kenabecha:kenabecha@db:5432/kenabecha"
    # Fan-out for the WebSocket connection registry across worker processes
    # (see websocket/manager.py) — each of the `--workers 4` processes only
    # ever holds a subset of live sockets in memory, so a chat push has to be
    # published somewhere every process can see it.
    REDIS_URL: str = "redis://redis:6379/0"

    JWT_SECRET_KEY: str = INSECURE_JWT_SECRET
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 180

    CORS_ORIGINS: list[str] = ["http://localhost:3000"]
    FRONTEND_URL: str = "http://localhost:3000"

    # Only enable behind a proxy that overwrites X-Forwarded-For (e.g.
    # Traefik/Dokploy). Off by default because trusting the header when
    # nothing sets it authoritatively lets any caller spoof their IP and
    # walk straight past the rate limiter.
    TRUST_PROXY_HEADERS: bool = False

    MEDIA_ROOT: str = "/app/media"
    # Where the nightly backups of the database lie, to see how old the last one is. Empty: there are none here.
    BACKUP_ROOT: str = ""
    # Comma-separated emails promoted to admin on signup or login.
    #
    # Without this the first admin on a fresh deployment can only be made with
    # a shell on the database, which means handing out database access to do
    # something routine — and the admin panel is simply unreachable until
    # someone does. Only whoever controls the deployment environment can set
    # this, which is the same trust level as deploying the code itself.
    ADMIN_EMAILS: str = ""

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "noreply@kenabecha.ju"

    GOOGLE_CLIENT_ID: str = ""

    # Configurable rather than hardcoded so a different OpenAI-compatible
    # endpoint/model can be swapped in later without a code change.
    OPENAI_API_KEY: str = ""
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"
    OPENAI_MODEL: str = "gpt-4o-mini"

    # Path to the Firebase Admin SDK service-account JSON (see
    # push_service.py). Empty means push is a no-op — same "safe default
    # until configured" pattern as SMTP_HOST above. Local dev only: the
    # file sits on disk there, but production has no shared/persistent
    # place to put a secret file (the image is rebuilt from a fresh git
    # checkout on every deploy), so it uses the base64 variable below
    # instead, resolved first if both are set.
    FIREBASE_SERVICE_ACCOUNT_PATH: str = ""
    FIREBASE_SERVICE_ACCOUNT_JSON_BASE64: str = ""


@lru_cache
def get_settings() -> Settings:
    settings = Settings()

    if settings.JWT_SECRET_KEY == INSECURE_JWT_SECRET:
        if settings.ENV == "development":
            # Don't block local work, but make it impossible to miss.
            logger.warning(
                "JWT_SECRET_KEY is still the placeholder value. This is only "
                "tolerated because ENV=development — set a real secret before deploying."
            )
        else:
            raise RuntimeError(
                "JWT_SECRET_KEY is still set to the placeholder value "
                f"'{INSECURE_JWT_SECRET}'. Anyone with the source could forge "
                "tokens for any account. Set a strong random JWT_SECRET_KEY "
                "(e.g. `openssl rand -hex 32`) before starting outside development."
            )

    return settings
