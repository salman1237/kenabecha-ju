"use client";

import { MessageCircle, Store, Tag, Users, WifiOff, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { useWaiting } from "@/components/admin/AdminShell";
import { Latest, NeedsALook, Online, Today } from "@/components/admin/OverviewNow";
import { PathPanel } from "@/components/admin/PathPanel";
import { type Days, TrendCharts } from "@/components/admin/TrendCharts";
import { VisitorsPanel } from "@/components/admin/VisitorsPanel";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import { useLanguage } from "@/context/LanguageContext";
import { useNow } from "@/hooks/useNow";
import { getAdminDashboard } from "@/lib/api/dashboard-admin";
import type { AdminDashboard } from "@/types/api";

function Tile({ icon: Icon, label, value, added, days, href }: { icon: LucideIcon; label: string; value: number; added: number; days: number; href?: string }) {
  const { t, fmt } = useLanguage();
  const look = "block rounded-[20px] bg-surface px-4 pt-[18px] pb-3.5 md:px-[22px] md:pt-5 md:pb-4";
  const inside = (
    <>
      <span className="flex items-center gap-2 text-ink2">
        <Icon className="-mt-0.5 size-[19px] shrink-0" aria-hidden="true" />
        {label}
      </span>
      <span className="t-figure mt-1 block text-[2rem] md:text-[2.375rem]">{fmt.number(value)}</span>
      <span className="block min-h-6 text-sm font-[580] text-leaf">
        {added > 0 && t.admin.added.replace("{n}", fmt.number(added)).replace("{days}", fmt.count(days, t.charts.days))}
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={`${look} transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--ctl)]`}>
      {inside}
    </Link>
  ) : (
    <div className={look}>{inside}</div>
  );
}

export function AdminOverview() {
  const { t, fmt } = useLanguage();
  const { refresh } = useWaiting();
  const [days, setDays] = useState<Days>("30");
  const [data, setData] = useState<AdminDashboard | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    let here = true;
    getAdminDashboard(Number(days)).then(
      (next) => {
        if (!here) return;
        setData(next);
        setFailed(false);
      },
      () => here && setFailed(true),
    );
    return () => {
      here = false;
    };
  }, [days]);
  useEffect(load, [load]);
  const { now, failed: silent } = useNow(() => {
    load();
    refresh();
  });

  if (!data || !now)
    return (
      <>
        <PageTitle>{t.admin.overview}</PageTitle>
        {failed || silent ? (
          <ErrorState onRetry={() => window.location.reload()} />
        ) : (
          <div className="grid gap-4" aria-busy="true" aria-label={t.common.loading}>
            <Skeleton className="h-24 rounded-3xl" />
            <Skeleton className="h-32 rounded-[20px]" />
            <Skeleton className="h-72 rounded-3xl" />
          </div>
        )}
      </>
    );

  const { totals, top_listings: top } = data;
  const most = Math.max(1, ...top.map((l) => l.view_count));
  return (
    <>
      <PageTitle
        action={
          silent ? (
            <Status tone="warn" icon={WifiOff}>
              {t.admin.now.silent.replace("{time}", fmt.time(now.at))}
            </Status>
          ) : (
            <Status tone="ok" icon={Zap}>
              {t.admin.now.live.replace("{time}", fmt.time(now.at))}
            </Status>
          )
        }
      >
        {t.admin.overview}
      </PageTitle>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
        <NeedsALook waiting={now.waiting} />
        <Today today={now.today} />
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-2">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
            <Online count={now.online_count} people={now.online} />
            <PathPanel />
          </div>
          <Latest latest={now.latest} />
        </div>
      </div>
      <div className="mt-5">
        <VisitorsPanel live={`${now.today.visitors.now} ${now.today.lookers.now}`} />
      </div>
      <h2 className="t-h3 mt-8">{t.admin.now.inAll}</h2>
      <div className="mt-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Tile icon={Users} label={t.admin.users} value={totals.total_users} added={totals.new_users} days={data.days} href="/admin/users" />
        <Tile icon={Tag} label={t.dashboard.activeListings} value={totals.total_active_listings} added={totals.new_listings} days={data.days} href="/admin/listings" />
        <Tile icon={Store} label={t.admin.shops} value={totals.total_shops} added={totals.new_shops} days={data.days} href="/admin/shops" />
        <Tile icon={MessageCircle} label={t.admin.messages} value={totals.total_messages} added={totals.new_messages} days={data.days} />
      </div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5">
        <TrendCharts points={data.series} days={days} onDays={setDays} />
        <Panel aria-labelledby="most-viewed">
          <h2 id="most-viewed" className="t-h3 mb-5">
            {t.admin.mostViewed}
          </h2>
          {top.length ? (
            <ol className="grid grid-cols-[minmax(0,1fr)] gap-4">
              {top.map((listing, i) => (
                <li key={listing.id}>
                  <Link href={`/listings/${listing.id}`} className="group/top grid grid-cols-[minmax(0,1fr)] gap-1.5">
                    <span className="flex items-baseline justify-between gap-4">
                      <b className="min-w-0 truncate font-semibold underline-offset-4 group-hover/top:underline">{listing.title}</b>
                      <span className="t-num shrink-0 font-semibold">{fmt.count(listing.view_count, t.counts.views)}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="h-3 animate-grow rounded-r-[4px] bg-chart-listings [animation-fill-mode:backwards]"
                      style={{ width: `${(listing.view_count / most) * 100}%`, animationDelay: `${i * 60}ms` }}
                    />
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-ink2">{t.admin.nothingYet}</p>
          )}
        </Panel>
      </div>
    </>
  );
}
