// Every page of the app and who opens it. `npm run check` is red when a page is missing here,
// so no page can be added without being opened in a browser by `npm run e2e`.
import { open } from "./browser.mjs";

/** `:listing` and the like are filled in with the sample content (site.mjs). */
export const PAGES = {
  visitor: [
    "/",
    "/listings",
    "/listings/:listing",
    "/shops",
    "/shops/:shop",
    "/posts",
    "/posts/:post",
    "/profile/:seller",
    "/login",
    "/signup",
    "/verify-email",
    "/forgot-password",
    "/reset-password",
    "/privacy",
    "/terms",
  ],
  seller: [
    "/listings/new",
    "/listings/:listing/edit",
    "/shops/dashboard",
    "/shops/dashboard/new",
    "/shops/dashboard/:shopId",
    "/shops/dashboard/posts",
    "/shops/invites",
    "/inbox",
    "/inbox/:conversation",
    "/dashboard",
    "/dashboard/listings",
    "/dashboard/saved",
    "/dashboard/settings",
    "/complete-profile",
  ],
  admin: [
    "/admin",
    "/admin/users",
    "/admin/users/:seller",
    "/admin/listings",
    "/admin/shops",
    "/admin/reviews",
    "/admin/reports",
    "/admin/audit",
    "/admin/health",
    "/admin/security",
    "/admin/site",
    "/admin/categories",
    "/admin/sections",
    "/admin/posts",
    "/admin/navigation",
    "/admin/notifications",
    "/admin/settings",
    "/admin/facebook",
  ],
};
export const ROUTES = Object.values(PAGES).flat();
export const visitorOf = (route) => Object.keys(PAGES).find((who) => PAGES[who].includes(route));

/** Opens a page as a visitor, or signed in as one of the sample people. */
export async function openAs(site, person, options) {
  const page = await open(options);
  if (person) await page.cookie("access_token", person.access_token, site.api, { path: "/", httpOnly: true });
  await page.cookie("locale", options.locale ?? "en", site.web);
  return page;
}

/**
 * Opens every job `{ route, who, ...screen }` and hands the page to `look`, which returns a list of problems.
 * Four browsers work side by side; more only wait for the one web server. Returns the failures as `{ job, found }`.
 */
export async function visit(site, { ids, people }, jobs, look, browsers = 4) {
  const failures = [];
  const waiting = [...jobs];
  // Jobs for the same screen and person share a browser, so sort them together.
  const key = ({ who, width, dark, locale, agent }) => [who, width, dark, locale, agent].join();
  waiting.sort((a, b) => key(a).localeCompare(key(b)));
  const worker = async () => {
    let page;
    let current;
    for (let job = waiting.shift(); job; job = waiting.shift()) {
      if (key(job) !== current) {
        await page?.close();
        page = await openAs(site, people[job.who], job);
        current = key(job);
      }
      const url = site.web + job.route.replace(/:(\w+)/g, (_, name) => ids[name]);
      const found = await page
        .go(url)
        .then(() => look(page, job))
        .catch((error) => [error.message]);
      if (found.length) failures.push({ job, found });
    }
    await page?.close();
  };
  await Promise.all(Array.from({ length: Math.min(browsers, jobs.length) }, worker));
  return failures;
}
