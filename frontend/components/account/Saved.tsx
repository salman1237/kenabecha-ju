"use client";

import { Bookmark } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ListingCard } from "@/components/listings/ListingCard";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageTitle } from "@/components/ui/page-title";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/context/LanguageContext";
import { useSavedListings } from "@/hooks/useSavedListings";
import { getSavedListings } from "@/lib/api/dashboard";
import type { Listing } from "@/types/api";

/** What a person has bookmarked. The bookmark on each card takes it out again, and a note offers it back. */
export function Saved() {
  const { t, fmt } = useLanguage();
  const { saved, toggle } = useSavedListings();
  const [items, setItems] = useState<Listing[] | null>(null);
  const [failed, setFailed] = useState(false);
  /** Taken out while this page was open. The list of bookmarks loads on its own, so its first answer is no removal. */
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const before = useRef(saved);

  const load = useCallback(() => {
    getSavedListings().then(
      (found) => {
        setItems(found);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, []);
  useEffect(load, [load]);

  useEffect(() => {
    const removed = [...before.current].filter((id) => !saved.has(id));
    const back = [...saved].filter((id) => !before.current.has(id));
    before.current = saved;
    if (!removed.length && !back.length) return;
    setGone((now) => new Set([...now, ...removed].filter((id) => !saved.has(id))));
    if (removed.length === 1)
      toast(t.dashboard.unsaved, { action: { label: t.common.undo, onClick: () => toggle(removed[0]) } });
  }, [saved, toggle, t]);

  const shown = items?.filter((l) => !gone.has(l.id));
  return (
    <>
      <PageTitle lead={!!shown?.length && fmt.count(shown.length, t.counts.listings)}>{t.nav.saved}</PageTitle>
      {shown ? (
        shown.length ? (
          <div className="cards cards-big">
            {shown.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Bookmark}
            title={t.dashboard.noneSaved}
            description={t.dashboard.noneSavedBody}
            action={<ButtonLink href="/listings">{t.dashboard.browse}</ButtonLink>}
          />
        )
      ) : failed ? (
        <ErrorState onRetry={load} />
      ) : (
        <div className="cards cards-big" aria-busy="true" aria-label={t.common.loading}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="aspect-square rounded-2xl" />
          ))}
        </div>
      )}
    </>
  );
}
