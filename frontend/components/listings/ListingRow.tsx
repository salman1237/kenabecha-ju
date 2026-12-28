"use client";

import Link from "next/link";

import { ListingPrice } from "@/components/listings/ListingPrice";
import { SmartImage } from "@/components/ui/SmartImage";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";
import type { Listing } from "@/types/api";

/** A listing in one line, for narrow places. */
export function ListingRow({
  listing,
  className,
  onClick,
}: {
  listing: Listing;
  className?: string;
  onClick?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Link
      href={`/listings/${listing.id}`}
      onClick={onClick}
      className={cn(
        "grid grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-surface p-2.5 pr-3.5 transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--ctl)]",
        className,
      )}
    >
      <span className="size-16 overflow-hidden rounded-md">
        <SmartImage src={listing.images[0]?.image_url} alt="" sizes="64px" />
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 leading-snug font-semibold">{listing.title}</span>
        <span className="block truncate text-sm text-ink2">
          {listing.shop?.shop_name ?? listing.pickup_address ?? t.conditions[listing.condition]}
        </span>
      </span>
      <ListingPrice listing={listing} size="xs" />
    </Link>
  );
}
