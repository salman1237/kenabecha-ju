import uuid
from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, Form, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.dependencies import get_current_user, get_free_user
from app.core.rate_limit import LIMIT_MESSAGES, LIMIT_UPLOADS
from app.db.session import get_db
from app.models.conversation import Conversation, Message
from app.models.notification import NotificationType
from app.models.user import User
from app.schemas.chat import ConversationListingOut, ConversationOut, MessageOut, SendMessageRequest
from app.services import (
    block_service,
    chat_service,
    listing_service,
    media_service,
    notification_service,
    shop_service,
)
from app.websocket.manager import manager

settings = get_settings()

router = APIRouter(tags=["chat"])


async def _to_conversation_out(
    db: AsyncSession, conversation: Conversation, user: User, last_message: Message | None, unread_count: int
) -> ConversationOut:
    # A collaborator reading their shop's conversation is on the seller
    # side too, even though they aren't the one literal user stamped as
    # Conversation.seller_id -- otherwise they'd see themselves mislabeled
    # as the buyer, looking at their own shop's reply as a stranger's.
    is_seller = user.id == conversation.seller_id or (
        conversation.shop_id is not None and await shop_service.has_shop_access(db, conversation.shop_id, user.id)
    )
    counterparty = conversation.buyer if is_seller else conversation.seller
    listing = conversation.listing
    return ConversationOut(
        id=conversation.id,
        listing=ConversationListingOut(
            id=listing.id,
            title=listing.title,
            price=listing.price,
            price_type=listing.price_type,
            unit=listing.unit,
            status=listing.status,
            image_url=listing.images[0].image_url if listing.images else None,
        ),
        shop=conversation.shop,
        counterparty=counterparty,
        is_seller=is_seller,
        last_message_preview=last_message.content[:140] if last_message else None,
        last_message_is_mine=(last_message.sender_id == conversation.buyer_id) != is_seller if last_message else None,
        last_message_at=conversation.last_message_at,
        unread_count=unread_count,
        created_at=conversation.created_at,
    )


@router.post(
    "/listings/{listing_id}/contact", response_model=ConversationOut, status_code=status.HTTP_201_CREATED
)
async def contact_seller(
    listing_id: uuid.UUID, user: User = Depends(get_free_user), db: AsyncSession = Depends(get_db)
) -> ConversationOut:
    listing = await listing_service.get_listing(db, listing_id)
    conversation = await chat_service.get_or_create_conversation(db, listing, user)
    out = await _to_conversation_out(db, conversation, user, last_message=None, unread_count=0)
    return out.model_copy(update={"blocked": await block_service.closes_chat(db, conversation)})


@router.get("/conversations", response_model=list[ConversationOut])
async def list_conversations(
    shop_id: uuid.UUID | None = None,
    personal_only: bool = False,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ConversationOut]:
    rows = await chat_service.list_conversations(db, user, shop_id, personal_only)
    return [
        await _to_conversation_out(db, row["conversation"], user, row["last_message"], row["unread_count"])
        for row in rows
    ]


@router.get("/conversations/{conversation_id}", response_model=ConversationOut)
async def get_conversation(
    conversation_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> ConversationOut:
    conversation = await chat_service.get_conversation_for_user(db, conversation_id, user)
    last_message = await chat_service.get_last_message(db, conversation)
    unread = await chat_service.count_unread(db, conversation, user)
    out = await _to_conversation_out(db, conversation, user, last_message, unread)
    return out.model_copy(update={"blocked": await block_service.closes_chat(db, conversation)})


@router.get("/conversations/{conversation_id}/messages", response_model=list[MessageOut])
async def get_messages(
    conversation_id: uuid.UUID,
    before: datetime | None = Query(default=None),
    limit: int = Query(default=50, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[Message]:
    conversation = await chat_service.get_conversation_for_user(db, conversation_id, user)
    return await chat_service.list_messages(db, conversation, before, limit)


def _sender_display_name(conversation: Conversation, sender_id: uuid.UUID) -> str:
    if sender_id == conversation.buyer_id:
        return conversation.buyer.full_name
    if conversation.shop is not None:
        return conversation.shop.shop_name
    return conversation.seller.full_name


async def _deliver_message(
    db: AsyncSession,
    background_tasks: BackgroundTasks,
    conversation: Conversation,
    message: Message,
    *,
    title: str,
    body: str,
    email_subject: str,
    email_body: str,
) -> None:
    """Push + notify whoever a message is addressed to. A buyer's message to
    a shop listing is addressed to the whole team (owner + every accepted
    collaborator), not just whichever one person happens to be stamped as
    Conversation.seller_id -- otherwise only that one person would ever
    hear about it, which was the bug being fixed here."""
    if conversation.shop_id is not None and message.receiver_id == conversation.seller_id:
        recipients = await shop_service.team_member_ids(db, conversation.shop_id)
    else:
        recipients = [message.receiver_id]

    payload = {
        "type": "message",
        "conversation_id": str(conversation.id),
        "message": MessageOut.model_validate(message).model_dump(mode="json"),
    }
    for recipient_id in recipients:
        await manager.send_to_user(recipient_id, payload)
        await notification_service.notify(
            db,
            background_tasks,
            recipient_id,
            NotificationType.new_message,
            title=title,
            body=body,
            link_url=f"/inbox/{conversation.id}",
            email_subject=email_subject,
            email_body=email_body,
            email_if_offline_only=True,
            related_conversation_id=conversation.id,
        )


@router.post(
    "/conversations/{conversation_id}/messages",
    response_model=MessageOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[LIMIT_MESSAGES],
)
async def post_message(
    conversation_id: uuid.UUID,
    payload: SendMessageRequest,
    background_tasks: BackgroundTasks,
    user: User = Depends(get_free_user),
    db: AsyncSession = Depends(get_db),
) -> Message:
    conversation = await chat_service.get_conversation_for_user(db, conversation_id, user)
    message = await chat_service.send_message(db, conversation, user, payload.content, reply_to_id=payload.reply_to_id)

    sender_name = _sender_display_name(conversation, user.id)
    await _deliver_message(
        db,
        background_tasks,
        conversation,
        message,
        title=f"New message from {sender_name}",
        body=message.content[:200],
        email_subject=f"New message from {sender_name} on KenaBecha JU",
        email_body=(
            f"{sender_name} sent you a message about \"{conversation.listing.title}\":\n\n"
            f"{message.content}\n\n"
            f"Reply at: {settings.FRONTEND_URL}/inbox/{conversation.id}"
        ),
    )

    return message


@router.post("/conversations/{conversation_id}/read", status_code=status.HTTP_204_NO_CONTENT)
async def mark_conversation_read(
    conversation_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> None:
    conversation = await chat_service.get_conversation_for_user(db, conversation_id, user)
    marked = await chat_service.mark_read(db, conversation, user)

    # Tell the sender their messages were read so their ticks update live.
    # Skipped when nothing changed — this endpoint is called on every thread
    # open, and most of those have nothing unread.
    if marked:
        sender_id = (
            conversation.seller_id if user.id == conversation.buyer_id else conversation.buyer_id
        )
        await manager.send_to_user(
            sender_id,
            {
                "type": "read",
                "conversation_id": str(conversation.id),
                "message_ids": [str(m) for m in marked],
            },
        )


@router.post(
    "/conversations/{conversation_id}/attachments",
    response_model=MessageOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[LIMIT_MESSAGES, LIMIT_UPLOADS],
)
async def send_attachment(
    conversation_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    file: UploadFile,
    caption: str = Form(default=""),
    reply_to_id: uuid.UUID | None = Form(default=None),
    user: User = Depends(get_free_user),
    db: AsyncSession = Depends(get_db),
) -> Message:
    conversation = await chat_service.get_conversation_for_user(db, conversation_id, user)
    if await block_service.closes_chat(db, conversation):
        # Before the photo is stored, not only before the message is.
        raise block_service.refusal()
    await chat_service.check_reply(db, conversation, reply_to_id)
    image_url = await media_service.save_image(file, "chat")

    # content stays non-empty so previews/notifications/emails that read it
    # don't have to special-case image-only messages.
    message = await chat_service.send_message(
        db, conversation, user, caption.strip() or "📷 Photo", image_url, reply_to_id=reply_to_id
    )

    sender_name = _sender_display_name(conversation, user.id)
    await _deliver_message(
        db,
        background_tasks,
        conversation,
        message,
        title=f"New photo from {sender_name}",
        body=message.content[:200],
        email_subject=f"New message from {sender_name} on KenaBecha JU",
        email_body=(
            f'{sender_name} sent you a photo about "{conversation.listing.title}".\n\n'
            f"View it at: {settings.FRONTEND_URL}/inbox/{conversation.id}"
        ),
    )

    return message


@router.post(
    "/conversations/{conversation_id}/voice",
    response_model=MessageOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[LIMIT_MESSAGES, LIMIT_UPLOADS],
)
async def send_voice(
    conversation_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    file: UploadFile,
    seconds: int = Form(ge=1, le=media_service.MAX_VOICE_SECONDS),
    reply_to_id: uuid.UUID | None = Form(default=None),
    user: User = Depends(get_free_user),
    db: AsyncSession = Depends(get_db),
) -> Message:
    conversation = await chat_service.get_conversation_for_user(db, conversation_id, user)
    if await block_service.closes_chat(db, conversation):
        raise block_service.refusal()
    await chat_service.check_reply(db, conversation, reply_to_id)
    audio_url = await media_service.save_voice(file, "chat")

    # As with photos: an older phone app shows these words instead of a player.
    message = await chat_service.send_message(
        db,
        conversation,
        user,
        "🎤 Voice message",
        audio_url=audio_url,
        audio_seconds=seconds,
        reply_to_id=reply_to_id,
    )

    sender_name = _sender_display_name(conversation, user.id)
    await _deliver_message(
        db,
        background_tasks,
        conversation,
        message,
        title=f"New message from {sender_name}",
        body=message.content,
        email_subject=f"New message from {sender_name} on KenaBecha JU",
        email_body=(
            f'{sender_name} sent you a voice message about "{conversation.listing.title}".\n\n'
            f"Listen at: {settings.FRONTEND_URL}/inbox/{conversation.id}"
        ),
    )

    return message
