"use client";

import { Info, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import { useLanguage } from "@/context/LanguageContext";
import { useNavigation } from "@/context/NavigationContext";
import { isOpenChat } from "@/lib/shell";
import { cn } from "@/lib/utils";
import type { AnnouncementVariant } from "@/types/api";

/** Remembers which announcement was closed, by its version: closing one must not silence the next. */
const DISMISSED_KEY = "announcement-dismissed";

/** localStorage as an external store. On the server nothing was closed yet, so the message is in the HTML. */
const listeners = new Set<() => void>();
/** For this visit, also where the browser keeps nothing, as in some private windows. */
let closedHere: string | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Closing it in one tab closes it in the others.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readDismissed(): string | null {
  if (closedHere) return closedHere;
  try {
    return window.localStorage.getItem(DISMISSED_KEY);
  } catch {
    // A repeated message beats a missed one.
    return null;
  }
}

function serverDismissed(): string | null {
  return null;
}

const LOOKS: Record<AnnouncementVariant, [string, LucideIcon]> = {
  info: ["bg-sky-soft text-sky", Info],
  warning: ["bg-pollen-soft text-star", TriangleAlert],
  critical: ["bg-brick-soft text-brick", TriangleAlert],
};

export function AnnouncementBanner() {
  const { locale, t } = useLanguage();
  const { announcement } = useNavigation();
  const path = usePathname();
  const dismissed = useSyncExternalStore(subscribe, readDismissed, serverDismissed);

  if (!announcement) return null;
  if (dismissed === String(announcement.version)) return null;

  const message = announcement.message?.[locale] ?? announcement.message?.en;
  if (typeof message !== "string" || !message.trim()) return null;

  const [look, Icon] = LOOKS[announcement.variant ?? "info"] ?? LOOKS.info;

  const dismiss = () => {
    closedHere = String(announcement.version);
    try {
      window.localStorage.setItem(DISMISSED_KEY, closedHere);
    } catch {}
    listeners.forEach((listener) => listener());
  };

  return (
    // Polite: this is context, not something to interrupt a reader for.
    <div role="status" className={cn(look, isOpenChat(path) && "max-md:hidden")}>
      <div className="wrap flex min-h-14 items-center gap-3 py-1.5">
        <Icon className="size-[22px] shrink-0" aria-hidden="true" />
        <p className="flex-1 pt-0.5 text-pretty text-ink">{message}</p>
        {announcement.dismissible && (
          <button
            type="button"
            onClick={dismiss}
            aria-label={t.nav.dismissAnnouncement}
            className="grid size-11 shrink-0 place-items-center rounded-md text-ink transition-colors hover:bg-ink/10"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
