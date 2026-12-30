"""Answering one message of a chat, and voice messages."""

import pytest

from tests.conftest import login, make_listing, make_user

M4A = b"\x00\x00\x00\x20ftypM4A \x00\x00\x00\x00" + b"\x00" * 64
WEBM = b"\x1aE\xdf\xa3" + b"\x00" * 64
OGG = b"OggS" + b"\x00" * 64


@pytest.fixture
def media(tmp_path, monkeypatch):
    from app.services import media_service

    monkeypatch.setattr(media_service.settings, "MEDIA_ROOT", str(tmp_path))
    return tmp_path


async def _chat(client, db):
    seller, buyer = await make_user(db), await make_user(db)
    listing = await make_listing(db, seller)
    await login(client, buyer)
    chat = (await client.post(f"/listings/{listing.id}/contact")).json()["id"]
    return chat, seller, buyer


async def _say(client, chat, content, **more):
    return await client.post(f"/conversations/{chat}/messages", json={"content": content, **more})


def _voice(client, chat, data=M4A, **fields):
    return client.post(f"/conversations/{chat}/voice", files={"file": ("voice", data, "audio/mp4")}, data={"seconds": 7, **fields})


async def test_an_answer_carries_what_it_answers(client, db):
    chat, seller, buyer = await _chat(client, db)
    asked = (await _say(client, chat, "Is it still there?")).json()
    assert asked["reply_to"] is None

    await login(client, seller)
    answer = await _say(client, chat, "Yes", reply_to_id=asked["id"])
    assert answer.status_code == 201, answer.text
    quote = {"id": asked["id"], "sender_id": str(buyer.id), "content": "Is it still there?", "image_url": None, "audio_url": None}
    assert answer.json()["reply_to"] == quote

    # An answer to the answer quotes only that one.
    again = (await _say(client, chat, "Come at four", reply_to_id=answer.json()["id"])).json()
    assert again["reply_to"]["content"] == "Yes" and "reply_to" not in again["reply_to"]
    seen = (await client.get(f"/conversations/{chat}/messages")).json()
    # One test is one transaction, so all of them have the same time: their order says nothing here.
    quotes = {m["content"]: m["reply_to"] and m["reply_to"]["content"] for m in seen}
    assert quotes == {"Is it still there?": None, "Yes": "Is it still there?", "Come at four": "Yes"}


async def test_nobody_reads_another_chat_by_answering_into_it(client, db):
    chat, _, _ = await _chat(client, db)
    secret = (await _say(client, chat, "My room is 212")).json()["id"]
    other, _, _ = await _chat(client, db)

    for answer in (await _say(client, other, "Hm", reply_to_id=secret), await _voice(client, other, reply_to_id=secret)):
        assert answer.status_code == 404
        assert "212" not in answer.text


@pytest.mark.parametrize(("data", "kind"), [(M4A, "m4a"), (WEBM, "weba"), (OGG, "oga")])
async def test_a_voice_message_arrives_with_its_length(client, db, media, data, kind):
    chat, _, _ = await _chat(client, db)
    asked = (await _say(client, chat, "Listen")).json()["id"]
    sent = await _voice(client, chat, data, reply_to_id=asked)

    assert sent.status_code == 201, sent.text
    said = sent.json()
    assert (said["audio_seconds"], said["content"], said["image_url"]) == (7, "🎤 Voice message", None)
    assert said["audio_url"].startswith("/media/chat/") and said["audio_url"].endswith(kind)
    assert said["reply_to"]["content"] == "Listen"
    assert (media / said["audio_url"].removeprefix("/media/")).read_bytes() == data


async def test_only_recordings_of_a_fair_length_are_taken(client, db, media):
    chat, _, _ = await _chat(client, db)
    for data, code in ((b"<script>alert(1)</script>", "unsupported_audio"), (b"\xff\xd8\xff" + b"\x00" * 40, "unsupported_audio"), (b"", "empty_file"), (M4A + b"\x00" * (5 * 1024 * 1024), "file_too_large")):
        answer = await _voice(client, chat, data)
        assert (answer.status_code, answer.json()["code"]) == (400, code)
    assert (await _voice(client, chat, seconds=181)).status_code == 422
    assert not list(media.rglob("*.*"))


async def test_no_voice_from_strangers_or_after_a_block(client, db, media):
    chat, seller, buyer = await _chat(client, db)
    await client.put(f"/users/{seller.id}/block")
    assert (await _voice(client, chat)).status_code == 403
    await login(client, await make_user(db))
    assert (await _voice(client, chat)).status_code == 403
    assert not list(media.rglob("*.*"))


def test_players_are_told_the_right_type():
    import mimetypes

    import app.services.media_service  # noqa: F401

    assert [mimetypes.guess_type("x" + e)[0] for e in (".m4a", ".weba", ".oga")] == ["audio/mp4", "audio/webm", "audio/ogg"]
