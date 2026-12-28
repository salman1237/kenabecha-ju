"use client";

import {
  Bookmark,
  LayoutDashboard,
  MessageCircle,
  Newspaper,
  Settings,
  Store,
  Tag,
  User,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { LoginNeeded } from "@/components/auth/LoginNeeded";
import { ChipLink } from "@/components/ui/chip";
import { Count } from "@/components/ui/count";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useUnreadMessageCount } from "@/hooks/useConversations";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon; current: boolean; unread?: number };

/** Everything that belongs to the person who is logged in. The first group has no title. */
function useItems(): { title?: string; items: Item[] }[] {
  const { t } = useLanguage();
  const { user } = useAuth();
  const path = usePathname();
  const unread = useUnreadMessageCount();
  const item = (href: string, label: string, icon: LucideIcon, below = false): Item => ({
    href,
    label,
    icon,
    current: path === href || (below && path.startsWith(`${href}/`)),
  });
  return [
    {
      items: [
        item("/dashboard", t.nav.overview, LayoutDashboard),
        { ...item("/inbox", t.nav.inbox, MessageCircle, true), unread },
      ],
    },
    {
      title: t.nav.selling,
      items: [
        item("/dashboard/listings", t.nav.myListings, Tag),
        { ...item("/shops/dashboard", t.nav.myShops, Store), current: /^\/shops\/(dashboard(\/(?!posts$)[^/]+)?|invites)$/.test(path) },
        item("/shops/dashboard/posts", t.nav.shopPosts, Newspaper),
      ],
    },
    { title: t.nav.buying, items: [item("/dashboard/saved", t.nav.saved, Bookmark)] },
    {
      title: t.nav.account,
      items: [
        item(`/profile/${user?.id}`, t.nav.viewProfile, User),
        item("/dashboard/settings", t.nav.settings, Settings),
      ],
    },
  ];
}

const useUnreadLabel = () => {
  const { t, fmt } = useLanguage();
  return ({ label, unread }: Item) => (unread ? `${label}, ${fmt.number(unread)} ${t.nav.unread}` : undefined);
};

/** Icons only, beside a page that needs the width. The name shows on hover and is read aloud. */
export function AccountRailSlim() {
  const { t } = useLanguage();
  const items = useItems().flatMap((group) => group.items);
  const labelOf = useUnreadLabel();
  return (
    <nav
      aria-label={t.nav.myAccount}
      className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 overflow-y-auto border-r border-line bg-surface py-[18px] max-md:hidden"
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-label={labelOf(item) ?? item.label}
          title={item.label}
          aria-current={item.current ? "page" : undefined}
          className="relative grid size-[50px] shrink-0 place-items-center rounded-[15px] text-ink2 transition-colors hover:bg-sunk hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-page"
        >
          <item.icon className="size-[23px]" aria-hidden="true" />
          <Count value={item.unread ?? 0} className="absolute top-0.5 right-0 ring-2 ring-surface" />
        </Link>
      ))}
    </nav>
  );
}

function AccountRail() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const groups = useItems();
  const labelOf = useUnreadLabel();
  return (
    <nav
      aria-label={t.nav.myAccount}
      className="sticky top-[79px] h-[calc(100dvh-79px)] w-[272px] shrink-0 overflow-y-auto border-r border-line bg-surface px-4 pt-[22px] pb-8 max-lg:hidden"
    >
      {user && (
        <div className="flex items-center gap-3 px-2.5 pt-1.5 pb-3">
          <UserAvatar name={user.full_name} avatarUrl={user.avatar_url} className="size-12" />
          <span className="min-w-0 truncate font-semibold">{user.full_name}</span>
        </div>
      )}
      {groups.map(({ title, items }) => (
        <div key={title ?? "top"}>
          {title && <h2 className="px-3.5 pt-5 pb-1.5 text-sm font-[560] text-ink2">{title}</h2>}
          <ul>
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-label={labelOf(item)}
                  aria-current={item.current ? "page" : undefined}
                  className="group/item flex min-h-[46px] items-center gap-3 rounded-[13px] px-3.5 pt-0.5 leading-tight font-[560] transition-colors hover:bg-sunk aria-[current=page]:bg-ink aria-[current=page]:text-page"
                >
                  <item.icon
                    className="-mt-0.5 size-[21px] shrink-0 text-ink2 group-aria-[current=page]/item:text-page"
                    aria-hidden="true"
                  />
                  <span className="flex-1">{item.label}</span>
                  <Count value={item.unread ?? 0} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** The same menu where there is no room at the side: a row to swipe through, with the open page in view. */
function AccountChips() {
  const { t } = useLanguage();
  const path = usePathname();
  const row = useRef<HTMLElement>(null);
  // The bar at the bottom has the inbox.
  const items = useItems()
    .flatMap((group) => group.items)
    .filter((item) => item.href !== "/inbox");

  useEffect(() => {
    const current = row.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (current && row.current) row.current.scrollLeft = current.offsetLeft - 60;
  }, [path]);

  return (
    <nav
      ref={row}
      aria-label={t.nav.myAccount}
      className="relative flex gap-2 overflow-x-auto border-b border-line bg-surface px-4 py-2.5 [scrollbar-width:none] md:px-8 lg:hidden"
    >
      {items.map((item) => (
        <ChipLink key={item.href} href={item.href} current={item.current}>
          {item.label}
        </ChipLink>
      ))}
    </nav>
  );
}

/** The frame of every page that belongs to an account. Asks people to log in, and keeps the place for them. */
export function AccountShell({ children, className }: { children: React.ReactNode; className?: string }) {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const path = usePathname();
  if (!user && !isLoading) return <LoginNeeded next={path} />;
  return (
    <div className="lg:flex">
      <AccountRail />
      <AccountChips />
      <div className="min-w-0 flex-1 px-4 pt-6 pb-10 md:px-8 lg:px-10 lg:pt-9 lg:pb-[72px]">
        <div className={cn("max-w-[1088px]", className)}>
          {user ? (
            children
          ) : (
            <div className="grid gap-5" aria-busy="true" aria-label={t.common.loading}>
              <Skeleton className="h-10 w-56" />
              <Skeleton className="h-64 rounded-3xl" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
