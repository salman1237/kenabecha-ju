"use client";

import { List } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { useLanguage } from "@/context/LanguageContext";
import type { DailyPoint } from "@/types/api";

export type Days = "7" | "30" | "90";
type Series = "signups" | "listings" | "messages";

/** One count per day as a line. All three share the pointer, so the same day can be compared. */
function Trend({ title, points, series, at, onPoint }: { title: string; points: DailyPoint[]; series: Series; at: number | null; onPoint: (i: number | null) => void }) {
  const { t, fmt } = useLanguage();
  const counts = points.map((p) => p[series]);
  const top = Math.max(1, ...counts);
  const total = fmt.number(counts.reduce((a, b) => a + b, 0));
  const x = (i: number) => (counts.length > 1 ? (i / (counts.length - 1)) * 100 : 50);
  const y = (count: number) => 100 - (count / top) * 100;
  const line = counts.map((count, i) => `${x(i).toFixed(2)} ${y(count).toFixed(2)}`).join("L");
  const day = at === null ? undefined : points[at];

  return (
    <section aria-label={title} className="min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="t-h4">{title}</h3>
        <span className="t-num text-ink2">
          {day ? `${fmt.shortDate(day.date)}: ${fmt.number(day[series])}` : t.admin.inTotal.replace("{n}", total)}
        </span>
      </div>
      <div
        role="img"
        aria-label={`${title}: ${t.admin.inTotal.replace("{n}", total)}`}
        className="relative mt-2.5 h-[132px] touch-pan-y border-t border-b border-t-line border-b-ctl"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const i = Math.round(((e.clientX - box.left) / box.width) * (counts.length - 1));
          onPoint(Math.max(0, Math.min(counts.length - 1, i)));
        }}
        onPointerLeave={() => onPoint(null)}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
          <path d={`M${x(0)} 100L${line}L${x(counts.length - 1)} 100Z`} className="fill-chart-listings opacity-10" />
          <path
            d={`M${line}`}
            vectorEffect="non-scaling-stroke"
            className="fill-none stroke-chart-listings stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
          />
        </svg>
        <span className="t-num absolute top-1 left-0 bg-surface pr-1.5 text-sm leading-none text-ink2">{fmt.number(top)}</span>
        {day && at !== null && (
          <>
            <span className="pointer-events-none absolute inset-y-0 border-l-[1.5px] border-ink2" style={{ left: `${x(at)}%` }} />
            <span
              className="pointer-events-none absolute size-3 -translate-1/2 rounded-full bg-chart-listings ring-2 ring-surface"
              style={{ left: `${x(at)}%`, top: `${y(day[series])}%` }}
            />
          </>
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-sm text-ink2" aria-hidden="true">
        <span>{points[0] && fmt.shortDate(points[0].date)}</span>
        <span>{points.length > 1 && fmt.shortDate(points[points.length - 1].date)}</span>
      </div>
    </section>
  );
}

export function TrendCharts({ points, days, onDays }: { points: DailyPoint[]; days: Days; onDays: (days: Days) => void }) {
  const { t, fmt } = useLanguage();
  const [table, setTable] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const parts: [Series, string][] = [
    ["signups", t.admin.newUsers],
    ["listings", t.admin.newListings],
    ["messages", t.admin.messagesSent],
  ];
  const [first, last] = [points[0], points[points.length - 1]];

  return (
    <Panel aria-labelledby="activity">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="activity" className="t-h3">
            {t.admin.activity}
          </h2>
          {first && (
            <p className="text-ink2">
              {t.admin.fromTo.replace("{from}", fmt.shortDate(first.date)).replace("{to}", fmt.shortDate(last.date))}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Segmented
            label={t.charts.period}
            value={days}
            onChange={(next) => {
              setAt(null);
              onDays(next);
            }}
            options={(["7", "30", "90"] as const).map((value) => ({ value, label: fmt.count(Number(value), t.charts.days) }))}
          />
          <Button
            variant="edge"
            size="icon"
            className="my-[3px]"
            aria-pressed={table}
            aria-label={t.charts.table}
            title={t.charts.table}
            onClick={() => setTable(!table)}
          >
            <List aria-hidden="true" />
          </Button>
        </div>
      </div>
      {table ? (
        <div className="max-h-[330px] overflow-auto" tabIndex={0} role="region" aria-label={t.admin.activity}>
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-surface text-sm text-ink2">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 font-medium">
                  {t.charts.day}
                </th>
                {parts.map(([key, title]) => (
                  <th key={key} scope="col" className="py-2 pl-3 text-right font-medium">
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((point) => (
                <tr key={point.date} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2.5 font-normal whitespace-nowrap">
                    {fmt.shortDate(point.date)}
                  </th>
                  {parts.map(([key]) => (
                    <td key={key} className="t-num py-2.5 text-right">
                      {fmt.number(point[key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-7 xl:grid-cols-3">
          {parts.map(([key, title]) => (
            <Trend key={key} title={title} points={points} series={key} at={at} onPoint={setAt} />
          ))}
        </div>
      )}
    </Panel>
  );
}
