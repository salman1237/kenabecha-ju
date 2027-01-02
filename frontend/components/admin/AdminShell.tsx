"use client";

import {
  ArrowLeft,
  BellRing,
  ChartLine,
  Flag,
  FolderTree,
  HeartPulse,
  Images,
  LayoutTemplate,
  Megaphone,
  Navigation,
  Newspaper,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Store,
  Tag,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import { SecondStepGate } from "@/components/admin/SecondStepGate";
import { LoginNeeded } from "@/components/auth/LoginNeeded";
import { BrandMark } from "@/components/layout/BrandMark";
import { ButtonLink } from "@/components/ui/button";
import { ChipLink } from "@/components/ui/chip";
import { Count } from "@/components/ui/count";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { listAdminPosts, listAdminReports } from "@/lib/api/admin";
import { getSecondStep, passSecondStep } from "@/lib/api/secondStep";
import type { Report } from "@/types/api";

type Waiting = { reports: Report[]; posts: number };
const WaitingContext = createContext<{ waiting: Waiting | null; refresh: () => void }>({
  waiting: null,
  refresh: () => {},
});
/** What waits for a decision. Call `refresh` after one, so that the numbers in the menu follow. */
export const useWaiting = () => useContext(WaitingContext);

/** A page below another one belongs to it: a person to the list of people. */
const isAt = (path: string, href: string) => path === href || (href !== "/admin" && path.startsWith(`${href}/`));

/** `adminOnly` repeats what the server says: a moderator would only get an error there. */
type Item = { href: string; label: string; icon: LucideIcon; adminOnly?: boolean; waits?: number };

function useGroups(waiting: Waiting | null): { title?: string; items: Item[] }[] {
  const { t } = useLanguage();
  const { user } = useAuth();
  const groups: { title?: string; items: Item[] }[] = [
    { items: [{ href: "/admin", label: t.admin.overview, icon: ChartLine, adminOnly: true }] },
    {
      title: t.admin.moderation,
      items: [
        { href: "/admin/reports", label: t.admin.reports, icon: Flag, waits: waiting?.reports.length },
        { href: "/admin/listings", label: t.admin.listings, icon: Tag },
        { href: "/admin/posts", label: t.admin.posts, icon: Newspaper, waits: waiting?.posts },
        { href: "/admin/shops", label: t.admin.shops, icon: Store },
        { href: "/admin/reviews", label: t.admin.reviews.title, icon: Star },
      ],
    },
    { title: t.admin.people, items: [{ href: "/admin/users", label: t.admin.users, icon: Users, adminOnly: true }] },
    {
      title: t.admin.siteGroup,
      items: [
        { href: "/admin/sections", label: t.admin.landing, icon: LayoutTemplate, adminOnly: true },
        { href: "/admin/categories", label: t.admin.categories, icon: FolderTree, adminOnly: true },
        { href: "/admin/navigation", label: t.admin.navigation, icon: Navigation, adminOnly: true },
        { href: "/admin/notifications", label: t.broadcasts.title, icon: BellRing, adminOnly: true },
        { href: "/admin/facebook", label: t.admin.facebook.title, icon: Images, adminOnly: true },
        { href: "/admin/site", label: t.admin.site, icon: Megaphone, adminOnly: true },
        { href: "/admin/settings", label: t.admin.settings.title, icon: SlidersHorizontal, adminOnly: true },
      ],
    },
    {
      title: t.admin.records,
      items: [
        { href: "/admin/audit", label: t.admin.audit, icon: ScrollText, adminOnly: true },
        { href: "/admin/health", label: t.admin.health.title, icon: HeartPulse, adminOnly: true },
        { href: "/admin/security", label: t.admin.second.title, icon: ShieldCheck },
      ],
    },
  ];
  if (user?.role === "admin") return groups;
  return groups
    .map((group) => ({ ...group, items: group.items.filter((item) => !item.adminOnly) }))
    .filter((group) => group.items.length);
}

const useLabel = () => {
  const { t, fmt } = useLanguage();
  return ({ label, waits }: Item) => (waits ? `${label}, ${fmt.count(waits, t.admin.waiting)}` : undefined);
};

function Rail({ groups }: { groups: ReturnType<typeof useGroups> }) {
  const { t } = useLanguage();
  const path = usePathname();
  const labelOf = useLabel();
  return (
    <nav
      aria-label={t.nav.admin}
      className="sticky top-0 flex h-dvh w-[272px] shrink-0 flex-col overflow-y-auto border-r border-line bg-surface px-4 pt-[18px] pb-6 max-lg:hidden"
    >
      <Link href="/" className="flex min-h-14 items-center gap-2.5 rounded-lg px-2.5 text-[1.3125rem] font-[760]">
        <BrandMark className="size-[38px]" />
        {t.nav.admin}
      </Link>
      {groups.map(({ title, items }) => (
        <div key={title ?? "top"}>
          {title && <h2 className="px-3.5 pt-5 pb-1.5 text-sm font-[560] text-ink2">{title}</h2>}
          <ul>
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-label={labelOf(item)}
                  aria-current={isAt(path, item.href) ? "page" : undefined}
                  className="group/item flex min-h-[46px] items-center gap-3 rounded-[13px] px-3.5 pt-0.5 leading-tight font-[560] transition-colors hover:bg-sunk aria-[current=page]:bg-ink aria-[current=page]:text-page"
                >
                  <item.icon
                    className="-mt-0.5 size-[21px] shrink-0 text-ink2 group-aria-[current=page]/item:text-page"
                    aria-hidden="true"
                  />
                  <span className="flex-1">{item.label}</span>
                  <Count value={item.waits ?? 0} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <Link
        href="/"
        className="mt-auto flex min-h-[46px] items-center gap-3 rounded-[13px] px-3.5 pt-0.5 font-[560] text-ink2 transition-colors hover:bg-sunk hover:text-ink"
      >
        <ArrowLeft className="-mt-0.5 size-[21px]" aria-hidden="true" />
        {t.admin.backToSite}
      </Link>
    </nav>
  );
}

/** The same menu above the page where there is no room at the side. */
function TopBar({ groups }: { groups: ReturnType<typeof useGroups> }) {
  const { t } = useLanguage();
  const path = usePathname();
  const row = useRef<HTMLElement>(null);
  const labelOf = useLabel();

  useEffect(() => {
    const current = row.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (current && row.current) row.current.scrollLeft = current.offsetLeft - 60;
    // An admin's links come a moment after the ones that every staff member has.
  }, [path, groups.length]);

  return (
    <div className="border-b border-line bg-surface lg:hidden">
      <div className="flex items-center justify-between gap-3 px-4 pt-2.5 md:px-8">
        <span className="flex min-h-11 items-center gap-2.5 text-[1.3125rem] font-[760]">
          <BrandMark className="size-[38px]" />
          {t.nav.admin}
        </span>
        <ButtonLink variant="ghost" size="sm" href="/">
          {t.admin.backToSite}
        </ButtonLink>
      </div>
      <nav
        ref={row}
        aria-label={t.nav.admin}
        className="relative flex gap-2 overflow-x-auto px-4 pt-1.5 pb-2.5 [scrollbar-width:none] md:px-8"
      >
        {groups
          .flatMap((group) => group.items)
          .map((item) => (
            <ChipLink key={item.href} href={item.href} current={isAt(path, item.href)} aria-label={labelOf(item)}>
              {item.label}
              <Count value={item.waits ?? 0} />
            </ChipLink>
          ))}
      </nav>
    </div>
  );
}

/** The frame of the admin panel. The server decides what a person may do; this only keeps dead ends out of sight. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const { user, isLoading } = useAuth();
  const path = usePathname();
  const staff = user?.role === "admin" || user?.role === "moderator";
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const groups = useGroups(waiting);

  /** Null while nobody knows. When the question fails, the pages ask the server anyway and say what is wrong. */
  const [locked, setLocked] = useState<boolean | null>(null);
  useEffect(() => {
    if (!staff) return;
    let here = true;
    getSecondStep().then(
      (step) => here && setLocked(step.needed),
      () => here && setLocked(false),
    );
    return () => {
      here = false;
    };
  }, [staff]);

  const refresh = useCallback(() => {
    if (!staff || locked !== false) return;
    Promise.all([listAdminReports("pending"), listAdminPosts({}, "pending")]).then(
      ([reports, posts]) => setWaiting({ reports, posts: posts.total }),
      () => {},
    );
  }, [staff, locked]);
  useEffect(refresh, [refresh]);

  if (!user && !isLoading) return <LoginNeeded next={path} />;
  const allowed = staff && groups.some((group) => group.items.some((item) => isAt(path, item.href)));
  if (user && !allowed)
    return (
      <div className="wrap grid min-h-dvh place-items-center py-10">
        <EmptyState
          icon={ShieldAlert}
          title={t.admin.noAccess}
          description={t.admin.noAccessBody}
          action={
            <>
              {staff && <ButtonLink href="/admin/reports">{t.admin.reports}</ButtonLink>}
              <ButtonLink variant="outline" href="/">
                {t.admin.backToSite}
              </ButtonLink>
            </>
          }
        />
      </div>
    );

  if (user && locked)
    return (
      <SecondStepGate
        onCode={async (code) => {
          await passSecondStep(code);
          setLocked(false);
        }}
      />
    );

  return (
    <WaitingContext value={{ waiting, refresh }}>
      <div className="min-h-dvh lg:flex">
        <Rail groups={groups} />
        <TopBar groups={groups} />
        <div className="min-w-0 flex-1 px-4 pt-6 pb-10 md:px-8 lg:px-10 lg:pt-9 lg:pb-[72px]">
          <div className="max-w-[1160px]">
            {user && locked === false ? (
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
    </WaitingContext>
  );
}
