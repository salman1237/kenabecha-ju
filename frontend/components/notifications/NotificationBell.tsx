"use client";

import {
  Bell,
  CheckCheck,
  CircleX,
  Flag,
  Megaphone,
  MessageCircle,
  Newspaper,
  Package,
  RotateCcw,
  Star,
  Store,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Count } from "@/components/ui/count";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { IconTile } from "@/components/ui/icon-tile";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/SmartImage";
import type { Tone } from "@/components/ui/status";
import { useLanguage } from "@/context/LanguageContext";
import { getNotifications, markAllNotificationsRead, markNotificationRead } from "@/lib/api/notifications";
import { cn } from "@/lib/utils";
import { wsClient } from "@/lib/ws/client";
import type { Notification } from "@/types/api";

/** One that a newer server sends, and this page does not know yet, still shows, with a bell. */
const LOOKS: Record<Notification["type"], [LucideIcon, Tone]> = {
  new_message: [MessageCircle, "hot"],
  new_rating: [Star, "warn"],
  restock_available: [Package, "ok"],
  shop_new_post: [Newspaper, "info"],
  shop_collaborator_invite: [Store, "info"],
  shop_collaborator_responded: [Users, "ok"],
  post_rejected: [CircleX, "no"],
  listing_removed: [CircleX, "no"],
  shop_removed: [CircleX, "no"],
  listing_reported: [Flag, "no"],
  shop_reported: [Flag, "no"],
  warning: [TriangleAlert, "no"],
  announcement: [Megaphone, "hot"],
  restored: [RotateCcw, "ok"],
};

const rowClass =
  "grid w-full grid-cols-[2.75rem_minmax(0,1fr)_0.75rem] items-start gap-3.5 px-5 py-3.5 text-left transition-colors hover:bg-page";

export function NotificationBell() {
  const { t, fmt, locale } = useLanguage();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [failed, setFailed] = useState(false);
  const known = useRef(new Set<string>());

  const load = () =>
    getNotifications()
      .then((data) => {
        data.items.forEach((n) => known.current.add(n.id));
        setItems(data.items);
        setUnread(data.unread_count);
        setFailed(false);
      })
      .catch(() => setFailed(true));

  useEffect(() => {
    load();
    return wsClient.on((event) => {
      if (event.type === "back") return void load();
      // After an outage on the server one can arrive late, when the list has it already.
      if (event.type !== "notification" || known.current.has(event.notification.id)) return;
      known.current.add(event.notification.id);
      setItems((before) => [event.notification, ...(before ?? [])].slice(0, 30));
      setUnread((n) => n + 1);
    });
  }, []);

  const read = (n: Notification) => {
    setOpen(false);
    if (n.is_read) return;
    setItems((before) => before?.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)) ?? null);
    setUnread((count) => Math.max(0, count - 1));
    markNotificationRead(n.id).catch(() => {});
  };

  const readAll = () => {
    setItems((before) => before?.map((n) => ({ ...n, is_read: true })) ?? null);
    setUnread(0);
    markAllNotificationsRead().catch(() => {});
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button variant="ghost" size="icon" />}
        className="relative"
        aria-label={unread > 0 ? `${t.nav.notifications}, ${fmt.number(unread)} ${t.nav.unread}` : t.nav.notifications}
      >
        <Bell className="size-[22px]" aria-hidden="true" />
        <Count value={unread} className="absolute top-0.5 right-0 ring-2 ring-surface" />
      </PopoverTrigger>
      <PopoverContent className="md:w-[27.5rem]">
        <div className="sticky top-0 z-1 flex min-h-16 items-center justify-between gap-3 bg-surface py-2 pr-2.5 pl-5">
          <PopoverTitle className="t-h3 pt-0.5">{t.nav.notifications}</PopoverTitle>
          {unread > 0 && (
            <Button variant="ghost" size="sm" onClick={readAll}>
              <CheckCheck aria-hidden="true" />
              {t.nav.markAllRead}
            </Button>
          )}
        </div>
        {items === null ? (
          failed ? (
            <ErrorState onRetry={load} />
          ) : (
            <div className="grid gap-6 px-5 pt-2 pb-6" aria-busy="true" aria-label={t.common.loading}>
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex gap-3.5">
                  <Skeleton className="size-11 rounded-lg" />
                  <div className="grid flex-1 content-center gap-2">
                    <Skeleton className="h-4 w-4/5" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          )
        ) : items.length === 0 ? (
          <EmptyState plain icon={Bell} title={t.nav.noNotifications} description={t.nav.noNotificationsBody} />
        ) : (
          <ul className="pb-2.5">
            {items.map((n) => {
              const [icon, tone] = LOOKS[n.type] ?? [Bell, "info"];
              const title = (locale === "bn" && n.title_bn) || n.title;
              const body = (locale === "bn" && n.body_bn) || n.body;
              const whole = n.type === "warning" || n.type === "announcement";
              const row = (
                <>
                  <IconTile icon={icon} tone={tone} />
                  <span className="min-w-0">
                    <span className={cn("block leading-snug", !n.is_read && "font-semibold")}>{title}</span>
                    {body && <span className={cn("block text-ink2", whole ? "wrap-break-word" : "truncate")}>{body}</span>}
                    {n.image_url && (
                      <span className="relative my-2 block aspect-2/1 overflow-hidden rounded-[13px]">
                        <SmartImage src={n.image_url} alt="" sizes="340px" />
                      </span>
                    )}
                    <span className="block text-sm text-ink2">{fmt.relativeTime(n.created_at)}</span>
                  </span>
                  {!n.is_read && (
                    <span role="img" aria-label={t.nav.unread} className="mt-1.5 size-[11px] rounded-full bg-flower" />
                  )}
                </>
              );
              return (
                <li key={n.id}>
                  {n.link_url ? (
                    <Link href={n.link_url} onClick={() => read(n)} className={rowClass}>
                      {row}
                    </Link>
                  ) : (
                    <button type="button" onClick={() => read(n)} className={rowClass}>
                      {row}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
