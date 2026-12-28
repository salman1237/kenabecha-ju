import { SITE_URL } from "@/lib/site";

/** Where to go after logging in: always a path on this site. The value stands in the address, so anyone can write it. */
export function safeNext(value: string | string[] | undefined): string {
  const wish = Array.isArray(value) ? value[0] : value;
  if (!wish?.startsWith("/")) return "/";
  try {
    const url = new URL(wish, SITE_URL);
    if (url.origin !== new URL(SITE_URL).origin || url.pathname.startsWith("//")) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}

/** An address that brings people back to `next` when they are done there. */
export const withNext = (path: string, next: string) =>
  next === "/" ? path : `${path}${path.includes("?") ? "&" : "?"}next=${encodeURIComponent(next)}`;

/** What stands behind the "?" of an address, as Next hands it to a page. */
export type SearchProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };
