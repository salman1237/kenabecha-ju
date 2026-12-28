import Link from "next/link";

import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { RopeBelt } from "@/components/home/RopeBelt";
import { ListingPrice } from "@/components/listings/ListingPrice";
import { Hanging, Peg } from "@/components/ui/hanging";
import { SmartImage } from "@/components/ui/SmartImage";
import { categoryName } from "@/lib/categories";
import { getTexts } from "@/lib/i18n/server";
import { ON_ROPE } from "@/lib/rope";
import { cn } from "@/lib/utils";
import type { Category, Listing } from "@/types/api";

/** Where the photos hang: left % / top px / width %, the turn in degrees, the wait in seconds, width by height. */
export type Place = [left: number, top: number, width: number, turn: number, delay: number, ratio: number];
const TINTS = ["bg-tint-3", "bg-tint-1", "bg-tint-2", "bg-tint-0", "bg-tint-5", "bg-tint-4"];

/** Things that really are for sale, each in its place. Free places show a category, never an invented item. */
export async function OnTheLine({
  places,
  listings,
  categories,
  sizes,
  tags = true,
  itemClassName,
}: {
  places: Place[];
  listings: Listing[];
  categories: Category[];
  sizes: string;
  /** With the price on each photo. */
  tags?: boolean;
  itemClassName?: (index: number) => string | undefined;
}) {
  const { t } = await getTexts();
  const photos = listings.filter((l) => l.images.length > 0).slice(0, places.length);
  return places.map(([left, top, width, turn, delay, ratio], i) => {
    const listing = photos[i];
    const category = categories[i - photos.length];
    if (!listing && !category) return null;
    return (
      <Hanging
        key={i}
        href={listing ? `/listings/${listing.id}` : `/listings?category=${category.slug}`}
        label={listing ? listing.title : categoryName(category.name, t)}
        turn={turn}
        delay={delay}
        style={{ left: `${left}%`, top, width: `${width}%` }}
        className={itemClassName?.(i)}
      >
        <span
          className="block overflow-hidden rounded-xl shadow-[0_22px_40px_-18px_rgb(0_0_0/0.6)]"
          style={{ aspectRatio: ratio }}
        >
          {listing ? (
            <SmartImage src={listing.images[0].image_url} alt="" sizes={sizes} />
          ) : (
            <span className={cn("grid h-full place-items-center", TINTS[i % TINTS.length])}>
              <CategoryIcon icon={category.icon} slug={category.slug} className="size-3/5 dark:**:data-open:stroke-[#16302a]!" />
            </span>
          )}
        </span>
        {listing && tags && (
          <ListingPrice listing={listing} className="absolute! bottom-2.5 -left-1.5 md:bottom-[18px] md:-left-3.5" />
        )}
      </Hanging>
    );
  });
}

/** The rope of the home page, with things that are really for sale. Categories fill it up while there are only a few. */
export async function Rope({ listings, categories, action }: { listings: Listing[]; categories: Category[]; action: React.ReactNode }) {
  const { t } = await getTexts();
  const things = [
    ...listings.map((listing) => ({ key: listing.id, href: `/listings/${listing.id}`, label: listing.title, listing })),
    ...categories.slice(0, Math.max(0, ON_ROPE - listings.length)).map((category) => ({
      key: category.id,
      href: `/listings?category=${category.slug}`,
      label: categoryName(category.name, t),
      category,
    })),
  ];
  return (
    <RopeBelt count={things.length} action={action}>
      {things.map((thing, i) => (
        <div key={thing.key} className="relative w-44 shrink-0 px-[9px] md:w-[max(272px,10.5vw)] md:px-[15px]">
          <svg
            viewBox="0 0 100 26"
            preserveAspectRatio="none"
            fill="none"
            stroke="#e9ddb8"
            strokeWidth="2.5"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[26px] w-full overflow-visible"
          >
            <path d="M0 6Q50 26 100 6" vectorEffect="non-scaling-stroke" />
          </svg>
          <Link
            href={thing.href}
            aria-label={thing.label}
            style={{ animationDelay: `${-1.7 * i}s`, animationDuration: `${4.4 + (i % 3) * 0.8}s` }}
            className={cn(
              "relative block origin-[50%_0] animate-sway rounded-[18px] focus-visible:outline-pollen md:rounded-3xl",
              i % 2 ? "mt-[27px]" : "mt-5",
            )}
          >
            <Peg />
            <span className="block aspect-4/5 overflow-hidden rounded-[inherit] shadow-[0_20px_30px_-16px_rgb(0_0_0/0.65)]">
              {"listing" in thing ? (
                <SmartImage src={thing.listing.images[0].image_url} alt="" sizes="(max-width: 820px) 160px, 245px" eager={i < 3} />
              ) : (
                <span className={cn("grid h-full place-items-center", TINTS[i % TINTS.length])}>
                  <CategoryIcon
                    icon={thing.category.icon}
                    slug={thing.category.slug}
                    className="size-3/5 dark:**:data-open:stroke-[#16302a]!"
                  />
                </span>
              )}
            </span>
            {"listing" in thing && (
              <ListingPrice listing={thing.listing} className="absolute! bottom-3.5 -left-1.5 md:bottom-[18px] md:-left-2.5" />
            )}
          </Link>
        </div>
      ))}
    </RopeBelt>
  );
}
