"use client";

import { Award, Handshake, PackageX, Pause, Star, Store, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { ListingPrice } from "@/components/listings/ListingPrice";
import { SaveButton } from "@/components/listings/SaveButton";
import { SmartImage } from "@/components/ui/SmartImage";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";
import type { Listing, ListingStatus } from "@/types/api";

const STATUS_ICONS: Record<Exclude<ListingStatus, "active">, LucideIcon> = {
  sold: Handshake,
  out_of_stock: PackageX,
  paused: Pause,
  expired: Pause,
  removed: PackageX,
};

/** One word in the corner of the photo. What is gone matters most, then a promotion that runs now. */
function Flag({ listing, className }: { listing: Listing; className?: string }) {
  const { t } = useLanguage();
  const [Icon, text] =
    listing.status !== "active"
      ? [STATUS_ICONS[listing.status], t.statuses[listing.status]]
      : listing.is_featured
        ? [Star, t.listing.featured]
        : listing.is_top
          ? [Award, t.listing.top]
          : [];
  if (!Icon) return null;
  return (
    <span
      className={cn(
        "absolute z-1 inline-flex h-[30px] items-center gap-[5px] rounded-[9px] bg-ink pt-0.5 pr-[11px] pl-2 text-sm font-[580] text-page",
        className,
      )}
    >
      <Icon className="-mt-0.5 size-[17px] text-pollen dark:text-[#7a5b00]" aria-hidden="true" />
      {text}
    </span>
  );
}

const titleLink =
  "outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-sky";

/** A listing in a grid, or as a row in the list view of the browse page. */
export function ListingCard({
  listing,
  view = "grid",
  sizes,
  eager,
}: {
  listing: Listing;
  view?: "grid" | "list";
  /** How wide the photo is, when the grid is not one of ours. */
  sizes?: string;
  /** For the first cards of a page, whose photos are on screen at once. */
  eager?: boolean;
}) {
  const { t, fmt } = useLanguage();
  const { shop, variants } = listing;
  const gone = listing.status !== "active";

  const facts = [
    shop
      ? variants.length > 0 && fmt.count(variants.length, t.counts.options)
      : t.conditions[listing.condition],
    listing.pickup_address || t.common[listing.fulfillment_type],
    listing.price_type === "negotiable" && t.common.negotiable,
  ]
    .filter(Boolean)
    .join(" · ");

  const from = shop ? (
    <>
      <Store className="size-[17px] shrink-0" aria-hidden="true" />
      <span className="truncate">{shop.shop_name}</span>
    </>
  ) : (
    // A minute may pass between the server and the browser.
    <span className="truncate text-ink2" suppressHydrationWarning>
      {listing.seller.full_name} · {fmt.relativeTime(listing.created_at)}
    </span>
  );

  const photo = (
    <SmartImage
      src={listing.images[0]?.image_url}
      alt=""
      eager={eager}
      sizes={sizes ?? (view === "grid" ? "(max-width: 820px) 50vw, 310px" : "150px")}
      className={cn(
        "transition-transform duration-600 ease-glide group-hover/card:scale-[1.045]",
        gone && "opacity-55",
      )}
    />
  );

  if (view === "list")
    return (
      <article className="group/card relative grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-3.5 rounded-[20px] bg-surface p-2.5 pr-[58px] md:grid-cols-[9.25rem_minmax(0,1fr)_auto] md:gap-x-[22px] md:p-3 md:pr-[76px]">
        <span className="row-span-2 block aspect-square overflow-hidden rounded-md md:row-span-1">{photo}</span>
        <Flag listing={listing} className="top-3.5 left-3.5 md:top-5 md:left-5" />
        <div className="min-w-0 max-md:order-last">
          <h3 className="line-clamp-2 leading-[1.32] font-semibold md:text-lg">
            <Link href={`/listings/${listing.id}`} className={titleLink}>
              {listing.title}
            </Link>
          </h3>
          <p className="mt-[3px] line-clamp-2 text-sm text-ink2">{facts}</p>
          <p className="mt-[5px] flex min-w-0 items-center gap-1.5 text-sm">{from}</p>
          <p className="mt-2 line-clamp-1 text-sm text-ink2 max-md:hidden">{listing.description}</p>
        </div>
        <ListingPrice
          listing={listing}
          className="self-end justify-self-start group-hover/card:animate-swing max-md:mb-1.5 md:self-center"
        />
        <SaveButton
          listingId={listing.id}
          title={listing.title}
          className="top-1/2 right-2 -mt-[22px] md:right-4"
        />
      </article>
    );

  return (
    <article className="group/card relative flex min-w-0 flex-col">
      <span className="block aspect-square overflow-hidden rounded-2xl">{photo}</span>
      <Flag listing={listing} className="top-3.5 left-3" />
      <ListingPrice
        listing={listing}
        className="z-1 -mt-5 ml-2 self-start group-hover/card:animate-swing md:-mt-[22px] md:ml-2.5"
      />
      <h3 className="mt-[11px] line-clamp-2 leading-[1.32] font-semibold">
        <Link href={`/listings/${listing.id}`} className={titleLink}>
          {listing.title}
        </Link>
      </h3>
      <p className="mt-[3px] line-clamp-2 text-sm text-ink2">{facts}</p>
      <p className="mt-[5px] flex min-w-0 items-center gap-1.5 text-sm">{from}</p>
      <SaveButton listingId={listing.id} title={listing.title} className="top-2.5 right-2.5" />
    </article>
  );
}
