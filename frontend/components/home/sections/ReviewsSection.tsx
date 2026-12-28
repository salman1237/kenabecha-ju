import Link from "next/link";

import { Panel, SectionHeading } from "@/components/ui/panel";
import { Stars } from "@/components/ui/stars";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { serverGet } from "@/lib/api/server";
import { formatNumber } from "@/lib/i18n/format";
import { getTexts } from "@/lib/i18n/server";
import { personName } from "@/lib/people";
import { sectionCopy, sectionDefaults } from "@/lib/sectionCopy";
import type { PublicReview } from "@/types/api";

import type { SectionProps } from "./types";

export async function ReviewsSection({ section }: SectionProps) {
  const [{ locale, t }, reviews] = await Promise.all([
    getTexts(),
    serverGet<PublicReview[]>("/public/reviews?limit=6"),
  ]);
  // Real words of real people, or nothing.
  if (!reviews?.length) return null;
  const copy = sectionCopy(section, locale, sectionDefaults("reviews", t));

  return (
    <section className="wrap">
      <SectionHeading large title={copy("title")} description={copy("subtitle")} />
      <div className="cards-slide">
        {reviews.map((review) => (
          <Panel as="article" key={review.id} className="relative flex flex-col gap-4">
            <Stars value={review.stars} label={`${formatNumber(review.stars, locale)}/${formatNumber(5, locale)}`} />
            <blockquote className="flex-1 text-[1.1875rem] leading-[1.45] font-[480]">{review.review_text}</blockquote>
            <div className="flex items-center gap-3">
              <UserAvatar name={personName(review.rater, t)} avatarUrl={review.rater.avatar_url} />
              <p className="min-w-0">
                <span className="block truncate leading-[1.3] font-semibold">{personName(review.rater, t)}</span>
                <Link
                  href={review.target_url}
                  className="block truncate text-sm text-ink2 outline-none after:absolute after:inset-0 after:rounded-3xl hover:text-ink focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-sky"
                >
                  {review.listing_title} · {review.target_name}
                </Link>
              </p>
            </div>
          </Panel>
        ))}
      </div>
    </section>
  );
}
