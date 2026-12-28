"use client";

import { Stars } from "@/components/ui/stars";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { personName } from "@/lib/people";
import type { Rating } from "@/types/api";

/** What one buyer wrote. */
export function Review({ review }: { review: Rating }) {
  const { t, fmt } = useLanguage();
  return (
    <div className="flex items-start gap-3.5">
      <UserAvatar name={personName(review.rater, t)} avatarUrl={review.rater.avatar_url} />
      <div className="min-w-0">
        <b className="font-semibold">{personName(review.rater, t)}</b>
        <p className="flex flex-wrap items-center gap-x-2.5 text-sm text-ink2">
          <Stars value={review.stars} label={t.ratings.outOfFive.replace("{n}", fmt.number(review.stars))} />
          {fmt.date(review.created_at)}
        </p>
        {review.review_text && <p className="mt-1.5 wrap-break-word whitespace-pre-line">{review.review_text}</p>}
      </div>
    </div>
  );
}
