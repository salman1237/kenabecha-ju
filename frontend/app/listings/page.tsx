import type { Metadata } from "next";

import { BrowseListings } from "@/components/listings/BrowseListings";
import { serverGet } from "@/lib/api/server";
import { PAGE_SIZE, browseQuery, readBrowseState } from "@/lib/browse";
import { getTexts } from "@/lib/i18n/server";
import type { Category, Listing, Page, Tag } from "@/types/api";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTexts();
  return { title: t.browse.title, description: t.browse.subtitleCount, alternates: { canonical: "/listings" } };
}

/** The first page of results comes with the HTML. From then on the browser asks for what a filter changes. */
export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams))
    for (const one of [value ?? []].flat()) params.append(key, one);
  const query = browseQuery(readBrowseState(params));

  const [{ t }, page, everything, categories, tags] = await Promise.all([
    getTexts(),
    serverGet<Page<Listing>>(`/listings?${query}&limit=${PAGE_SIZE}`),
    serverGet<Page<Listing>>("/listings?limit=1"),
    serverGet<Category[]>("/categories"),
    serverGet<Tag[]>("/tags/trending"),
  ]);

  return (
    <div className="wrap pt-6 pb-16 md:pt-10 md:pb-22">
      <h1 className="t-h1">{t.browse.title}</h1>
      <p className="mt-1.5 text-ink2">{t.browse.subtitleCount}</p>
      <BrowseListings
        first={{ query, page }}
        total={everything?.total ?? null}
        categories={categories ?? []}
        tags={tags ?? []}
      />
    </div>
  );
}
