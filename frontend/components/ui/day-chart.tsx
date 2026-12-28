"use client";

import { List } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

export type DayPoint = { date: string; count: number };

/** The next number above `max` that four equal steps reach in whole numbers. */
function ceiling(max: number) {
  if (max <= 4) return 4;
  const size = 10 ** Math.floor(Math.log10(max / 4));
  return ([1, 2, 3, 5, 10].find((n) => n * size * 4 >= max) ?? 10) * size * 4;
}

/**
 * One count per day as bars, for the last 7 or 30 days. Point at a day for its number, or switch to the table, which
 * is also the way for the keyboard and for a screen reader.
 */
export function DayChart({
  title,
  points,
  text,
  tone = "bg-chart-listings",
  as: Heading = "h2",
}: {
  title: string;
  /** At least 30 days, oldest first. */
  points: DayPoint[];
  /** "{n} listing|{n} listings" */
  text: string;
  tone?: string;
  as?: "h2" | "h3";
}) {
  const { t, fmt } = useLanguage();
  const [days, setDays] = useState<"7" | "30">("30");
  const [table, setTable] = useState(false);
  const [at, setAt] = useState<number | null>(null);

  const shown = points.slice(-Number(days));
  const total = shown.reduce((sum, p) => sum + p.count, 0);
  const top = ceiling(Math.max(...shown.map((p) => p.count), 0));
  const best = shown.reduce((a, b) => (b.count > a.count ? b : a), shown[0] ?? { date: "", count: 0 });
  const range = fmt.count(Number(days), t.charts.lastDays);
  const busiest = total
    ? t.charts.busiest.replace("{date}", fmt.shortDate(best.date)).replace("{n}", fmt.number(best.count))
    : "";
  const ticks = days === "7" ? [0, 2, 4, 6] : [0, 7, 14, 21, 29];
  const place = (i: number) => `${((i + 0.5) / shown.length) * 100}%`;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2.5">
        <div>
          <Heading className="t-h3">{title}</Heading>
          <p className="text-ink2">
            <b className="font-semibold text-ink">{fmt.count(total, text)}</b> {range}
            {busiest && `. ${busiest}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Segmented
            label={t.charts.period}
            value={days}
            onChange={setDays}
            options={[
              { value: "7", label: fmt.count(7, t.charts.days) },
              { value: "30", label: fmt.count(30, t.charts.days) },
            ]}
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
        <div className="mt-[18px] max-h-[246px] overflow-auto" tabIndex={0} role="region" aria-label={title}>
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-surface text-sm text-ink2">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 font-medium">
                  {t.charts.day}
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  {title}
                </th>
              </tr>
            </thead>
            <tbody>
              {shown
                .filter((p) => p.count)
                .reverse()
                .map((p) => (
                  <tr key={p.date} className="border-b border-line last:border-0">
                    <th scope="row" className="py-2.5 font-normal">
                      {fmt.shortDate(p.date)}
                    </th>
                    <td className="t-num py-2.5 text-right">{fmt.number(p.count)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          <p className="pt-2.5 text-sm text-ink2">{t.charts.leftOut}</p>
        </div>
      ) : (
        <>
          <div
            role="img"
            aria-label={`${title}: ${fmt.count(total, text)} ${range}. ${busiest}`}
            onPointerLeave={() => setAt(null)}
            className="relative mt-[26px] ml-[30px] h-[210px]"
          >
            {[0, 1, 2, 3, 4].map((n) => (
              <span
                key={n}
                className={cn("absolute inset-x-0 border-t", n ? "border-line" : "border-ctl")}
                style={{ bottom: `${n * 25}%` }}
              >
                {n % 2 === 0 && (
                  <span className="absolute -top-[11px] right-full mr-2 text-sm leading-[22px] text-ink2">
                    {fmt.number((top / 4) * n)}
                  </span>
                )}
              </span>
            ))}
            <div className="absolute inset-0 flex">
              {shown.map((p, i) => (
                <span
                  key={p.date}
                  onPointerEnter={() => setAt(i)}
                  onPointerDown={() => setAt(i)}
                  className={cn("flex flex-1 items-end justify-center rounded-t-[6px]", at === i && "bg-sunk")}
                >
                  <span
                    className={cn("w-[min(66%,24px)] origin-bottom animate-barup rounded-t-[4px] max-md:w-[72%]", tone)}
                    style={{ height: `${(p.count / top) * 100}%`, animationDelay: `${i * 12}ms` }}
                  />
                </span>
              ))}
            </div>
            {at !== null && shown[at] && (
              <span
                className="pointer-events-none absolute bottom-[calc(100%-26px)] z-2 -translate-x-1/2 rounded-md bg-ink px-3.5 pt-2 pb-1.5 text-sm leading-snug whitespace-nowrap text-page shadow-float"
                style={{ left: `clamp(56px, ${place(at)}, calc(100% - 56px))` }}
              >
                <b className="block text-base font-semibold">{fmt.count(shown[at].count, text)}</b>
                {fmt.shortDate(shown[at].date)}
              </span>
            )}
          </div>
          <div className="relative ml-[30px] h-7 text-sm text-ink2" aria-hidden="true">
            {ticks.map(
              (i, n) =>
                shown[i] && (
                  <span
                    key={i}
                    className={cn(
                      "absolute top-2 whitespace-nowrap",
                      // The outer two stay inside the chart.
                      i === 0 ? "left-0" : i === shown.length - 1 ? "right-0" : "-translate-x-1/2",
                      days === "30" && n % 2 && "max-md:hidden",
                    )}
                    style={i === 0 || i === shown.length - 1 ? undefined : { left: place(i) }}
                  >
                    {fmt.shortDate(shown[i].date)}
                  </span>
                ),
            )}
          </div>
        </>
      )}
    </div>
  );
}
