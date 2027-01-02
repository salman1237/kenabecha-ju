"use client";

import { useCallback, useEffect, useState } from "react";

import { Trend } from "@/components/admin/TrendCharts";
import { ErrorState } from "@/components/ui/ErrorState";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/context/LanguageContext";
import { getAdminVisitors } from "@/lib/api/admin";
import type { AdminVisitors } from "@/types/api";

const KINDS = ["site", "listings"] as const;
const SPANS = ["today", "week", "month", "all"] as const;
/** What the owner asks first stands first. */
const LONGEST_FIRST = ["all", "month", "week", "today"] as const;

/** How many people come. `live` changes when the live part of the page counted somebody new. */
export function VisitorsPanel({ live }: { live: string }) {
  const { t, fmt } = useLanguage();
  const words = t.admin.visitors;
  const [found, setFound] = useState<AdminVisitors | null>(null);
  const [failed, setFailed] = useState(false);
  const [at, setAt] = useState<number | null>(null);

  const load = useCallback(() => {
    let here = true;
    getAdminVisitors().then(
      (next) => {
        if (!here) return;
        setFound(next);
        setFailed(false);
      },
      () => here && setFailed(true),
    );
    return () => {
      here = false;
    };
  }, []);
  useEffect(load, [load, live]);

  return (
    <Panel aria-labelledby="visitors">
      <h2 id="visitors" className="t-h3">
        {words.title}
      </h2>
      <p className="mb-5 text-ink2">{words.lead}</p>
      {failed && !found ? (
        <ErrorState onRetry={load} />
      ) : !found ? (
        <Skeleton className="h-72 rounded-2xl" aria-busy="true" aria-label={t.common.loading} />
      ) : (
        <>
          <section aria-label={words.people} className="mb-7 border-b border-line pb-7">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
              {LONGEST_FIRST.map((span) => (
                <div key={span}>
                  <dt className="text-ink2">
                    {span === "all" && found.people_since ? words.sinceStart.replace("{date}", fmt.shortDate(found.people_since)) : words.last[span]}
                  </dt>
                  <dd className="t-figure mt-1 text-[2.25rem] md:text-[2.75rem]">{fmt.number(found.people[span])}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5">
              <Trend title={words.people} days={found.series.map((day) => day.date)} counts={found.series.map((day) => day.people)} total={false} at={at} onPoint={setAt} />
            </div>
            <p className="mt-3 max-w-[80ch] text-sm text-ink2">
              {words.peopleHint}
              {found.since && ` ${words.before.replace("{date}", fmt.shortDate(found.since))}`}
            </p>
          </section>
          <div className="grid gap-5 xl:grid-cols-2">
            {KINDS.map((kind) => (
              <section key={kind} aria-label={words[kind]} className="min-w-0">
                <Trend title={words[kind]} days={found.series.map((day) => day.date)} counts={found.series.map((day) => day[kind])} total={false} at={at} onPoint={setAt} />
                <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                  {SPANS.map((span) => (
                    <div key={span}>
                      <dt className="text-sm text-ink2">{words[span]}</dt>
                      <dd className="t-figure text-[1.75rem]">{fmt.number(found[kind][span])}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
          <p className="mt-5 max-w-[80ch] text-sm text-ink2">
            {found.since ? words.since.replace("{date}", fmt.shortDate(found.since)) : words.notYet} {words.rough}
          </p>
        </>
      )}
    </Panel>
  );
}
