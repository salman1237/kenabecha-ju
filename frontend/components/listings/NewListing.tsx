"use client";

import { Info } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { LoginNeeded, ProfileNeeded } from "@/components/auth/LoginNeeded";
import { ListingForm } from "@/components/listings/ListingForm";
import { ListingPrice } from "@/components/listings/ListingPrice";
import { Button, ButtonLink } from "@/components/ui/button";
import { ShareButton } from "@/components/ui/ShareButton";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import type { Listing } from "@/types/api";

export function NewListing({ shopId }: { shopId?: string }) {
  const { t } = useLanguage();
  const { user, isLoading } = useAuth();
  const [live, setLive] = useState<{ listing: Listing; photosMissing: boolean } | null>(null);
  const [round, setRound] = useState(0);
  const here = shopId ? `/listings/new?shop_id=${encodeURIComponent(shopId)}` : "/listings/new";

  if (isLoading) return <FormSkeleton title={t.listingForm.createTitle} />;
  if (!user) return <LoginNeeded next={here} />;
  // Whoever sells for themselves has to be a verified student. In a shop, the server asks the shop's team.
  if (!shopId && !user.profile_complete) return <ProfileNeeded next={here} />;
  if (live)
    return (
      <Live
        {...live}
        onAgain={() => {
          setLive(null);
          setRound(round + 1);
          window.scrollTo({ top: 0 });
        }}
      />
    );

  return (
    <div className="wrap max-w-[1184px] pt-7 pb-24 md:pt-10">
      <h1 className="t-h1 mb-6 md:mb-[34px]">{t.listingForm.createTitle}</h1>
      <ListingForm
        key={round}
        defaultShopId={shopId}
        onDone={(listing, photosMissing) => {
          setLive({ listing, photosMissing });
          window.scrollTo({ top: 0 });
        }}
      />
    </div>
  );
}

/** Right after publishing. */
function Live({ listing, photosMissing, onAgain }: { listing: Listing; photosMissing: boolean; onAgain: () => void }) {
  const { t } = useLanguage();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  const [before, after] = t.listingForm.liveBody.split("{title}");
  return (
    <div className="wrap grid max-w-[640px] justify-items-center gap-3.5 pt-16 pb-24 text-center md:pt-[104px]">
      <ListingPrice listing={listing} size="xl" className="animate-swing [animation-duration:1.4s]" />
      <h1 ref={title} tabIndex={-1} className="t-h1 mt-3 outline-none">
        {t.listingForm.liveTitle}
      </h1>
      <p className="t-lead max-w-full break-words">
        {before}
        <b className="font-semibold text-ink">{listing.title}</b>
        {after}
      </p>
      {photosMissing && (
        <p className="flex items-start gap-2.5 rounded-lg bg-pollen-soft px-4 pt-[13px] pb-[11px] text-left">
          <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {t.listingForm.livePhotosMissing}
        </p>
      )}
      <div className="mt-2 flex flex-wrap justify-center gap-2.5">
        <ButtonLink href={photosMissing ? `/listings/${listing.id}/edit` : `/listings/${listing.id}`}>
          {photosMissing ? t.listingForm.addPhotos : t.listingForm.view}
        </ButtonLink>
        <ShareButton
          size="default"
          title={listing.title}
          text={t.listing.shareText.replace("{title}", listing.title)}
          path={`/listings/${listing.id}`}
        />
        <Button variant="ghost" onClick={onAgain}>
          {t.listingForm.another}
        </Button>
      </div>
    </div>
  );
}

export function FormSkeleton({ title }: { title: string }) {
  return (
    <div className="wrap max-w-[1184px] pt-7 pb-24 md:pt-10" aria-busy="true">
      <h1 className="t-h1 mb-6 md:mb-[34px]">{title}</h1>
      <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-6">
          <Skeleton className="h-8 w-40" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Skeleton className="aspect-square rounded-xl" />
            <Skeleton className="aspect-square rounded-xl" />
          </div>
          <Skeleton className="h-[52px] rounded-lg" />
          <Skeleton className="h-40 rounded-lg" />
        </div>
        <Skeleton className="h-[420px] rounded-3xl max-lg:hidden" />
      </div>
    </div>
  );
}
