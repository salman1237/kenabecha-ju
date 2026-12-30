import type { ReactNode } from "react";

import { CategoriesSection } from "@/components/home/sections/CategoriesSection";
import { CtaSection } from "@/components/home/sections/CtaSection";
import { HeroSection } from "@/components/home/sections/HeroSection";
import { ListingsSection } from "@/components/home/sections/ListingsSection";
import { NewsletterSection } from "@/components/home/sections/NewsletterSection";
import { PhoneAppSection } from "@/components/home/sections/PhoneAppSection";
import { ReviewsSection } from "@/components/home/sections/ReviewsSection";
import { ShopsSection } from "@/components/home/sections/ShopsSection";
import { StatsSection } from "@/components/home/sections/StatsSection";
import { StepsSection } from "@/components/home/sections/StepsSection";
import type { SectionProps } from "@/components/home/sections/types";
import { cn } from "@/lib/utils";
import type { PageSection, SectionType } from "@/types/api";

/** What the admin may write into each of these is in sections/registry.ts. */
const SECTIONS: Record<SectionType, (props: SectionProps) => ReactNode | Promise<ReactNode>> = {
  hero: HeroSection,
  stats: StatsSection,
  top_products: ListingsSection,
  latest_listings: ListingsSection,
  featured_shops: ShopsSection,
  categories: CategoriesSection,
  how_it_works: StepsSection,
  reviews: ReviewsSection,
  cta: CtaSection,
  newsletter: NewsletterSection,
  phone_app: PhoneAppSection,
};

/**
 * The home page, in the order that the admin has chosen. Every section loads its own content on the server, all at
 * the same time, so one that is switched off costs nothing. A section without content leaves no gap.
 */
export function HomeSections({ sections }: { sections: PageSection[] }) {
  return (
    <div className="flex flex-col pb-16 md:pb-22">
      {sections.map((section, i) => {
        // The API may be one version ahead and know a section that this page does not.
        const Section = SECTIONS[section.section_type];
        if (!Section) return null;
        const above = sections[i - 1]?.section_type;
        const joined = !above || (above === "hero" && section.section_type === "stats");
        const afterDeepGround = above === "hero" || above === "stats";
        return (
          <div
            key={section.id}
            className={cn("empty:hidden", !joined && (afterDeepGround ? "mt-14 md:mt-16" : "mt-14 md:mt-[92px]"))}
          >
            <Section section={section} />
          </div>
        );
      })}
    </div>
  );
}
