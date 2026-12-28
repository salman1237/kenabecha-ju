"use client";

import Link from "next/link";

import { FollowButton } from "@/components/shops/FollowButton";
import { ShopWindow } from "@/components/shops/ShopCard";
import { Rate } from "@/components/ui/stars";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { categoryName } from "@/lib/categories";
import type { Shop } from "@/types/api";

/** A shop on the page of all shops, with room for what it says about itself. */
export function ShopTile({ shop, onFollow }: { shop: Shop; onFollow: (following: boolean) => void }) {
  const { t, fmt } = useLanguage();
  return (
    <article className="relative flex flex-col overflow-hidden rounded-3xl bg-surface transition-transform duration-250 ease-snap focus-within:-translate-y-1 hover:-translate-y-1">
      <ShopWindow shop={shop} />
      <div className="flex flex-1 flex-col px-[22px] pb-[22px]">
        <UserAvatar
          shop
          name={shop.shop_name}
          avatarUrl={shop.logo_url}
          className="z-1 -mt-[26px] size-16 rounded-[17px] text-2xl shadow-[0_0_0_4px_var(--surface)]"
        />
        <h2 className="t-h3 mt-3 wrap-break-word">
          <Link
            href={`/shops/${shop.slug}`}
            className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-sky"
          >
            {shop.shop_name}
          </Link>
        </h2>
        <p className="mt-1 line-clamp-2 flex-1 text-ink2">
          {shop.description || (shop.shop_type && categoryName(shop.shop_type, t))}
        </p>
        <p className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink2">
          {shop.average_rating !== null && (
            <Rate className="text-ink">
              {fmt.rating(shop.average_rating)}
              <span className="font-normal text-ink2">({fmt.number(shop.rating_count)})</span>
            </Rate>
          )}
          <span>{fmt.count(shop.listing_count, t.counts.listings)}</span>
          <span>{fmt.count(shop.follower_count, t.counts.followers)}</span>
        </p>
        <FollowButton
          shop={shop}
          following={shop.is_following}
          onChange={onFollow}
          next="/shops"
          className="relative z-1 mt-4 self-start"
        />
      </div>
    </article>
  );
}
