"use client";

import { Bookmark } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useSavedListings } from "@/hooks/useSavedListings";
import { cn } from "@/lib/utils";

/** The bookmark on a photo. A ring runs outwards when something is saved. */
export function SaveButton({ listingId, title, className }: { listingId: string; title: string; className?: string }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const { saved, toggle } = useSavedListings();
  const on = saved.has(listingId);

  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${t.listing.save}: ${title}`}
      onClick={() => (user ? toggle(listingId) : router.push(`/login?next=/listings/${listingId}`))}
      className={cn(
        "absolute z-2 grid size-11 place-items-center rounded-full bg-surface text-ink transition-transform duration-200 ease-snap hover:scale-108 active:scale-95",
        "after:absolute after:inset-0 after:rounded-full after:border-3 after:border-flower after:opacity-0",
        "aria-pressed:text-flower aria-pressed:after:animate-ripple",
        className,
      )}
    >
      <Bookmark className={cn("size-[21px]", on && "fill-current")} aria-hidden="true" />
    </button>
  );
}

/** The same as a button with a word, for the page of one item. */
export function SaveAction({ listingId }: { listingId: string }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const { saved, toggle } = useSavedListings();
  const on = saved.has(listingId);
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-pressed={on}
      onClick={() => (user ? toggle(listingId) : router.push(`/login?next=/listings/${listingId}`))}
      className="aria-pressed:text-flower-ink"
    >
      <Bookmark className={cn(on && "fill-current")} aria-hidden="true" />
      {on ? t.listing.saved : t.listing.save}
    </Button>
  );
}
