"use client";

import { PriceTag } from "@/components/ui/price-tag";
import { useLanguage } from "@/context/LanguageContext";
import type { Listing } from "@/types/api";

type Priced = Pick<Listing, "price" | "price_type" | "unit" | "status"> & { variants?: { id: string }[] };

/** The tag with the price of a listing: green when it is free, grey when it is sold or taken down. */
export function ListingPrice({
  listing,
  size = "card",
  className,
}: {
  listing: Priced;
  size?: "xs" | "card" | "xl";
  className?: string;
}) {
  const { t, fmt } = useLanguage();
  const free = listing.price_type === "free";
  if (!free && listing.price === null) return null;
  return (
    <PriceTag
      size={size}
      tone={listing.status !== "active" ? "gone" : free ? "free" : undefined}
      // The server keeps the price of a listing with options at the lowest of them.
      before={listing.variants?.length ? t.listing.from : undefined}
      after={!free && listing.unit ? `/${listing.unit}` : undefined}
      className={className}
    >
      {free ? t.common.free : fmt.currency(listing.price ?? 0)}
    </PriceTag>
  );
}
