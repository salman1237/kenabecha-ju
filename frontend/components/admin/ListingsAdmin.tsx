"use client";

import { Award, FolderInput, Star, Trash2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { BulkButtons } from "@/components/admin/BulkBar";
import { CategoryChooser } from "@/components/admin/CategoryChooser";
import { type Column, DataTable } from "@/components/admin/DataTable";
import { ListingStatus } from "@/components/listings/ListingStatus";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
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
import { useAdminList } from "@/hooks/useAdminList";
import { listAdminListings, removeAdminListing } from "@/lib/api/admin";
import { getCategories } from "@/lib/api/categories";
import { ApiError } from "@/lib/api/client";
import { bulkRemoveListings, bulkSetListingTop } from "@/lib/api/dashboard-admin";
import { featureListing } from "@/lib/api/listings";
import { categoryName } from "@/lib/categories";
import { translateApiError } from "@/lib/i18n/errors";
import type { Category, Listing, ListingStatus as State } from "@/types/api";

const FEATURE_DAYS = 7;
/** The choice in the filter for listings that nobody finds by category. */
const NONE = "none";
const PROMOTED = "promoted";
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
  const { t } = useLanguage();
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
            line(t.admin.featured, t.admin.featuredHint, last.is_featured, (on) =>
              featureListing(last.id, on ? FEATURE_DAYS : null),
            )}
        </div>
        <DialogClose render={<Button className="w-full" />}>{t.common.done}</DialogClose>
      </DialogContent>
    </Dialog>
  );
}

export function ListingsAdmin() {
  const { t, fmt } = useLanguage();
  const list = useAdminList<Listing>(listAdminListings);
  const [status, setStatus] = useState<State | typeof PROMOTED | "">("");
  const [promoting, setPromoting] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  /** The id of a top category, or NONE. */
  const [category, setCategory] = useState("");
  const [sorting, setSorting] = useState<{ listings: Listing[]; clear?: () => void } | null>(null);
  useEffect(() => {
    getCategories().then(setCategories, () => {});
  }, []);
  const chosen = categories.find((c) => c.id === category);
  const inCategory = (l: Listing) =>
    !category ||
    (category === NONE
      ? !l.category
      : l.category?.id === category || !!chosen?.children.some((child) => child.id === l.category?.id));

  const columns = useMemo<Column<Listing>[]>(
    () => [
      {
        key: "title",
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
        header: t.admin.price,
        // The number, so that 1000 does not come before 90.
        value: (l) => Number(l.price ?? 0),
        right: true,
        cell: (l) => <b className="font-semibold">{fmt.price(l.price, l.price_type, null)}</b>,
      },
      {
        key: "category",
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
          </span>
        ),
      },
      {
        key: "views",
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
        searchIn={(l) => `${l.title} ${l.seller.full_name} ${l.shop?.shop_name ?? ""}`}
        filter={{
          on: !!status || !!category,
          keep: status || category ? (l) => (!status || (status === PROMOTED ? l.is_top || l.is_featured : l.status === status)) && inCategory(l) : undefined,
          node: (
            <>
              <NativeSelect
                aria-label={t.admin.category}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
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
                onChange={(e) => setStatus(e.target.value as typeof status)}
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
                run: bulkRemoveListings,
                confirm: { title: fmt.count(chosen.length, t.admin.removeListings), body: t.admin.removeListingBody },
              },
            ]}
          />
        )}
        actions={(l) =>
          l.status !== "removed" && (
            <>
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
              <ConfirmButton
                variant="ghost"
                size="icon-sm"
                aria-label={t.admin.removeOne.replace("{title}", l.title)}
                title={t.admin.removeQuestion.replace("{title}", l.title)}
                body={t.admin.removeListingBody}
                action={t.admin.remove}
                onConfirm={async () => list.patch(await removeAdminListing(l.id))}
              >
                <Trash2 aria-hidden="true" />
              </ConfirmButton>
            </>
          )
        }
      />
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
