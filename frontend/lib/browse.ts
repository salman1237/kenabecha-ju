import type { Condition } from "@/types/api";

/** What the browse page shows. It lives in the address, so a search can be shared, reloaded and gone back to. */
export interface BrowseState {
  q: string;
  category: string;
  tags: string[];
  minPrice: number;
  /** Null is "and above". */
  maxPrice: number | null;
  condition: Condition | "";
  sort: Sort;
  topOnly: boolean;
}
export const SORTS = ["newest", "price_asc", "price_desc", "popular"] as const;
export type Sort = (typeof SORTS)[number];
export const CONDITIONS: Condition[] = ["new", "used_like_new", "used_good", "used_fair"];

export const NO_FILTERS: BrowseState = {
  q: "",
  category: "",
  tags: [],
  minPrice: 0,
  maxPrice: null,
  condition: "",
  sort: "newest",
  topOnly: false,
};
export const PAGE_SIZE = 24;
/** One wide post and rows of three below it. */
export const FEED_SIZE = 13;

/** What one shop sells, in the order it chose itself. */
export const shopListings = (shopId: string) => `shop_id=${shopId}&sort=manual`;
/** What one person sells without a shop. */
export const personalListings = (userId: string) => `seller_id=${userId}&personal_only=true`;

const oneOf = <T extends string>(value: string | null, allowed: readonly T[]) => allowed.find((a) => a === value);
const price = (value: string | null) => (value && Number(value) > 0 ? Math.round(Number(value)) : null);

/** Reads the address. Anything the API would refuse is left out. */
export function readBrowseState(params: { get(key: string): string | null; getAll(key: string): string[] }): BrowseState {
  return {
    q: params.get("q")?.trim() ?? "",
    category: params.get("category") ?? "",
    tags: params.getAll("tags").map((tag) => tag.toLowerCase()),
    minPrice: price(params.get("min_price")) ?? 0,
    maxPrice: price(params.get("max_price")),
    condition: oneOf(params.get("condition"), CONDITIONS) ?? "",
    sort: oneOf(params.get("sort"), SORTS) ?? "newest",
    topOnly: params.get("is_top") === "true",
  };
}

/** The same words for the address and for the API. Two equal states give the same text. */
export function browseQuery(state: BrowseState): string {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.category) params.set("category", state.category);
  for (const tag of state.tags) params.append("tags", tag);
  if (state.minPrice) params.set("min_price", String(state.minPrice));
  if (state.maxPrice !== null) params.set("max_price", String(state.maxPrice));
  if (state.condition) params.set("condition", state.condition);
  if (state.sort !== "newest") params.set("sort", state.sort);
  if (state.topOnly) params.set("is_top", "true");
  return params.toString();
}

/** Prices along the slider, one per tenth. Most things here cost little, so the cheap end gets most of the room. */
const STOPS = [0, 100, 250, 500, 1000, 2000, 5000, 10000, 20000, 35000, 50000];

export function priceAt(position: number): number {
  const i = Math.min(STOPS.length - 2, Math.floor(position / 10));
  return Math.round((STOPS[i] + ((STOPS[i + 1] - STOPS[i]) * (position - i * 10)) / 10) / 10) * 10;
}
export function positionOf(value: number | null): number {
  if (value === null || value >= STOPS[STOPS.length - 1]) return 100;
  const i = Math.max(0, STOPS.findLastIndex((stop) => stop <= value));
  return Math.round(i * 10 + (10 * (value - STOPS[i])) / (STOPS[i + 1] - STOPS[i]));
}
