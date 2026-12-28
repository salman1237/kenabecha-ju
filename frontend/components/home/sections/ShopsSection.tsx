import { ShopCard } from "@/components/shops/ShopCard";
import { MoreLink } from "@/components/ui/more-link";
import { SectionHeading } from "@/components/ui/panel";
import { serverGet } from "@/lib/api/server";
import { getTexts } from "@/lib/i18n/server";
import { sectionCopy, sectionDefaults, sectionNumber } from "@/lib/sectionCopy";
import type { Shop } from "@/types/api";

import { SECTION_REGISTRY } from "./registry";
import type { SectionProps } from "./types";

export async function ShopsSection({ section }: SectionProps) {
  const [{ locale, t }, shops] = await Promise.all([
    getTexts(),
    serverGet<Shop[]>(`/shops?limit=${sectionNumber(section, "limit", SECTION_REGISTRY.featured_shops.limit!)}`),
  ]);
  if (!shops?.length) return null;
  const copy = sectionCopy(section, locale, sectionDefaults("featured_shops", t));

  return (
    <section className="wrap">
      <SectionHeading
        large
        title={copy("title")}
        description={copy("subtitle")}
        action={<MoreLink href="/shops">{t.sections.viewAll}</MoreLink>}
      />
      <div className="cards-slide">
        {shops.map((shop) => (
          <ShopCard key={shop.id} shop={shop} />
        ))}
      </div>
    </section>
  );
}
