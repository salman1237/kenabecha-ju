"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Sparkles } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import type { AssistantMessage } from "@/components/assistant/AssistantPanel";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";
import { usePhone } from "@/hooks/useMediaQuery";
import { AssistantApiError, streamAssistantChat } from "@/lib/api/assistant";
import { isAdmin, isForm } from "@/lib/shell";
import { cn } from "@/lib/utils";

/** Loaded with the first "Ask", so that a page does not wait for it. */
const AssistantPanel = dynamic(() => import("@/components/assistant/AssistantPanel").then((m) => m.AssistantPanel), {
  ssr: false,
});

const STORAGE_KEY = "assistant:chat";
/** Ends one runaway tab. The real limit is on the server. */
const MAX_MESSAGES = 40;
/** What the model gets to see of the talk so far. */
const HISTORY_TURNS = 10;

function stored(): AssistantMessage[] {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

const onScroll = (tell: () => void) => {
  addEventListener("scroll", tell, { passive: true });
  return () => removeEventListener("scroll", tell);
};

export function AssistantWidget() {
  const path = usePathname();
  const phone = usePhone();
  const { t, locale } = useLanguage();
  const [open, setOpen] = useState(false);
  /** On a phone the first screen of the home page is for the rope and the search. The button comes after it. */
  const onFirstScreen = useSyncExternalStore(onScroll, () => scrollY < 240, () => true) && path === "/";
  /** null until the first "Ask" of this visit. */
  const [messages, setMessages] = useState<AssistantMessage[] | null>(null);
  const [streaming, setStreaming] = useState(false);
  const request = useRef<AbortController>(undefined);

  useEffect(() => {
    if (!messages) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Without storage the talk ends with the page.
    }
  }, [messages]);

  const onOpenChange = (next: boolean) => {
    if (next && !messages) setMessages(stored());
    setOpen(next);
  };

  const clear = () => {
    request.current?.abort();
    setMessages([]);
  };

  const send = async (text: string) => {
    const before = messages ?? [];
    const answer = crypto.randomUUID();
    const change = (update: (m: AssistantMessage) => AssistantMessage) =>
      setMessages((all) => (all ?? []).map((m) => (m.id === answer ? update(m) : m)));
    const fail = (content: string) =>
      // What has arrived stays. Only an answer without a word becomes the error.
      change((m) => (m.content ? m : { ...m, content, error: true }));

    setMessages([
      ...before,
      { id: crypto.randomUUID(), role: "user", content: text },
      { id: answer, role: "assistant", content: "" },
    ]);
    setStreaming(true);
    const { signal } = (request.current = new AbortController());
    try {
      const history = before.slice(-HISTORY_TURNS).map(({ role, content }) => ({ role, content }));
      for await (const event of streamAssistantChat({ message: text, history, locale }, signal)) {
        if (event.type === "delta") change((m) => ({ ...m, content: m.content + event.text }));
        else if (event.type === "listings") change((m) => ({ ...m, listings: event.listings }));
        else if (event.type === "shops") change((m) => ({ ...m, shops: event.shops }));
        else if (event.type === "error") fail(t.assistant.errorGeneric);
      }
    } catch (error) {
      const status = error instanceof AssistantApiError ? error.status : 0;
      if (!signal.aborted)
        fail(
          status === 503 ? t.assistant.unavailable : status === 429 ? t.assistant.rateLimited : t.assistant.errorGeneric,
        );
    } finally {
      setStreaming(false);
    }
  };

  // Not where people work, write or fill in a form: it would lie on top of their own buttons.
  if (isAdmin(path) || isForm(path) || path.startsWith("/inbox")) return null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange} modal={phone} disablePointerDismissal>
      <Dialog.Trigger
        aria-label={t.assistant.fabLabel}
        render={<Button variant="ink" size="lg" />}
        className={cn(
          "fixed right-4 bottom-[calc(var(--bar)+1.125rem)] z-30 shadow-float md:right-[max(1.5rem,calc((100vw-84rem)/2+2rem))] md:bottom-6",
          // Stays in the page, so that the focus can come back to it.
          open && "invisible",
          onFirstScreen && "max-md:invisible max-md:opacity-0",
        )}
      >
        <Sparkles className="size-[22px]" aria-hidden="true" />
        {t.assistant.ask}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup className="fixed inset-0 z-50 flex animate-popin flex-col overflow-hidden bg-page text-ink outline-none md:inset-auto md:right-[max(1.5rem,calc((100vw-84rem)/2+2rem))] md:bottom-6 md:h-[min(680px,calc(100dvh-7rem))] md:w-[430px] md:origin-bottom-right md:rounded-[26px] md:shadow-float">
          <AssistantPanel
            messages={messages ?? []}
            streaming={streaming}
            full={(messages?.length ?? 0) >= MAX_MESSAGES}
            onSend={send}
            onClear={clear}
            // On a phone the panel lies over the page that a result leads to.
            onLeave={() => phone && setOpen(false)}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
