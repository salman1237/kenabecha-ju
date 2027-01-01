"use client";

import { Bell, CircleCheck, Clock, Database, HardDrive, Mail, MessageCircle, Archive, RefreshCw, TriangleAlert, Wrench, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/ErrorState";
import { IconTile } from "@/components/ui/icon-tile";
import { PageTitle } from "@/components/ui/page-title";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import { useLanguage } from "@/context/LanguageContext";
import { getAdminHealth } from "@/lib/api/admin";
import type { AdminHealth } from "@/types/api";

/** More can come from a newer server. They show with their plain name. */
type Known = "database" | "live" | "errors" | "disk" | "backup" | "clock";

const ICONS: Record<Known, LucideIcon> = {
  database: Database,
  live: MessageCircle,
  errors: TriangleAlert,
  disk: HardDrive,
  backup: Archive,
  clock: Clock,
};

/** Whether the parts of the site work, looked at when the page opens. */
export function HealthAdmin() {
  const { t, fmt } = useLanguage();
  const words = t.admin.health;
  const [health, setHealth] = useState<AdminHealth | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    let here = true;
    getAdminHealth()
      .then(
        (next) => {
          if (!here) return;
          setHealth(next);
          setFailed(false);
        },
        () => here && setFailed(true),
      )
      .finally(() => here && setBusy(false));
    return () => {
      here = false;
    };
  }, []);
  useEffect(load, [load]);

  const again = (
    <Button
      variant="outline"
      size="sm"
      loading={busy}
      onClick={() => {
        setBusy(true);
        load();
      }}
    >
      {!busy && <RefreshCw aria-hidden="true" />}
      {words.again}
    </Button>
  );
  if (failed || !health)
    return (
      <>
        <PageTitle lead={words.lead}>{words.title}</PageTitle>
        {failed ? <ErrorState onRetry={load} /> : <Skeleton className="h-96 rounded-3xl" aria-busy="true" aria-label={t.common.loading} />}
      </>
    );

  const broken = health.parts.filter((part) => !part.ok);
  const say = (name: string, facts: Record<string, number>) => {
    const text = words.parts[name as Known]?.facts ?? "";
    // A part that did not answer has no numbers.
    return Object.keys(facts).length ? text.replace(/\{(\w+)\}/g, (_, key: string) => (key in facts ? fmt.number(facts[key]) : "?")) : words.noAnswer;
  };
  return (
    <>
      <PageTitle lead={words.lead} action={again}>
        {words.title}
      </PageTitle>
      <p
        role="status"
        className={`flex items-center gap-3 rounded-3xl px-[22px] py-5 text-lg font-semibold ${broken.length ? "bg-brick-soft text-brick" : "bg-leaf-soft text-leaf"}`}
      >
        {broken.length ? <Wrench className="size-7 shrink-0" aria-hidden="true" /> : <CircleCheck className="size-7 shrink-0" aria-hidden="true" />}
        {broken.length ? fmt.count(broken.length, words.broken) : words.allWorks}
      </p>
      <ul className="mt-4 grid gap-4 md:grid-cols-2">
        {health.parts.map((part) => {
          const known = words.parts[part.name as Known];
          return (
            <li key={part.name} className="flex items-start gap-4 rounded-3xl bg-surface px-[22px] py-5">
              <IconTile icon={ICONS[part.name as Known] ?? Wrench} tone={part.ok ? "ok" : "no"} />
              <div className="min-w-0 flex-1">
                <h2 className="t-h4">{known?.title ?? part.name}</h2>
                <p className="text-ink2">{say(part.name, part.facts)}</p>
                {!part.ok && (
                  <p className="mt-2">
                    {known?.help} {part.since && words.since.replace("{when}", fmt.relativeTime(part.since))}
                  </p>
                )}
              </div>
              <Status tone={part.ok ? "ok" : "no"} icon={part.ok ? CircleCheck : TriangleAlert}>
                {part.ok ? words.works : words.fails}
              </Status>
            </li>
          );
        })}
      </ul>
      {health.errors.length > 0 && (
        <Panel aria-labelledby="errors" className="mt-5">
          <h2 id="errors" className="t-h3">
            {words.lastErrors}
          </h2>
          <ul className="mt-3 grid gap-1.5">
            {health.errors.map((line, i) => (
              <li key={i} className="wrap-anywhere text-ink2">
                {line}
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <Panel aria-labelledby="ways" className="mt-5">
        <h2 id="ways" className="t-h3">
          {words.alerts}
        </h2>
        <p className="mt-1 max-w-[75ch] text-ink2">{words.alertsHint}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              [health.push_ready, Bell, words.push],
              [health.email_ready, Mail, words.email],
            ] as const
          ).map(([ready, Icon, name]) => (
            <Status key={name} tone={ready ? "ok" : "off"} icon={Icon}>
              {`${name}: ${ready ? words.ready : words.notReady}`}
            </Status>
          ))}
        </div>
      </Panel>
    </>
  );
}
