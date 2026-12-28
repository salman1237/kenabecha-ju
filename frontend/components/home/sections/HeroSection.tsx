import Link from "next/link";

import { Clothesline } from "@/components/home/Clothesline";
import { SearchBox } from "@/components/layout/SearchBox";
import { MoreLink } from "@/components/ui/more-link";
import { serverGet } from "@/lib/api/server";
import { getTexts } from "@/lib/i18n/server";
import { sectionCopy, sectionDefaults } from "@/lib/sectionCopy";
import type { Category, Listing, Page, Tag } from "@/types/api";

import type { SectionProps } from "./types";

export async function HeroSection({ section }: SectionProps) {
  const [{ locale, t }, tags, popular, categories] = await Promise.all([
    getTexts(),
    serverGet<Tag[]>("/tags/trending"),
    serverGet<Page<Listing>>("/listings?sort=popular&limit=12"),
    serverGet<Category[]>("/categories"),
  ]);
  const copy = sectionCopy(section, locale, sectionDefaults("hero", t));

  return (
    <section className="overflow-x-clip bg-pad text-on-pad">
      <div className="wrap grid items-center pt-9 pb-7 md:min-h-[660px] md:grid-cols-[minmax(0,1.04fr)_minmax(0,1fr)] md:gap-12 md:pt-24 md:pb-12">
        <div className="md:pt-7">
          {copy("badge") && <p className="mb-3 font-medium text-on-pad2">{copy("badge")}</p>}
          <h1 className="t-display">{copy("title")}</h1>
          <p className="t-lead mt-5 max-w-[35rem] text-on-pad2!">{copy("subtitle")}</p>
          <SearchBox
            large
            placeholder={copy("searchPlaceholder")}
            buttonLabel={copy("searchButton")}
            className="light mt-6 max-w-[600px] md:mt-[34px]"
          />
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {!!tags?.length && <span className="mr-1 text-on-pad2">{t.sections.trending}</span>}
            {tags?.slice(0, 6).map((tag) => (
              <Link
                key={tag.id}
                href={`/listings?tags=${encodeURIComponent(tag.name)}`}
                className="inline-flex min-h-11 items-center rounded-full px-3.5 pt-0.5 text-[1rem] font-[520] shadow-[inset_0_0_0_1.5px_var(--pad-line)] transition-colors hover:bg-pad2 focus-visible:outline-pollen"
              >
                {tag.name}
              </Link>
            ))}
            <MoreLink href="/listings" className="ml-1.5 text-on-pad focus-visible:outline-pollen">
              {copy("browseAll")}
            </MoreLink>
          </div>
        </div>
        <Clothesline listings={popular?.items ?? []} categories={categories ?? []} />
      </div>
    </section>
  );
}
