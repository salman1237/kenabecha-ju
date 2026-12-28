import Link from "next/link";

import { Rope } from "@/components/home/Clothesline";
import { SearchBox } from "@/components/layout/SearchBox";
import { MoreLink } from "@/components/ui/more-link";
import { serverGet } from "@/lib/api/server";
import { categoryName } from "@/lib/categories";
import { getTexts } from "@/lib/i18n/server";
import { ON_ROPE, pickForRope } from "@/lib/rope";
import { sectionCopy, sectionDefaults } from "@/lib/sectionCopy";
import { cn } from "@/lib/utils";
import type { Category, Listing, Page } from "@/types/api";

import type { SectionProps } from "./types";

export async function HeroSection({ section }: SectionProps) {
  const [{ locale, t }, top, newest, categories] = await Promise.all([
    getTexts(),
    serverGet<Page<Listing>>(`/listings?is_top=true&limit=${ON_ROPE}`),
    serverGet<Page<Listing>>("/listings?limit=60"),
    serverGet<Category[]>("/categories"),
  ]);
  const copy = sectionCopy(section, locale, sectionDefaults("hero", t));

  return (
    <section className="overflow-x-clip bg-pad pb-6 text-on-pad md:pb-16">
      <Rope
        listings={pickForRope(top?.items ?? [], newest?.items ?? [])}
        categories={categories ?? []}
        action={
          <MoreLink href="/listings" className="text-on-pad focus-visible:outline-pollen">
            {copy("browseAll")}
          </MoreLink>
        }
      />
      <div className="wrap mt-3 grid grid-cols-1 gap-5 md:mt-6 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:items-end md:gap-[70px]">
        <div>
          {copy("badge") && <p className="mb-3 font-medium text-on-pad2">{copy("badge")}</p>}
          <h1 className="t-display max-md:text-[clamp(2.125rem,10.9vw,3.25rem)]! max-md:[font-stretch:106%] max-md:bn:text-[clamp(2.125rem,9.6vw,2.875rem)]!">
            {copy("title")}
          </h1>
        </div>
        <div>
          {/* On a phone the things for sale say it already. */}
          <p className="mb-5 text-lg text-on-pad2 max-md:hidden">{copy("subtitle")}</p>
          <SearchBox large placeholder={copy("searchPlaceholder")} buttonLabel={copy("searchButton")} className="light" />
          {!!categories?.length && (
            <ul className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
              {categories.map((category, i) => (
                // A phone scrolls through all of them. The others get one line.
                <li key={category.id} className={cn("shrink-0", i > 3 && "md:hidden")}>
                  <Link
                    href={`/listings?category=${category.slug}`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-pad2 px-4 pt-0.5 text-[1rem] font-[540] whitespace-nowrap transition-colors hover:bg-pad-line focus-visible:-outline-offset-2 focus-visible:outline-pollen"
                  >
                    {categoryName(category.name, t)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
