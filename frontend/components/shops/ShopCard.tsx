"use client";

import { Package } from "lucide-react";
import Link from "next/link";

import { Rate } from "@/components/ui/stars";
import { SmartImage } from "@/components/ui/SmartImage";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { categoryName } from "@/lib/categories";
import type { Shop } from "@/types/api";

/** What a shop looks like from outside: three things from its shelves, or its cover while there are not three yet. */
export function ShopWindow({ shop }: { shop: Shop }) {
  const photos = shop.preview_images;
  if (shop.cover_url && photos.length < 3)
    return (
      <span className="block aspect-3/1">
        <SmartImage src={shop.cover_url} alt="" sizes="(max-width: 820px) 84vw, 420px" />
      </span>
    );
  return (
    <span className="grid grid-cols-3 gap-[3px]">
      {[0, 1, 2].map((i) => (
        <span key={i} className="block aspect-square">
          <SmartImage
            src={photos[i]}
            alt=""
            sizes="(max-width: 820px) 28vw, 140px"
            fallback={<Package className="size-7 stroke-[1.6] opacity-60" aria-hidden="true" />}
          />
        </span>
      ))}
    </span>
  );
}

/** A shop in a grid. */
export function ShopCard({ shop }: { shop: Shop }) {
  const { t, fmt } = useLanguage();
  return (
    <Link
      href={`/shops/${shop.slug}`}
      className="block overflow-hidden rounded-3xl bg-surface transition-transform duration-250 ease-snap hover:-translate-y-1"
    >
      <ShopWindow shop={shop} />
      <span className="flex items-center gap-3.5 px-5 pt-[18px] pb-4">
        <UserAvatar shop name={shop.shop_name} avatarUrl={shop.logo_url} className="size-13 text-xl" />
        <span className="min-w-0 flex-1">
          <b className="t-h4 block truncate">{shop.shop_name}</b>
          <span className="block text-sm text-ink2">
            {shop.shop_type && `${categoryName(shop.shop_type, t)} · `}
            {fmt.count(shop.listing_count, t.counts.listings)}
          </span>
        </span>
        {shop.average_rating != null && <Rate>{fmt.rating(shop.average_rating)}</Rate>}
      </span>
    </Link>
  );
}
