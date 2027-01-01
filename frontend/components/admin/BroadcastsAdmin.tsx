"use client";

import { BellRing, CalendarClock, CircleCheck, CircleX, Clock, Link2, Pencil, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { BroadcastForm } from "@/components/admin/BroadcastForm";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/SmartImage";
import { Status, type Tone } from "@/components/ui/status";
import { useLanguage } from "@/context/LanguageContext";
import { useAdminList } from "@/hooks/useAdminList";
import type { Ask } from "@/lib/api/admin";
import { cancelBroadcast, listBroadcasts } from "@/lib/api/broadcasts";
import type { Broadcast } from "@/types/api";

/** How long sending to all phones takes, more or less. Then the list is read again. */
const SOON = 4000;
/** The server looks at its clock every 15 seconds, and a browser cannot wait longer than 24 days. */
const AFTER_ITS_TIME = 20_000;
const DAY = 86_400_000;

/** What was written, with what it opens. Beside it whatever the list wants to say. */
function Row({ one, below, children }: { one: Broadcast; below: React.ReactNode; children: React.ReactNode }) {
  const { locale } = useLanguage();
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
        {below}
      </div>
      {children}
    </li>
  );
}

function useWho() {
  const { t, fmt } = useLanguage();
  return (one: Broadcast) => {
    const name = {
      everybody: t.broadcasts.everybody,
      shop_owners: t.broadcasts.shopOwners,
      person: one.person_email ?? t.broadcasts.person,
    }[one.audience];
    return `${name} · ${fmt.count(one.people, t.broadcasts.people)}`;
  };
}

function Waiting({ one, onChange, onCancelled }: { one: Broadcast; onChange: () => void; onCancelled: () => void }) {
  const { t, fmt, locale } = useLanguage();
  const who = useWho();
  return (
    <Row
      one={one}
      below={
        <p className="mt-1.5 flex items-center gap-2 font-medium">
          <CalendarClock className="size-[18px] shrink-0 text-ink2" aria-hidden="true" />
          <span>
            {/* How many people it reaches is only known when it goes out. */}
            {one.send_at && fmt.campusTime(one.send_at)} · {one.automatic ? t.broadcasts.automatic : who(one)}
          </span>
        </p>
      }
    >
      <div className="flex flex-wrap gap-2">
        {!one.automatic && (
          <Button variant="outline" size="sm" onClick={onChange}>
            <Pencil aria-hidden="true" />
            {t.broadcasts.changeIt}
          </Button>
        )}
        <ConfirmButton
          size="sm"
          title={t.broadcasts.cancelQuestion.replace("{title}", locale === "bn" ? one.title_bn : one.title_en)}
          body={t.broadcasts.cancelBody}
          action={t.broadcasts.cancelIt}
          onConfirm={async () => {
            await cancelBroadcast(one.id);
            toast.success(t.broadcasts.cancelled);
            onCancelled();
          }}
        >
          {t.broadcasts.cancelIt}
        </ConfirmButton>
      </div>
    </Row>
  );
}

function Sent({ one }: { one: Broadcast }) {
  const { t, fmt } = useLanguage();
  const who = useWho();
  const looks: Record<Exclude<Broadcast["state"], "waiting">, [Tone, LucideIcon, string]> = {
    sent: ["ok", CircleCheck, t.broadcasts.done],
    sending: ["info", Clock, t.broadcasts.sending],
    stopped: ["no", TriangleAlert, t.broadcasts.stopped],
    skipped: ["no", CircleX, t.broadcasts.skipped],
  };
  const [tone, icon, word] = looks[one.state === "waiting" ? "sending" : one.state];
  return (
    <Row
      one={one}
      below={
        <p className="mt-1 text-sm wrap-break-word text-ink2">
          {[
            fmt.campusTime(one.started_at ?? one.created_at),
            one.automatic ? t.broadcasts.automatic : one.sender_email && t.broadcasts.by.replace("{name}", one.sender_email),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      }
    >
      <div className="grid gap-1.5 text-sm sm:max-w-72 sm:justify-items-end sm:text-right">
        <Status tone={tone} icon={icon}>
          {word}
        </Status>
        {one.skipped ? (
          <p className="text-ink2">{t.broadcasts.whyNot[one.skipped]}</p>
        ) : (
          <>
            <p className="font-medium wrap-break-word">{who(one)}</p>
            <p className="text-ink2">
              {t.broadcasts.arrived.replace("{all}", fmt.number(one.phones)).replace("{n}", fmt.number(one.delivered))}
            </p>
            <p className="font-medium">{fmt.count(one.opened, t.broadcasts.opened)}</p>
          </>
        )}
      </div>
    </Row>
  );
}

export function BroadcastsAdmin() {
  const { t } = useLanguage();
  const [now, setNow] = useState<{ left: number; waiting: Broadcast[] } | null>(null);
  const [changing, setChanging] = useState<Broadcast | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const fetchPage = useCallback(async ({ offset }: Ask) => {
    const page = await listBroadcasts(offset);
    setNow({ left: page.left_today, waiting: page.waiting });
    return page;
  }, []);
  const { rows, total, failed, load, more, loadingMore } = useAdminList(fetchPage);

  // The time of the next one can come with the page open.
  useEffect(() => {
    const next = now?.waiting[0]?.send_at;
    if (!next) return;
    const wait = Date.parse(next) - Date.now() + AFTER_ITS_TIME;
    const timer = setTimeout(load, Math.min(Math.max(wait, SOON), DAY));
    return () => clearTimeout(timer);
  }, [now, load]);

  return (
    <>
      <PageTitle lead={t.broadcasts.lead}>{t.broadcasts.title}</PageTitle>
      <div ref={top} className="grid scroll-mt-6 grid-cols-[minmax(0,1fr)] gap-5">
        <BroadcastForm
          key={changing?.id ?? "new"}
          left={now?.left ?? null}
          waiting={changing ?? undefined}
          onLeave={() => setChanging(null)}
          onSent={() => {
            setChanging(null);
            load();
            setTimeout(load, SOON);
          }}
        />
        {!!now?.waiting.length && (
          <Panel aria-labelledby="waiting">
            <h2 id="waiting" className="t-h2 mb-5">
              {t.broadcasts.waiting}
            </h2>
            {now.waiting.some((one) => one.automatic) && <p className="-mt-3 mb-5 text-ink2">{t.broadcasts.automaticHint}</p>}
            <ul>
              {now.waiting.map((one) => (
                <Waiting
                  key={one.id}
                  one={one}
                  onChange={() => {
                    setChanging(one);
                    top.current?.scrollIntoView();
                  }}
                  onCancelled={() => {
                    if (changing?.id === one.id) setChanging(null);
                    load();
                  }}
                />
              ))}
            </ul>
          </Panel>
        )}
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
