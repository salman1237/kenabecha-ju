"use client";

import { Dialog } from "@base-ui/react/dialog";
import { RotateCcw, Send, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ListingRow } from "@/components/listings/ListingRow";
import { ShopRow } from "@/components/shops/ShopRow";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";
import type { Listing, Shop } from "@/types/api";

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  listings?: Listing[];
  shops?: Shop[];
  error?: boolean;
}

const bubble = "max-w-[86%] animate-popin rounded-[20px] px-4 pt-[11px] pb-[9px] whitespace-pre-wrap";
const theirs = cn(bubble, "self-start rounded-bl-[6px] bg-surface");
const headButton = "text-on-pad hover:bg-pad2 focus-visible:outline-pollen";

export function AssistantPanel({
  messages,
  streaming,
  full,
  onSend,
  onClear,
  onLeave,
}: {
  messages: AssistantMessage[];
  streaming: boolean;
  /** The talk has reached its limit. */
  full: boolean;
  onSend: (text: string) => void;
  onClear: () => void;
  onLeave: () => void;
}) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const last = messages.at(-1);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages]);

  const send = (text: string) => {
    if (!text.trim() || streaming || full) return;
    onSend(text.trim());
    setDraft("");
  };

  return (
    <>
      <div className="flex items-center gap-3 bg-pad py-3.5 pr-3 pl-5 text-on-pad">
        <span className="grid size-[46px] shrink-0 place-items-center rounded-[15px] bg-pollen text-on-pollen" aria-hidden="true">
          <Sparkles className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <Dialog.Title className="t-h4">{t.assistant.title}</Dialog.Title>
          <Dialog.Description className="text-sm text-on-pad2">{t.assistant.subtitle}</Dialog.Description>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="icon" className={headButton} onClick={onClear} aria-label={t.assistant.clearConversation}>
            <RotateCcw aria-hidden="true" />
          </Button>
        )}
        <Dialog.Close render={<Button variant="ghost" size="icon" />} className={headButton} aria-label={t.common.close}>
          <X className="size-[23px]" aria-hidden="true" />
        </Dialog.Close>
      </div>

      <div
        ref={log}
        role="log"
        tabIndex={0}
        aria-label={t.assistant.conversation}
        // Read out once, when the answer is complete.
        aria-busy={streaming}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-[18px] -outline-offset-3"
      >
        <p className={theirs}>{t.assistant.greeting}</p>
        {messages.map((m) => (
          <div key={m.id} className="contents">
            {m.content && (
              <p
                className={cn(
                  m.role === "user" ? cn(bubble, "self-end rounded-br-[6px] bg-pad2 text-on-pad") : theirs,
                  m.error && "bg-brick-soft text-brick",
                )}
              >
                {m.content}
              </p>
            )}
            {m.listings && (
              <div className="grid gap-2">
                {m.listings.map((listing) => (
                  <ListingRow key={listing.id} listing={listing} onClick={onLeave} className="animate-rise" />
                ))}
                {m.listings.length === 0 && <p className="text-ink2">{t.assistant.noListingsFound}</p>}
              </div>
            )}
            {m.shops && (
              <div className="grid gap-2">
                {m.shops.map((shop) => (
                  <ShopRow key={shop.id} shop={shop} onClick={onLeave} />
                ))}
                {m.shops.length === 0 && <p className="text-ink2">{t.assistant.noShopsFound}</p>}
              </div>
            )}
          </div>
        ))}
        {streaming && last?.content === "" && (
          <span role="status" aria-label={t.assistant.thinking} className={cn(theirs, "inline-flex gap-[5px] py-[18px]")}>
            {[0, 150, 300].map((delay) => (
              <i
                key={delay}
                className="size-[9px] animate-blink rounded-full bg-ink2"
                style={{ animationDelay: `${delay}ms` }}
              />
            ))}
          </span>
        )}
      </div>

      {full ? (
        <p className="p-5 text-center text-ink2">{t.assistant.capReached}</p>
      ) : (
        <>
          <div className="flex shrink-0 gap-2 overflow-x-auto px-3.5 pt-2.5 [scrollbar-width:none]">
            {Object.values(t.assistant.asks).map((ask) => (
              <Chip key={ask} disabled={streaming} onClick={() => send(ask)}>
                {ask}
              </Chip>
            ))}
          </div>
          <form
            className="flex items-center gap-2 px-3.5 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))]"
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-label={t.assistant.fabLabel}
              placeholder={t.assistant.placeholder}
              enterKeyHint="send"
              className="rounded-full pl-5"
            />
            <Button
              type="submit"
              size="icon"
              className="size-[52px] rounded-full"
              disabled={streaming || !draft.trim()}
              aria-label={t.assistant.send}
            >
              <Send className="size-[21px]" aria-hidden="true" />
            </Button>
          </form>
        </>
      )}
    </>
  );
}
