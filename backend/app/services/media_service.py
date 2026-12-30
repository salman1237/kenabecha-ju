import logging
import mimetypes
import uuid
from pathlib import Path

from fastapi import UploadFile, status

from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode

logger = logging.getLogger(__name__)
settings = get_settings()

ALLOWED_CONTENT_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024
#: Three minutes. Phones and browsers write about 1 MB for them.
MAX_VOICE_SECONDS = 180
#: What phones and browsers record: AAC in MP4 (Safari, Chrome, the app), Opus in WebM (Chrome) or Ogg (Firefox).
#: Python does not know all of them, and a player goes by the type the server says.
VOICE_TYPES = {".m4a": "audio/mp4", ".weba": "audio/webm", ".oga": "audio/ogg"}
for _extension, _type in VOICE_TYPES.items():
    mimetypes.add_type(_type, _extension)


def _sniff_image_type(data: bytes) -> str | None:
    """Identify an image by its magic bytes, or None if it isn't one we allow.

    `file.content_type` is supplied by the client and trivially spoofed, so
    on its own it would let someone upload an executable labelled
    `image/jpeg`. Reading the actual header is what makes the check mean
    something.

    This proves the file *starts* like a real image rather than fully
    validating it — proportionate here because uploads are only ever served
    back as static files, never executed or parsed server-side.
    """
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    # RIFF container: "RIFF" <4-byte little-endian size> "WEBP"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


async def save_image(file: UploadFile, subdir: str) -> str:
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise AppError(
            status.HTTP_400_BAD_REQUEST,
            ErrorCode.UNSUPPORTED_IMAGE,
            "Only JPEG, PNG, or WEBP images are allowed",
        )

    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE_BYTES:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.FILE_TOO_LARGE, "Image must be under 5MB")
    if not contents:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.EMPTY_FILE, "The uploaded file is empty")

    sniffed = _sniff_image_type(contents)
    if sniffed is None:
        raise AppError(
            status.HTTP_400_BAD_REQUEST,
            ErrorCode.UNSUPPORTED_IMAGE,
            "That file isn't a valid JPEG, PNG, or WEBP image",
        )

    # Trust the sniffed type over the declared one for the stored extension,
    # so a mislabelled-but-genuine image is saved with the right suffix
    # instead of inheriting the client's claim.
    extension = ALLOWED_CONTENT_TYPES[sniffed]

    return _store(contents, subdir, extension)


def _store(contents: bytes, subdir: str, extension: str) -> str:
    target_dir = Path(settings.MEDIA_ROOT) / subdir
    target_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid.uuid4()}{extension}"
    (target_dir / filename).write_bytes(contents)

    return f"/media/{subdir}/{filename}"


def _voice_extension(data: bytes) -> str | None:
    """By what is inside, for the same reason as with images."""
    if data[4:8] == b"ftyp":
        return ".m4a"
    if data.startswith(b"\x1aE\xdf\xa3"):
        return ".weba"
    if data.startswith(b"OggS"):
        return ".oga"
    return None


async def save_voice(file: UploadFile, subdir: str) -> str:
    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE_BYTES:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.FILE_TOO_LARGE, "A voice message must be under 5MB")
    if not contents:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.EMPTY_FILE, "The uploaded file is empty")
    extension = _voice_extension(contents)
    if extension is None:
        raise AppError(status.HTTP_400_BAD_REQUEST, ErrorCode.UNSUPPORTED_AUDIO, "That file isn't a recording we can play")
    return _store(contents, subdir, extension)


def delete_media(url: str | None) -> None:
    """Best-effort removal of a previously stored upload.

    Called when an avatar/logo/cover is replaced, so superseded files don't
    accumulate on the volume forever. Never raises: losing the old file is
    not a reason to fail the user's update, and the path may legitimately be
    absent (already deleted, or an external URL such as a Google avatar).
    """
    if not url or not url.startswith("/media/"):
        return

    relative = url.removeprefix("/media/")
    media_root = Path(settings.MEDIA_ROOT).resolve()
    target = (media_root / relative).resolve()

    # Refuse anything that escapes MEDIA_ROOT — the value ultimately traces
    # back to a DB column, so a traversal payload written there must not be
    # able to delete arbitrary files.
    if not target.is_relative_to(media_root):
        logger.warning("Refusing to delete media outside MEDIA_ROOT: %s", url)
        return

    try:
        target.unlink(missing_ok=True)
    except OSError:
        logger.warning("Could not delete superseded media file: %s", target, exc_info=True)
