"use client";

import { Check, CircleCheck, Clock, Handshake, MapPin, Truck } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { ContactPanel, PhoneActions } from "@/components/listings/ContactPanel";
import { ImageGallery } from "@/components/listings/ImageGallery";
import { ListingPrice } from "@/components/listings/ListingPrice";
import { OwnerPanel } from "@/components/listings/OwnerPanel";
import { SaveAction } from "@/components/listings/SaveButton";
import { RatingForm } from "@/components/ratings/RatingForm";
import { RatingSummary } from "@/components/ratings/RatingSummary";
import { ReportButton } from "@/components/ReportButton";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PickCard } from "@/components/ui/checkbox";
import { ChipLink } from "@/components/ui/chip";
import { ErrorState } from "@/components/ui/ErrorState";
import { Panel } from "@/components/ui/panel";
import { PriceTag } from "@/components/ui/price-tag";
import { ShareButton } from "@/components/ui/ShareButton";
import { Skeleton } from "@/components/ui/skeleton";
import { Rate } from "@/components/ui/stars";
import { Status } from "@/components/ui/status";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { ButtonLink } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getListing } from "@/lib/api/listings";
import { getRatingEligibility } from "@/lib/api/ratings";
import { categoryName } from "@/lib/categories";
import type { Listing, SellerReviews } from "@/types/api";

/**
 * One item. The server sends it as a visitor sees it; the browser then asks again as the person who is looking, for
 * the phone number and for what they may do. That second request is also the one that counts them as a viewer.
 */
export function ListingDetail({
  id,
  first,
  reviews,
}: {
  id: string;
  first: Listing | null;
  reviews: SellerReviews | null;
}) {
  const { t, fmt } = useLanguage();
  const { user, isLoading } = useAuth();
  const [own, setOwn] = useState<{ listing: Listing; userId?: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [canRate, setCanRate] = useState(false);
  const [rated, setRated] = useState(false);
  const [optionId, setOptionId] = useState<string | null>(null);

  const userId = user?.id;
  const load = useCallback(
    () =>
      getListing(id)
        .then((listing) => {
          setOwn({ listing, userId });
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [id, userId],
  );
  useEffect(() => {
    if (isLoading) return;
    void load();
    if (userId) getRatingEligibility(id).then((answer) => setCanRate(answer.can_rate)).catch(() => {});
  }, [id, isLoading, userId, load]);

  const listing = own?.listing ?? first;
  if (!listing)
    return failed ? (
      <ErrorState className="mt-6" title={t.listing.failed} description={t.errors.network} onRetry={load} />
    ) : (
      <DetailSkeleton />
    );

  const { shop, seller, variants } = listing;
  const manages = own?.userId === userId && !!own?.listing.can_manage;
  const sellerName = shop?.shop_name ?? seller.full_name;
  const sellerHref = shop ? `/shops/${shop.slug}` : `/profile/${seller.id}`;
  const option = variants.find((v) => v.id === optionId) ?? variants.find((v) => v.is_available);
  const active = listing.status === "active";
  const category = listing.category ? categoryName(listing.category.name, t) : listing.custom_category;
  const pickup = listing.fulfillment_type !== "delivery";
  const delivery = listing.fulfillment_type !== "pickup";

  const price = (size: "card" | "xl", className?: string) =>
    option ? (
      <PriceTag
        size={size}
        tone={active ? undefined : "gone"}
        after={option.unit ? `/${option.unit}` : undefined}
        className={className}
      >
        {fmt.currency(option.price)}
      </PriceTag>
    ) : (
      <ListingPrice listing={listing} size={size} className={className} />
    );

  const facts: [string, React.ReactNode][] = [
    ...(category ? ([[t.browse.category, category]] satisfies [string, string][]) : []),
    [t.listing.condition, shop ? t.conditions.new : t.conditions[listing.condition]],
    [t.listing.priceType, t.common[listing.price_type]],
    ...(listing.unit ? ([[t.listing.soldPer, listing.unit]] satisfies [string, string][]) : []),
    [t.listing.fulfillment, t.common[listing.fulfillment_type]],
    ...(pickup ? ([[t.listing.pickupAddress, listing.pickup_address ?? t.listing.askSeller]] satisfies [string, string][]) : []),
    [t.listing.listed, fmt.date(listing.created_at)],
    [t.listing.views, fmt.number(listing.view_count)],
    // To a buyer this date would read as pressure to hurry. It is only the day the seller has to renew it.
    ...(manages && listing.expires_at ? ([[t.listing.expires, fmt.date(listing.expires_at)]] satisfies [string, string][]) : []),
    [t.listing.status, t.statuses[listing.status]],
  ];

  return (
    <>
      <Breadcrumbs
        items={[
          { label: t.nav.browseShort, href: "/listings" },
          ...(category
            ? [{ label: category, href: listing.category ? `/listings?category=${listing.category.slug}` : undefined }]
            : []),
        ]}
      />

      <div className="mt-2.5 grid gap-7 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-14 lg:gap-y-11">
        <ImageGallery images={listing.images} title={listing.title} />

        <section aria-label={t.listing.priceAndSeller} className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <h1 className="t-h1 text-[clamp(1.6875rem,2.7vw,2.25rem)] text-pretty wrap-break-word">{listing.title}</h1>
          <div className="mt-[18px] flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
            {price("xl", active ? "animate-swing [animation-delay:0.25s]" : undefined)}
            {listing.price_type !== "free" && <span className="text-ink2">{t.common[listing.price_type]}</span>}
            {!active && (
              <Status tone="off" icon={Handshake}>
                {t.statuses[listing.status]}
              </Status>
            )}
          </div>

          {variants.length > 0 && (
            <fieldset className="mt-[26px] grid gap-2">
              <legend className="mb-2.5 font-semibold">{t.listing.chooseOption}</legend>
              {variants.map((v) => (
                <PickCard
                  key={v.id}
                  name="option"
                  value={v.id}
                  title={v.name}
                  disabled={!v.is_available}
                  checked={v === option}
                  onChange={() => setOptionId(v.id)}
                  icon={
                    <span className="t-num font-bold">
                      {v.is_available
                        ? fmt.currency(v.price) + (v.unit ? `/${v.unit}` : "")
                        : t.listing.unavailableOption}
                    </span>
                  }
                  className="min-h-[58px] py-[17px] has-disabled:cursor-not-allowed has-disabled:bg-transparent has-disabled:text-ink2"
                />
              ))}
            </fieldset>
          )}

          <ul className="mt-[26px] grid gap-3 [&_svg]:mt-px [&_svg]:size-[22px] [&_svg]:shrink-0 [&_svg]:text-leaf [&>li]:flex [&>li]:gap-3.5">
            {!shop && (
              <li>
                <CircleCheck aria-hidden="true" />
                <b className="font-semibold">
                  {t.listing.inCondition.replace("{condition}", t.conditions[listing.condition])}
                </b>
              </li>
            )}
            {pickup && (
              <li>
                <MapPin aria-hidden="true" />
                <p className="min-w-0">
                  <b className="font-semibold">{t.listing.pickup}</b>
                  <br />
                  <span className="text-ink2">{listing.pickup_address ?? t.listing.askSeller}</span>
                </p>
              </li>
            )}
            {delivery && (
              <li>
                <Truck aria-hidden="true" />
                <p className="min-w-0">
                  <b className="font-semibold">{t.listing.delivery}</b>
                  <br />
                  <span className="text-ink2">{t.listing.deliveryNote}</span>
                </p>
              </li>
            )}
            <li className="text-ink2">
              <Clock aria-hidden="true" />
              {/* A minute may pass between the server and the browser. */}
              <span suppressHydrationWarning>
                {t.listing.listedWhen.replace("{when}", fmt.relativeTime(listing.created_at))} ·{" "}
                {fmt.count(listing.view_count, t.counts.seen)}
              </span>
            </li>
          </ul>

          <Panel as="div" className="mt-[26px] grid grid-cols-[minmax(0,1fr)] gap-[18px] p-[18px] md:p-[22px]">
            <div className="flex items-center gap-3.5">
              <UserAvatar
                name={sellerName}
                avatarUrl={shop ? shop.logo_url : seller.avatar_url}
                shop={!!shop}
                className="size-14 text-xl"
              />
              <div className="min-w-0 flex-1">
                <Link href={sellerHref} className="t-h4 -my-2.5 flex min-h-11 items-center hover:underline hover:underline-offset-4">
                  <span className="truncate">{sellerName}</span>
                </Link>
                <p className="flex flex-wrap items-center gap-x-3 text-sm text-ink2">
                  {shop ? t.listing.campusShop : t.listing.student}
                  {!!reviews?.rating_count && reviews.average_rating !== null && (
                    <Rate className="text-ink">
                      {fmt.rating(reviews.average_rating)}{" "}
                      <span className="font-normal text-ink2">({fmt.number(reviews.rating_count)})</span>
                    </Rate>
                  )}
                </p>
              </div>
              <ButtonLink href={sellerHref} variant="outline" size="sm">
                {shop ? t.listing.visitShop : t.listing.profile}
              </ButtonLink>
            </div>
            {manages ? (
              <OwnerPanel listing={listing} onChange={load} />
            ) : (
              <ContactPanel listing={listing} name={shop ? sellerName : sellerName.split(" ")[0]} />
            )}
          </Panel>

          {rated ? (
            <p role="status" className="mt-4 flex items-center gap-2.5 rounded-xl bg-leaf-soft p-4 font-semibold">
              <Check className="size-[22px] text-leaf" aria-hidden="true" />
              {t.ratings.thanks}
            </p>
          ) : (
            canRate && !manages && <RatingForm listingId={listing.id} name={sellerName} onSuccess={() => setRated(true)} />
          )}

          {!manages && (
            <p className="mt-[18px] flex items-start gap-2.5 text-sm text-ink2">
              <Handshake className="size-[22px] shrink-0 text-leaf" aria-hidden="true" />
              {t.listing.meetFirst}
            </p>
          )}
          <div className="mt-2.5 -ml-3.5 flex flex-wrap gap-1">
            {!manages && <SaveAction listingId={listing.id} />}
            <ShareButton title={listing.title} text={t.listing.shareText.replace("{title}", listing.title)} variant="ghost" />
            {!manages && <ReportButton targetType="listing" targetId={listing.id} />}
          </div>
        </section>

        <section aria-label={t.listing.about} className="min-w-0">
          <Tabs defaultValue="description">
            <TabsList>
              <TabsTrigger value="description">{t.listing.description}</TabsTrigger>
              <TabsTrigger value="details">{t.listing.details}</TabsTrigger>
              <TabsTrigger value="reviews">
                {t.listing.reviews} {!!reviews?.rating_count && fmt.number(reviews.rating_count)}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="description" className="max-w-[680px]">
              <p className="text-lg leading-[1.6] wrap-break-word whitespace-pre-wrap">{listing.description}</p>
              {listing.tags.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {listing.tags.map((tag) => (
                    <ChipLink key={tag.id} href={`/listings?tags=${encodeURIComponent(tag.name)}`}>
                      {tag.name}
                    </ChipLink>
                  ))}
                </div>
              )}
            </TabsContent>
            <TabsContent value="details">
              <dl className="grid grid-cols-[minmax(7rem,12.5rem)_minmax(0,1fr)] gap-x-5 gap-y-3.5">
                {facts.map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-ink2">{label}</dt>
                    <dd className="font-medium wrap-break-word">{value}</dd>
                  </div>
                ))}
              </dl>
            </TabsContent>
            <TabsContent value="reviews">
              {reviews ? <RatingSummary data={reviews} /> : <p className="text-ink2">{t.errors.network}</p>}
            </TabsContent>
          </Tabs>
        </section>
      </div>

      <PhoneActions listing={listing} manages={manages}>
        {price("card")}
      </PhoneActions>
    </>
  );
}

function DetailSkeleton() {
  return (
    <div className="mt-6 grid gap-7 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)] lg:gap-x-14">
      <Skeleton className="aspect-[1/0.84] rounded-3xl" />
      <div className="grid content-start gap-4">
        <Skeleton className="h-9 w-4/5" />
        <Skeleton className="h-14 w-40" />
        <Skeleton className="h-28" />
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    </div>
  );
}
