import type { SectionType } from "@/types/api";

/** What the admin may write into a section. The names of the sections and fields are in the messages, under
 *  `homeParts` and `homeFields`. The sections themselves are in HomeSections.tsx: they run on the server, so this
 *  file must not import them. */
export type SectionField =
  | "badge"
  | "title"
  | "subtitle"
  | "body"
  | "searchPlaceholder"
  | "searchButton"
  | "browseAll"
  | "button"
  | `step${1 | 2 | 3}${"Title" | "Body"}`;

interface SectionDefinition {
  fields: SectionField[];
  /** How many items it shows until the admin chooses another number. Absent where that cannot be chosen. */
  limit?: number;
}

export const SECTION_REGISTRY: Record<SectionType, SectionDefinition> = {
  hero: { fields: ["badge", "title", "subtitle", "searchPlaceholder", "searchButton", "browseAll"] },
  stats: { fields: [] },
  categories: { fields: ["title"] },
  top_products: { fields: ["title", "subtitle"], limit: 4 },
  latest_listings: { fields: ["title", "subtitle"], limit: 8 },
  featured_shops: { fields: ["title", "subtitle"], limit: 6 },
  how_it_works: {
    fields: ["title", "subtitle", "step1Title", "step1Body", "step2Title", "step2Body", "step3Title", "step3Body"],
  },
  reviews: { fields: ["title", "subtitle"] },
  newsletter: { fields: ["title", "body"] },
  cta: { fields: ["title", "subtitle", "button"] },
  phone_app: { fields: ["title", "subtitle", "button"] },
};
