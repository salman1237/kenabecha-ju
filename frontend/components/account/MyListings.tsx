"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  EllipsisVertical,
  Link2,
  Package,
  Plus,
  RefreshCw,
  SquarePen,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { ListingPrice } from "@/components/listings/ListingPrice";
import { daysLeft, endsSoon, ListingStatus, useListingMoves } from "@/components/listings/ListingStatus";
import { Button, ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/confirm-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageTitle } from "@/components/ui/page-title";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/SmartImage";
import { DragHandle, SortableItem, SortableList } from "@/components/ui/sortable-list";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLanguage } from "@/context/LanguageContext";
import { useMyListings } from "@/hooks/useMyListings";
import { deleteListing, reorderListings } from "@/lib/api/listings";
import { translateApiError } from "@/lib/i18n/errors";
import { cn } from "@/lib/utils";
import type { Listing } from "@/types/api";

const STATES = ["all", "active", "sold", "out_of_stock", "expired", "paused"] as const;
type State = (typeof STATES)[number];
const PAGE = 20;

const photoClass = "block size-[76px] overflow-hidden rounded-lg md:size-[88px]";

function Row({
  listing,
  onChange,
  onDeleted,
}: {
  listing: Listing;
  onChange: (listing: Listing) => void;
  onDeleted: () => void;
}) {
  const { t, fmt } = useLanguage();
  const { busy, moves, renew } = useListingMoves(listing, onChange);
  const [asking, setAsking] = useState(false);
  const { status } = listing;
  const days = daysLeft(listing);
  const soon = endsSoon(listing);
  const renews = soon || status === "expired";
  // The step that comes next most often is a button. The others are in the menu.
  const [first, ...rest] = renews ? [undefined, ...moves] : moves;
  const edit = `/listings/${listing.id}/edit`;

  return (
    <li className="grid animate-rise grid-cols-[76px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2 rounded-[20px] bg-surface p-3 md:grid-cols-[88px_minmax(0,1fr)_auto] md:gap-x-5 md:pr-4 xl:grid-cols-[88px_minmax(0,1fr)_128px_132px_auto]">
      <span className={cn(photoClass, "self-start md:row-span-2 xl:row-span-1")}>
        <SmartImage src={listing.images[0]?.image_url} alt="" sizes="88px" />
      </span>
      <div className="min-w-0 max-md:self-start">
        <h2 className="line-clamp-2 leading-snug font-semibold wrap-break-word">
          <Link href={`/listings/${listing.id}`} className="underline-offset-4 hover:underline">
            {listing.title}
          </Link>
        </h2>
        <p className="mt-0.5 text-sm text-ink2">
          {listing.shop?.shop_name ?? t.dashboard.personal} · {fmt.count(listing.view_count, t.counts.views)}
        </p>
        {status === "out_of_stock" && !!listing.restock_request_count && (
          <p className="text-sm font-[560] text-flower-ink">
            {fmt.count(listing.restock_request_count, t.dashboard.wantBack)}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 max-md:col-span-2 md:max-xl:col-start-3 md:max-xl:row-start-1 md:max-xl:justify-end xl:contents">
        <ListingPrice listing={listing} className="xl:justify-self-start" />
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 xl:block">
          <ListingStatus status={status} />
          {status === "active" && days !== null && (
            <p className={cn("text-sm xl:mt-1.5", soon && "font-semibold")}>{fmt.count(days, t.counts.daysLeft)}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 max-md:col-span-2 md:max-xl:col-span-2 md:max-xl:col-start-2 md:justify-end">
        {renews ? (
          <Button size="sm" className="min-w-[142px] max-md:flex-1" loading={busy === "renew"} disabled={!!busy} onClick={renew}>
            {busy !== "renew" && <RefreshCw aria-hidden="true" />}
            {t.dashboard.renewShort}
          </Button>
        ) : (
          first && (
            <Button
              size="sm"
              variant={status === "out_of_stock" ? "default" : "outline"}
              className="min-w-[142px] max-md:flex-1"
              loading={!!busy}
              onClick={first.go}
            >
              {status === "sold" ? t.dashboard.sellAgain : status === "paused" ? t.dashboard.resume : first.label}
            </Button>
          )
        )}
        <ButtonLink variant="ghost" size="icon" href={edit} aria-label={`${t.common.edit}: ${listing.title}`}>
          <SquarePen aria-hidden="true" />
        </ButtonLink>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon" aria-label={t.dashboard.more.replace("{title}", listing.title)} />}
          >
            <EllipsisVertical aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {rest.map(
              (move) =>
                move && (
                  <DropdownMenuItem key={move.key} disabled={!!busy} onClick={move.go}>
                    <move.icon aria-hidden="true" />
                    {move.label}
                  </DropdownMenuItem>
                ),
            )}
            {status === "active" && !renews && (
              <DropdownMenuItem disabled={!!busy} onClick={renew}>
                <RefreshCw aria-hidden="true" />
                {t.dashboard.renew}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onClick={() =>
                navigator.clipboard.writeText(`${location.origin}/listings/${listing.id}`).then(
                  () => toast.success(t.common.linkCopied),
                  () => toast.error(t.common.copyFailed),
                )
              }
            >
              <Link2 aria-hidden="true" />
              {t.listing.copyLink}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setAsking(true)}>
              <Trash2 aria-hidden="true" />
              {t.common.delete}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={t.listing.deleteTitle}
        body={`${listing.title}. ${t.listingForm.deleteHint}`}
        action={t.listing.deleteListing}
        onConfirm={async () => {
          await deleteListing(listing.id);
          toast.success(t.dashboard.deleted);
          onDeleted();
        }}
      />
    </li>
  );
}

/** The order of one shop's goods. The server wants all of them at once, so no filter is on here. */
function Arrange({ shopId, listings, onChange }: { shopId: string; listings: Listing[]; onChange: (l: Listing[]) => void }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const ordered = [...listings].sort((a, b) => a.sort_order - b.sort_order);
  const ids = ordered.map((l) => l.id);

  const save = async (next: string[]) => {
    setBusy(true);
    try {
      onChange(await reorderListings(shopId, next));
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };
  const move = (from: number, by: number) => {
    const next = [...ids];
    [next[from], next[from + by]] = [next[from + by], next[from]];
    save(next);
  };

  return (
    <>
      <p className="mb-3.5 text-ink2">{t.dashboard.arrangeHint}</p>
      <SortableList ids={ids} onReorder={save} disabled={busy} className="grid gap-2.5">
        {ordered.map((listing, i) => (
          <SortableItem
            key={listing.id}
            id={listing.id}
            disabled={busy}
            className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[20px] bg-surface p-3 md:gap-4"
          >
            <DragHandle label={t.dashboard.drag.replace("{title}", listing.title)} />
            <span className="block size-14 overflow-hidden rounded-lg md:size-[72px]">
              <SmartImage src={listing.images[0]?.image_url} alt="" sizes="72px" />
            </span>
            <span className="min-w-0">
              <span className="line-clamp-2 leading-snug font-semibold">{listing.title}</span>
              {listing.status !== "active" && <ListingStatus status={listing.status} className="mt-1" />}
            </span>
            <span className="flex gap-1.5 max-md:flex-col">
              <Button
                variant="edge"
                size="icon-sm"
                disabled={busy || i === 0}
                aria-label={t.dashboard.moveUp.replace("{title}", listing.title)}
                onClick={() => move(i, -1)}
              >
                <ArrowUp aria-hidden="true" />
              </Button>
              <Button
                variant="edge"
                size="icon-sm"
                disabled={busy || i === ordered.length - 1}
                aria-label={t.dashboard.moveDown.replace("{title}", listing.title)}
                onClick={() => move(i, 1)}
              >
                <ArrowDown aria-hidden="true" />
              </Button>
            </span>
          </SortableItem>
        ))}
      </SortableList>
    </>
  );
}

export function MyListings({ initialShop, initialStatus }: { initialShop?: string; initialStatus?: string }) {
  const { t, fmt } = useLanguage();
  const { listings, shops, failed, load, patch, drop } = useMyListings();
  /** "all", "personal" or the id of a shop. */
  const [from, setFrom] = useState(initialShop ?? "all");
  const [status, setStatus] = useState<State>(STATES.find((s) => s === initialStatus) ?? "all");
  const [count, setCount] = useState(PAGE);
  const [arranging, setArranging] = useState(false);

  /** Keeps the choice in the address, so that coming back from an item finds the same list. */
  const show = (nextFrom: string, nextStatus: State) => {
    setFrom(nextFrom);
    setStatus(nextStatus);
    setCount(PAGE);
    setArranging(false);
    const query = new URLSearchParams();
    if (nextFrom !== "all") query.set("shop", nextFrom);
    if (nextStatus !== "all") query.set("status", nextStatus);
    history.replaceState(null, "", `${location.pathname}${query.size ? `?${query}` : ""}`);
  };

  const shop = shops.find((s) => s.id === from);
  const sold = `/listings/new${shop ? `?shop_id=${shop.id}` : ""}`;
  const newOne = (
    <ButtonLink href={sold}>
      <Plus aria-hidden="true" />
      {t.dashboard.newListing}
    </ButtonLink>
  );

  if (!listings)
    return (
      <>
        <PageTitle action={newOne}>{t.nav.myListings}</PageTitle>
        {failed ? (
          <ErrorState onRetry={load} />
        ) : (
          <div className="grid gap-2.5" aria-busy="true" aria-label={t.common.loading}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 rounded-[20px]" />
            ))}
          </div>
        )}
      </>
    );

  const here = listings.filter((l) => (from === "all" ? true : from === "personal" ? !l.shop : l.shop?.id === from));
  const matching = status === "all" ? here : here.filter((l) => l.status === status);
  const canArrange = !!shop && status === "all" && here.length > 1;

  return (
    <>
      <PageTitle action={newOne}>{t.nav.myListings}</PageTitle>
      {shops.length > 0 && (
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label={t.dashboard.from} className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
            {[
              ["all", t.dashboard.all],
              ["personal", t.dashboard.personal],
              ...shops.map((s) => [s.id, s.shop_name]),
            ].map(([key, label]) => (
              <Chip key={key} pressed={from === key} onClick={() => show(key, "all")}>
                {label}
              </Chip>
            ))}
          </div>
          {canArrange && (
            <Button variant="outline" size="sm" aria-pressed={arranging} onClick={() => setArranging(!arranging)}>
              {arranging ? <Check aria-hidden="true" /> : <ArrowUpDown aria-hidden="true" />}
              {arranging ? t.common.done : t.dashboard.arrange}
            </Button>
          )}
        </div>
      )}
      <Tabs value={status} onValueChange={(next) => show(from, next as State)} className="mb-[18px]">
        <TabsList aria-label={t.dashboard.status} className="max-md:-mx-4 max-md:px-1">
          {STATES.map((key) => (
            <TabsTrigger key={key} value={key}>
              {key === "all" ? t.dashboard.all : t.statuses[key]}
              <span className="t-num font-normal">
                {fmt.number(key === "all" ? here.length : here.filter((l) => l.status === key).length)}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {arranging && shop ? (
        <Arrange shopId={shop.id} listings={here} onChange={patch} />
      ) : matching.length ? (
        <>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
            {matching.slice(0, count).map((listing) => (
              <Row key={listing.id} listing={listing} onChange={(next) => patch([next])} onDeleted={() => drop(listing.id)} />
            ))}
          </ul>
          {matching.length > PAGE && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
              <span className="text-ink2" role="status">
                {t.common.showing
                  .replace("{n}", fmt.number(Math.min(count, matching.length)))
                  .replace("{total}", fmt.number(matching.length))}
              </span>
              {count < matching.length && (
                <Button variant="outline" size="sm" onClick={() => setCount(count + PAGE)}>
                  {t.common.showMore}
                </Button>
              )}
            </div>
          )}
        </>
      ) : status === "all" ? (
        <EmptyState icon={Package} title={t.dashboard.noListings} description={t.dashboard.noListingsBody} action={newOne} />
      ) : (
        <EmptyState
          icon={Package}
          title={t.dashboard.nothingHere}
          description={t.dashboard.nothingHereBody}
          action={
            <Button variant="outline" size="sm" onClick={() => show(from, "all")}>
              {t.dashboard.showAll}
            </Button>
          }
        />
      )}
    </>
  );
}
