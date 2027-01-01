"""The live line and a login that is over.

A browser hears the code of a refusal only on a line that was open. Refused during the handshake it sees 1006, the
same as for a lost network, and asks for ever with the same old cookie. So the line opens, says why, and closes.
"""

import json
import uuid

from app.core import security
from app.core.security import create_access_token
from app.main import app
from app.routers import ws
from tests.conftest import make_user


async def _dial(token: str | None) -> list[dict]:
    """What the server says to a browser that calls, listens, and then closes the page."""
    said: list[dict] = []
    does = iter([{"type": "websocket.connect"}, {"type": "websocket.disconnect", "code": 1001}])

    async def hear() -> dict:
        return next(does)

    async def say(message: dict) -> None:
        said.append(message)

    cookie = [(b"cookie", f"access_token={token}".encode())] if token else []
    scope = {"type": "websocket", "scheme": "ws", "path": "/ws", "query_string": b"", "headers": cookie, "subprotocols": []}
    await app(scope, hear, say)
    return said


def _refused(said: list[dict]) -> None:
    assert [m["type"] for m in said] == ["websocket.accept", "websocket.close"]
    assert said[-1]["code"] == 4401


async def test_a_token_that_ran_out_is_refused_on_an_open_line(monkeypatch):
    monkeypatch.setattr(security.settings, "ACCESS_TOKEN_EXPIRE_MINUTES", -1)
    _refused(await _dial(create_access_token(str(uuid.uuid4()))))


async def test_nobody_without_a_login_gets_further():
    _refused(await _dial(None))
    _refused(await _dial("not-a-token"))


async def test_who_is_taken_hears_something_at_once(db, monkeypatch):
    """Until then a page cannot know whether the line will hold, or is about to be refused."""

    class Session:
        async def __aenter__(self):
            return db

        async def __aexit__(self, *_):
            return None

    monkeypatch.setattr(ws, "async_session_maker", Session)
    user = await make_user(db)
    accepted, first = (await _dial(create_access_token(str(user.id))))[:2]
    assert accepted["type"] == "websocket.accept"
    assert json.loads(first["text"]) == {"type": "ping"}
