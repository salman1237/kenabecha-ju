"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown, Download, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/checkbox";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/input";
import { PageTitle } from "@/components/ui/page-title";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  /** For sorting and for the file. A column without it does neither. */
  value?: (row: T) => string | number;
  /** Numbers stand right. */
  right?: boolean;
  className?: string;
}

function toCsv<T>(rows: T[], columns: Column<T>[]): string {
  const exported = columns.filter((c) => c.value);
  const cell = (value: string | number) => {
    // A name that starts like a formula would run as one when the file is opened in Excel.
    const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [
    exported.map((c) => cell(c.header)).join(","),
    ...rows.map((row) => exported.map((c) => cell(c.value!(row))).join(",")),
  ].join("\n");
}

function save(name: string, csv: string) {
  // The mark at the start makes Excel read Bangla names correctly.
  const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * A list of the admin panel: search, a filter, sorting, a file for Excel and a choice of rows to act on together.
 * Where a table has no room, every row becomes a card with the names of the columns in it.
 */
export function DataTable<T extends { id: string }>({
  title,
  rows,
  total,
  failed,
  onRetry,
  onMore,
  loadingMore,
  columns,
  nameOf,
  searchLabel,
  searchIn,
  search,
  filter,
  exportName,
  actions,
  selection,
  as = "page",
  note,
}: {
  title: string;
  /** Null while the first ones load. */
  rows: T[] | null;
  total: number;
  failed: boolean;
  onRetry: () => void;
  onMore: () => void;
  loadingMore: boolean;
  columns: Column<T>[];
  /** What a row is called, for the labels that only a screen reader reads. */
  nameOf: (row: T) => string;
  searchLabel: string;
  /** The words of a row, to search in the ones that are here. */
  searchIn?: (row: T) => string;
  /** Instead of `searchIn`, where the server searches in all of them. */
  search?: { value: string; onChange: (value: string) => void };
  filter?: { node: React.ReactNode; keep?: (row: T) => boolean; on: boolean };
  exportName: string;
  actions?: (row: T) => React.ReactNode;
  selection?: (chosen: T[], clear: () => void) => React.ReactNode;
  /** A part of a page has a smaller heading. */
  as?: "page" | "part";
  note?: React.ReactNode;
}) {
  const { t, fmt } = useLanguage();
  const [typed, setTyped] = useState("");
  const [sort, setSort] = useState<{ key: string; up: boolean } | null>(null);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const query = search?.value ?? typed;
  const keep = filter?.keep;

  const shown = useMemo(() => {
    const needle = typed.trim().toLowerCase();
    const found = (rows ?? []).filter(
      (row) => (!needle || !searchIn || searchIn(row).toLowerCase().includes(needle)) && (!keep || keep(row)),
    );
    const value = columns.find((c) => c.key === sort?.key)?.value;
    if (!sort || !value) return found;
    const order = (a: T, b: T) => {
      const [x, y] = [value(a), value(b)];
      return typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
    };
    return found.sort((a, b) => (sort.up ? order(a, b) : order(b, a)));
  }, [rows, typed, searchIn, keep, sort, columns]);

  // Only what is on screen can be acted on: nobody should remove a row that a search has hidden.
  const picked = shown.filter((row) => chosen.has(row.id));
  const all = shown.length > 0 && picked.length === shown.length;
  const toggle = (ids: string[], on: boolean) => {
    const next = new Set(chosen);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    setChosen(next);
  };
  const clear = () => setChosen(new Set());

  const file = (
    <Button
      variant="outline"
      size="sm"
      disabled={!shown.length}
      onClick={() => save(exportName, toCsv(shown, columns))}
    >
      <Download aria-hidden="true" />
      {t.admin.exportCsv}
    </Button>
  );
  const cellClass =
    "px-3.5 py-3 first:pl-5 last:pr-5 max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-4 max-lg:p-0 max-lg:first:pl-0 max-lg:last:pr-0 max-lg:before:shrink-0 max-lg:before:text-sm max-lg:before:text-ink2 max-lg:before:content-[attr(data-label)]";

  return (
    <>
      {as === "page" ? (
        <PageTitle action={file}>{title}</PageTitle>
      ) : (
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="t-h3">{title}</h2>
          {file}
        </div>
      )}
      <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-0 flex-[1_1_280px] md:max-w-[420px]">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink2" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(e) => (search ? search.onChange(e.target.value) : setTyped(e.target.value))}
            placeholder={searchLabel}
            aria-label={searchLabel}
            className="pl-12"
          />
        </div>
        {filter?.node}
        {rows && (
          <p role="status" className="t-num ml-auto text-ink2">
            {t.common.showing.replace("{n}", fmt.number(shown.length)).replace("{total}", fmt.number(total))}
          </p>
        )}
      </div>

      {!rows ? (
        failed ? (
          <ErrorState onRetry={onRetry} />
        ) : (
          <div className="grid gap-px overflow-hidden rounded-[20px]" aria-busy="true" aria-label={t.common.loading}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-[72px] rounded-none" />
            ))}
          </div>
        )
      ) : shown.length === 0 ? (
        <p className="rounded-[20px] bg-surface px-5 py-8 text-ink2">
          {query.trim() || filter?.on ? t.admin.noMatch : t.admin.nothingYet}
        </p>
      ) : (
        <div
          role="region"
          aria-label={title}
          tabIndex={0}
          className="rounded-[20px] lg:overflow-x-auto lg:bg-surface"
        >
          <table className="w-full text-left max-lg:block lg:min-w-[920px]">
            <thead className="max-lg:hidden">
              <tr className="border-b border-line text-sm text-ink2">
                {selection && (
                  <th scope="col" className="w-16 py-1 pl-5">
                    <Choice
                      className="w-11"
                      checked={all}
                      onChange={() => toggle(shown.map((row) => row.id), !all)}
                      aria-label={t.admin.selectAll}
                    >
                      {null}
                    </Choice>
                  </th>
                )}
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={sort?.key === col.key ? (sort.up ? "ascending" : "descending") : undefined}
                    className={cn("px-3.5 py-1 font-[560] first:pl-5 last:pr-5", col.right && "text-right", col.className)}
                  >
                    {col.value ? (
                      <button
                        type="button"
                        onClick={() => setSort({ key: col.key, up: sort?.key === col.key ? !sort.up : true })}
                        className="group/sort inline-flex min-h-11 min-w-11 items-center gap-1 pt-0.5 whitespace-nowrap hover:text-ink aria-pressed:text-ink"
                        aria-pressed={sort?.key === col.key}
                      >
                        {col.header}
                        {sort?.key !== col.key ? (
                          <ChevronsUpDown className="size-4 opacity-60" aria-hidden="true" />
                        ) : sort.up ? (
                          <ArrowUp className="size-4" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="size-4" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                ))}
                {actions && (
                  <th scope="col" className="pr-5">
                    <span className="sr-only">{t.admin.actions}</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="max-lg:grid max-lg:gap-2.5">
              {shown.map((row) => (
                <tr
                  key={row.id}
                  className={cn(
                    "border-b border-line last:border-0 max-lg:grid max-lg:gap-2.5 max-lg:rounded-[20px] max-lg:border-0 max-lg:bg-surface max-lg:p-4",
                    chosen.has(row.id) && "bg-flower-soft max-lg:bg-flower-soft",
                  )}
                >
                  {selection && (
                    <td className="w-16 pl-5 max-lg:order-last max-lg:w-auto max-lg:border-t max-lg:border-line max-lg:pt-1.5 max-lg:pl-0">
                      <Choice
                        className="lg:w-11 lg:shrink-0"
                        checked={chosen.has(row.id)}
                        onChange={(e) => toggle([row.id], e.target.checked)}
                        aria-label={t.admin.select.replace("{title}", nameOf(row))}
                      >
                        <span className="lg:hidden">{t.admin.selectShort}</span>
                      </Choice>
                    </td>
                  )}
                  {columns.map((col, i) =>
                    i === 0 ? (
                      <th
                        key={col.key}
                        scope="row"
                        className={cn("px-3.5 py-3 font-normal first:pl-5 max-lg:block max-lg:p-0 max-lg:first:pl-0", col.className)}
                      >
                        {col.cell(row)}
                      </th>
                    ) : (
                      <td key={col.key} data-label={col.header} className={cn(cellClass, col.right && "t-num text-right", col.className)}>
                        {col.cell(row)}
                      </td>
                    ),
                  )}
                  {actions && (
                    <td className="py-3 pr-5 pl-1 max-lg:p-0">
                      <div className="flex items-center justify-end gap-1 max-lg:justify-start max-lg:gap-2">{actions(row)}</div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {note}

      {rows && rows.length < total && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <span className="text-ink2">
            {t.admin.loaded.replace("{n}", fmt.number(rows.length)).replace("{total}", fmt.number(total))}
          </span>
          <Button variant="outline" size="sm" loading={loadingMore} onClick={onMore}>
            {t.admin.loadMore}
          </Button>
        </div>
      )}

      {selection && picked.length > 0 && (
        <div
          role="toolbar"
          aria-label={t.admin.forSelected}
          className="sticky bottom-5 z-20 mx-auto mt-[18px] flex w-fit max-w-full animate-popin flex-wrap items-center gap-x-2 gap-y-1 rounded-[18px] bg-ink py-2.5 pr-2.5 pl-5 text-page shadow-float"
        >
          <b className="mr-2 font-semibold" role="status">
            {fmt.count(picked.length, t.admin.selected)}
          </b>
          {selection(picked, clear)}
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-page hover:bg-page/15"
            aria-label={t.admin.clearSelection}
            onClick={clear}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      )}
    </>
  );
}
