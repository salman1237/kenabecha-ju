"use client";

import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";

import { LoginNeeded } from "@/components/auth/LoginNeeded";
import { AccountRailSlim } from "@/components/layout/AccountMenu";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Count } from "@/components/ui/count";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { reloadConversations, useConversations } from "@/hooks/useConversations";
import { otherSide, PHOTO_TEXT } from "@/lib/chat";
import { isOpenChat } from "@/lib/shell";
import { cn } from "@/lib/utils";
import type { Conversation } from "@/types/api";

const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

function Row({ conversation: c, current }: { conversation: Conversation; current: boolean }) {
  const { t, fmt } = useLanguage();
  const other = otherSide(c, t);
  const unread = current ? 0 : c.unread_count;
  const preview = c.last_message_preview === PHOTO_TEXT ? t.inbox.sharedPhoto : c.last_message_preview;
  return (
    <Link
      href={`/inbox/${c.id}`}
      aria-current={current ? "page" : undefined}
      className="grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-x-[13px] gap-y-0.5 rounded-xl p-3 transition-colors hover:bg-page aria-[current=page]:bg-sunk"
    >
      <UserAvatar
        name={other.name}
        avatarUrl={other.picture}
        shop={other.shop}
        className="row-span-3 size-[52px] self-start"
      />
      <span className="truncate font-semibold">{other.name}</span>
      <span className="text-sm text-ink2">
        {c.last_message_at && (isToday(c.last_message_at) ? fmt.time(c.last_message_at) : fmt.day(c.last_message_at))}
      </span>
      <span className="col-start-2 truncate text-sm text-ink2">
        {c.listing.title}
        {c.is_seller && c.shop && ` · ${c.shop.shop_name}`}
      </span>
      {unread > 0 && (
        <>
          <Count value={unread} className="justify-self-end" />
          <span className="sr-only">
            {fmt.number(unread)} {t.nav.unread}
          </span>
        </>
      )}
      <span className={cn("col-span-2 col-start-2 row-start-3 truncate", unread > 0 && "font-semibold")}>
        {preview && (c.last_message_is_mine ? t.inbox.you.replace("{text}", preview) : preview)}
      </span>
    </Link>
  );
}

/** All conversations, for one shop or for the person, newest first. */
function ConversationList({ openId }: { openId?: string }) {
  const { t } = useLanguage();
  const { items, failed } = useConversations();
  const [filter, setFilter] = useState("all");

  const shops = useMemo(() => {
    const byId = new Map<string, string>();
    for (const c of items ?? []) if (c.is_seller && c.shop) byId.set(c.shop.id, c.shop.shop_name);
    return [...byId];
  }, [items]);
  const shown = (items ?? []).filter((c) =>
    filter === "all" ? true : filter === "personal" ? !(c.is_seller && c.shop) : c.is_seller && c.shop?.id === filter,
  );

  return (
    <section
      aria-label={t.inbox.conversations}
      className={cn(
        "flex min-w-0 flex-col bg-surface max-md:min-h-[calc(100dvh-67px-var(--bar,0px))] md:w-[320px] md:shrink-0 md:border-r md:border-line lg:w-[360px]",
        openId && "max-md:hidden",
      )}
    >
      <div className="px-5 pt-[22px] pb-3">
        <h1 className="t-h2">{t.inbox.title}</h1>
        {shops.length > 0 && (
          <div role="group" aria-label={t.inbox.show} className="mt-3.5 flex flex-wrap gap-2">
            {[["all", t.inbox.all], ["personal", t.inbox.personal], ...shops].map(([id, name]) => (
              <Chip key={id} pressed={filter === id} onClick={() => setFilter(id)} className="max-w-full">
                <span className="truncate">{name}</span>
              </Chip>
            ))}
          </div>
        )}
      </div>
      <div className="flex-1 px-2.5 pt-1 pb-3.5 md:overflow-y-auto">
        {items === null ? (
          failed ? (
            <ErrorState onRetry={reloadConversations} />
          ) : (
            <div className="grid gap-7 p-3" aria-busy="true" aria-label={t.common.loading}>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex gap-[13px]">
                  <Skeleton className="size-[52px] shrink-0 rounded-full" />
                  <div className="grid flex-1 content-center gap-2.5">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-4 w-4/5" />
                  </div>
                </div>
              ))}
            </div>
          )
        ) : shown.length > 0 ? (
          <ul>
            {shown.map((c) => (
              <li key={c.id}>
                <Row conversation={c} current={c.id === openId} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            plain
            icon={MessageCircle}
            title={items.length ? t.inbox.noneHere : t.inbox.noConversations}
            description={items.length ? undefined : t.inbox.noConversationsBody}
            action={!items.length && <ButtonLink href="/listings">{t.hero.browseAll}</ButtonLink>}
          />
        )}
      </div>
    </section>
  );
}

/** The menu, the conversations and the open chat side by side. On a phone one of the two at a time. */
export function InboxFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { user, isLoading } = useAuth();
  if (!user && !isLoading) return <LoginNeeded next={path} />;
  const openId = isOpenChat(path) ? path.split("/")[2] : undefined;
  return (
    <div className={cn("bg-surface md:flex md:h-[calc(100dvh-79px)] md:min-h-[560px]", openId && "max-md:h-dvh")}>
      <AccountRailSlim />
      <ConversationList openId={openId} />
      {children}
    </div>
  );
}

/** Beside the list, until a conversation is chosen. A phone shows only the list then. */
export function NoChatOpen() {
  const { t } = useLanguage();
  return (
    <div className="grid flex-1 place-items-center bg-page max-md:hidden">
      <EmptyState plain icon={MessageCircle} title={t.inbox.selectConversation} description={t.inbox.selectBody} />
    </div>
  );
}
