import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { ListingPrice } from "@/components/listings/ListingPrice";
import { Hanging } from "@/components/ui/hanging";
import { SmartImage } from "@/components/ui/SmartImage";
import { categoryName } from "@/lib/categories";
import { getTexts } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import type { Category, Listing } from "@/types/api";

/** Where the photos hang: left % / top px / width %, the turn in degrees, the wait in seconds, width by height. */
export type Place = [left: number, top: number, width: number, turn: number, delay: number, ratio: number];
const PLACES: Place[] = [
  [0, 40, 42, -1.8, 0, 1],
  [46, 62, 25, 2.2, 0.15, 0.8],
  [76, 36, 28, -1.5, 0.3, 0.86],
  [5, 350, 26, 1.6, 0.45, 0.96],
  [37, 336, 32, -1.4, 0.6, 1.04],
  [74, 344, 25, 1.8, 0.75, 0.94],
];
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

/** The line on the balcony, on the home page. */
export function Clothesline({ listings, categories }: { listings: Listing[]; categories: Category[] }) {
  return (
    <div className="relative mt-7 h-[212px] self-start md:-mt-[38px] md:h-[540px]">
      <svg
        viewBox="0 0 100 540"
        preserveAspectRatio="none"
        fill="none"
        stroke="#e9ddb8"
        strokeWidth="3"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[540px] w-full overflow-visible"
      >
        <path d="M-150 -52 Q-62 62 21 40 Q40 66 58.500 62 Q75 62 90 36 Q110 30 130 -20" vectorEffect="non-scaling-stroke" />
        <path
          d="M-6 316 Q6 344 18 348 Q36 356 53 334 Q70 352 86 342 Q106 340 130 300"
          vectorEffect="non-scaling-stroke"
          className="max-md:hidden"
        />
      </svg>
      <span
        aria-hidden="true"
        className="absolute top-[307px] left-[-7.5%] size-4 rounded-full bg-[#e9ddb8] shadow-[inset_0_0_0_5px_var(--pad),0_0_0_3px_#e9ddb8] max-md:hidden"
      />
      <OnTheLine
        places={PLACES}
        listings={listings}
        categories={categories}
        sizes="(max-width: 820px) 42vw, 270px"
        itemClassName={(i) => (i > 2 ? "max-md:hidden" : undefined)}
      />
    </div>
  );
}
