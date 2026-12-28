import type { Metadata } from "next";

import { ListingDetail } from "@/components/listings/ListingDetail";
import { ListingCard } from "@/components/listings/ListingCard";
import { ListingJsonLd } from "@/components/seo/ListingJsonLd";
import { MoreLink } from "@/components/ui/more-link";
import { SectionHeading } from "@/components/ui/panel";
import { serverFind, serverGet } from "@/lib/api/server";
import { getTexts } from "@/lib/i18n/server";
import { absoluteUrl, shareImage } from "@/lib/site";
import type { Listing, SellerReviews } from "@/types/api";

type Props = { params: Promise<{ id: string }> };

/** What WhatsApp and Facebook show when someone shares the link. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = encodeURIComponent((await params).id);
  const listing = await serverFind<Listing>(`/listings/${id}`);
  if (!listing) return { robots: { index: false, follow: false } };

  const seller = listing.shop?.shop_name ?? listing.seller.full_name;
  const price =
    listing.price_type === "free"
      ? "Free"
      : listing.price
        ? `৳${Number(listing.price).toLocaleString("en-US")}`
        : null;
  // The price comes first: it decides whether someone taps the link.
  const description = [price, listing.description.replace(/\s+/g, " ").trim()].filter(Boolean).join(" · ").slice(0, 200);
  const images = shareImage(listing.images[0]?.image_url, listing.title);
  const url = absoluteUrl(`/listings/${id}`);
  const title = `${listing.title} — ${seller}`;

  return {
    title: listing.title,
    description,
    alternates: { canonical: url },
    // Sold things stay reachable by their link, but nobody should find them in a search.
    robots: listing.status === "active" ? undefined : { index: false, follow: true },
    openGraph: {
      type: "website",
      title,
      description,
      url,
      images,
    },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images },
  };
}

export default async function ListingPage({ params }: Props) {
  const id = encodeURIComponent((await params).id);
  const [{ t }, listing, reviews, related] = await Promise.all([
    getTexts(),
    serverFind<Listing>(`/listings/${id}`),
    serverGet<SellerReviews>(`/listings/${id}/seller-reviews`),
    serverGet<Listing[]>(`/listings/${id}/related?limit=5`),
  ]);

  return (
    <div className="wrap pt-3.5 pb-16 md:pb-18">
      {listing && <ListingJsonLd listing={listing} />}
      <ListingDetail key={id} id={id} first={listing} reviews={reviews} />
      {!!related?.length && (
        <section className="mt-14 md:mt-18">
          <SectionHeading
            title={t.listing.related}
            action={
              <MoreLink href={listing?.category ? `/listings?category=${listing.category.slug}` : "/listings"}>
                {t.common.viewAll}
              </MoreLink>
            }
          />
          {/* One full row, two on a phone. */}
          <div className="cards max-xl:[&>:nth-child(5)]:hidden md:max-lg:[&>:nth-child(4)]:hidden">
            {related.map((item) => (
              <ListingCard key={item.id} listing={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
