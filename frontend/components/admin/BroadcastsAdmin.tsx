"use client";

import { BellRing, CircleCheck, Clock, Link2, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";

import { BroadcastForm } from "@/components/admin/BroadcastForm";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/SmartImage";
import { Status, type Tone } from "@/components/ui/status";
import { useLanguage } from "@/context/LanguageContext";
import { useAdminList } from "@/hooks/useAdminList";
import { listBroadcasts } from "@/lib/api/broadcasts";
import type { Broadcast } from "@/types/api";

/** How long sending to all phones takes, more or less. Then the list is read again. */
const SOON = 4000;

function Sent({ one }: { one: Broadcast }) {
  const { t, fmt, locale } = useLanguage();
  const [tone, icon, word]: [Tone, LucideIcon, string] = {
    sent: ["ok", CircleCheck, t.broadcasts.done] as [Tone, LucideIcon, string],
    sending: ["info", Clock, t.broadcasts.sending] as [Tone, LucideIcon, string],
    stopped: ["no", TriangleAlert, t.broadcasts.stopped] as [Tone, LucideIcon, string],
  }[one.state];
  const who = {
    everybody: t.broadcasts.everybody,
    shop_owners: t.broadcasts.shopOwners,
    person: one.person_email ?? t.broadcasts.person,
  }[one.audience];
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-3 border-t border-line py-4 first:border-0 first:pt-0 last:pb-0">
      {one.image_url && (
        <span className="h-16 w-28 shrink-0 overflow-hidden rounded-[13px]">
          <SmartImage src={one.image_url} alt="" sizes="112px" />
        </span>
      )}
      <div className="min-w-0 flex-[1_1_16rem]">
        <p className="leading-snug font-semibold wrap-break-word">{locale === "bn" ? one.title_bn : one.title_en}</p>
        <p className="wrap-break-word text-ink2">{locale === "bn" ? one.body_bn : one.body_en}</p>
        {one.link_url && (
          <Link
            href={one.link_url}
            className="inline-flex min-h-11 max-w-full items-center gap-2 font-medium underline underline-offset-4"
          >
            <Link2 className="size-[18px] shrink-0" aria-hidden="true" />
            <span className="truncate">{one.link_label}</span>
          </Link>
        )}
        <p className="mt-1 text-sm wrap-break-word text-ink2">
          {[
            fmt.dateTime(one.created_at),
            one.sender_email && t.broadcasts.by.replace("{name}", one.sender_email),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="grid gap-1.5 text-sm sm:justify-items-end sm:text-right">
        <Status tone={tone} icon={icon}>
          {word}
        </Status>
        <p className="font-medium wrap-break-word">
          {who} · {fmt.count(one.people, t.broadcasts.people)}
        </p>
        <p className="text-ink2">
          {t.broadcasts.arrived.replace("{all}", fmt.number(one.phones)).replace("{n}", fmt.number(one.delivered))}
        </p>
      </div>
    </li>
  );
}

export function BroadcastsAdmin() {
  const { t } = useLanguage();
  const [left, setLeft] = useState<number | null>(null);
  const fetchPage = useCallback(async (offset: number) => {
    const page = await listBroadcasts(offset);
    setLeft(page.left_today);
    return page;
  }, []);
  const { rows, total, failed, load, more, loadingMore } = useAdminList(fetchPage);

  return (
    <>
      <PageTitle lead={t.broadcasts.lead}>{t.broadcasts.title}</PageTitle>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <BroadcastForm
          left={left}
          onSent={() => {
            load();
            setTimeout(load, SOON);
          }}
        />
        <Panel aria-labelledby="history">
          <h2 id="history" className="t-h2 mb-5">
            {t.broadcasts.history}
          </h2>
          {rows === null ? (
            failed ? (
              <ErrorState onRetry={load} />
            ) : (
              <Skeleton className="h-24" aria-label={t.common.loading} />
            )
          ) : rows.length === 0 ? (
            <EmptyState plain icon={BellRing} title={t.broadcasts.historyEmpty} />
          ) : (
            <>
              <ul>
                {rows.map((one) => (
                  <Sent key={one.id} one={one} />
                ))}
              </ul>
              {rows.length < total && (
                <Button variant="outline" className="mt-4" loading={loadingMore} onClick={more}>
                  {t.admin.loadMore}
                </Button>
              )}
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
