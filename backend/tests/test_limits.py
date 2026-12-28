"""Messages and uploads have limits, as signing up does. Per person, not per address: a whole hall shares one."""

import re
from pathlib import Path

import pytest

from app.core.config import get_settings
from app.core.rate_limit import MESSAGES, UPLOADS, RateLimit
from app.models.rate_limit import RateLimitHit
from app.services.listing_service import MAX_IMAGES_PER_LISTING
from tests.conftest import login, make_listing, make_user

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 64


def _photo(data: bytes = PNG) -> dict:
    return {"file": ("photo.png", data, "image/png")}


async def _used(db, limit: RateLimit, user, times: int) -> None:
    db.add_all(RateLimitHit(bucket_key=f"{limit.scope}:{user.id}") for _ in range(times))
    await db.flush()


async def _chat(client, db):
    buyer, seller = await make_user(db), await make_user(db)
    listing = await make_listing(db, seller)
    await login(client, buyer)
    chat = (await client.post(f"/listings/{listing.id}/contact")).json()["id"]
    return buyer, seller, f"/conversations/{chat}"


async def test_messages_stop_at_the_limit_for_this_person_only(client, db):
    buyer, seller, chat = await _chat(client, db)
    await _used(db, MESSAGES, buyer, MESSAGES.times - 1)
    assert (await client.post(f"{chat}/messages", json={"content": "Hello"})).status_code == 201
    refused = await client.post(f"{chat}/messages", json={"content": "Hello"})
    assert (refused.status_code, refused.json()["code"]) == (429, "rate_limited")
    assert int(refused.headers["retry-after"]) <= MESSAGES.seconds
    # A photo is a message too.
    assert (await client.post(f"{chat}/attachments", files=_photo())).status_code == 429
    await login(client, seller)
    assert (await client.post(f"{chat}/messages", json={"content": "Hello"})).status_code == 201


@pytest.mark.parametrize("limit", UPLOADS, ids=lambda limit: limit.scope)
async def test_uploads_stop_at_the_limit(client, db, limit):
    user = await make_user(db)
    await login(client, user)
    await _used(db, limit, user, limit.times - 1)
    assert (await client.post("/auth/avatar", files=_photo())).status_code == 200
    refused = await client.post("/auth/avatar", files=_photo())
    assert (refused.status_code, refused.json()["code"]) == (429, "rate_limited")


def test_selling_a_few_things_in_a_row_stays_far_below_the_limits():
    assert UPLOADS[0].times >= 7 * MAX_IMAGES_PER_LISTING
    assert MESSAGES.times >= 30


def test_every_upload_and_message_has_the_limit():
    for file in (Path(__file__).parent.parent / "app/routers").glob("*.py"):
        for route in re.split(r"\n(?=@\w*router\.)", file.read_text()):
            if ": UploadFile" in route:
                assert "LIMIT_UPLOADS" in route, f"{file.name}: {route[:90]}"
            if "chat_service.send_message(" in route:
                assert "LIMIT_MESSAGES" in route, f"{file.name}: {route[:90]}"


async def test_a_huge_body_is_refused_whether_or_not_it_says_so(client, db):
    await login(client, await make_user(db))
    assert (await client.post("/auth/avatar", files=_photo(PNG + bytes(7 * 1024 * 1024)))).status_code == 413

    sent = 0

    async def endless():
        nonlocal sent
        yield b'--x\r\ncontent-disposition: form-data; name="file"; filename="a.png"\r\n\r\n'
        for _ in range(40):
            sent += 1
            yield bytes(1024 * 1024)

    form = {"content-type": "multipart/form-data; boundary=x"}
    assert (await client.post("/auth/avatar", content=endless(), headers=form)).status_code == 413
    assert sent < 10, "it was read to the end"


async def test_a_photo_too_many_leaves_no_file_behind(client, db):
    seller = await make_user(db)
    listing = await make_listing(db, seller)
    await login(client, seller)
    folder = Path(get_settings().MEDIA_ROOT) / "listings"
    for _ in range(MAX_IMAGES_PER_LISTING):
        assert (await client.post(f"/listings/{listing.id}/images", files=_photo())).status_code == 201
    before = set(folder.iterdir())
    refused = await client.post(f"/listings/{listing.id}/images", files=_photo())
    assert (refused.status_code, refused.json()["code"]) == (400, "too_many_images")
    assert set(folder.iterdir()) == before
