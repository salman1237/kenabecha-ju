"use client";

import { ArrowLeft, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { LoginNeeded } from "@/components/auth/LoginNeeded";
import { ListingForm } from "@/components/listings/ListingForm";
import { DeleteListing, StatusPanel } from "@/components/listings/ListingStatus";
import { FormSkeleton } from "@/components/listings/NewListing";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getListing } from "@/lib/api/listings";
import { translateApiError } from "@/lib/i18n/errors";
import type { Listing } from "@/types/api";

/** Everything that can be changed about a listing, in one place. */
export function EditListing({ id }: { id: string }) {
  const { t, fmt } = useLanguage();
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [listing, setListing] = useState<Listing | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const signedIn = !!user;

  const load = useCallback(() => {
    setFailed(null);
    getListing(id).then(setListing, setFailed);
  }, [id]);
  useEffect(() => {
    if (!signedIn) return;
    getListing(id).then(setListing, setFailed);
  }, [id, signedIn]);

  if (!isLoading && !user) return <LoginNeeded next={`/listings/${id}/edit`} />;
  if (failed)
    return (
      <div className="wrap max-w-2xl py-10 md:py-16">
        <ErrorState title={t.listing.failed} description={translateApiError(failed, t)} onRetry={load} />
      </div>
    );
  if (!listing) return <FormSkeleton title={t.listingForm.editTitle} />;
  if (!listing.can_manage)
    return (
      <div className="wrap max-w-2xl py-10 md:py-16">
        <EmptyState
          icon={Lock}
          title={t.errors.forbidden}
          action={<ButtonLink href={`/listings/${id}`}>{t.listingForm.view}</ButtonLink>}
        />
      </div>
    );

  // The answers to a change of status leave out who may manage it.
  const update = (next: Listing) => setListing({ ...next, can_manage: true });

  return (
    <div className="wrap max-w-[1184px] pt-4 pb-24 md:pt-7">
      <Link
        href="/dashboard/listings"
        className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink2 hover:text-ink"
      >
        <ArrowLeft className="size-[19px]" aria-hidden="true" />
        {t.nav.myListings}
      </Link>
      <div className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-1 md:mb-[34px]">
        <h1 className="t-h1">{t.listingForm.editTitle}</h1>
        {listing.view_count > 0 && <p className="text-ink2">{fmt.count(listing.view_count, t.counts.seen)}</p>}
      </div>
      <div className="mb-8 lg:pr-[376px]">
        <StatusPanel listing={listing} onChange={update} />
      </div>
      <ListingForm
        listing={listing}
        onListingChange={update}
        onDone={(saved) => {
          toast.success(t.listingForm.saved);
          router.push(`/listings/${saved.id}`);
        }}
      />
      <div className="lg:pr-[376px]">
        <section className="mt-10 rounded-3xl px-[18px] py-5 shadow-[inset_0_0_0_1.5px_var(--line)] md:mt-14 md:p-7">
          <h2 className="t-h3">{t.listingForm.deleteTitle}</h2>
          <p className="mt-1.5 mb-4 text-ink2">{t.listingForm.deleteHint}</p>
          <DeleteListing listing={listing} size="sm" />
        </section>
      </div>
    </div>
  );
}
