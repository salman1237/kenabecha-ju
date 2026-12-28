"use client";

import { LayoutGrid, List, PackageSearch, SlidersHorizontal, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { ListingCard } from "@/components/listings/ListingCard";
import { ListingFilters } from "@/components/listings/ListingFilters";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { NativeSelect } from "@/components/ui/native-select";
import { Segmented } from "@/components/ui/segmented";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/context/LanguageContext";
import { ApiError } from "@/lib/api/client";
import { browseListingsPage } from "@/lib/api/listings";
import { NO_FILTERS, PAGE_SIZE, SORTS, browseQuery, readBrowseState, type BrowseState, type Sort } from "@/lib/browse";
import { categoryName } from "@/lib/categories";
import { cn } from "@/lib/utils";
import type { Category, Listing, Page, Tag } from "@/types/api";

type View = "grid" | "list";
type First = { query: string; page: Page<Listing> | null };
type Results = { query: string; items: Listing[]; total: number };

/** What was loaded on top of a server answer. Going back to the page brings the same answer, so it finds this again. */
const kept = new WeakMap<First, Results>();

export function BrowseListings({
  first,
  total: everything,
  categories,
  tags,
}: {
  first: First;
  /** How many listings there are without any filter. */
  total: number | null;
  categories: Category[];
  tags: Tag[];
}) {
  const { t, fmt } = useLanguage();
  const params = useSearchParams();
  const state = useMemo(() => readBrowseState(params), [params]);
  const query = browseQuery(state);
  const view: View = params.get("view") === "list" ? "list" : "grid";

  const [loaded, setLoaded] = useState<{ first: First; results: Results } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const own = loaded?.first === first ? loaded.results : kept.get(first);
  const served = first.page && { query: first.query, ...first.page };
  const results = [own, served].find((r) => r?.query === query);
  // While the next answer is on its way the last one stays, dimmed, so that the page does not jump.
  const visible = results ?? own ?? served;

  const latest = useRef(query);
  useEffect(() => {
    latest.current = query;
  }, [query]);

  const keep = (next: Results) => {
    if (latest.current !== next.query) return;
    kept.set(first, next);
    setLoaded({ first, results: next });
  };

  const waiting = !results && failed !== query;
  useEffect(() => {
    if (!waiting) return;
    let gone = false;
    browseListingsPage(query, 0)
      .then((page) => {
        if (gone) return;
        const next = { query, items: page.items, total: page.total };
        kept.set(first, next);
        setLoaded({ first, results: next });
        setFailed(null);
      })
      .catch((error) => {
        if (gone) return;
        // A link to a category that is gone: nothing is there, the site itself works.
        if (error instanceof ApiError && error.status === 404)
          setLoaded({ first, results: { query, items: [], total: 0 } });
        else setFailed(query);
      });
    return () => {
      gone = true;
    };
  }, [waiting, query, first]);

  /** Changes the address without a trip to the server. */
  const write = (next: BrowseState, nextView: View = view) => {
    const address = [browseQuery(next), nextView === "list" && "view=list"].filter(Boolean).join("&");
    window.history.replaceState(null, "", address ? `/listings?${address}` : "/listings");
  };
  const change = (part: Partial<BrowseState>) => write({ ...state, ...part });
  const clear = () => write({ ...NO_FILTERS, sort: state.sort });

  const loadMore = async () => {
    if (!results) return;
    setLoadingMore(true);
    try {
      const page = await browseListingsPage(query, results.items.length);
      // Something new may have been listed in the meantime and moved the rest down.
      const known = new Set(results.items.map((l) => l.id));
      keep({ query, items: [...results.items, ...page.items.filter((l) => !known.has(l.id))], total: page.total });
    } catch {
      toast.error(t.browse.failed);
    } finally {
      setLoadingMore(false);
    }
  };

  const filtered = browseQuery({ ...state, sort: "newest" }) !== "";
  const inCategory = (category: Category) =>
    state.category === category.slug || category.children.some((child) => child.slug === state.category);
  const filters = <ListingFilters state={state} onChange={change} total={everything} categories={categories} tags={tags} />;

  return (
    <>
      <div className="slide-row mt-5 gap-2.5 py-1 lg:hidden">
        <Chip pressed={!state.category} onClick={() => change({ category: "" })} className="min-h-12">
          {t.browse.all}
        </Chip>
        {categories.map((category) => (
          <Chip
            key={category.id}
            pressed={inCategory(category)}
            onClick={() => change({ category: category.slug })}
            className="min-h-12 pl-3"
          >
            <CategoryIcon icon={category.icon} slug={category.slug} className="size-7! rounded-[7px] in-aria-pressed:bg-white in-aria-pressed:shadow-[0_0_0_2px_#fff] in-aria-pressed:**:data-open:stroke-[#16302a]!" />
            {categoryName(category.name, t)}
          </Chip>
        ))}
      </div>

      <div className="mt-5 flex items-start gap-11 md:mt-[30px]">
        <aside aria-label={t.browse.filters} className="w-[268px] shrink-0 max-lg:hidden">
          {filters}
        </aside>

        <section aria-label={t.browse.results} className="min-w-0 flex-1">
          <div className="mb-6 flex flex-wrap items-center gap-x-2.5 gap-y-3">
            <p className="t-h4 mr-1.5" aria-live="polite">
              {visible && !(failed === query) && fmt.count(visible.total, t.counts.listings)}
            </p>
            {state.q && (
              <Chip onClick={() => change({ q: "" })} aria-label={`${t.browse.remove}: ${state.q}`} className="max-w-60">
                <span className="truncate">“{state.q}”</span>
                <X aria-hidden="true" />
              </Chip>
            )}
            {state.topOnly && (
              <Chip onClick={() => change({ topOnly: false })} aria-label={`${t.browse.remove}: ${t.sections.topProducts}`}>
                {t.sections.topProducts}
                <X aria-hidden="true" />
              </Chip>
            )}
            {filtered && (
              <Button variant="ghost" size="sm" onClick={clear} className="font-medium">
                {t.browse.clearFilters}
              </Button>
            )}

            <div className="flex flex-1 items-center justify-end gap-2.5 max-md:contents">
              <Segmented
                label={t.browse.layout}
                value={view}
                onChange={(next) => write(state, next)}
                options={[
                  { value: "grid", label: t.browse.gridView, icon: LayoutGrid, iconOnly: true },
                  { value: "list", label: t.browse.listView, icon: List, iconOnly: true },
                ]}
                className="max-md:ml-auto md:order-last"
              />
              <Sheet>
                <SheetTrigger render={<Chip className="min-h-12 lg:hidden" />}>
                  <SlidersHorizontal aria-hidden="true" />
                  {t.browse.filters}
                </SheetTrigger>
                <SheetContent side="bottom" className="overflow-hidden">
                  <SheetHeader className="pb-3">
                    <SheetTitle className="t-h3">{t.browse.filters}</SheetTitle>
                  </SheetHeader>
                  <div className="flex-1 overflow-y-auto px-5 pt-1 pb-5">{filters}</div>
                  <div className="flex gap-2.5 border-t border-line px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
                    <Button variant="outline" onClick={clear} disabled={!filtered}>
                      {t.browse.clear}
                    </Button>
                    <SheetClose render={<Button className="flex-1" loading={waiting} />}>
                      {fmt.count(visible?.total ?? 0, t.browse.show)}
                    </SheetClose>
                  </div>
                </SheetContent>
              </Sheet>
              <NativeSelect
                aria-label={t.browse.sortBy}
                value={state.sort}
                onChange={(e) => change({ sort: e.target.value as Sort })}
                wrapperClassName="max-md:w-full"
                className="min-h-12 font-[560]"
              >
                {SORTS.map((sort) => (
                  <option key={sort} value={sort}>
                    {t.browse.sorts[sort]}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          {failed === query ? (
            <ErrorState title={t.browse.failed} description={t.errors.network} onRetry={() => setFailed(null)} />
          ) : !visible || (waiting && !visible.items.length) ? (
            <ResultsSkeleton view={view} />
          ) : !visible.items.length ? (
            <EmptyState
              icon={PackageSearch}
              title={t.browse.noResults}
              description={t.browse.noResultsBody}
              action={filtered && <Button onClick={clear}>{t.browse.clearFilters}</Button>}
            />
          ) : (
            <>
              <div
                key={visible.query}
                aria-busy={waiting}
                className={cn(
                  view === "grid" ? "cards" : "grid gap-3.5",
                  "transition-opacity duration-200",
                  visible === own && "animate-rise",
                  waiting && "opacity-45",
                )}
              >
                {visible.items.map((listing, i) => (
                  <ListingCard key={listing.id} listing={listing} view={view} eager={i < 4} />
                ))}
              </div>
              {visible.items.length < visible.total && (
                <div className="mt-13 grid justify-items-center gap-3">
                  <Button variant="outline" onClick={loadMore} loading={loadingMore}>
                    {t.browse.loadMore}
                  </Button>
                  <p className="text-sm text-ink2">
                    {t.browse.progress
                      .replace("{shown}", fmt.number(visible.items.length))
                      .replace("{total}", fmt.number(visible.total))}
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}

function ResultsSkeleton({ view }: { view: View }) {
  const places = Array.from({ length: PAGE_SIZE / 3 }, (_, i) => i);
  if (view === "list")
    return (
      <div className="grid gap-3.5">
        {places.map((i) => (
          <Skeleton key={i} className="h-[126px] rounded-[20px] md:h-[172px]" />
        ))}
      </div>
    );
  return (
    <div className="cards">
      {places.map((i) => (
        <div key={i}>
          <Skeleton className="aspect-square rounded-2xl" />
          <Skeleton className="mt-4 h-5 w-4/5" />
          <Skeleton className="mt-2 h-4 w-3/5" />
        </div>
      ))}
    </div>
  );
}
