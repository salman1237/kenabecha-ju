import Link from "next/link";
import type { CSSProperties } from "react";

import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { MoreLink } from "@/components/ui/more-link";
import { SectionHeading } from "@/components/ui/panel";
import { serverGet } from "@/lib/api/server";
import { categoryName } from "@/lib/categories";
import { formatCount, formatNumber } from "@/lib/i18n/format";
import { getTexts } from "@/lib/i18n/server";
import { sectionCopy, sectionDefaults } from "@/lib/sectionCopy";
import type { Category } from "@/types/api";

import type { SectionProps } from "./types";

export async function CategoriesSection({ section }: SectionProps) {
  const [{ locale, t }, categories] = await Promise.all([getTexts(), serverGet<Category[]>("/categories")]);
  if (!categories?.length) return null;
  const copy = sectionCopy(section, locale, sectionDefaults("categories", t));
  // One full row on a desktop, or two when there are many.
  const columns = categories.length > 9 ? Math.ceil(categories.length / 2) : categories.length;

  return (
    <section className="wrap">
      <SectionHeading
        large
        title={copy("title")}
        action={<MoreLink href="/listings">{t.sections.viewAll}</MoreLink>}
      />
      <ul
        className="grid grid-cols-3 gap-2.5 md:grid-cols-5 md:gap-3.5 xl:grid-cols-(--columns)"
        style={{ "--columns": `repeat(${columns}, minmax(0, 1fr))` } as CSSProperties}
      >
        {categories.map((category) => (
          <li key={category.id}>
            <Link
              href={`/listings?category=${category.slug}`}
              className="flex h-full flex-col items-center gap-2 rounded-[20px] bg-surface px-1.5 pt-4 pb-3 text-center text-[1rem] leading-[1.2] font-semibold transition-transform duration-250 ease-snap hover:-translate-y-1 md:pt-5 md:pb-3.5 md:text-base"
            >
              <CategoryIcon icon={category.icon} slug={category.slug} />
              <span>{categoryName(category.name, t)}</span>
              <span className="mt-auto text-sm font-normal text-ink2">
                <span aria-hidden="true">{formatNumber(category.listing_count, locale)}</span>
                <span className="sr-only">{formatCount(category.listing_count, t.counts.listings, locale)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
