"use client";

import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/SmartImage";
import { useLanguage } from "@/context/LanguageContext";
import { useDebounce } from "@/hooks/useDebounce";
import { browseListings } from "@/lib/api/listings";
import { searchShops } from "@/lib/api/shops";

export type TargetKind = "shop" | "listing";
export type Target = { kind: TargetKind; id: string; name: string; image: string | null };

const SHOWN = 6;
const search = async (kind: TargetKind, q: string): Promise<Target[]> =>
  kind === "shop"
    ? (await searchShops(q, SHOWN)).map((s) => ({ kind, id: s.id, name: s.shop_name, image: s.cover_url ?? s.logo_url }))
    : (await browseListings({ q, limit: SHOWN })).items.map((l) => ({
        kind,
        id: l.id,
        name: l.title,
        image: l.images[0]?.image_url ?? null,
      }));

/** Finds the shop or the item that a message opens. Give it a `key` per kind, so that a new kind starts empty. */
export function BroadcastTarget({
  kind,
  value,
  onChange,
}: {
  kind: TargetKind;
  value: Target | null;
  onChange: (target: Target | null) => void;
}) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Target[] | null>(null);
  const words = useDebounce(query.trim());
  const label = kind === "shop" ? t.broadcasts.findShop : t.broadcasts.findListing;

  useEffect(() => {
    let current = true;
    search(kind, words).then(
      (list) => current && setFound(list),
      () => current && setFound([]),
    );
    return () => {
      current = false;
    };
  }, [kind, words]);

  if (value)
    return (
      <div className="flex min-h-14 items-center gap-3 rounded-[15px] bg-sunk py-1.5 pr-1.5 pl-2.5">
        <span className="size-11 shrink-0 overflow-hidden rounded-[10px]">
          <SmartImage src={value.image} alt="" sizes="44px" />
        </span>
        <span className="min-w-0 flex-1 truncate font-semibold">{value.name}</span>
        <Button type="button" variant="ghost" size="icon" aria-label={t.broadcasts.change} onClick={() => onChange(null)}>
          <X aria-hidden="true" />
        </Button>
      </div>
    );

  return (
    <div className="grid gap-2">
      <span className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink2" aria-hidden="true" />
        <Input
          type="search"
          aria-label={label}
          placeholder={label}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-12"
        />
      </span>
      {found === null ? (
        <Skeleton className="h-14 rounded-[13px]" />
      ) : found.length ? (
        <ul>
          {found.map((target) => (
            <li key={target.id}>
              <button
                type="button"
                onClick={() => onChange(target)}
                className="flex min-h-14 w-full items-center gap-3 rounded-[13px] px-2.5 py-1.5 text-left transition-colors hover:bg-sunk"
              >
                <span className="size-11 shrink-0 overflow-hidden rounded-[10px]">
                  <SmartImage src={target.image} alt="" sizes="44px" />
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{target.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-2.5 py-2 text-ink2">{t.admin.noMatch}</p>
      )}
    </div>
  );
}
