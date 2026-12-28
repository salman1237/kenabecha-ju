import { ListingCard } from "@/components/listings/ListingCard";
import { MoreLink } from "@/components/ui/more-link";
import { SectionHeading } from "@/components/ui/panel";
import { serverGet } from "@/lib/api/server";
import { getTexts } from "@/lib/i18n/server";
import { sectionCopy, sectionDefaults, sectionNumber } from "@/lib/sectionCopy";
import type { Listing, Page } from "@/types/api";

import { SECTION_REGISTRY } from "./registry";
import type { SectionProps } from "./types";

/** "Top products" and "Latest picks". */
export async function ListingsSection({ section }: SectionProps) {
  const top = section.section_type === "top_products";
  const filter = top ? "is_top=true" : "sort=newest";
  const limit = sectionNumber(section, "limit", SECTION_REGISTRY[section.section_type].limit!);
  const [{ locale, t }, page] = await Promise.all([
    getTexts(),
    serverGet<Page<Listing>>(`/listings?${filter}&limit=${limit}`),
  ]);
  if (!page?.items.length) return null;
  const copy = sectionCopy(section, locale, sectionDefaults(section.section_type, t));

  return (
    <section className="wrap">
      <SectionHeading
        large
        title={copy("title")}
        description={copy("subtitle")}
        action={<MoreLink href={`/listings?${filter}`}>{t.sections.viewAll}</MoreLink>}
      />
      <div className="cards-big">
        {page.items.map((listing) => (
          <ListingCard key={listing.id} listing={listing} />
        ))}
      </div>
    </section>
  );
}
