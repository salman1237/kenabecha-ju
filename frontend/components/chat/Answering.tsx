"use client";

import { Reply, X } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/** How far a finger pulls a message until letting go answers it, and how far it moves at most. */
const ENOUGH = 56;
const MOST = 76;

/** Around one message: a finger pulls it to the right to answer it. With a mouse or a keyboard there is a button. */
export function Answerable({ ours, onAnswer, children }: { ours: boolean; onAnswer?: () => void; children: React.ReactNode }) {
  const { t } = useLanguage();
  const row = useRef<HTMLDivElement>(null);
  const sign = useRef<HTMLSpanElement>(null);
  const pull = useRef<{ x: number; y: number; by: number; on: boolean } | null>(null);
  const pulled = useRef(false);

  const show = (by: number) => {
    if (!row.current || !sign.current) return;
    const free = by === 0;
    row.current.style.transform = free ? "" : `translateX(${by}px)`;
    row.current.style.transition = free ? "transform 180ms var(--ease-glide)" : "none";
    sign.current.style.opacity = String(Math.min(1, by / ENOUGH));
    sign.current.style.scale = String(0.6 + 0.4 * Math.min(1, by / ENOUGH));
  };
  const end = (answer: boolean) => {
    const by = pull.current?.by ?? 0;
    pull.current = null;
    show(0);
    if (answer && by >= ENOUGH) onAnswer?.();
  };

  if (!onAnswer) return <div className={cn("flex w-full", ours && "justify-end")}>{children}</div>;
  return (
    // Up and down still scrolls. Sideways belongs to us.
    <div
      className="group/message relative w-full touch-pan-y"
      onPointerDown={(e) => {
        pulled.current = false;
        if (e.pointerType !== "mouse" && e.isPrimary && !(e.target as Element).closest("input")) pull.current = { x: e.clientX, y: e.clientY, by: 0, on: false };
      }}
      onPointerMove={(e) => {
        const p = pull.current;
        if (!p || !e.isPrimary) return;
        const dx = e.clientX - p.x;
        if (!p.on) {
          if (Math.abs(e.clientY - p.y) > 10) return void (pull.current = null);
          if (dx < 10) return;
          p.on = pulled.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        const by = Math.max(0, Math.min(MOST, dx - 10));
        if (p.by < ENOUGH && by >= ENOUGH) navigator.vibrate?.(12);
        p.by = by;
        show(by);
      }}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
      // A pull that ends on a photo or a quote is no press on it.
      onClickCapture={(e) => {
        if (pulled.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <span ref={sign} aria-hidden="true" className="absolute top-1/2 left-1 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-sunk opacity-0">
        <Reply className="size-[19px]" />
      </span>
      <div ref={row} className={cn("flex w-full items-center gap-1", ours && "flex-row-reverse")}>
        {children}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t.inbox.reply}
          title={t.inbox.reply}
          onClick={onAnswer}
          // On a phone nobody sees it, so nobody should hit it by accident. A screen reader still can.
          className="opacity-0 transition-opacity group-hover/message:opacity-100 focus-visible:opacity-100 pointer-coarse:not-focus:pointer-events-none"
        >
          <Reply className="size-[19px]" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

/** The message that is answered, small, above the answer. A press leads to it. */
export function Quote({ name, words, ours, onOpen }: { name: string; words: string; ours: boolean; onOpen: () => void }) {
  const { t } = useLanguage();
  return (
    <button
      type="button"
      onClick={onOpen}
      title={t.inbox.quoteOpen}
      className={cn(
        "-mx-2 -mt-0.5 mb-1.5 block w-[calc(100%+16px)] min-w-[150px] rounded-[13px] border-l-4 px-2.5 pt-2 pb-1.5 text-left text-sm leading-[1.35]",
        ours ? "border-pollen bg-black/25 text-on-pad" : "border-flower bg-sunk text-ink",
      )}
    >
      <span className="block truncate font-semibold">{name}</span>
      <span className="line-clamp-2 break-words">{words}</span>
    </button>
  );
}

/** Above the line to write in: what the next message answers. */
export function AnswerBar({ name, words, onCancel }: { name: string | null; words: string; onCancel: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="mx-3 mt-2 flex items-center gap-2 rounded-[16px] border-l-4 border-flower bg-surface py-1.5 pr-1.5 pl-3.5 md:mx-5">
      <Reply className="size-5 shrink-0 text-flower-ink" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm leading-[1.4]" role="status">
        <span className="block truncate font-semibold">{name ? t.inbox.replyTo.replace("{name}", name) : t.inbox.replyToSelf}</span>
        <span className="block truncate text-ink2">{words}</span>
      </p>
      <Button type="button" variant="ghost" size="icon-sm" aria-label={t.inbox.replyCancel} title={t.inbox.replyCancel} onClick={onCancel}>
        <X className="size-5" aria-hidden="true" />
      </Button>
    </div>
  );
}
