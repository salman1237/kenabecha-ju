"use client";

import { Search, Store } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ShopTile } from "@/components/shops/ShopTile";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getShops } from "@/lib/api/shops";
import { categoryName } from "@/lib/categories";
import type { Shop } from "@/types/api";

const SORTS = {
  newest: (a: Shop, b: Shop) => +new Date(b.created_at) - +new Date(a.created_at),
  // A shop without a rating comes last, not as the worst one.
  rating: (a: Shop, b: Shop) => (b.average_rating ?? -1) - (a.average_rating ?? -1),
  listings: (a: Shop, b: Shop) => b.listing_count - a.listing_count,
};

/** A campus has few shops, so all of them are here at once and finding one needs no trip to the server. */
export function ShopList({ first }: { first: Shop[] }) {
  const { t, fmt } = useLanguage();
  const { user } = useAuth();
  const [shops, setShops] = useState(first);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<keyof typeof SORTS>("newest");

  // The server does not know who is looking. Which shops they follow comes with the same list, asked for by them.
  const userId = user?.id;
  useEffect(() => {
    if (userId) getShops(100).then(setShops).catch(() => {});
  }, [userId]);

  const visible = useMemo(() => {
    const wish = q.trim().toLowerCase();
    const found = (s: Shop) =>
      [s.shop_name, s.shop_type, s.shop_type && categoryName(s.shop_type, t)].some((text) =>
        text?.toLowerCase().includes(wish),
      );
    return shops.filter((s) => !wish || found(s)).sort(SORTS[sort]);
  }, [shops, q, sort, t]);

  const follow = (id: string, following: boolean) =>
    setShops((all) =>
      all.map((s) =>
        s.id === id ? { ...s, is_following: following, follower_count: s.follower_count + (following ? 1 : -1) } : s,
      ),
    );

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 md:mb-9">
        <div>
          <h1 className="t-h1">{t.shops.title}</h1>
          <p className="t-lead mt-2">{t.shops.lead}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2.5 md:w-auto">
          <span className="relative min-w-60 flex-1 md:w-[274px]">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink2" aria-hidden="true" />
            <Input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.shops.searchShops}
              aria-label={t.shops.searchShops}
              className="min-h-12 pl-[46px]"
            />
          </span>
          <NativeSelect
            aria-label={t.browse.sortBy}
            value={sort}
            onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}
            wrapperClassName="flex-1 basis-44 md:w-[200px] md:flex-none"
            className="min-h-12 font-[560]"
          >
            <option value="newest">{t.shops.sortNewest}</option>
            <option value="rating">{t.shops.sortRating}</option>
            <option value="listings">{t.shops.sortListings}</option>
          </NativeSelect>
        </div>
      </div>
      <p className="sr-only" role="status">
        {q && fmt.number(visible.length)}
      </p>
      {shops.length > 0 && !visible.length ? (
        <EmptyState
          icon={Store}
          title={t.shops.noResults}
          description={t.shops.noResultsBody}
          action={<Button onClick={() => setQ("")}>{t.browse.clear}</Button>}
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-x-6 gap-y-7">
          {visible.map((shop) => (
            <ShopTile key={shop.id} shop={shop} onFollow={(following) => follow(shop.id, following)} />
          ))}
          <OwnShop />
        </div>
      )}
    </>
  );
}

/** The empty place at the end of the row. */
function OwnShop() {
  const { t } = useLanguage();
  return (
    <aside className="relative flex min-h-80 flex-col items-start justify-end overflow-hidden rounded-3xl bg-pad p-7 text-on-pad">
      <svg viewBox="0 0 300 100" className="absolute inset-x-0 top-0 w-full" aria-hidden="true">
        <path d="M-10 14 Q150 58 310 10" fill="none" stroke="#e9ddb8" strokeWidth="2.6" />
        <g transform="rotate(-5 224 32)">
          <path d="M221 26h7v18h-7z" fill="#f2c879" />
          <path d="M212 44H237L246 52V88H203V52Z" fill="#ffd21f" />
          <circle cx="224.5" cy="53" r="3.6" fill="#0e2b20" />
        </g>
      </svg>
      <h2 className="t-h2">{t.shops.ownTitle}</h2>
      <p className="mt-2 mb-[18px] text-on-pad2">{t.shops.ownBody}</p>
      <ButtonLink href="/shops/dashboard" className="bg-pollen text-on-pollen hover:bg-[#ffdd55]">
        {t.shops.newShop}
      </ButtonLink>
    </aside>
  );
}
