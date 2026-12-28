"use client";

import { Check, Plus, Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Chip, chipClass } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { SmartImage } from "@/components/ui/SmartImage";
import { useLanguage } from "@/context/LanguageContext";
import { getMyListings } from "@/lib/api/listings";
import { cn } from "@/lib/utils";
import type { Listing } from "@/types/api";

/** The most the server takes. */
export const MAX_ITEMS = 20;

/** The items a post is about, as chips, and a list of the shop's listings to choose from. */
export function ListingPicker({
  shopId,
  value,
  onChange,
}: {
  shopId: string;
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const { t, fmt } = useLanguage();
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let current = true;
    getMyListings(shopId).then(
      (found) => current && setListings(found),
      () => current && setListings([]),
    );
    return () => {
      current = false;
    };
  }, [shopId]);

  const chosen = value.flatMap((id) => listings?.find((l) => l.id === id) ?? []);
  const words = query.trim().toLowerCase();
  const found = (listings ?? []).filter((l) => l.title.toLowerCase().includes(words));
  const full = value.length >= MAX_ITEMS;
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  return (
    <div className="flex flex-wrap gap-2">
      {chosen.map((listing) => (
        <span key={listing.id} className={cn(chipClass, "max-w-full gap-1 pr-0")}>
          <span className="truncate">{listing.title}</span>
          <button
            type="button"
            onClick={() => toggle(listing.id)}
            aria-label={t.posts.removeItem.replace("{name}", listing.title)}
            className="grid size-11 shrink-0 place-items-center rounded-full"
          >
            <X aria-hidden="true" />
          </button>
        </span>
      ))}
      <Popover onOpenChange={() => setQuery("")}>
        <PopoverTrigger render={<Chip />} disabled={!listings}>
          <Plus aria-hidden="true" />
          {t.posts.addItems}
        </PopoverTrigger>
        <PopoverContent align="start" className="md:w-[27.5rem]">
          <PopoverTitle className="sr-only">{t.posts.addItems}</PopoverTitle>
          <div className="sticky top-0 z-1 bg-surface p-3">
            <span className="relative block">
              <Search
                className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink2"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label={t.posts.findItems}
                placeholder={t.posts.findItems}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-12"
              />
            </span>
          </div>
          {found.length ? (
            <ul className="max-h-80 overflow-y-auto px-2 pb-2">
              {found.map((listing) => {
                const on = value.includes(listing.id);
                return (
                  <li key={listing.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      disabled={full && !on}
                      onClick={() => toggle(listing.id)}
                      className="flex min-h-14 w-full items-center gap-3 rounded-[13px] px-2 py-1.5 text-left transition-colors hover:bg-sunk disabled:opacity-50"
                    >
                      <span className="size-11 shrink-0 overflow-hidden rounded-[10px]">
                        <SmartImage src={listing.images[0]?.image_url} alt="" sizes="44px" />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">{listing.title}</span>
                      {on && <Check className="mr-1 size-5 shrink-0 text-leaf" aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-5 pt-1 pb-5 text-ink2">{listings?.length ? t.posts.noMatch : t.posts.noItems}</p>
          )}
        </PopoverContent>
      </Popover>
      <p className="basis-full text-sm text-ink2">{t.posts.itemsHint.replace("{n}", fmt.number(MAX_ITEMS))}</p>
    </div>
  );
}
