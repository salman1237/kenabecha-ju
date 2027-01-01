"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { ErrorState } from "@/components/ui/ErrorState";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/context/LanguageContext";
import { getAdminPath } from "@/lib/api/admin";
import type { AdminPath } from "@/types/api";

type Window = "30" | "90" | "all";

/** How far people come between signing up and their first sale. Each step leads to the ones who went no further. */
export function PathPanel() {
  const { t, fmt } = useLanguage();
  const words = t.admin.path;
  const [days, setDays] = useState<Window>("all");
  const [path, setPath] = useState<AdminPath | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    let here = true;
    getAdminPath(days === "all" ? undefined : Number(days)).then(
      (next) => {
        if (!here) return;
        setPath(next);
        setFailed(false);
      },
      () => here && setFailed(true),
    );
    return () => {
      here = false;
    };
  }, [days]);
  useEffect(load, [load]);

  const all = path?.steps[0].reached ?? 0;
  return (
    <Panel aria-labelledby="path">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-[1_1_300px]">
          <h2 id="path" className="t-h3">
            {words.title}
          </h2>
          <p className="text-ink2">{words.lead}</p>
        </div>
        <Segmented
          label={words.signedUpIn}
          value={days}
          onChange={setDays}
          options={[
            { value: "30", label: fmt.count(30, t.charts.days) },
            { value: "90", label: fmt.count(90, t.charts.days) },
            { value: "all", label: words.everybody },
          ]}
        />
      </div>
      {failed ? (
        <ErrorState onRetry={load} />
      ) : !path ? (
        <Skeleton className="h-80 rounded-2xl" aria-busy="true" aria-label={t.common.loading} />
      ) : (
        <ol className="grid gap-5">
          {path.steps.map(({ step, reached, stopped }, i) => (
            <li key={step} className="grid gap-1.5">
              <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                <b className="font-semibold">{words.steps[step]}</b>
                <span className="t-num">
                  <b className="font-semibold">{fmt.number(reached)}</b>
                  {i > 0 && all > 0 && (
                    <span className="text-ink2"> · {words.ofAll.replace("{n}", fmt.number(Math.round((reached / all) * 100)))}</span>
                  )}
                </span>
              </span>
              <span aria-hidden="true" className="h-3 rounded-r-[4px] bg-sunk">
                <span
                  className="block h-full origin-left animate-grow rounded-r-[4px] bg-chart-listings [animation-fill-mode:backwards]"
                  style={{ width: `${all ? (reached / all) * 100 : 0}%`, animationDelay: `${i * 60}ms` }}
                />
              </span>
              {step !== "sold" && stopped > 0 && (
                <Link
                  href={`/admin/users?${new URLSearchParams({ stopped: step, ...(path.days && { joined: String(path.days) }) })}`}
                  className="group/step inline-flex min-h-11 w-fit items-center gap-2 text-ink2 hover:text-ink"
                >
                  <span className="underline decoration-line underline-offset-4 group-hover/step:decoration-current">
                    {fmt.count(stopped, words.stopped[step])}
                  </span>
                  <ArrowRight className="size-[18px] shrink-0 transition-transform duration-200 ease-snap group-hover/step:translate-x-1" aria-hidden="true" />
                </Link>
              )}
            </li>
          ))}
        </ol>
      )}
      {path && path.buyers > 0 && <p className="mt-5 max-w-[70ch] text-sm text-ink2">{fmt.count(path.buyers, words.buyers)}</p>}
    </Panel>
  );
}
