import { SITE_URL } from "@/lib/site";

/** The phone app, for the places that lead to it. It is only on Google Play: there is no app for the iPhone. */
export const PLAY_URL = "https://play.google.com/store/apps/details?id=com.kenabechaju.app";

export const APP_BAR_COOKIE = "app-bar";

/** What the link in the bar can do: open the app, or only its page in the store. Null means no bar. */
export type AppBarLink = "app" | "store" | null;

export function appBarLink(userAgent: string): AppBarLink {
  if (!/Android/i.test(userAgent)) return null;
  // The browser inside Facebook, Messenger and others does not know links to apps and would show an error.
  return /; wv\)|FBAN|FBAV|Instagram/.test(userAgent) ? "store" : "app";
}

/** The pages that the app opens by their address, as in its AndroidManifest.xml. */
const IN_THE_APP = /^\/(listings|shops|posts|profile|terms|privacy)(\/|$)/;

/**
 * Opens this page in the app, or the store where the app is not installed. The app takes no link to its home.
 * The way to the store goes over /app (next.config.ts): given the store's own address, Chrome only asks the Play Store
 * app, and on a phone where that does not answer the button would do nothing.
 */
export function appLink(path: string): string {
  const page = IN_THE_APP.test(path) ? path : "/listings";
  return `intent://kenabechaju.com${page}#Intent;scheme=https;package=com.kenabechaju.app;S.browser_fallback_url=${encodeURIComponent(`${SITE_URL}/app`)};end`;
}
