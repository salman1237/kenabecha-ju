"use client";

import { Award, CircleCheck, FolderInput, ScanSearch, Star, Trash2, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { BulkButtons, useBulkResult } from "@/components/admin/BulkBar";
import { CategoryChooser } from "@/components/admin/CategoryChooser";
import { type Column, DataTable } from "@/components/admin/DataTable";
import { RemoveDialog, RestoreButton } from "@/components/admin/RemoveDialog";
import { ListingStatus } from "@/components/listings/ListingStatus";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { SmartImage } from "@/components/ui/SmartImage";
import { Status } from "@/components/ui/status";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useNavigation } from "@/context/NavigationContext";
import { useAddress } from "@/hooks/useAddress";
import { useAdminList } from "@/hooks/useAdminList";
import { type Ask, checkAdminListing, listAdminListings, removeAdminListing, restoreAdminListing } from "@/lib/api/admin";
import { getCategories } from "@/lib/api/categories";
import { ApiError } from "@/lib/api/client";
import { bulkRemoveListings, bulkSetListingTop } from "@/lib/api/dashboard-admin";
import { featureListing } from "@/lib/api/listings";
import { categoryName } from "@/lib/categories";
import { translateApiError } from "@/lib/i18n/errors";
import type { Category, Listing, ListingStatus as State, Mark } from "@/types/api";

/** The choice in the filter for listings that nobody finds by category. */
const NONE = "none";
const PROMOTED = "promoted";
const MARKS: Mark[] = ["watched", "double", "no_category", "no_photo"];
const STATES: State[] = ["active", "sold", "out_of_stock", "paused", "removed"];

function Promote({
  listing,
  onChange,
  onClose,
}: {
  listing: Listing | null;
  onChange: (listing: Listing) => void;
  onClose: () => void;
}) {
  const { t, fmt } = useLanguage();
  const { featured_days: days } = useNavigation().limits;
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  /** Stays for the moment in which the dialog closes. */
  const [last, setLast] = useState(listing);
  if (listing && listing !== last) setLast(listing);
  if (!last) return null;

  const run = async (work: () => Promise<Listing>) => {
    setBusy(true);
    try {
      onChange(await work());
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };
  const line = (label: string, hint: string, on: boolean, change: (on: boolean) => Promise<Listing>) => (
    <label className="flex cursor-pointer items-start gap-4 border-t border-line py-4">
      <Switch checked={on} disabled={busy} onCheckedChange={(next) => run(() => change(next))} />
      <span>
        <b className="t-h4 block">{label}</b>
        <span className="text-ink2">{hint}</span>
      </span>
    </label>
  );

  return (
    <Dialog open={!!listing} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.admin.promoteTitle}</DialogTitle>
          <DialogDescription className="wrap-break-word">{last.title}</DialogDescription>
        </DialogHeader>
        <div>
          {line(t.admin.top, t.admin.topHint, last.is_top, async (on) => {
            const { failed } = await bulkSetListingTop([last.id], on);
            if (failed.length) throw new ApiError(400, failed[0].reason, failed[0].code);
            return { ...last, is_top: on };
          })}
          {user?.role === "admin" &&
            line(t.admin.featured, fmt.count(days, t.admin.featuredHint), last.is_featured, (on) =>
              featureListing(last.id, on ? days : null),
            )}
        </div>
        <DialogClose render={<Button className="w-full" />}>{t.common.done}</DialogClose>
      </DialogContent>
    </Dialog>
  );
}

export function ListingsAdmin() {
  const { t, fmt } = useLanguage();
  const { put, params, pick } = useAddress();
  const status = pick("status", [...STATES, PROMOTED]);
  const [promoting, setPromoting] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  /** The id of a top category, or NONE. */
  const category = params.get("category") ?? "";
  const mark = pick("mark", MARKS);
  /** From the page of one person. */
  const person = params.get("person") ?? "";
  const list = useAdminList<Listing>(
    useCallback(
      (ask: Ask) =>
        listAdminListings(ask, {
          ...(status === PROMOTED ? { promoted: true } : { status: status || undefined }),
          mark: mark || undefined,
          ...(category === NONE ? { uncategorized: true } : { category_id: category }),
          person_id: person,
        }),
      [status, category, mark, person],
    ),
  );
  const [sorting, setSorting] = useState<{ listings: Listing[]; clear?: () => void } | null>(null);
  const say = useBulkResult();
  const [removing, setRemoving] = useState<{ listings: Listing[]; clear?: () => void } | null>(null);
  const [asking, setAsking] = useState(false);
  const remove = (listings: Listing[], clear?: () => void) => {
    setRemoving({ listings, clear });
    setAsking(true);
  };
  useEffect(() => {
    getCategories().then(setCategories, () => {});
  }, []);

  const columns = useMemo<Column<Listing>[]>(
    () => [
      {
        key: "title",
        sorts: true,
        header: t.admin.listing,
        value: (l) => l.title,
        className: "lg:min-w-[208px]",
        cell: (l) => (
          <Link href={`/listings/${l.id}`} className="group/row flex min-w-0 items-center gap-3">
            <span className="block size-12 shrink-0 overflow-hidden rounded-[12px]">
              <SmartImage src={l.images[0]?.image_url} alt="" sizes="48px" />
            </span>
            <span className="min-w-0">
              <span className="line-clamp-2 leading-snug font-semibold wrap-break-word underline-offset-4 group-hover/row:underline">
                {l.title}
              </span>
              <span className="block text-sm text-ink2">
                {l.shop?.shop_name ?? l.seller.full_name}, {fmt.date(l.created_at)}
              </span>
            </span>
          </Link>
        ),
      },
      {
        key: "price",
        sorts: true,
        header: t.admin.price,
        value: (l) => Number(l.price ?? 0),
        right: true,
        cell: (l) => <b className="font-semibold">{fmt.price(l.price, l.price_type, null)}</b>,
      },
      {
        key: "category",
        sorts: true,
        header: t.admin.category,
        value: (l) => (l.category ? categoryName(l.category.name, t) : ""),
        cell: (l) =>
          l.category ? (
            categoryName(l.category.name, t)
          ) : (
            <span className="max-lg:text-right">
              <Status tone="warn" icon={TriangleAlert}>
                {t.admin.noCategory}
              </Status>
              {l.custom_category && (
                <span className="mt-1 block text-sm wrap-anywhere text-ink2">“{l.custom_category}”</span>
              )}
            </span>
          ),
      },
      {
        key: "status",
        sorts: true,
        header: t.dashboard.status,
        value: (l) => l.status,
        cell: (l) => (
          <span className="flex flex-col items-end gap-1.5 lg:items-start">
            <ListingStatus status={l.status} />
            {l.is_top && (
              <Status tone="ok" icon={Award} className="bg-ink text-page">
                {t.admin.top}
              </Status>
            )}
            {l.is_featured && (
              <Status tone="warn" icon={Star}>
                {t.admin.until.replace("{date}", fmt.shortDate(l.featured_until!))}
              </Status>
            )}
            {/* The category says itself that it is missing. */}
            {l.marks
              ?.filter((key) => key !== "no_category")
              .map((key) => (
                <Status key={key} tone="hot" icon={ScanSearch}>
                  {t.admin.marks.names[key]}
                </Status>
              ))}
          </span>
        ),
      },
      {
        key: "views",
        sorts: true,
        header: t.admin.views,
        value: (l) => l.view_count,
        right: true,
        cell: (l) => fmt.number(l.view_count),
      },
      {
        // Shown under the status. Here only for the file.
        key: "promoted",
        header: t.admin.promoted,
        value: (l) => [l.is_top && t.admin.top, l.is_featured && t.admin.featured].filter(Boolean).join(", "),
        className: "hidden!",
        cell: () => null,
      },
    ],
    [t, fmt],
  );

  return (
    <>
      <DataTable
        {...list}
        title={t.admin.listings}
        onRetry={list.load}
        onMore={list.more}
        columns={columns}
        nameOf={(l) => l.title}
        searchLabel={t.admin.searchListings}
        filter={{
          on: !!status || !!category || !!mark || !!person,
          node: (
            <>
              <NativeSelect
                aria-label={t.admin.category}
                value={category}
                onChange={(e) => put({ category: e.target.value })}
                wrapperClassName="flex-[0_1_210px]"
              >
                <option value="">{t.admin.anyCategory}</option>
                <option value={NONE}>{t.admin.noCategory}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {categoryName(c.name, t)}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label={t.dashboard.status}
                value={status}
                onChange={(e) => put({ status: e.target.value })}
                wrapperClassName="flex-[0_1_210px]"
              >
                <option value="">{t.admin.anyStatus}</option>
                <option value={PROMOTED}>{t.admin.promoted}</option>
                {STATES.map((key) => (
                  <option key={key} value={key}>
                    {t.statuses[key]}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label={t.admin.marks.label}
                value={mark}
                onChange={(e) => put({ mark: e.target.value })}
                wrapperClassName="flex-[0_1_210px]"
              >
                <option value="">{t.admin.marks.any}</option>
                {MARKS.map((key) => (
                  <option key={key} value={key}>
                    {t.admin.marks.names[key]}
                  </option>
                ))}
              </NativeSelect>
              {person && (
                <Chip pressed onClick={() => put({ person: "" })}>
                  {t.admin.person.onlyTheirs}
                  <X aria-hidden="true" />
                </Chip>
              )}
            </>
          ),
        }}
        exportName="listings"
        selection={(chosen, clear) => (
          <BulkButtons
            ids={chosen.map((l) => l.id)}
            clear={clear}
            onDone={list.load}
            actions={[
              {
                label: t.admin.changeCategory,
                icon: FolderInput,
                onClick: () => setSorting({ listings: chosen, clear }),
              },
              { label: t.admin.markTop, icon: Award, run: (ids) => bulkSetListingTop(ids, true) },
              { label: t.admin.unmarkTop, run: (ids) => bulkSetListingTop(ids, false) },
              {
                label: t.admin.remove,
                icon: Trash2,
                onClick: () => remove(chosen, clear),
              },
            ]}
          />
        )}
        actions={(l) =>
          l.status === "removed" ? (
            l.can_restore && <RestoreButton name={l.title} onConfirm={async () => list.patch(await restoreAdminListing(l.id))} />
          ) : (
            <>
              {!!l.marks?.length && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t.admin.marks.fineOne.replace("{title}", l.title)}
                  title={t.admin.marks.fine}
                  onClick={() => checkAdminListing(l.id).then(list.patch, (err) => toast.error(translateApiError(err, t)))}
                >
                  <CircleCheck aria-hidden="true" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`${t.admin.promote}: ${l.title}`}
                title={t.admin.promote}
                onClick={() => setPromoting(l.id)}
              >
                <Award aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t.admin.changeCategoryOf.replace("{title}", l.title)}
                title={t.admin.changeCategory}
                onClick={() => setSorting({ listings: [l] })}
              >
                <FolderInput aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t.admin.removeOne.replace("{title}", l.title)}
                title={t.admin.remove}
                onClick={() => remove([l])}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </>
          )
        }
      />
      {removing && (
        <RemoveDialog
          open={asking}
          onOpenChange={setAsking}
          title={
            removing.listings.length === 1
              ? t.admin.removeQuestion.replace("{title}", removing.listings[0].title)
              : fmt.count(removing.listings.length, t.admin.removeListings)
          }
          body={t.admin.removeListingBody}
          onRemove={async (why) => {
            if (!removing.clear) return list.patch(await removeAdminListing(removing.listings[0].id, why));
            say(await bulkRemoveListings(removing.listings.map((l) => l.id), why));
            removing.clear();
            list.load();
          }}
        />
      )}
      {sorting && (
        <CategoryChooser
          listings={sorting.listings}
          categories={categories}
          onClose={() => setSorting(null)}
          onDone={() => {
            sorting.clear?.();
            setSorting(null);
            list.load();
          }}
        />
      )}
      <Promote
        listing={list.rows?.find((l) => l.id === promoting) ?? null}
        onChange={list.patch}
        onClose={() => setPromoting(null)}
      />
    </>
  );
}
