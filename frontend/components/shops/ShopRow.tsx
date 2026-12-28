"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { categoryName } from "@/lib/categories";
import type { Shop } from "@/types/api";

/** A shop in one line, for narrow places. */
export function ShopRow({ shop, onClick }: { shop: Shop; onClick?: () => void }) {
  const { t, fmt } = useLanguage();
  return (
    <Link
      href={`/shops/${shop.slug}`}
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl bg-surface p-2.5 pr-3.5 transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--ctl)]"
    >
      <UserAvatar shop name={shop.shop_name} avatarUrl={shop.logo_url} className="size-14" sizes="56px" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 leading-snug font-semibold">{shop.shop_name}</span>
        <span className="block truncate text-sm text-ink2">
          {shop.shop_type && `${categoryName(shop.shop_type, t)} · `}
          {fmt.count(shop.listing_count, t.counts.listings)}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink2" aria-hidden="true" />
    </Link>
  );
}
