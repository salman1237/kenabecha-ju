import type { Listing } from "@/types/api";

/** How many things hang on the rope of the home page. */
export const ON_ROPE = 10;
/** Of one shop, or of one person who sells without a shop. Otherwise whoever adds ten things at once fills the rope. */
const EACH = 2;

type Candidate = Pick<Listing, "id" | "images"> & { shop?: { id: string } | null; seller: { id: string } };

/**
 * What hangs on the rope: first everything that an admin has marked as "Top", then the newest, at most two of each
 * seller and those not side by side. Only things with a photo. Both lists come from the server, which leaves out
 * what is sold, paused or removed.
 */
export function pickForRope<T extends Candidate>(top: T[], newest: T[], count = ON_ROPE): T[] {
  const chosen = top.filter((l) => l.images.length > 0).slice(0, count);
  const taken = new Set(chosen.map((l) => l.id));
  const rounds: T[][] = Array.from({ length: EACH }, () => []);
  const seen = new Map<string, number>();
  for (const listing of newest) {
    if (!listing.images.length || taken.has(listing.id)) continue;
    const from = listing.shop?.id ?? listing.seller.id;
    const nth = seen.get(from) ?? 0;
    seen.set(from, nth + 1);
    rounds[nth]?.push(listing);
  }
  return [...chosen, ...rounds.flat()].slice(0, count);
}
