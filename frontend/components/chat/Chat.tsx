"use client";

import { ArrowLeft, Check, CheckCheck, EllipsisVertical, MessageCircleOff, Phone } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";

import { BlockButton } from "@/components/BlockButton";
import { AnswerBar, Answerable, Quote } from "@/components/chat/Answering";
import { ChatAbout, MaybeLink } from "@/components/chat/ChatAbout";
import { Composer } from "@/components/chat/Composer";
import { useTyping } from "@/components/chat/useTyping";
import { VoiceNote } from "@/components/chat/VoiceNote";
import { ListingPrice } from "@/components/listings/ListingPrice";
import { Button, ButtonLink, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/SmartImage";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { patchConversation, reloadConversations } from "@/hooks/useConversations";
import { getConversation, getMessages, markConversationRead, sendAttachment, sendMessage, sendVoice } from "@/lib/api/chat";
import { ApiError } from "@/lib/api/client";
import { isOurs, mergeMessages, otherSide, PHOTO_TEXT, shortWords } from "@/lib/chat";
import { cn, mediaUrl, toTelHref } from "@/lib/utils";
import { wsClient } from "@/lib/ws/client";
import type { Conversation, ListingStatus, Message } from "@/types/api";

/** The server sends this many at a time. Fewer means that there are none before them. */
const PAGE = 50;

function Bubble({
  message,
  ours,
  last,
  quote,
  onAnswer,
}: {
  message: Message;
  ours: boolean;
  last: boolean;
  quote?: React.ReactNode;
  onAnswer?: () => void;
}) {
  const { t, fmt } = useLanguage();
  const words = message.audio_url || (message.image_url && message.content === PHOTO_TEXT) ? null : message.content;
  return (
    <>
      <Answerable ours={ours} onAnswer={onAnswer}>
        <div
          id={`message-${message.id}`}
          className={cn(
            "max-w-[84%] animate-popin rounded-[20px] px-4 pt-2.5 pb-2 md:max-w-[min(76%,520px)]",
            ours
              ? "origin-bottom-right rounded-br-[6px] bg-pad2 text-on-pad"
              : "origin-bottom-left rounded-bl-[6px] bg-surface",
          )}
        >
          {quote}
          {message.image_url && (
            <a
              href={mediaUrl(message.image_url)}
              target="_blank"
              rel="noopener noreferrer"
              className={cn("-mx-2 -mt-0.5 block overflow-hidden rounded-[14px]", words ? "mb-1.5" : "mb-0.5")}
            >
              {/* The size of a sent photo is not known, so the picture itself decides the height. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mediaUrl(message.image_url)}
                alt={words ?? t.inbox.sharedPhoto}
                loading="lazy"
                className="max-h-[320px] min-h-24 w-[220px] bg-sunk object-cover"
              />
            </a>
          )}
          {message.audio_url && <VoiceNote src={message.audio_url} seconds={message.audio_seconds ?? 1} ours={ours} />}
          {words && <p className="break-words whitespace-pre-wrap">{words}</p>}
        </div>
      </Answerable>
      {last && (
        <p
          className={cn(
            "flex items-center gap-[5px] px-1.5 pb-2 text-sm text-ink2",
            ours ? "self-end" : "self-start",
          )}
        >
          <time dateTime={message.created_at}>{fmt.time(message.created_at)}</time>
          {ours &&
            (message.read_at ? (
              <>
                <CheckCheck className="size-[17px] text-leaf" aria-hidden="true" />
                {t.inbox.seen}
              </>
            ) : (
              <>
                <Check className="size-[17px]" aria-hidden="true" />
                {t.inbox.sent}
              </>
            ))}
        </p>
      )}
    </>
  );
}

/** One conversation, live. */
export function Chat({ id }: { id: string }) {
  const { t, fmt } = useLanguage();
  const { user } = useAuth();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [failed, setFailed] = useState<"gone" | "error" | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [answered, setAnswered] = useState<Message | null>(null);
  const { theirs, heard, typing, stopped } = useTyping(id);

  const seen = useCallback(() => {
    if (document.visibilityState !== "visible") return;
    patchConversation(id, { unread_count: 0 });
    markConversationRead(id).then(reloadConversations, () => {});
  }, [id]);

  const load = useCallback(
    () =>
      Promise.all([getConversation(id), getMessages(id)])
        .then(([found, latest]) => {
          setConversation(found);
          setMessages((before) => mergeMessages(before, latest));
          setFailed(null);
          seen();
          return latest.length;
        })
        .catch((err) => {
          setFailed(err instanceof ApiError && [403, 404, 422].includes(err.status) ? "gone" : "error");
          return 0;
        }),
    [id, seen],
  );

  const signedIn = !!user;
  useEffect(() => {
    if (!signedIn) return;
    load().then((count) => setMore(count === PAGE));
    // A phone that slept has missed what came in the meantime.
    const wake = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", wake);
    return () => document.removeEventListener("visibilitychange", wake);
  }, [signedIn, load]);

  useEffect(
    () =>
      wsClient.on((event) => {
        if (event.type === "back") return void load();
        if (event.type === "notification" || event.conversation_id !== id) return;
        if (event.type === "message") {
          setMessages((before) => mergeMessages(before, [event.message]));
          heard(false);
          seen();
        } else if (event.type === "typing") heard(event.is_typing);
        else {
          const ids = new Set(event.message_ids);
          const now = new Date().toISOString();
          setMessages((before) => before.map((m) => (ids.has(m.id) ? { ...m, read_at: now } : m)));
        }
      }),
    [id, heard, load, seen],
  );

  const earlier = async () => {
    setBusy(true);
    try {
      const older = await getMessages(id, messages[0].created_at);
      setMessages((before) => mergeMessages(older, before));
      setMore(older.length === PAGE);
    } catch {
      // The button stays, to try once more.
    } finally {
      setBusy(false);
    }
  };

  /** Goes to a message that was quoted. It may be far up, so what lies between is loaded first. */
  const goTo = async (wanted: string) => {
    let all = messages;
    let left = more;
    try {
      while (left && !all.some((m) => m.id === wanted)) {
        const older = await getMessages(id, all[0].created_at);
        all = mergeMessages(older, all);
        left = older.length === PAGE;
      }
    } catch {
      return;
    }
    if (all !== messages)
      flushSync(() => {
        setMessages((now) => mergeMessages(all, now));
        setMore(left);
      });
    const bubble = document.getElementById(`message-${wanted}`);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    bubble?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    bubble?.animate([{ outline: "4px solid var(--pollen)", outlineOffset: "2px" }, { outline: "4px solid transparent", outlineOffset: "2px" }], { duration: 1800, easing: "ease-in" });
  };

  const add = (message: Message) => {
    setAnswered(null);
    setMessages((before) => mergeMessages(before, [message]));
    reloadConversations();
  };

  const frame = "flex min-w-0 flex-1 flex-col bg-page max-md:h-full";
  if (failed && !conversation)
    return (
      <div className={cn(frame, "items-center justify-center p-4")}>
        {failed === "gone" ? (
          <EmptyState
            plain
            icon={MessageCircleOff}
            title={t.inbox.notFound}
            description={t.inbox.notFoundBody}
            action={<ButtonLink href="/inbox">{t.inbox.back}</ButtonLink>}
          />
        ) : (
          <ErrorState description={t.errors.network} onRetry={load} />
        )}
      </div>
    );
  if (!conversation || !user)
    return (
      <div className={frame} aria-busy="true" aria-label={t.common.loading}>
        <div className="flex min-h-[74px] items-center gap-3 border-b border-line bg-surface px-5">
          <Skeleton className="size-12 rounded-full" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="flex flex-1 flex-col justify-end gap-2.5 p-5">
          <Skeleton className="h-11 w-3/5 rounded-[20px]" />
          <Skeleton className="h-11 w-2/5 self-end rounded-[20px]" />
          <Skeleton className="h-11 w-1/2 rounded-[20px]" />
        </div>
      </div>
    );

  const { listing, shop, is_seller, counterparty } = conversation;
  const other = otherSide(conversation, t);
  const about = !is_seller
    ? t.inbox.youAsked
    : shop
      ? t.inbox.shopSells.replace("{name}", shop.shop_name)
      : t.inbox.youSell;
  const nameOf = (message: Pick<Message, "sender_id">) => (isOurs(message, conversation, user.id) ? null : other.name);
  const writable = !other.gone && !conversation.blocked;
  const onStatus = (status: ListingStatus) => setConversation({ ...conversation, listing: { ...listing, status } });

  return (
    <>
      <section aria-label={other.name} className={frame}>
        <header className="flex min-h-[74px] items-center gap-2 border-b border-line bg-surface py-2 pr-3 pl-1.5 md:gap-[13px] md:px-5 md:py-3">
          <ButtonLink
            variant="ghost"
            size="icon"
            href="/inbox"
            aria-label={t.inbox.back}
            className="md:hidden"
          >
            <ArrowLeft className="size-[23px]" aria-hidden="true" />
          </ButtonLink>
          <MaybeLink
            href={other.gone ? null : other.href}
            className="group/head flex min-h-11 min-w-0 flex-1 items-center gap-[13px] rounded-xl"
          >
            <UserAvatar name={other.name} avatarUrl={other.picture} shop={other.shop} className="size-12" />
            <span className="min-w-0">
              <h2 className="t-h4 truncate group-[:any-link]/head:group-hover/head:underline">{other.name}</h2>
              {!other.gone && (
                <span className={cn("block truncate text-sm", theirs ? "text-leaf" : "text-ink2")}>
                  {theirs ? t.inbox.typing : other.shop ? t.inbox.seeShop : t.inbox.seeProfile}
                </span>
              )}
            </span>
          </MaybeLink>
          {counterparty.phone && (
            <a
              href={toTelHref(counterparty.phone)}
              aria-label={t.listing.call}
              title={t.listing.call}
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <Phone className="size-[21px]" aria-hidden="true" />
            </a>
          )}
          <Sheet open={aboutOpen} onOpenChange={setAboutOpen}>
            <SheetTrigger
              aria-label={t.inbox.about}
              className="xl:hidden"
              render={<Button variant="ghost" size="icon" />}
            >
              <EllipsisVertical className="size-[21px]" aria-hidden="true" />
            </SheetTrigger>
            <SheetContent>
              <SheetTitle className="t-h3 flex min-h-[74px] items-center pr-16 pl-5">{t.inbox.about}</SheetTitle>
              <div className="px-5 pb-8">
                <ChatAbout conversation={conversation} onStatus={onStatus} onBlock={load} />
              </div>
            </SheetContent>
          </Sheet>
        </header>

        <Link
          href={`/listings/${listing.id}`}
          className="mx-3 mt-2.5 flex items-center gap-3.5 rounded-[18px] bg-surface p-2.5 pr-4 transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--ctl)] md:mx-5 md:mt-3.5"
        >
          <span className="size-[60px] shrink-0 overflow-hidden rounded-[12px]">
            <SmartImage src={listing.image_url} alt="" sizes="60px" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{listing.title}</span>
            <span className="block truncate text-sm text-ink2">
              {listing.status === "active" ? about : t.statuses[listing.status]}
            </span>
          </span>
          <ListingPrice listing={listing} size="xs" />
        </Link>

        {/* Upside down, so that the newest message stays in view when one is added at either end. */}
        <div
          role="log"
          aria-label={t.inbox.messages}
          tabIndex={0}
          className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-3 pt-3.5 pb-2 -outline-offset-4 md:px-5 md:pt-[18px]"
        >
          <div className="mb-auto flex w-full flex-col gap-1.5">
            {more && (
              <Button variant="ghost" size="sm" className="self-center" loading={busy} onClick={earlier}>
                {t.inbox.earlier}
              </Button>
            )}
            {messages.length === 0 && <p className="self-center py-8 text-center text-ink2">{t.inbox.sayHello}</p>}
            {messages.map((message, i) => {
              const ours = isOurs(message, conversation, user.id);
              const next = messages[i + 1];
              const day = fmt.day(message.created_at);
              const newDay = i === 0 || fmt.day(messages[i - 1].created_at) !== day;
              const last = !next || isOurs(next, conversation, user.id) !== ours || fmt.day(next.created_at) !== day;
              return (
                <div key={message.id} className="contents">
                  {newDay && <p className="self-center py-2 text-sm text-ink2">{day}</p>}
                  <Bubble
                    message={message}
                    ours={ours}
                    last={last}
                    onAnswer={writable ? () => setAnswered(message) : undefined}
                    quote={
                      message.reply_to && (
                        <Quote
                          name={nameOf(message.reply_to) ?? t.inbox.yourself}
                          words={shortWords(message.reply_to.content, t) ?? ""}
                          ours={ours}
                          onOpen={() => goTo(message.reply_to!.id)}
                        />
                      )
                    }
                  />
                </div>
              );
            })}
            {theirs && (
              <span
                role="status"
                aria-label={t.inbox.typing}
                className="inline-flex animate-popin gap-[5px] self-start rounded-[20px] rounded-bl-[6px] bg-surface px-[18px] py-4"
              >
                {["", "[animation-delay:0.15s]", "[animation-delay:0.3s]"].map((delay) => (
                  <i key={delay} className={cn("size-[9px] animate-blink rounded-full bg-ink2", delay)} />
                ))}
              </span>
            )}
          </div>
        </div>

        {other.gone ? (
          <p className="border-t border-line bg-surface px-5 py-4 text-center text-ink2">{t.inbox.personGone}</p>
        ) : conversation.blocked ? (
          <div className="flex flex-wrap items-center justify-center gap-x-3 border-t border-line bg-surface px-5 py-3 text-center">
            <p className="py-1 text-ink2">{t.block.closed}</p>
            <BlockButton onlyUndo id={counterparty.id} name={other.name} onChange={load} />
          </div>
        ) : (
          <Composer
            quick={Object.values(is_seller ? t.inbox.quickSeller : t.inbox.quickBuyer)}
            answering={answered?.id}
            onStopAnswering={() => setAnswered(null)}
            above={
              answered && (
                <AnswerBar name={nameOf(answered)} words={shortWords(answered.content, t) ?? ""} onCancel={() => setAnswered(null)} />
              )
            }
            onSend={async (text) => add(await sendMessage(id, text, answered?.id))}
            onPhoto={async (file, text) => add(await sendAttachment(id, file, text, answered?.id))}
            onVoice={async (recording, seconds) => add(await sendVoice(id, recording, seconds, answered?.id))}
            onTyping={typing}
            onStopped={stopped}
          />
        )}
      </section>
      <aside
        aria-label={t.inbox.about}
        className="w-[312px] shrink-0 overflow-y-auto border-l border-line bg-surface px-[22px] py-6 max-xl:hidden"
      >
        <ChatAbout conversation={conversation} onStatus={onStatus} onBlock={load} />
      </aside>
    </>
  );
}
