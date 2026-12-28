"use client";

import { useState } from "react";
import { toast } from "sonner";

import { ListingCard } from "@/components/listings/ListingCard";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";
import { browseListingsPage } from "@/lib/api/listings";
import type { Listing, Page } from "@/types/api";

/** The listings of one shop or one person: the first ones come from the server, the rest on demand. */
export function MoreListings({ first, query, className }: { first: Page<Listing>; query: string; className?: string }) {
  const { t, fmt } = useLanguage();
  const [more, setMore] = useState<Listing[]>([]);
  const [busy, setBusy] = useState(false);
  const known = new Set(first.items.map((l) => l.id));
  const items = [...first.items, ...more.filter((l) => !known.has(l.id))];

  const load = async () => {
    setBusy(true);
    try {
      const page = await browseListingsPage(query, items.length);
      setMore((last) => [...last, ...page.items.filter((l) => !last.some((old) => old.id === l.id))]);
    } catch {
      toast.error(t.browse.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className={className ?? "cards"}>
        {items.map((listing) => (
          <ListingCard key={listing.id} listing={listing} />
        ))}
      </div>
      {items.length < first.total && (
        <div className="mt-11 grid justify-items-center gap-3">
          <Button variant="outline" onClick={load} loading={busy}>
            {t.browse.loadMore}
          </Button>
          <p className="text-sm text-ink2">
            {t.browse.progress.replace("{shown}", fmt.number(items.length)).replace("{total}", fmt.number(first.total))}
          </p>
        </div>
      )}
    </>
  );
}
