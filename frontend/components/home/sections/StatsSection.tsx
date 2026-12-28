import { serverGet } from "@/lib/api/server";
import { formatCount, formatNumber } from "@/lib/i18n/format";
import { getTexts } from "@/lib/i18n/server";
import type { PublicStats } from "@/types/api";

/** Has no settings: the numbers come from the database, and the words name them. */
export async function StatsSection() {
  const [{ locale, t }, stats] = await Promise.all([getTexts(), serverGet<PublicStats>("/public/stats")]);
  if (!stats) return null;
  const numbers = [
    [stats.total_users, t.sections.students],
    [stats.total_active_listings, t.sections.activeListings],
    [stats.total_shops, t.sections.campusShops],
    [stats.total_ratings, t.sections.ratingsGiven],
  ] as const;

  return (
    <section aria-label={t.sections.numbers} className="bg-pad2 text-on-pad">
      <ul className="wrap grid grid-cols-2 gap-x-4 gap-y-3 pt-[18px] pb-3.5 md:flex md:flex-wrap md:justify-between md:gap-x-10">
        {numbers.map(([value, words]) => (
          <li key={words} className="flex items-baseline gap-2">
            <b className="t-figure text-[1.875rem]">{formatNumber(value, locale)}</b>
            {formatCount(value, words, locale)}
          </li>
        ))}
      </ul>
    </section>
  );
}
