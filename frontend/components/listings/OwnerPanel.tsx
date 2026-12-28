"use client";

import { Handshake, SquarePen } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { DeleteListing } from "@/components/listings/ListingStatus";
import { Button, ButtonLink } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";
import { markSold } from "@/lib/api/listings";
import { translateApiError } from "@/lib/i18n/errors";
import type { Listing } from "@/types/api";

/** What the seller, or the team of the shop, sees in place of the ways to contact them. */
export function OwnerPanel({ listing, onChange }: { listing: Listing; onChange: () => Promise<void> }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);

  const sold = async () => {
    setBusy(true);
    try {
      await markSold(listing.id);
      await onChange();
    } catch (err) {
      toast.error(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-2.5">
      <p className="font-semibold">{t.listing.yours}</p>
      <ButtonLink href={`/listings/${listing.id}/edit`}>
        <SquarePen aria-hidden="true" />
        {t.listing.editListing}
      </ButtonLink>
      <div className="flex flex-wrap gap-2.5 [&>*]:flex-1">
        {listing.status === "active" && !listing.shop && (
          <Button variant="outline" loading={busy} onClick={sold}>
            <Handshake aria-hidden="true" />
            {t.listing.markSold}
          </Button>
        )}
        <DeleteListing listing={listing} />
      </div>
    </div>
  );
}
