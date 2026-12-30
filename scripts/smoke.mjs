// After a deploy: is the live site really up? It only reads public pages, so it is safe on production.
//   npm run smoke -- https://the-site https://the-api
import { stop } from "./lib/run.mjs";

const [site, api] = process.argv.slice(2).map((address) => address.replace(/\/$/, ""));
if (!site || !api) stop("two addresses are needed", "this repo does not keep the live address", "npm run smoke -- https://the-site https://the-api");

let red = 0;
async function check(name, path, wanted) {
  const began = Date.now();
  try {
    const response = await fetch(path, { signal: AbortSignal.timeout(15_000) });
    const answer = await wanted(response);
    if (!answer) throw new Error(`answered ${response.status}, but not what was expected`);
    console.log(`ok    ${name}  ${Date.now() - began} ms`);
    return answer;
  } catch (error) {
    red++;
    console.log(`FAIL  ${name}\n      ${path}\n      ${error.message}`);
  }
}

await check("the API answers and reaches its database", `${api}/health`, (r) => r.ok);
await check("the home page renders", site, async (r) => r.ok && /KenaBecha/.test(await r.text()));
await check("the sitemap uses this address", `${site}/sitemap.xml`, async (r) => r.ok && (await r.text()).includes(`<loc>${site}`));
await check("links may open the phone app", `${site}/.well-known/assetlinks.json`, async (r) => r.ok && !r.redirected && (await r.json())[0].target.package_name === "com.kenabechaju.app");
const items = await check("listings can be browsed", `${api}/listings?limit=1`, async (r) => r.ok && (await r.json()).items);
if (items?.length) {
  await check("a listing page renders", `${site}/listings/${items[0].id}`, (r) => r.ok);
  const photo = items[0].images[0]?.image_url;
  if (photo) await check("its photo loads through the site", `${site}/_next/image?w=640&q=75&url=${encodeURIComponent(photo)}`, (r) => r.ok && r.headers.get("content-type").startsWith("image/"));
}
process.exit(red ? 1 : 0);
