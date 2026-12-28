// A running site with sample content. Filling it is half of the end-to-end check:
// three people sign up, sell, message, rate and moderate through the public API.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { compose } from "./docker.mjs";
import { run, stop } from "./run.mjs";

/** The production images, in memory only (compose.check.yml). */
export const CHECK = { web: "http://localhost:3130", api: "http://localhost:8130", logs: () => compose("--profile e2e logs --no-log-prefix backend") };
/** Your local development site (`npm run up`). */
export const DEV = { web: "http://localhost:3000", api: "http://localhost:8000", logs: () => run("docker compose logs --no-log-prefix backend") };

const sql = (query) => run(`docker compose exec -T db psql -U kenabecha -d kenabecha -c "${query}"`);

/** Ten logins in five minutes and five sign-ups in an hour are allowed (backend/tests/test_guards.py). One run plays a whole
 *  day, so it empties the counters of its own throwaway database. */
export async function forgetLogins(site) {
  const query = "DELETE FROM rate_limit_hits WHERE bucket_key LIKE 'login:%' OR bucket_key LIKE 'signup:%'";
  if (site === DEV) return sql(query);
  return compose(`exec -T db psql -U kenabecha -d kenabecha -c "${query}"`);
}

export const PASSWORD = "Sample-only-1234";
export const PEOPLE = { seller: ["seller@example.com", "Nusrat Jahan"], buyer: ["buyer@example.com", "Rafi Hasan"], admin: ["admin@example.com", "Site Admin"] };

// The check site has fixed ports, so one run at a time. The others wait for their turn.
const LOCK = "runs/site.lock";
async function takeTurn() {
  mkdirSync("runs", { recursive: true });
  for (;;) {
    try {
      return writeFileSync(LOCK, String(process.pid), { flag: "wx" });
    } catch {
      try {
        process.kill(Number(readFileSync(LOCK, "utf8")), 0);
        await new Promise((done) => setTimeout(done, 500));
      } catch {
        // Its owner is gone, or it was released just now.
        rmSync(LOCK, { force: true });
      }
    }
  }
}
const down = () => compose("--profile e2e down --volumes");

export async function start() {
  await takeTurn();
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => finish().then(() => process.exit(130)));
  console.log("building and starting the production images...");
  await down();
  const up = await compose("--profile e2e up -d --build --wait --wait-timeout 180 backend frontend");
  if (up.ok) return;
  const logs = await compose("--profile e2e logs --no-log-prefix --tail 40 backend frontend");
  await finish();
  stop(`the production images do not start\n${up.text.split("\n").slice(-30).join("\n")}\n${logs.text}`, "a deploy would fail the same way", "read the messages above");
}
export async function finish() {
  await down();
  rmSync(LOCK, { force: true });
}

/** Calls the API. Throws unless the answer has the expected status (any 2xx by default). */
export function client(site) {
  return async (method, path, { token, body, status } = {}) => {
    const form = body instanceof FormData;
    const headers = { ...(token && { authorization: `Bearer ${token}` }), ...(body && !form && { "content-type": "application/json" }) };
    const res = await fetch(site.api + path, { method, headers, body: form ? body : body && JSON.stringify(body) });
    const text = await res.text();
    if (status ? res.status !== status : !res.ok) throw Object.assign(new Error(`${method} ${path} answered ${res.status}, expected ${status ?? "2xx"}: ${text.slice(0, 400)}`), { status: res.status });
    return res.headers.get("content-type")?.includes("json") && text ? JSON.parse(text) : text;
  };
}

/** The code of a new account, from the log: no email is sent without SMTP_HOST. */
export async function signupCode(site, email) {
  for (let i = 0; i < 40; i++) {
    const otp = [...(await site.logs()).text.matchAll(new RegExp(`To: ${email}[^]{0,300}?code is: (\\d{6})`, "g"))].at(-1)?.[1];
    if (otp) return otp;
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error(`no sign-up code for ${email} in the backend log`);
}

/** Signs up, confirms the email and logs in. */
async function person(site, call, [email, full_name], n) {
  const login = () => call("POST", "/auth/login", { body: { email, password: PASSWORD } });
  // The check site is always empty. Your development site may know this person from the last run.
  const known = site === DEV && (await login().catch((error) => { if (error.status !== 401) throw error; }));
  if (known) return known;
  const [halls, departments, sessions] = await Promise.all(["halls", "departments", "sessions"].map((name) => call("GET", `/reference/${name}`)));
  await call("POST", "/auth/signup", {
    body: { email, password: PASSWORD, full_name, phone: `0171234560${n}`, student_id: `sample-${n}`, registration_no: `sample-${n}`, hall_id: halls[n].id, department_id: departments[n].id, session: sessions[n].session },
  });
  await call("POST", "/auth/verify-email", { body: { email, otp: await signupCode(site, email) } });
  return login();
}

/** Drawings stand in for photos, about 15 KB each. */
function picture(name) {
  const form = new FormData();
  form.set("file", new Blob([readFileSync(`scripts/lib/pictures/${name}.webp`)], { type: "image/webp" }), `${name}.webp`);
  return form;
}

const pickup = { fulfillment_type: "pickup", pickup_address: "Preetilata Hall gate" };
const PERSONAL = [
  { title: "Study table with two drawers", price: 1800, price_type: "negotiable", condition: "used_good", photos: ["table", "books", "notes"] },
  { title: "Physics 1st year textbook set, five books, light pencil marks in two of them", price: 650, price_type: "fixed", condition: "used_fair", photos: ["books"] },
  { title: "টেবিল ফ্যান, এক বছর ব্যবহার করা", price: 900, price_type: "fixed", condition: "used_like_new", photos: ["fan"] },
  { title: "Old lecture notes", price: null, price_type: "free", condition: "used_good", photos: ["notes"] },
  { title: "Bicycle, 26 inch", price: 7500, price_type: "negotiable", condition: "used_good", photos: ["bicycle"] },
];
const SHOP = [
  { title: "A4 paper", price: 450, unit: "ream", photos: ["paper"] },
  { title: "Hand-painted tote bag", variants: [{ name: "Small", price: 250 }, { name: "Large", price: 350 }], photos: ["bag"] },
];

/** Fills an empty site and returns the people and the ids that `:listing`, `:shop` and so on stand for. */
export async function fill(site) {
  const call = client(site);
  const people = {};
  // A page under repair is checked more often than ten times in five minutes.
  if (site === DEV) await forgetLogins(site);
  for (const [n, [role, who]] of Object.entries(PEOPLE).entries()) people[role] = await person(site, call, who, n);
  const [seller, buyer, admin] = [people.seller, people.buyer, people.admin].map((p) => p.access_token);
  // The check site names its admin in compose.check.yml. Yours gets its first one in the database, as README.md says.
  if (site === DEV) await sql(`UPDATE users SET role = 'admin' WHERE email = '${PEOPLE.admin[0]}'`);
  // The conversation comes last, so a run that broke off half way is repeated.
  if (!(await call("GET", "/conversations", { token: seller })).length) await sell(call, { seller, buyer, admin });

  const [listings, [shop], conversations] = await Promise.all(["/listings/mine", "/shops/mine", "/conversations"].map((path) => call("GET", path, { token: seller })));
  const [post] = await call("GET", `/posts/mine?shop_id=${shop.id}`, { token: seller });
  const ids = {
    listing: listings.find((l) => l.title === PERSONAL[0].title).id,
    shop: shop.slug,
    shopId: shop.id,
    post: post.slug,
    conversation: conversations[0].id,
    seller: people.seller.id,
  };
  return { call, people, ids };
}

async function sell(call, { seller, buyer, admin }) {
  const categories = await call("GET", "/categories");
  const leaf = (n) => categories[n % categories.length].children?.[0]?.id ?? categories[n % categories.length].id;
  const list = async ({ photos, ...item }, n, extra = {}) => {
    const body = { description: "Works well. Come and see it before you decide.", ...pickup, category_id: leaf(n), tags: ["sample"], ...item, ...extra };
    const listing = await call("POST", "/listings", { token: seller, body });
    for (const photo of photos) await call("POST", `/listings/${listing.id}/images`, { token: seller, body: picture(photo) });
    return listing;
  };
  const personal = [];
  for (const [n, item] of PERSONAL.entries()) personal.push(await list(item, n));
  const shop = await call("POST", "/shops", { token: seller, body: { shop_name: "Batighar Stationery", description: "Paper, pens and prints next to the library.", shop_type: "Stationery" } });
  const goods = [];
  for (const [n, item] of SHOP.entries()) goods.push(await list(item, n + 5, { shop_id: shop.id }));

  await call("PATCH", `/admin/listings/${goods[1].id}/top?is_top=true`, { token: admin });
  await call("POST", `/listings/${personal[0].id}/feature`, { token: admin, body: { days: 7 } });

  const post = await call("POST", "/posts", { token: seller, body: { shop_id: shop.id, title: "New term, new paper", description_html: "<p>Everything for the first week, <strong>10% off</strong> until Thursday.</p>", listing_ids: [goods[0].id] } });
  await call("POST", `/admin/posts/${post.id}/approve`, { token: admin });

  await call("POST", `/dashboard/saved/${personal[1].id}`, { token: buyer });
  for (const [listing, text] of [
    [personal[0], "Is the table still there?"],
    [personal[4], "Can I try the bicycle tomorrow after class?"],
  ]) {
    const { id } = await call("POST", `/listings/${listing.id}/contact`, { token: buyer });
    await call("POST", `/conversations/${id}/messages`, { token: buyer, body: { content: text } });
  }
  await call("POST", `/listings/${personal[4].id}/mark-sold`, { token: seller });
  await call("POST", `/listings/${personal[4].id}/ratings`, { token: buyer, body: { stars: 5, review_text: "Exactly as described." } });
  await call("POST", "/reports", { token: buyer, body: { target_type: "listing", target_id: personal[3].id, reason_code: "other", note: "Sample report" } });
}
