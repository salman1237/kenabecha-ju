import asyncio
import base64
import json
import logging
from dataclasses import dataclass

import firebase_admin
from firebase_admin import credentials, messaging
from firebase_admin.exceptions import FirebaseError
from sqlalchemy import delete

from app.core.config import get_settings
from app.db.session import async_session_maker
from app.models.device_token import DeviceToken

logger = logging.getLogger("app.push")

_firebase_app: firebase_admin.App | None = None


def _get_app() -> firebase_admin.App | None:
    """Mirrors `email_service`'s dev-mode fallback: no configured credential
    means push is silently a no-op (logged, not sent) rather than a startup
    failure — a fresh deployment, or one without Firebase set up, never
    calls out to it until a real credential is provided.

    Two ways to provide one, checked in order: the base64 env var (what
    production actually uses — the image is rebuilt from a fresh git
    checkout on every deploy, so there's nowhere persistent to put a secret
    *file*), then the local-dev file path. Never both configured in the
    same environment, but the base64 form wins if they somehow are."""
    global _firebase_app
    if _firebase_app is not None:
        return _firebase_app

    settings = get_settings()
    if settings.FIREBASE_SERVICE_ACCOUNT_JSON_BASE64:
        info = json.loads(base64.b64decode(settings.FIREBASE_SERVICE_ACCOUNT_JSON_BASE64))
        cred = credentials.Certificate(info)
    elif settings.FIREBASE_SERVICE_ACCOUNT_PATH:
        cred = credentials.Certificate(settings.FIREBASE_SERVICE_ACCOUNT_PATH)
    else:
        return None

    _firebase_app = firebase_admin.initialize_app(cred)
    return _firebase_app


def is_ready() -> bool:
    settings = get_settings()
    return bool(settings.FIREBASE_SERVICE_ACCOUNT_JSON_BASE64 or settings.FIREBASE_SERVICE_ACCOUNT_PATH)


async def _delete_stale_tokens(tokens: list[str]) -> None:
    async with async_session_maker() as db:
        await db.execute(delete(DeviceToken).where(DeviceToken.fcm_token.in_(tokens)))
        await db.commit()


async def send_push_to_tokens(tokens: list[str], title: str, body: str, link_url: str | None) -> None:
    """Best-effort, fire-and-forget: a failed push means a device misses a
    notification, never a user-facing error.

    firebase-admin blocks, so sending runs in a thread. The database work
    stays here, on the loop of the server: a pooled connection belongs to the
    loop that opened it. Used from another one it goes back into the pool in
    the middle of a transaction, keeps its locks, and everybody waits."""
    if not tokens:
        return
    stale_tokens = await asyncio.to_thread(_send_to_tokens, tokens, title, body, link_url)
    if stale_tokens:
        await _delete_stale_tokens(stale_tokens)


def _send_to_tokens(tokens: list[str], title: str, body: str, link_url: str | None) -> list[str]:
    """Answers which phones do not have the app any more. Blocking."""
    app = _get_app()
    if app is None:
        logger.info("=== DEV PUSH (no Firebase configured) ===\n%s: %s -> %d device(s)", title, body, len(tokens))
        return []

    stale_tokens: list[str] = []
    for token in tokens:
        message = messaging.Message(
            token=token,
            notification=messaging.Notification(title=title, body=body),
            data={"link_url": link_url or ""},
        )
        try:
            messaging.send(message, app=app)
        except messaging.UnregisteredError:
            # The app was uninstalled or the token otherwise expired —
            # clean it up so future notifications don't keep retrying it.
            stale_tokens.append(token)
        except FirebaseError:
            logger.exception("Push send failed for a device token")

    return stale_tokens


#: What Google takes in one call.
BATCH = 500


@dataclass(frozen=True)
class News:
    """One message to many phones, in the language of each."""

    title: dict[str, str]
    body: dict[str, str]
    link_url: str | None
    #: A full address: the phone loads it by itself.
    image: str | None
    #: Empty for a test, which nobody counts.
    broadcast_id: str = ""


def send_news(phones: list[tuple[str, str]], news: News) -> tuple[int, list[str]]:
    """Sends to (token, language) pairs. Answers how many Google took, and which phones do not have the app any more.
    Blocking, so call it in a thread."""
    app = _get_app()
    if app is None:
        logger.info("=== DEV PUSH (no Firebase configured) ===\nnews -> %d device(s)", len(phones))
        return 0, []

    # Its own channel, so that a person can silence it in the phone without silencing chats. An app that does not
    # know the channel uses its usual one.
    android = messaging.AndroidConfig(notification=messaging.AndroidNotification(channel_id="offers"))
    delivered, gone = 0, []
    for start in range(0, len(phones), BATCH):
        part = phones[start : start + BATCH]
        messages = [
            messaging.Message(
                token=token,
                notification=messaging.Notification(
                    title=news.title[language], body=news.body[language], image=news.image
                ),
                data={"link_url": news.link_url or "", "kind": "announcement", "broadcast_id": news.broadcast_id},
                android=android,
            )
            for token, language in part
        ]
        try:
            answers = messaging.send_each(messages, app=app).responses
        except FirebaseError:
            logger.exception("News could not be sent to %d phones", len(part))
            continue
        delivered += sum(a.success for a in answers)
        for (token, _), answer in zip(part, answers, strict=True):
            if isinstance(answer.exception, messaging.UnregisteredError | messaging.SenderIdMismatchError):
                gone.append(token)
            elif answer.exception is not None:
                logger.warning("News refused for a phone: %s", type(answer.exception).__name__)
    return delivered, gone
