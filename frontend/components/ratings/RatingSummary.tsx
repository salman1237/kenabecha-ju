"use client";

import { Star } from "lucide-react";

import { Review } from "@/components/ratings/Review";
import { Stars } from "@/components/ui/stars";
import { useLanguage } from "@/context/LanguageContext";
import type { SellerReviews } from "@/types/api";

/** The average, how the stars are spread, and what people wrote. */
export function RatingSummary({ data }: { data: SellerReviews }) {
  const { t, fmt } = useLanguage();
  const { average_rating: average, rating_count: count, breakdown, reviews } = data;
  if (!count || average === null)
    return <p className="max-w-[60ch] text-ink2">{t.ratings.none.replace("{name}", data.target_name)}</p>;

  const outOfFive = (stars: number, text = fmt.number(stars)) => t.ratings.outOfFive.replace("{n}", text);
  return (
    <div className="max-w-[680px]">
      <div className="flex flex-wrap items-center gap-x-10 gap-y-5">
        <div className="grid justify-items-center gap-1.5">
          <span className="t-figure text-[3.25rem]">{fmt.rating(average)}</span>
          <Stars value={average} label={outOfFive(average, fmt.rating(average))} />
          <span className="text-sm text-ink2">{fmt.count(count, t.counts.ratings)}</span>
        </div>
        <ul className="grid min-w-60 flex-1 gap-1.5">
          {[5, 4, 3, 2, 1].map((stars) => {
            const n = breakdown[String(stars)] ?? 0;
            return (
              <li key={stars} className="t-num flex items-center gap-2.5 text-sm" aria-label={`${outOfFive(stars)}: ${fmt.number(n)}`}>
                <span className="w-3 text-right">{fmt.number(stars)}</span>
                <Star className="-mt-0.5 size-4 fill-star text-star" aria-hidden="true" />
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                  <span className="block h-full animate-grow rounded-full bg-star" style={{ width: `${(n / count) * 100}%` }} />
                </span>
                <span className="w-7 text-right text-ink2">{fmt.number(n)}</span>
              </li>
            );
          })}
        </ul>
      </div>
      {reviews.length > 0 && (
        <ul className="mt-7 grid gap-6 border-t border-line pt-7">
          {reviews.map((review) => (
            <li key={review.id}>
              <Review review={review} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
