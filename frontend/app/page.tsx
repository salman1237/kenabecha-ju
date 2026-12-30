import type { Metadata } from "next";

import { HomeSections } from "@/components/home/HomeSections";
import { SiteJsonLd } from "@/components/seo/ListingJsonLd";
import { serverGet } from "@/lib/api/server";
import type { PageSection, SectionType } from "@/types/api";

/**
 * The home page is put together from the `page_sections` table, so an admin can reorder, reword or hide any part of
 * it without a deploy. It is built for every visit: the arrangement is data, and there is no API to ask while the
 * Docker image is being built.
 */
export const dynamic = "force-dynamic";

/** The sections as the migrations made them, for when the API does not answer: an old arrangement beats a blank page. */
const FALLBACK_TYPES: SectionType[] = [
  "hero",
  "stats",
  "top_products",
  "latest_listings",
  "phone_app",
  "featured_shops",
  "categories",
  "how_it_works",
  "reviews",
  "cta",
  "newsletter",
];

const fallbackSections = (): PageSection[] =>
  FALLBACK_TYPES.map((type, index) => ({
    id: type,
    key: type,
    section_type: type,
    sort_order: index,
    is_active: true,
    settings: {},
    updated_at: "",
  }));

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  // An empty list means that the admin removed every section. That is their choice, so it gets no fallback.
  const sections = (await serverGet<PageSection[]>("/page-sections")) ?? fallbackSections();

  return (
    <>
      <SiteJsonLd />
      <HomeSections sections={sections} />
    </>
  );
}
