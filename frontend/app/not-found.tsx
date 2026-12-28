import { House, Search } from "lucide-react";
import type { Metadata } from "next";

import { OnTheLine, type Place } from "@/components/home/Clothesline";
import { ListingCard } from "@/components/listings/ListingCard";
import { ButtonLink } from "@/components/ui/button";
import { Peg } from "@/components/ui/hanging";
import { MoreLink } from "@/components/ui/more-link";
import { SectionHeading } from "@/components/ui/panel";
import { PriceTag } from "@/components/ui/price-tag";
import { serverGet } from "@/lib/api/server";
import { getTexts } from "@/lib/i18n/server";
import type { Category, Listing, Page } from "@/types/api";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.errorPages.notFoundTitle };
}

const BESIDE: Place[] = [
  [8.5, 52, 11.7, -2, 0, 1],
  [25, 79, 12.4, 1.5, 0.15, 1],
  [62.6, 79, 12.4, -1.5, 0.45, 1],
  [79.8, 52, 11.7, 2, 0.6, 1],
];

/** For a wrong link, and for an item, shop, post or person that is no longer there: an empty place on the line. */
export default async function NotFound() {
  // The page is useful without both lists, so an API that is away does not matter here.
  const [{ t }, page, categories] = await Promise.all([
    getTexts(),
    serverGet<Page<Listing>>("/listings?sort=newest&limit=8"),
    serverGet<Category[]>("/categories"),
  ]);
  const listings = page?.items ?? [];

  return (
    <>
      <section className="relative overflow-hidden bg-pad text-center text-on-pad">
        <div className="relative mx-auto h-[244px] max-w-[100rem] md:h-[348px]">
          <svg
            viewBox="0 0 100 348"
            preserveAspectRatio="none"
            fill="none"
            stroke="#e9ddb8"
            strokeWidth="3"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
          >
            <path d="M-80 -60 Q-20 -40 -4 6 C14 62 30 80 50 80 S86 62 104 6 Q120 -40 180 -60" vectorEffect="non-scaling-stroke" />
          </svg>
          <OnTheLine
            places={BESIDE}
            listings={listings}
            categories={categories ?? []}
            sizes="200px"
            tags={false}
            itemClassName={() => "max-md:hidden"}
          />
          <div className="absolute top-[70px] left-1/2 w-40 -translate-x-1/2 md:top-[91px] md:w-[214px]">
            <span className="relative block" aria-hidden="true">
              <Peg />
              <span className="grid aspect-square place-items-center rounded-xl border-[2.5px] border-dashed border-[#5e8a72]">
                <PriceTag size="xl" className="animate-swing [animation-delay:0.6s]">
                  {t.errorPages.gone}
                </PriceTag>
              </span>
            </span>
          </div>
        </div>
        <div className="wrap pt-5 pb-16 md:pb-[76px]">
          <h1 className="t-display text-[clamp(2.375rem,5vw,4rem)]">{t.errorPages.notFoundTitle}</h1>
          <p className="t-lead mx-auto mt-3.5 mb-7 max-w-[46ch] text-on-pad2">{t.errorPages.notFoundBody}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink size="lg" href="/listings">
              <Search aria-hidden="true" />
              {t.errorPages.browse}
            </ButtonLink>
            <ButtonLink
              size="lg"
              variant="outline"
              href="/"
              className="border-[#7fa08f] bg-transparent text-on-pad hover:border-on-pad hover:bg-pad2 hover:text-on-pad"
            >
              <House aria-hidden="true" />
              {t.errorPages.goHome}
            </ButtonLink>
          </div>
        </div>
      </section>
      {listings.length > 0 && (
        <section className="wrap py-14 md:pt-16 md:pb-[84px]">
          <SectionHeading
            large
            title={t.sections.latestPicks}
            action={<MoreLink href="/listings?sort=newest">{t.sections.viewAll}</MoreLink>}
          />
          <div className="cards-big">
            {listings.slice(0, 4).map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
