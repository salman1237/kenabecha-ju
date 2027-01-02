// End to end, on the production images: three people use the site the way students do, then every page
// opens in a real browser. Slow enough to run once per feature, not after every change.
//   npm run e2e
//   npm run e2e -- F18       only the step of one feature
//   npm run e2e -- --keep    leaves the site running on http://localhost:3130 to look at it
import { readFileSync, statSync } from "node:fs";
import { createHmac } from "node:crypto";
import { pickForRope } from "../frontend/lib/rope.ts";
import { ANDROID } from "./lib/browser.mjs";
import { compose } from "./lib/docker.mjs";
import { PAGES, ROUTES, openAs, visit, visitorOf } from "./lib/pages.mjs";
import { stop } from "./lib/run.mjs";
import { CHECK, client, fill, finish, PASSWORD, PEOPLE, forgetLogins, signupCode, start } from "./lib/site.mjs";

const keep = process.argv.includes("--keep");
const only = process.argv.slice(2).filter((a) => /^F\d+$/.test(a));
const ran = new Set();
const failures = [];

/**
 * One line per step. A failure does not hide the steps after it.
 * `waiting: true` marks a confirmed bug that waits for its feature: reported, not counted, until someone
 * asks for that feature. When it is fixed the run turns red, so the mark gets removed.
 */
async function step(name, work, { id, waiting = false } = {}) {
  if (only.length && !only.includes(id)) return;
  ran.add(id);
  const label = id ? `${id} ${name}` : name;
  const began = Date.now();
  const error = await work().then(() => null, (e) => e);
  const took = `${((Date.now() - began) / 1000).toFixed(1)} s`;
  if (waiting && !only.length) {
    if (error) return console.log(`wait  ${label}  ${took}`);
    failures.push(name);
    return console.log(`FAIL  ${label}\n      It works now: remove its \`waiting\` mark in scripts/e2e.mjs`);
  }
  if (!error) return console.log(`ok    ${label}  ${took}`);
  failures.push(name);
  console.log(`FAIL  ${label}\n${error.message.replace(/^/gm, "      ")}`);
}
const same = (what, got, wanted) => {
  if (JSON.stringify(got) !== JSON.stringify(wanted)) throw new Error(`${what}: got ${JSON.stringify(got)}, expected ${JSON.stringify(wanted)}`);
};
// A visitor has no session, so the app asks once and hears "no". That is not a problem.
const expected = /^401 \w+ \S+\/auth\/(me|refresh)$/;

const began = Date.now();
await start();
console.log(`      started in ${((Date.now() - began) / 1000).toFixed(1)} s`);
let world;
try {
  world = await fill(CHECK);
  console.log("ok    three people sign up, sell, open a shop, post, chat, rate and report");
} catch (error) {
  failures.push("journey");
  console.log(`FAIL  three people sign up, sell, open a shop, post, chat, rate and report\n      ${error.message}`);
}

if (world) {
  const { people, ids } = world;
  const call = client(CHECK);
  const [seller, buyer, admin] = ["seller", "buyer", "admin"].map((who) => people[who].access_token);

  await step("what each of them finds afterwards", async () => {
    const titles = async (query) => (await call("GET", `/listings?${new URLSearchParams(query)}`)).items.map((l) => l.title);
    same("search for part of a word", await titles({ q: "tabl" }), ["Study table with two drawers"]);
    same("search in Bangla", await titles({ q: "টেবিল" }), ["টেবিল ফ্যান, এক বছর ব্যবহার করা"]);
    same("a sold item left the browse list", (await titles({ limit: 50 })).includes("Bicycle, 26 inch"), false);
    same("unread for the seller", (await call("GET", "/conversations", { token: seller })).map((c) => c.unread_count), [1, 1]);
    same("saved by the buyer", (await call("GET", "/dashboard/saved/ids", { token: buyer })).length, 1);
    const reviews = await call("GET", `/listings/${ids.listing}/seller-reviews`);
    same("the seller's rating", [reviews.average_rating, reviews.rating_count], [5, 1]);
    same("reports waiting for an admin", (await call("GET", "/admin/reports", { token: admin })).length, 1);
  });

  await step("doors stay shut", async () => {
    await call("GET", "/admin/stats", { status: 401 });
    await call("GET", "/admin/stats", { token: buyer, status: 403 });
    await call("GET", `/conversations/${ids.conversation}/messages`, { token: admin, status: 403 });
    await call("PATCH", `/listings/${ids.listing}`, { token: buyer, body: { title: "Not yours" }, status: 403 });
  });

  await step("somebody signs up in the browser and lands where they wanted to go", async () => {
    const page = await openAs(CHECK, null, { width: 390 });
    const email = "newcomer@example.com";
    const says = (text) => page.until(`document.body.innerText.includes(${JSON.stringify(text)})`, `the page to say "${text}"`);
    const press = (text) =>
      page.evaluate(`[...document.querySelectorAll("form button, main a")].find((b) => b.innerText.trim() === ${JSON.stringify(text)}).click()`);
    const choose = async (id) => {
      await page.until(`document.querySelectorAll("#${id} option").length > 1`, `the list of ${id}`);
      await page.evaluate(`(() => { const s = document.querySelector("#${id}"); s.value = s.querySelectorAll("option")[1].value; s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    };
    const replace = async (id, text) => {
      await page.evaluate(`document.querySelector("#${id}").select()`);
      await page.type(`#${id}`, text);
    };
    try {
      await page.go(`${CHECK.web}/signup?next=/listings/new`);
      await press("Next");
      await says("Enter your full name.");
      await page.type("#full_name", "Sample Newcomer");
      await page.type("#email", email);
      await page.type("#password", PASSWORD);
      await press("Next");
      await says("Your JU details");
      await page.type("#registration_no", "sample-1");
      await page.type("#phone", "01712345609");
      // This number does not tell the session, so the form asks for it.
      for (const id of ["session", "department_id", "hall_id"]) await choose(id);
      await press("Create an account");
      await says("Another account already uses this registration number.");
      await replace("registration_no", "sample-new");
      await press("Create an account");
      await says(`We sent a 6-digit code to ${email}`);
      const code = await signupCode(CHECK, email);
      await page.type("[autocomplete=one-time-code]", code === "000000" ? "111111" : "000000");
      await says("That code is not right");
      await page.type("[autocomplete=one-time-code]", code);
      await says("You are verified");
      await press("Log in");
      await page.type("#email", email);
      await page.type("#password", "wrong password");
      await press("Log in");
      await says("Wrong email or password.");
      await replace("password", PASSWORD);
      await press("Log in");
      await page.until(`location.pathname === "/listings/new"`, "the page they wanted");
      same("problems in the browser", page.problems().filter((p) => !expected.test(p) && !/^(400|401|409) /.test(p)), []);
    } finally {
      await page.close();
    }
  }, { id: "F25" });

  await step("after logging in people stay on this site", async () => {
    for (const next of ["//example.com", "/\\example.com", "/.//example.com", "https://example.com"]) {
      const page = await openAs(CHECK, null, { width: 390 });
      try {
        await page.go(`${CHECK.web}/login?next=${encodeURIComponent(next)}`);
        await page.type("#email", PEOPLE.buyer[0]);
        await page.type("#password", PASSWORD);
        await page.evaluate("document.querySelector('form [type=submit]').click()");
        await page.until(`!location.href.includes("/login")`, "the login to finish");
        same(`after next=${next}`, await page.evaluate("location.href"), `${CHECK.web}/`);
      } finally {
        await page.close();
      }
    }
  }, { id: "F14" });

  await step("somebody sells an item on a phone, changes it and takes it down", async () => {
    const page = await openAs(CHECK, people.seller, { width: 390 });
    const says = (text) => page.until(`document.body.innerText.includes(${JSON.stringify(text)})`, `the page to say "${text}"`);
    const press = (text, where = "main") =>
      page.evaluate(`[...document.querySelectorAll(${JSON.stringify(where)} + " :is(button, a, label)")].find((b) => b.offsetParent && b.innerText.trim().startsWith(${JSON.stringify(text)})).click()`);
    const next = () => page.evaluate(`document.querySelector("#form-bar [type=submit]").click()`);
    // Two photos of its own making, handed to the field the way a person would choose them.
    const photos = (names) =>
      page.evaluate(`(async () => {
        const files = new DataTransfer();
        for (const name of ${JSON.stringify(names)}) {
          const canvas = Object.assign(document.createElement("canvas"), { width: 80, height: 80 });
          const blob = await new Promise((done) => canvas.toBlob(done, "image/png"));
          files.items.add(new File([blob], name, { type: "image/png" }));
        }
        const field = document.querySelector("input[type=file]");
        field.files = files.files;
        field.dispatchEvent(new Event("change", { bubbles: true }));
      })()`);
    try {
      await page.go(`${CHECK.web}/listings/new`);
      await says("Step 1 of 4");
      await photos(["one.png", "two.png"]);
      await page.until(`document.querySelectorAll("[data-step='0'] img").length === 2`, "two photos");
      await next();
      await says("Step 2 of 4");
      await next();
      await says("Write a title with at least 3 letters.");
      await says("Choose a category.");
      await says("Say what condition it is in.");
      await page.type("#title", "Table lamp");
      await press("Hostel & Living");
      await press("Furniture");
      await press("Like new");
      await page.type("#description", "Bright, with a new bulb.");
      await page.type("#tags", "lamp,light,");
      await next();
      await says("Step 3 of 4");
      await next();
      await says("Enter a price, or choose Free.");
      await page.type("#price", "৩৫০");
      await next();
      await says("Step 4 of 4");
      await next();
      await says("Say where the buyer can pick it up.");
      await page.type("#pickup_address", "Library gate");
      await next();
      await says("Your listing is live");
      const id = await page.evaluate(`[...document.querySelectorAll("main a")].find((a) => a.innerText.trim() === "View listing").pathname.split("/").pop()`);
      const read = () => call("GET", `/listings/${id}`);
      const made = await read();
      same("the new listing", [made.title, Number(made.price), made.condition, made.category.slug, made.pickup_address, made.images.length, made.tags.map((tag) => tag.name).sort()],
        ["Table lamp", 350, "used_like_new", "furniture", "Library gate", 2, ["lamp", "light"]]);

      await page.go(`${CHECK.web}/listings/${id}/edit`);
      await says("Status");
      await page.evaluate(`document.querySelector("[aria-label='Remove photo: photo 1']").click()`);
      await page.until(`document.querySelectorAll("[data-step='0'] li img").length === 1`, "one photo less");
      same("photos that are left", (await read()).images.map((i) => i.id), [made.images[1].id]);
      await press("Pause");
      await says("Back to active");
      same("status after Pause", (await read()).status, "paused");
      await press("Back to active");
      await says("Mark as sold");
      await press("Free");
      await next();
      await page.until(`location.pathname === "/listings/${id}"`, "the listing after saving");
      const saved = await read();
      same("after saving", [saved.price_type, saved.price, saved.status, saved.title], ["free", null, "active", "Table lamp"]);

      await page.go(`${CHECK.web}/listings/${id}/edit`);
      await says("Delete this listing");
      await press("Delete");
      await says("Delete this listing?");
      await press("Delete listing", "[role=alertdialog]");
      await page.until(`location.pathname === "/dashboard/listings"`, "my listings after deleting");
      await call("GET", `/listings/${id}`, { status: 404 });
      same("problems in the browser", page.problems(), []);
    } finally {
      await page.close();
    }
  }, { id: "F26" });

  await step("a buyer follows a shop, and only its team reads a post that is not out yet", async () => {
    const draft = await call("POST", "/posts", { token: seller, body: { shop_id: ids.shopId, title: "Not out yet", description_html: "<p>Wait for <strong>it</strong></p>", listing_ids: [] } });
    const page = await openAs(CHECK, people.buyer, { width: 390 });
    const team = await openAs(CHECK, people.seller, { width: 390 });
    try {
      const followers = async () => (await call("GET", `/shops/${ids.shop}/stats`)).followers;
      const before = await followers();
      await page.go(`${CHECK.web}/shops`);
      await page.settle();
      await page.evaluate("document.querySelector('main button[aria-pressed=false]').click()");
      await page.until("!!document.querySelector('main button[aria-pressed=true]')", "the shop to be followed");
      same("followers", await followers(), before + 1);
      await page.go(`${CHECK.web}/shops/${ids.shop}`);
      await page.until("!!document.querySelector('main button[aria-pressed=true]')", "the shop's own page to know it");

      await page.go(`${CHECK.web}/posts/${draft.slug}`);
      await page.until("!!document.querySelector('main h2')", "an answer about the post");
      same("a buyer reads it", await page.evaluate("document.body.innerText.includes('Wait for')"), false);
      await team.go(`${CHECK.web}/posts/${draft.slug}`);
      await team.until("document.querySelector('main h1')?.innerText === 'Not out yet'", "the team to read it");
      same("bold stays bold", await team.evaluate("document.querySelector('main article strong')?.innerText"), "it");
      // The API says 404 to the server and to the buyer. That is the point of the step.
      const wrong = [...page.problems(), ...team.problems()].filter((p) => !expected.test(p) && !p.includes(`/posts/${draft.slug}`));
      same("problems in the browser", wrong, []);
    } finally {
      await page.close();
      await team.close();
      await call("DELETE", `/posts/${draft.id}`, { token: seller });
    }
  }, { id: "F27" });

  await step("the seller logs in, a new message arrives without a reload, and the answer reaches the buyer", async () => {
    const page = await openAs(CHECK, null, { width: 1440 });
    try {
      await page.go(`${CHECK.web}/login?next=/inbox/${ids.conversation}`);
      await page.type("input[type=email]", PEOPLE.seller[0]);
      await page.type("input[type=password]", PASSWORD);
      await page.evaluate("document.querySelector('form [type=submit]').click()");
      await page.until(`location.pathname === "/inbox/${ids.conversation}"`, "the conversation to open after login");
      await page.settle();
      const text = "Half past four at the hall gate?";
      await call("POST", `/conversations/${ids.conversation}/messages`, { token: buyer, body: { content: text } });
      await page.until(`document.body.innerText.includes(${JSON.stringify(text)})`, "the buyer's message to appear");
      const unread = async () => (await call("GET", "/conversations", { token: seller })).find((c) => c.id === ids.conversation).unread_count;
      for (let i = 0; i < 40 && (await unread()); i++) await new Promise((done) => setTimeout(done, 100));
      same("unread after it was seen", await unread(), 0);
      const answer = "Yes, half past four is fine.";
      await page.type("main textarea", answer);
      await page.evaluate("document.querySelector('main form [type=submit]').click()");
      await page.until(`document.querySelector('[role=log]').innerText.includes(${JSON.stringify(answer)})`, "the answer to appear");
      const [last] = (await call("GET", `/conversations/${ids.conversation}/messages`, { token: buyer })).slice(-1);
      same("the last message for the buyer", last.content, answer);
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
    }
  }, { id: "F28" });

  await step("a buyer blocks the seller in the chat: neither can write, and Settings takes it back", async () => {
    const page = await openAs(CHECK, people.buyer, { width: 390 });
    const says = (text) => page.until(`document.body.innerText.includes(${JSON.stringify(text)})`, `the page to say "${text}"`);
    const press = (text, where) =>
      page.evaluate(`[...document.querySelectorAll('${where} button')].find((b) => b.innerText.trim() === ${JSON.stringify(text)}).click()`);
    const path = `/conversations/${ids.conversation}/messages`;
    try {
      await page.go(`${CHECK.web}/inbox/${ids.conversation}`);
      await page.until("!!document.querySelector('main textarea')", "the field to write in");
      await page.evaluate("document.querySelector('button[aria-label=\"About this chat\"]').click()");
      await page.until("[...document.querySelectorAll('[role=dialog] button')].some((b) => b.innerText.trim() === 'Block')", "the button in the menu");
      await press("Block", "[role=dialog]");
      await says("You can no longer write to each other");
      await press("Block", "[role=alertdialog]");
      await says("You can't write to each other here any more.");
      same("no field any more", await page.evaluate("document.querySelectorAll('main textarea').length"), 0);
      for (const token of [buyer, seller]) await call("POST", path, { token, body: { content: "Hello" }, status: 403 });

      await page.go(`${CHECK.web}/dashboard/settings`);
      await page.until("!!document.querySelector('button[aria-label^=\"Unblock\"]')", "the person in Settings");
      await page.evaluate("document.querySelector('button[aria-label^=\"Unblock\"]').click()");
      await says("You have not blocked anybody.");
      await call("POST", path, { token: seller, body: { content: "Hello again" } });
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await call("DELETE", `/users/${(await call("GET", "/auth/me", { token: seller })).id}/block`, { token: buyer });
      await page.close();
    }
  }, { id: "F43" });

  await step("Redis stops and comes back: sending never fails, and everybody gets every message live", async () => {
    const path = `/conversations/${ids.conversation}/messages`;
    const send = async (content) => {
      const begin = Date.now();
      await call("POST", path, { token: buyer, body: { content } });
      const took = Date.now() - begin;
      if (took > 5000) throw new Error(`sending "${content}" took ${took} ms`);
    };
    // One page to see it, and enough connections to reach all four server processes.
    const page = await openAs(CHECK, people.seller, { width: 390 });
    const sockets = Array.from({ length: 16 }, () => {
      const ws = new WebSocket(`${CHECK.api.replace("http", "ws")}/ws`, { headers: { Authorization: `Bearer ${seller}` } });
      const got = [];
      ws.onmessage = ({ data }) => {
        const event = JSON.parse(data);
        if (event.type === "message") got.push(event.message.content);
      };
      return { ws, got };
    });
    const all = async (texts, seconds) => {
      for (let i = 0; i < seconds * 10; i++) {
        if (sockets.every(({ got }) => got.length >= texts.length)) break;
        await new Promise((done) => setTimeout(done, 100));
      }
      // Each message once. After an outage they can come in another order, because each process passes on its own.
      same("what each connection got", [...new Set(sockets.map(({ got }) => [...got].sort().join(" | ")))], [[...texts].sort().join(" | ")]);
    };
    try {
      await page.go(`${CHECK.web}/inbox/${ids.conversation}`);
      await page.until("!!document.querySelector('[role=log]')", "the chat");
      for (let i = 0; i < 50 && !sockets.every(({ ws }) => ws.readyState === 1); i++) await new Promise((done) => setTimeout(done, 100));
      await send("Before");
      await all(["Before"], 5);
      await compose("--profile e2e stop --timeout 2 redis");
      await send("While it is away");
      await send("Still away");
      await compose("--profile e2e start redis");
      await all(["Before", "While it is away", "Still away"], 20);
      await send("After");
      await all(["Before", "While it is away", "Still away", "After"], 10);
      await page.until("['Before', 'While it is away', 'Still away', 'After'].every((text) => document.querySelector('[role=log]').innerText.includes(text))", "all four on the page");
      const log = await page.evaluate("document.querySelector('[role=log]').innerText");
      const shown = ["Before", "While it is away", "Still away", "After"].map((text) => log.lastIndexOf(text));
      same("the order on the page", shown, [...shown].sort((a, b) => a - b));
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await compose("--profile e2e start redis");
      sockets.forEach(({ ws }) => ws.close());
      await page.close();
    }
  }, { id: "F12" });

  await step("who is online gets no email about a message, who left does", async () => {
    const emails = async (word) => (await CHECK.logs()).text.split("=== DEV EMAIL").filter((mail) => mail.includes("New message from") && mail.includes(word)).length;
    const send = (content) => call("POST", `/conversations/${ids.conversation}/messages`, { token: buyer, body: { content } });
    const ws = new WebSocket(`${CHECK.api.replace("http", "ws")}/ws`, { headers: { Authorization: `Bearer ${seller}` } });
    try {
      await new Promise((done, failed) => ((ws.onopen = done), (ws.onerror = () => failed(new Error("the connection did not open")))));
      await new Promise((done) => setTimeout(done, 300));
      // At once, so that all four processes get some. Only one of them holds the connection.
      await Promise.all(Array.from({ length: 12 }, (_, i) => send(`While online ${i}`)));
      await new Promise((done) => setTimeout(done, 1000));
      same("emails while online", await emails("While online"), 0);
    } finally {
      ws.close();
    }
    await new Promise((done) => setTimeout(done, 500));
    await send("While offline");
    for (let i = 0; i < 20 && !(await emails("While offline")); i++) await new Promise((done) => setTimeout(done, 100));
    same("emails while offline", await emails("While offline"), 1);
  }, { id: "F34" });

  await step("a shop is opened, a teammate accepts, writes a post with an item, and leaves again", async () => {
    const owner = await openAs(CHECK, people.seller, { width: 390 });
    const mate = await openAs(CHECK, people.admin, { width: 1440 });
    const press = (page, text) => page.evaluate(`[...document.querySelectorAll("main button, [role=alertdialog] button")].filter((b) => b.innerText.trim() === ${JSON.stringify(text)}).at(-1).click()`);
    let shop;
    try {
      await owner.go(`${CHECK.web}/shops/dashboard/new`);
      await owner.until("!!document.querySelector('#shop_name')", "the form for a new shop");
      await owner.type("#shop_name", "Corner Books");
      await press(owner, "Open a shop");
      await owner.until("location.pathname === '/shops/dashboard' && document.body.innerText.includes('Corner Books')", "the new shop in the list");
      shop = (await call("GET", "/shops/mine", { token: seller })).find((s) => s.shop_name === "Corner Books");

      await owner.go(`${CHECK.web}/shops/dashboard/${shop.id}`);
      await owner.until("!!document.querySelector('#invite_email')", "the team");
      await owner.type("#invite_email", PEOPLE.admin[0]);
      await press(owner, "Send invite");
      await owner.until("document.querySelector('#team').innerText.includes('Pending')", "the invite to be listed");

      await mate.go(`${CHECK.web}/shops/invites`);
      await mate.until("document.body.innerText.includes('Corner Books')", "the invite to arrive");
      await press(mate, "Accept");
      await mate.until("!document.querySelector('main article')", "the invite to be answered");

      const item = await call("POST", "/listings", { token: seller, body: { title: "Corner atlas", description: "Maps", price: "50", condition: "new", shop_id: shop.id, fulfillment_type: "pickup", pickup_address: "The corner" } });
      await mate.go(`${CHECK.web}/shops/dashboard/posts?shop_id=${shop.id}`);
      await mate.until("[...document.querySelectorAll('main button')].some((b) => b.innerText.trim() === 'Write a post')", "the button to write");
      await press(mate, "Write a post");
      await mate.until("!!document.querySelector('.post-editor')", "the editor");
      await mate.type("main form input", "The corner is open");
      await mate.type(".post-editor", "Come and look.");
      // It cannot be pressed until the shop's items are there.
      await mate.until("[...document.querySelectorAll('main button:not([disabled])')].some((b) => b.innerText.trim() === 'Add items')", "the items of the shop to load");
      await press(mate, "Add items");
      await mate.until("[...document.querySelectorAll('[data-slot=popover-content] li button')].some((b) => b.innerText.includes('Corner atlas'))", "the item to choose");
      await mate.evaluate("document.querySelector('[data-slot=popover-content] li button').click()");
      await mate.press({ key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await press(mate, "Send for approval");
      await mate.until("!document.querySelector('.post-editor') && document.querySelector('main').innerText.includes('The corner is open')", "the post in the list");
      const [post] = await call("GET", `/posts/mine?shop_id=${shop.id}`, { token: seller });
      same("the post", [post.status, post.description_html, post.listings.map((l) => l.id).join()].join(), ["pending", "<p>Come and look.</p>", item.id].join());

      await mate.go(`${CHECK.web}/shops/dashboard`);
      await mate.until("document.body.innerText.includes('Corner Books')", "the shop they help to run");
      await press(mate, "Leave this shop");
      await mate.until("!!document.querySelector('[role=alertdialog]')", "the question before leaving");
      await press(mate, "Leave this shop");
      await mate.until("!document.querySelector('main').innerText.includes('Corner Books')", "the shop to be gone from their list");
      same("problems in the browser", [...owner.problems(), ...mate.problems()].filter((p) => !expected.test(p)), []);
      await call("DELETE", `/listings/${item.id}`, { token: seller });
    } finally {
      await owner.close();
      await mate.close();
      if (shop) await call("DELETE", `/shops/${shop.id}`, { token: seller });
    }
  }, { id: "F29" });

  await step("an account: a chat waits, an item goes off sale and back, a setting is kept, a bookmark comes back", async () => {
    const page = await openAs(CHECK, people.seller, { width: 1440 });
    const other = await openAs(CHECK, people.buyer, { width: 390 });
    const press = (who, text) => who.evaluate(`[...document.querySelectorAll("main button, [data-sonner-toast] button")].find((b) => b.innerText.trim() === ${JSON.stringify(text)}).click()`);
    try {
      await call("POST", `/conversations/${ids.conversation}/messages`, { token: buyer, body: { content: "On my way" } });
      await page.go(`${CHECK.web}/dashboard`);
      await page.until("document.querySelector('[aria-labelledby=waiting]')?.innerText.includes('On my way')", "the message to wait on the overview");

      const { id } = await call("POST", "/listings", { token: seller, body: { title: "Umbrella", description: "Blue", price: "90", condition: "new", fulfillment_type: "pickup", pickup_address: "Gate" } });
      const row = "[...document.querySelectorAll('main li')].find((li) => li.innerText.includes('Umbrella'))";
      await page.go(`${CHECK.web}/dashboard/listings`);
      await page.until(`!!${row}`, "the new item in the list");
      for (const [button, status] of [["Mark as sold", "sold"], ["Sell again", "active"]]) {
        await page.evaluate(`[...${row}.querySelectorAll("button")].find((b) => b.innerText.trim() === "${button}").click()`);
        await page.until(`${row}.innerText.includes("${status === "sold" ? "Sold" : "Active"}")`, `the item to be ${status}`);
        same("status", (await call("GET", `/listings/${id}`, { token: seller })).status, status);
      }

      await page.go(`${CHECK.web}/dashboard/settings`);
      await page.type("#bio", "I sell umbrellas.");
      await press(page, "Save");
      await page.until("document.body.innerText.includes('Settings saved')", "the settings to be saved");
      same("about", (await call("GET", "/auth/me", { token: seller })).bio, "I sell umbrellas.");

      const saved = async () => (await call("GET", "/dashboard/saved/ids", { token: buyer })).includes(id);
      if (!(await saved())) await call("POST", `/dashboard/saved/${id}`, { token: buyer });
      await other.go(`${CHECK.web}/dashboard/saved`);
      await other.until("document.querySelector('main article')?.innerText.includes('Umbrella') && !!document.querySelector('main article button[aria-pressed=true]')", "the bookmark");
      await other.evaluate("document.querySelector('main article button[aria-pressed=true]').click()");
      await other.until("!document.querySelector('main').innerText.includes('Umbrella')", "the card to go");
      // Until the server has the removal, it still says "saved", which is not yet the answer to "Undo".
      const until = async (wanted) => {
        for (let i = 0; i < 50 && (await saved()) !== wanted; i++) await new Promise((done) => setTimeout(done, 100));
        return saved();
      };
      same("saved after taking it out", await until(false), false);
      await press(other, "Undo");
      await other.until("document.querySelector('main').innerText.includes('Umbrella')", "the card to come back");
      same("saved after undo", await until(true), true);

      // Fast fingers: the last press wins, also while the first one is still on its way.
      await other.go(`${CHECK.web}/listings/${id}`);
      const mark = "[...document.querySelectorAll('main button[aria-pressed]')].find((b) => /^Saved?$/.test(b.innerText.trim()))";
      await other.until(`${mark}?.ariaPressed === "true"`, "the bookmark on the page of the item");
      for (const presses of [2, 3, 4, 5]) {
        const shown = await other.evaluate(`(async () => { for (let i = 0; i < ${presses}; i++) { ${mark}.click(); await new Promise((done) => setTimeout(done, 15)); } return ${mark}.ariaPressed === "true"; })()`);
        await new Promise((done) => setTimeout(done, 700));
        same(`the server after ${presses} fast presses`, await saved(), shown);
      }
      same("problems in the browser", [...page.problems(), ...other.problems()].filter((p) => !expected.test(p)), []);
      await call("DELETE", `/listings/${id}`, { token: seller });
    } finally {
      await page.close();
      await other.close();
    }
  }, { id: "F30" });

  await step("somebody deletes their account: logged out, gone from the site, and the other side keeps the chat", async () => {
    const email = "leaving@example.com";
    await forgetLogins(CHECK);
    const [hall, department] = [(await call("GET", "/reference/halls"))[0].id, (await call("GET", "/reference/departments"))[0].id];
    await call("POST", "/auth/signup", { body: { email, password: PASSWORD, full_name: "Sample Leaver", phone: "01712345610", student_id: "sample-leave", registration_no: "sample-leave", hall_id: hall, department_id: department, session: "2020-21" } });
    await call("POST", "/auth/verify-email", { body: { email, otp: await signupCode(CHECK, email) } });
    const person = await call("POST", "/auth/login", { body: { email, password: PASSWORD } });
    const leaver = person.access_token;
    const { id } = await call("POST", "/listings", { token: leaver, body: { title: "Kettle", description: "Works", price: "300", condition: "new", fulfillment_type: "pickup", pickup_address: "Gate" } });
    const chat = await call("POST", `/listings/${id}/contact`, { token: buyer });
    await call("POST", `/conversations/${chat.id}/messages`, { token: leaver, body: { content: "Come to the gate" } });

    const page = await openAs(CHECK, person, { width: 390 });
    const other = await openAs(CHECK, people.buyer, { width: 1440 });
    const says = (who, text) => who.until(`document.body.innerText.includes(${JSON.stringify(text)})`, `the page to say "${text}"`);
    const press = (where) => page.evaluate(`[...document.querySelectorAll(${JSON.stringify(where)} + " button")].find((b) => b.innerText.trim() === "Delete my account").click()`);
    try {
      await page.go(`${CHECK.web}/dashboard/settings`);
      await says(page, "Your listings and shops come down.");
      await press("main");
      await page.type("#delete-password", "not my password");
      await press("[role=alertdialog]");
      await says(page, "That is not your password.");
      await page.evaluate(`document.querySelector("#delete-password").select()`);
      await page.type("#delete-password", PASSWORD);
      await press("[role=alertdialog]");
      await page.until(`location.pathname === "/"`, "the home page");
      await says(page, "Your account is deleted");

      await other.go(`${CHECK.web}/inbox/${chat.id}`);
      await says(other, "This person deleted their account.");
      const text = await other.evaluate("document.body.innerText");
      same("the chat", [text.includes("Come to the gate"), text.includes("Deleted account"), text.includes("Sample Leaver")], [true, true, false]);
      same("a place to write", await other.evaluate("document.querySelectorAll('main textarea').length"), 0);
      same("problems in the browser", [...page.problems(), ...other.problems()].filter((p) => !expected.test(p) && !/^400 /.test(p)), []);
    } finally {
      await page.close();
      await other.close();
    }
  }, { id: "F38" });

  await step("staff: a post is approved, an item promoted and removed, a moderator made, and it is on record; a report is dismissed", async () => {
    const page = await openAs(CHECK, people.admin, { width: 1440 });
    const press = (text, inside = "main") => `[...document.querySelectorAll(${JSON.stringify(`${inside} button`)})].find((b) => b.innerText.trim() === ${JSON.stringify(text)})`;
    const click = async (text, inside) => {
      await page.until(`!!${press(text, inside)} && !${press(text, inside)}.disabled`, `the button ${text}`);
      await page.evaluate(`${press(text, inside)}.click()`);
    };
    const row = (text) => `[...document.querySelectorAll("tbody tr")].find((r) => r.innerText.includes(${JSON.stringify(text)}))`;
    let moderator;
    try {
      const post = await call("POST", "/posts", { token: seller, body: { shop_id: ids.shopId, title: "Exam week", description_html: "<p>Open until ten.</p>", listing_ids: [] } });
      const item = await call("POST", "/listings", { token: seller, body: { title: "Desk lamp", description: "White", price: "300", condition: "new", fulfillment_type: "pickup", pickup_address: "Gate" } });
      await call("POST", "/reports", { token: buyer, body: { target_type: "listing", target_id: item.id, reason_code: "spam", note: "Twice on the list" } });

      await page.go(`${CHECK.web}/admin/posts`);
      // Posts of other shops may wait too.
      const waits = `[...document.querySelectorAll("main article")].find((a) => a.innerText.includes("Exam week"))`;
      await page.until(`!!${waits}`, "the post to wait");
      await page.evaluate(`[...${waits}.querySelectorAll("button")].find((b) => b.innerText.trim() === "Approve").click()`);
      await page.until(`!${waits}`, "the post to leave the queue");
      same("the post", (await call("GET", `/posts/mine?shop_id=${ids.shopId}`, { token: seller })).find((p) => p.id === post.id).status, "published");

      await page.go(`${CHECK.web}/admin/reports`);
      await page.until("document.querySelector('main').innerText.includes('Twice on the list')", "the report");
      await page.evaluate(`[...document.querySelectorAll("main button")].find((b) => b.innerText.startsWith("Dismiss\\n")).click()`);
      await click("Dismiss", "[role=alertdialog]");
      await page.until("!document.querySelector('main').innerText.includes('Twice on the list')", "the report to leave the list");
      same("the report", (await call("GET", "/admin/reports?status=resolved_dismissed", { token: admin })).map((r) => r.target_id).includes(item.id), true);

      await page.go(`${CHECK.web}/admin/listings`);
      await page.until(`!!${row("Desk lamp")}`, "the item in the list");
      await page.evaluate(`[...${row("Desk lamp")}.querySelectorAll("button")].find((b) => b.ariaLabel === "Promote: Desk lamp").click()`);
      await page.until("document.querySelectorAll('[role=dialog] [role=switch]').length === 2", "both ways to promote");
      await page.evaluate("document.querySelector('[role=dialog] [role=switch]').click()");
      await page.until(`/\\bTop\\b/.test(${row("Desk lamp")}.innerText)`, "the item to be on top");
      same("top", (await call("GET", `/listings/${item.id}`)).is_top, true);
      await click("Done", "[role=dialog]");
      await page.until("!document.querySelector('[role=dialog]')", "the window to close");
      await page.evaluate(`${row("Desk lamp")}.querySelector("[aria-label^=Remove]").click()`);
      await page.until("!!document.querySelector('#removal-reason')", "the question why");
      await page.evaluate("(() => { const e = document.querySelector('#removal-reason'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, 'spam'); e.dispatchEvent(new Event('change', { bubbles: true })); })()");
      await page.until("[...document.querySelectorAll('[role=alertdialog] button')].some((b) => b.innerText.trim() === 'Remove' && !b.disabled)", "the button to wake up");
      await click("Remove", "[role=alertdialog]");
      await page.until(`${row("Desk lamp")}.innerText.includes("Removed")`, "the item to be removed");

      await page.go(`${CHECK.web}/admin/users`);
      await page.until(`!!${row(PEOPLE.buyer[0])}`, "the people");
      await page.evaluate(`(() => { const s = ${row(PEOPLE.buyer[0])}.querySelector("select"); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, "moderator"); s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
      await click("Change role", "[role=alertdialog]");
      await page.until(`${row(PEOPLE.buyer[0])}.querySelector("select").value === "moderator"`, "the new role");

      moderator = await openAs(CHECK, people.buyer, { width: 390 });
      await moderator.go(`${CHECK.web}/admin/reports`);
      await moderator.until("document.querySelector('main').innerText.includes('Only an admin can decide')", "a moderator to read a report without deciding it");
      await moderator.go(`${CHECK.web}/admin/users`);
      await moderator.until("document.body.innerText.includes('This part is for the team')", "a moderator to be kept out of the users page");

      await page.go(`${CHECK.web}/admin/audit`);
      await page.until("['Changed a role', 'Removed a listing', 'Changed top listing', 'Approved a post'].every((a) => document.querySelector('tbody')?.innerText.includes(a))", "all of it in the record");
      same("problems in the browser", [...page.problems(), ...moderator.problems()].filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      await moderator?.close();
      // The pages after this one expect an ordinary buyer.
      await call("PATCH", `/admin/users/${people.buyer.user?.id ?? (await call("GET", "/auth/me", { token: buyer })).id}/role`, { token: admin, body: { role: "user" } });
      await forgetLogins(CHECK);
      people.buyer = await call("POST", "/auth/login", { body: { email: PEOPLE.buyer[0], password: PASSWORD } });
    }
  }, { id: "F31" });

  await step("reports: a warned person is told, a removed item is gone, a banned person is out, and all of it is on record", async () => {
    const page = await openAs(CHECK, people.admin, { width: 1440 });
    const owner = await openAs(CHECK, people.seller, { width: 390 });
    const me = async (token) => (await call("GET", "/auth/me", { token })).id;
    const buyerId = await me(buyer);
    const decide = async (note, button, sure) => {
      const row = `[...document.querySelectorAll("main ul button")].find((b) => b.innerText.includes(${JSON.stringify(note)}))`;
      await page.go(`${CHECK.web}/admin/reports`);
      await page.until(`!!${row}`, `the report about ${note}`);
      await page.evaluate(`${row}.click()`);
      const choice = `[...document.querySelectorAll("main button:not([disabled])")].find((b) => b.innerText.startsWith(${JSON.stringify(button)}))`;
      await page.until(`[...document.querySelectorAll("main h2")].some((h) => h.innerText.trim() === ${JSON.stringify(note)}) && !!${choice}`, `the choice ${button}`);
      await page.evaluate(`${choice}.click()`);
      const answer = `[...document.querySelectorAll("[role=alertdialog] button")].find((b) => b.innerText.trim() === ${JSON.stringify(sure)})`;
      await page.until(`!!${answer}`, "the question");
      await page.evaluate(`${answer}.click()`);
      await page.until("!document.querySelector('[role=alertdialog]')", "the window to close");
    };
    try {
      const sell = (title) => call("POST", "/listings", { token: seller, body: { title, description: "Sample", price: "300", condition: "new", fulfillment_type: "pickup", pickup_address: "Gate" } });
      const [warned, removed] = [await sell("Odd lamp"), await sell("Fake watch")];
      const report = (token, target_type, target_id) => call("POST", "/reports", { token, body: { target_type, target_id, reason_code: "scam_fraud" } });
      await report(buyer, "listing", warned.id);
      await report(buyer, "listing", removed.id);
      await report(seller, "user", buyerId);
      await report(seller, "user", await me(admin));

      await decide("Odd lamp", "Warn ", "Warn");
      const [newest] = (await call("GET", "/notifications", { token: seller })).items;
      same("the newest notification", [newest.type, newest.link_url], ["warning", `/listings/${warned.id}`]);
      await owner.go(CHECK.web);
      await owner.until("!!document.querySelector('header button[aria-label^=Notifications]')", "the bell");
      await owner.evaluate("document.querySelector('header button[aria-label^=Notifications]').click()");
      await owner.until("document.body.innerText.includes('You got a warning') && document.body.innerText.includes('Odd lamp')", "the seller to read the warning");

      await decide("Fake watch", "Remove it", "Remove");
      await call("GET", `/listings/${removed.id}`, { status: 404 });

      await decide(PEOPLE.buyer[1], "Ban ", "Ban");
      await call("GET", "/auth/me", { token: buyer, status: 401 });

      const own = `[...document.querySelectorAll("main ul button")].find((b) => b.innerText.includes(${JSON.stringify(PEOPLE.admin[1])}))`;
      await page.go(`${CHECK.web}/admin/reports`);
      await page.until(`!!${own}`, "the report about the admin");
      await page.evaluate(`${own}.click()`);
      await page.until("[...document.querySelectorAll('main button:not([disabled])')].some((b) => b.innerText.startsWith('Warn Site'))", "the choices");
      same("a ban of yourself is offered", await page.evaluate("[...document.querySelectorAll('main button')].some((b) => b.innerText.startsWith('Ban '))"), false);

      await page.go(`${CHECK.web}/admin/audit`);
      await page.until("['Decided a report', 'Removed a listing', 'Deactivated a user'].every((a) => document.querySelector('tbody')?.innerText.includes(a)) && document.querySelector('tbody').innerText.includes('Warned · Report: ')", "all three in the record");
      same("problems in the browser", [...page.problems(), ...owner.problems()].filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      await owner.close();
      // The steps after this one need the buyer.
      await call("PATCH", `/admin/users/${buyerId}/active?is_active=true`, { token: admin });
      await forgetLogins(CHECK);
      people.buyer = await call("POST", "/auth/login", { body: { email: PEOPLE.buyer[0], password: PASSWORD } });
    }
  }, { id: "F13" });

  await step("the admin changes the site: a category, a headline, the order of the home page and a link, and visitors see it", async () => {
    const page = await openAs(CHECK, people.admin, { width: 1440 });
    const guest = await openAs(CHECK, null, { width: 1440 });
    const button = (label) => `document.querySelector(${JSON.stringify(`main button[aria-label="${label}"]`)})`;
    const click = async (label) => {
      await page.until(`!!${button(label)} && !${button(label)}.disabled`, `the button ${label}`);
      await page.evaluate(`${button(label)}.click()`);
    };
    const press = (text) => page.evaluate(`[...document.querySelectorAll("main button, [role=dialog] button")].find((b) => b.innerText.trim() === ${JSON.stringify(text)}).click()`);
    try {
      await page.go(`${CHECK.web}/admin/categories`);
      await click("Hide Jewellery");
      await page.until("document.body.innerText.includes('Jewellery is hidden')", "the category to be hidden");
      same("categories", (await call("GET", "/categories")).some((c) => c.name === "Jewellery"), false);
      await click("Show Jewellery");
      await page.until("document.body.innerText.includes('Jewellery is visible again')", "the category to come back");
      await press("Add a category");
      await page.type("#category-name", "Plants");
      await page.evaluate("document.querySelector('[role=dialog] button[type=submit]').click()");
      await page.until(`!!${button("Delete Plants")}`, "the new category");
      await click("Delete Plants");
      await page.until("[...document.querySelectorAll('[role=dialog] button')].some((b) => b.innerText.trim() === 'Delete')", "the question");
      await press("Delete");
      await page.until(`!${button("Delete Plants")}`, "it to be gone");

      const before = (await call("GET", "/page-sections")).map((s) => s.section_type);
      await page.go(`${CHECK.web}/admin/sections`);
      await page.until("!!document.querySelector('#title-en')", "the editor of the first section");
      await page.type("#title-en", "Everything on campus");
      await press("Save");
      await page.until("document.body.innerText.includes('The home page shows it now')", "the headline to be saved");
      await click("Move Top products up");
      for (let i = 0; i < 30 && (await call("GET", "/page-sections")).map((s) => s.section_type).join() === before.join(); i++) await new Promise((done) => setTimeout(done, 100));
      const after = (await call("GET", "/page-sections")).map((s) => s.section_type);
      same("top products moved up by one", after.indexOf("top_products"), before.indexOf("top_products") - 1);

      await page.go(`${CHECK.web}/admin/navigation`);
      await page.until("[...document.querySelectorAll('main button')].some((b) => b.innerText.trim() === 'Add a link')", "the menus");
      await press("Add a link");
      await page.until("!!document.querySelector('#label-en')", "the form");
      await page.type("#label-en", "Lost and found");
      await page.type("#link-href", "/posts?q=lost");
      await page.evaluate("document.querySelector('[role=dialog] button[type=submit]').click()");
      await page.until(`!!${button("Delete Lost and found")}`, "the new link");

      await guest.go(CHECK.web);
      await guest.until("document.querySelector('h1').innerText.includes('Everything on campus')", "a visitor to read the new headline");
      same("the link is in the header", await guest.evaluate("document.querySelector('header').innerText.includes('Lost and found')"), true);
      same("problems in the browser", [...page.problems(), ...guest.problems()].filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      await guest.close();
    }
  }, { id: "F32" });

  await step("the admin stops old phone apps: a typo is refused, it asks first, and the apps hear it", async () => {
    const page = await openAs(CHECK, people.admin, { width: 390 });
    const says = (text) => page.until(`document.body.innerText.includes(${JSON.stringify(text)})`, `the page to say "${text}"`);
    const save = () => page.evaluate("document.querySelector('#app-version').form.requestSubmit()");
    const write = async (text) => {
      await page.evaluate("document.querySelector('#app-version').select()");
      await page.type("#app-version", text);
    };
    const heard = async () => (await call("GET", "/navigation")).site_info.app_min_version;
    try {
      await page.go(`${CHECK.web}/admin/navigation`);
      await page.until("!!document.querySelector('#app-version')", "the field");
      await write("1.2");
      await save();
      await says("Write it as three numbers");
      await write("1.2.0");
      await save();
      await says("Stop every version before 1.2.0?");
      same("before the answer", await heard(), null);
      await page.evaluate("[...document.querySelectorAll('[role=alertdialog] button')].find((b) => b.innerText.trim() === 'Stop old versions').click()");
      await says("Phones hear it");
      same("what the apps hear", await heard(), "1.2.0");
      await call("PUT", "/admin/navigation/site-info", { token: admin, body: { app_min_version: null } });
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
    }
  }, { id: "F39" });

  await step("the admin writes to everybody: it opens a shop, asks first, and people read it in their language", async () => {
    const page = await openAs(CHECK, people.admin, { width: 390 });
    const says = (text) => page.until(`document.body.innerText.includes(${JSON.stringify(text)})`, `the page to say "${text}"`);
    const press = (text, where = "main") =>
      page.evaluate(`[...document.querySelectorAll('${where} button')].find((b) => b.innerText.trim().startsWith(${JSON.stringify(text)})).click()`);
    const bell = async () => (await call("GET", "/notifications", { token: buyer })).items.filter((n) => n.title === "Sale today");
    let reader;
    try {
      // A phone with the app on it where nobody is logged in.
      await call("PUT", "/notifications/phone", { body: { fcm_token: "e2e-visitor-phone-0123456789" } });
      await page.go(`${CHECK.web}/admin/notifications`);
      await says("1 phone. Nobody is logged in on 1 of these phones.");
      await page.evaluate("document.querySelector('#title_en').form.requestSubmit()");
      await says("Fill this in.");
      await page.type("#title_en", "Sale today");
      await page.type("#title_bn", "আজ ছাড়");
      await page.type("#body_en", "Everything for less");
      await page.type("#body_bn", "সব কিছু কম দামে");
      await press("A shop");
      await page.until("!!document.querySelector('main fieldset ul button')", "the shops to choose from");
      const shop = await page.evaluate("(() => { const b = document.querySelector('main fieldset ul button'); b.click(); return b.innerText.trim(); })()");
      await page.evaluate("document.querySelector('#title_en').form.requestSubmit()");
      await says("Send it to Everybody?");
      same("before the answer", (await bell()).length, 0);
      await press("Send", "[role=alertdialog]");
      await says("0 of 1 phones reached");
      await says(shop);
      const [got] = await bell();
      same("what people get", [got.title, got.title_bn, got.link_url.startsWith("/shops/")], ["Sale today", "আজ ছাড়", true]);
      reader = await openAs(CHECK, people.buyer, { width: 390, locale: "bn" });
      await reader.go(`${CHECK.web}/`);
      await reader.until("!!document.querySelector('header button[aria-label*=\"নোটিফিকেশন\"]')", "the bell");
      await reader.evaluate("document.querySelector('header button[aria-label*=\"নোটিফিকেশন\"]').click()");
      await reader.until("document.body.innerText.includes('সব কিছু কম দামে')", "the message in Bangla");
      same("problems in the browser", [...page.problems(), ...reader.problems()].filter((p) => !expected.test(p)), []);
    } finally {
      await call("DELETE", "/notifications/phone?token=e2e-visitor-phone-0123456789");
      await reader?.close();
      await page.close();
    }
  }, { id: "F40" });

  await step("the admin plans a message: it waits, is changed, goes out by itself, and is counted when somebody opens it", async () => {
    const page = await openAs(CHECK, people.admin, { width: 390 });
    const says = (text) => page.until(`document.body.innerText.includes(${JSON.stringify(text)})`, `the page to say "${text}"`);
    const press = (text, where = "main") =>
      page.evaluate(`[...document.querySelectorAll('${where} button')].find((b) => b.innerText.trim() === ${JSON.stringify(text)}).click()`);
    const submit = () => page.evaluate("document.querySelector('#title_en').form.requestSubmit()");
    /** What a person picks in the field for date and time, on campus. */
    const at = (ms) => page.evaluate(`(() => {
      const field = document.querySelector("#send-at");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, ${JSON.stringify(new Date(Date.now() + ms + 6 * 3600_000).toISOString().slice(0, 16))});
      field.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    // Without what the site wrote itself about the shop and the post of the journey (F51).
    const list = async () => {
      const { items, waiting } = await call("GET", "/admin/broadcasts", { token: admin });
      return { items: items.filter((b) => !b.automatic), waiting: waiting.filter((b) => !b.automatic) };
    };
    let reader;
    try {
      await page.go(`${CHECK.web}/admin/notifications`);
      await says("in the bell");
      await page.type("#title_en", "Planned words");
      await page.type("#title_bn", "আগে লেখা");
      await page.type("#body_en", "For later");
      await page.type("#body_bn", "পরের জন্য");
      await press("Shop owners");
      await says("1 person in the bell");
      await press("Later");
      await submit();
      await says("Choose a time that is still to come");
      await at(3 * 3600_000);
      await submit();
      await says("Send it to Shop owners later?");
      await press("Schedule", "[role=alertdialog]");
      await page.until("document.querySelector('#waiting')?.closest('section').innerText.includes('Planned words')", "the list of what waits");
      same("waiting", (await list()).waiting.map((w) => w.title_en), ["Planned words"]);

      await press("Change");
      await says("Change the notification");
      // The form can be sent once it knows how many people it reaches, as above.
      await says("1 person in the bell");
      same("the words are there again", await page.evaluate("document.querySelector('#body_bn').value"), "পরের জন্য");
      await page.evaluate("document.querySelector('#title_en').select()");
      await page.type("#title_en", "Better words");
      // The field knows only minutes. The next one, unless it is nearly here: then it could go out before we look.
      await at(new Date().getSeconds() < 40 ? 60_000 : 120_000);
      await submit();
      await says("Send it to Shop owners later?");
      await press("Schedule", "[role=alertdialog]");
      await page.until("document.querySelector('#waiting')?.closest('section').innerText.includes('Better words')", "the new words to wait");

      // At most 80 seconds until its time, and the server looks every 15 seconds.
      const mine = async () => (await call("GET", "/notifications", { token: seller })).items.find((n) => n.title === "Better words");
      for (let i = 0; i < 110 && !(await mine()); i++) await new Promise((done) => setTimeout(done, 1000));
      same("it went out by itself", !!(await mine()), true);
      same("nothing waits any more", (await list()).waiting.length, 0);

      reader = await openAs(CHECK, people.seller, { width: 390 });
      await reader.go(`${CHECK.web}/`);
      const bell = "document.querySelector('header button[aria-label^=\"Notifications\"]')";
      await reader.until(`!!${bell}`, "the bell");
      await reader.evaluate(`${bell}.click()`);
      const row = "[...document.querySelectorAll('li button')].find((b) => b.innerText.includes('Better words'))";
      await reader.until(`!!${row}`, "the message in the bell");
      await reader.evaluate(`${row}.click()`);
      for (let i = 0; i < 40 && !(await list()).items[0].opened; i++) await new Promise((done) => setTimeout(done, 100));
      await page.go(`${CHECK.web}/admin/notifications`);
      await says("Opened by 1");
      same("problems in the browser", [...page.problems(), ...reader.problems()].filter((p) => !expected.test(p)), []);
    } finally {
      await reader?.close();
      await page.close();
    }
  }, { id: "F41" });

  await step("a wrong link shows the empty place on the line, in both languages, with a way back", async () => {
    for (const locale of ["en", "bn"]) {
      const page = await openAs(CHECK, null, { width: 390, locale });
      try {
        for (const path of ["/nothing-here", "/listings/00000000-0000-0000-0000-000000000000", "/shops/nothing-here"]) {
          same(`${path} answers`, (await fetch(CHECK.web + path)).status, 404);
          await page.go(CHECK.web + path).catch(() => {});
          await page.until(`document.querySelector("h1")?.innerText.trim() === ${JSON.stringify(locale === "en" ? "Page not found" : "পেজটি পাওয়া যায়নি")}`, `${path} to say so in ${locale}`);
          same("the way back", await page.evaluate("!!document.querySelector('main a[href=\"/listings\"]') && !!document.querySelector('main a[href=\"/\"]')"), true);
        }
      } finally {
        await page.close();
      }
    }
  }, { id: "F33" });

  await step("search engines get the site's own address", async () => {
    same("the icon that browsers ask for by themselves", (await fetch(`${CHECK.web}/favicon.ico`)).status, 200);
    const sitemap = await (await fetch(`${CHECK.web}/sitemap.xml`)).text();
    same("the listing is in the sitemap", sitemap.includes(`<loc>${CHECK.web}/listings/${ids.listing}</loc>`), true);
    const page = await (await fetch(`${CHECK.web}/listings/${ids.listing}`)).text();
    same("the shared title is the item's", /<title>[^<]*Study table with two drawers/.test(page), true);
    same("the price is there before any JavaScript", page.includes("1,800"), true);
    const gone = await fetch(`${CHECK.web}/listings/00000000-0000-0000-0000-000000000000`);
    same("an item that does not exist answers", gone.status, 404);
  });

  await step("no page tells how to reach a person, or their student number, to someone who is not logged in", async () => {
    const pages = PAGES.visitor.map((route) => route.replace(/:(\w+)/g, (_, name) => ids[name]));
    const html = await Promise.all(pages.map(async (route) => (await fetch(CHECK.web + route)).text()));
    same("pages with such a detail", pages.filter((_, i) => /017123456|seller@example\.com|sample-\d/.test(html[i])).join(), "");
  });

  await step(`${ROUTES.length} pages on a phone and on a desktop, without an error or sideways scroll`, async () => {
    const jobs = ROUTES.map((route) => ({ route, width: 390, who: visitorOf(route) }));
    // Signed-in people see the public pages differently: other buttons, their own items.
    for (const route of PAGES.visitor.slice(0, 8)) jobs.push({ route, width: 390, who: "seller" });
    const failed = await visit(CHECK, world, jobs, async (page) => {
      const found = [];
      for (const width of [1440, 390]) {
        await page.resize(width);
        const wide = await page.evaluate("new Promise((r) => requestAnimationFrame(() => r(document.documentElement.scrollWidth - document.documentElement.clientWidth)))");
        if (wide > 1) found.push(`${wide} px of sideways scroll at ${width} px`);
      }
      if ((await page.evaluate("document.body.innerText.trim().length")) < 40) found.push("the page is empty");
      return [...found, ...page.problems().filter((p) => !expected.test(p))];
    });
    if (failed.length) throw new Error(failed.map(({ job, found }) => `${job.route} as ${job.who}\n  ${found.join("\n  ")}`).join("\n"));
  });

  // Seconds until the largest text or picture is visible on slow 4G and a cheap phone. Measured once, side by side.
  let paints;
  const measure = async (route) => {
    const page = await openAs(CHECK, null, { width: 390, slow: true });
    try {
      await page.go(CHECK.web + route.replace(/:(\w+)/g, (_, name) => ids[name]));
      return [route, (await page.largestPaint()) / 1000];
    } finally {
      await page.close();
    }
  };
  const quick = (routes) => async () => {
    paints ??= Promise.all(["/", "/listings", "/listings/:listing"].map(measure));
    const mine = (await paints).filter(([route]) => routes.includes(route));
    console.log(`      ${mine.map(([route, seconds]) => `${route} ${seconds.toFixed(1)} s`).join(", ")}`);
    const late = mine.filter(([, seconds]) => seconds > 2.5);
    if (late.length) throw new Error(late.map(([route, seconds]) => `${route} took ${seconds.toFixed(1)} s`).join("\n"));
  };
  await step("the home page shows within 2.5 s on a slow phone", quick(["/"]));
  await step("browse and listing pages do too", quick(["/listings", "/listings/:listing"]), { id: "F19" });

  await step("the rope on the home page: what hangs there, how it moves, and how it stops", async () => {
    // The rule by itself, with more things than the check site has.
    const thing = (id, shop, photo = true) => ({ id, shop: shop ? { id: shop } : null, seller: { id: `s-${id}` }, images: photo ? [{}] : [] });
    const newest = [thing("a1", "A"), thing("a2", "A"), thing("a3", "A"), thing("b1", "B"), thing("no photo", "C", false), thing("p1"), thing("top", "A")];
    same("top first, two of each shop, not side by side", pickForRope([thing("top", "A")], newest).map((l) => l.id).join(), "top,a1,b1,p1,a2");
    same("no more than fit", pickForRope([thing("top", "A")], newest, 3).length, 3);

    // An admin puts the oldest thing first.
    const all = (await call("GET", "/listings?limit=100")).items.filter((l) => l.images.length);
    const [old, was] = [all.at(-1), all.filter((l) => l.is_top)];
    for (const l of was) await call("PATCH", `/admin/listings/${l.id}/top?is_top=false`, { token: admin });
    await call("PATCH", `/admin/listings/${old.id}/top?is_top=true`, { token: admin });
    const page = await openAs(CHECK, null, { width: 390, height: 760, motion: true });
    try {
      const belt = "document.querySelector('.animate-along')";
      const x = () => page.evaluate(`${belt}.getBoundingClientRect().x`);
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      await page.go(CHECK.web);
      await page.until(`!!${belt}`, "the rope");
      same("the first on the rope", await page.evaluate(`${belt}.querySelector("a").pathname`), `/listings/${old.id}`);
      const start = await x();
      await wait(700);
      if (!((await x()) < start - 5)) throw new Error("the rope does not move");

      const pause = "document.querySelector('[aria-label=\"Stop the rope\"], [aria-label=\"Let the rope move\"]')";
      await page.evaluate(`${pause}.click()`);
      await wait(150);
      const stopped = await x();
      await wait(400);
      same("it stands still after the button", Math.round(await x()), Math.round(stopped));

      const { left, top } = await page.evaluate(`(() => { const a = [...${belt}.querySelectorAll("a")].find((e) => e.getBoundingClientRect().left > 60); const b = a.getBoundingClientRect(); return { left: b.left + 40, top: b.top + 90 }; })()`);
      await page.drag([left, top], [left - 50, top]);
      await wait(200);
      same("pulled by 50 px", Math.round((await x()) - stopped), -50);
      same("a pull opens nothing", await page.evaluate("location.pathname"), "/");
      const [px, target] = await page.evaluate(`(() => { const a = [...${belt}.querySelectorAll("a")].find((e) => e.getBoundingClientRect().left > 0); return [a.getBoundingClientRect().left + 60, a.pathname + a.search]; })()`);
      await page.drag([px, top], [px, top]);
      await page.until(`location.pathname + location.search === ${JSON.stringify(target)}`, "a tap to open the thing");

      // The button of the assistant must not hide behind the menu at the bottom.
      await page.go(`${CHECK.web}/shops`);
      const ask = "[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Ask')";
      await page.until(`!!${ask}`, "the button of the assistant");
      same("Ask is above the menu", await page.evaluate(`${ask}.getBoundingClientRect().bottom < document.querySelector("#phone-bar").getBoundingClientRect().top`), true);
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      await call("PATCH", `/admin/listings/${old.id}/top?is_top=false`, { token: admin });
      for (const l of was) await call("PATCH", `/admin/listings/${l.id}/top?is_top=true`, { token: admin });
    }
  }, { id: "F36" });

  await step("an item whose seller typed a category of their own is found, moved, and can be browsed", async () => {
    const item = await call("POST", "/listings", { token: seller, body: { title: "Clay mug", description: "Sample", price: "90", condition: "new", custom_category: "Pots", fulfillment_type: "pickup", pickup_address: "Gate" } });
    const page = await openAs(CHECK, people.admin, { width: 1280 });
    const pick = (select, value) => page.evaluate(`(() => { const s = ${select}; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, ${value}); s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    const rows = "[...document.querySelectorAll('tbody tr')]";
    try {
      await page.go(`${CHECK.web}/admin/listings`);
      await page.until(`${rows}.some((r) => r.innerText.includes("Clay mug") && r.innerText.includes("“Pots”"))`, "the item without a category");
      await pick("document.querySelector('main select[aria-label=Category]')", '"none"');
      await page.until(`${rows}.length > 0 && ${rows}.every((r) => r.innerText.includes("No category"))`, "only those without a category");
      await page.evaluate("document.querySelector('[aria-label=\"Change the category of Clay mug\"]').click()");
      await page.until("document.querySelector('[role=dialog]')?.innerText.includes('The seller wrote “Pots”')", "the question");
      const option = "[...document.querySelectorAll('#new-category option')].find((o) => o.innerText.trim() === 'Kitchen & Appliances')";
      await pick("document.querySelector('#new-category')", `${option}.value`);
      await page.until("!document.querySelector('[role=dialog] [type=submit]').disabled", "the button to save");
      await page.evaluate("document.querySelector('[role=dialog] [type=submit]').click()");
      await page.until(`!document.querySelector("[role=dialog]") && !${rows}.some((r) => r.innerText.includes("Clay mug"))`, "the item to leave this list");
      const { items } = await call("GET", "/listings?category=hostel-living&limit=100");
      same("found by its category", items.filter((l) => l.id === item.id).map((l) => [l.category.name, l.custom_category]), [["Kitchen & Appliances", null]]);
      await page.go(`${CHECK.web}/admin/audit`);
      await page.until("document.querySelector('tbody')?.innerText.includes('Pots → Kitchen & Appliances')", "the record");
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      await call("DELETE", `/listings/${item.id}`, { token: seller });
    }
  }, { id: "F37" });

  await step("photos come over the internal network", async () => {
    // The public address does not answer inside the check site's frontend, so this photo has only one way.
    const { images } = await call("GET", `/listings/${ids.listing}`);
    const photo = await fetch(`${CHECK.web}/_next/image?w=1080&q=75&url=${encodeURIComponent(images[0].image_url)}`);
    same("a photo without the public address", [photo.status, photo.headers.get("content-type").split("/")[0]], [200, "image"]);
  }, { id: "F18" });

  await step("Android finds the phone app it may open links with", async () => {
    // Android reads this once, when the app is installed. It follows no redirect and wants JSON.
    const answer = await fetch(`${CHECK.web}/.well-known/assetlinks.json`, { redirect: "manual" });
    same("the file", [answer.status, answer.headers.get("content-type").split(";")[0]], [200, "application/json"]);
    const [{ relation, target }, ...more] = await answer.json();
    same("which app", [relation, target.namespace, target.package_name, more], [["delegate_permission/common.handle_all_urls"], "android_app", "com.kenabechaju.app", []]);
    const keys = target.sha256_cert_fingerprints;
    // Three keys of Google Play, each for other Android versions, and the one of the APK on the release page.
    same("its keys", [keys.length, new Set(keys).size, keys.filter((k) => !/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(k))], [4, 4, []]);
  }, { id: "F44" });

  await step("visitors find the phone app: on the home page, in the footer, and in a bar on Android phones", async () => {
    const store = "https://play.google.com/store/apps/details?id=com.kenabechaju.app";
    const inFacebook = "Mozilla/5.0 (Linux; Android 16; SM-A155F; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 [FBAN/FB4A]";
    const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1";
    const html = async (path, agent, cookie = "locale=en") => (await fetch(CHECK.web + path, { headers: { "user-agent": agent, cookie } })).text();
    const bar = (page) => page.match(/<a[^>]*data-app-bar[^>]*>/)?.[0].match(/href="([^"]*)"/)[1].replaceAll("&amp;", "&") ?? null;
    const opens = (path) => `intent://kenabechaju.com${path}#Intent;scheme=https;package=com.kenabechaju.app;S.browser_fallback_url=${encodeURIComponent(`${CHECK.web}/app`)};end`;
    const short = await fetch(`${CHECK.web}/app`, { redirect: "manual" });
    same("the short address", [short.status, short.headers.get("location")], [307, store]);

    // All of it is there before any JavaScript, so nothing jumps.
    same("on Android an item opens in the app", bar(await html(`/listings/${ids.listing}`, ANDROID)), opens(`/listings/${ids.listing}`));
    same("the app has no link to its home, so Browse opens", bar(await html("/", ANDROID)), opens("/listings"));
    same("inside another app only the store works", bar(await html("/", inFacebook)), store);
    for (const [what, page] of [["an iPhone", html("/", iphone)], ["a computer", html("/", "Mozilla/5.0 (X11; Linux x86_64) Chrome/143.0.0.0")], ["the login page", html("/login", ANDROID)], ["somebody who closed it", html("/", ANDROID, "locale=en; app-bar=closed")]])
      same(`no bar for ${what}`, bar(await page), null);

    for (const locale of ["en", "bn"]) {
      const page = await openAs(CHECK, null, { width: 390, locale, agent: ANDROID });
      try {
        await page.go(CHECK.web);
        same(`links to the store, ${locale}`, await page.evaluate(`['main', 'footer'].map((part) => document.querySelectorAll(part + ' a[href="${store}"]').length)`), [1, 1]);
        await page.evaluate("document.querySelector('[data-app-bar]').parentElement.querySelector('button').click()");
        await page.until("!document.querySelector('[data-app-bar]')", "the bar to close");
        await page.go(`${CHECK.web}/shops`);
        same("it stays closed on the next page", await page.evaluate("!!document.querySelector('[data-app-bar]')"), false);
        same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
      } finally {
        await page.close();
      }
    }

    const token = { token: admin };
    const section = (await call("GET", "/admin/sections", token)).find((s) => s.section_type === "phone_app");
    const page = await openAs(CHECK, null, { width: 1280 });
    try {
      await call("PATCH", `/admin/sections/${section.id}`, { ...token, body: { settings: { title: { en: "Our app is here" } } } });
      await page.go(CHECK.web);
      same("an admin's own words, and the code to scan", await page.evaluate(`[document.querySelector('main').innerText.includes("Our app is here"), document.querySelector('main img[src*="play-code"]')?.checkVisibility()]`), [true, true]);
      await call("PATCH", `/admin/sections/${section.id}`, { ...token, body: { is_active: false, settings: {} } });
      await page.go(CHECK.web);
      same("hidden by an admin", await page.evaluate(`document.querySelectorAll('main a[href="${store}"]').length`), 0);
    } finally {
      await page.close();
      await call("PATCH", `/admin/sections/${section.id}`, { ...token, body: { is_active: true, settings: {} } });
    }
  }, { id: "F45" });

  await step("a shared shop link leads to the shop after it got a new name", async () => {
    const shop = await call("POST", "/shops", { token: seller, body: { shop_name: "Link Test" } });
    const rename = (shop_name) => call("PATCH", `/shops/${shop.id}`, { token: seller, body: { shop_name } });
    const page = await openAs(CHECK, null, { width: 390, locale: "bn" });
    const opens = async (link, wanted) => {
      await page.go(`${CHECK.web}/shops/${link}`);
      await page.until(`location.pathname + location.search === ${JSON.stringify(wanted)}`, `${link} to lead to ${wanted}`);
      await page.until(`document.querySelector("h1")?.innerText.includes("রংতুলি")`, "the page of the shop");
    };
    try {
      same("a Bangla name", (await rename("রংতুলি")).slug, "rongtuli");
      await opens("link-test", "/shops/rongtuli");
      await opens("link-test?from=facebook", "/shops/rongtuli?from=facebook");
      await opens("rongtuli", "/shops/rongtuli");
      // Facebook reads the page without a browser and has to see the shop, too.
      const seen = await (await fetch(`${CHECK.web}/shops/link-test`)).text();
      same("what others show for the old link", [seen.includes("/shops/rongtuli"), seen.includes("রংতুলি")], [true, true]);
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      await call("DELETE", `/shops/${shop.id}`, { token: seller });
    }
  }, { id: "F48" });

  // Both chats steps use the chat of the journey: the buyer on a phone, the seller on a computer.
  const inChat = async (person, options) => {
    const page = await openAs(CHECK, person, options);
    await page.go(`${CHECK.web}/inbox/${ids.conversation}`);
    await page.until("!!document.querySelector('[role=log]')", "the chat");
    return page;
  };
  const bubbleOf = (text) => `[...document.querySelectorAll('[role=log] [id^="message-"]')].findLast((b) => b.lastElementChild.innerText === ${JSON.stringify(text)})`;
  const middle = (code) => `(() => { const r = (${code}).getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`;

  await step("a finger pulls a message to the side, and the answer shows what it belongs to", async () => {
    const say = async (token, content) => (await call("POST", `/conversations/${ids.conversation}/messages`, { token, body: { content } })).id;
    const first = await say(seller, "Pull me");
    for (let i = 0; i < 55; i++) await say(i % 2 ? seller : buyer, `Between ${i}`).catch((error) => { if (!/429/.test(error.message)) throw error; });
    const phone = await inChat(people.buyer, { width: 390, locale: "bn" });
    const computer = await inChat(people.seller, { width: 1440 });
    try {
      await say(seller, "Which one?");
      await phone.until(`!!${bubbleOf("Which one?")}`, "the message on the phone");
      const [x, y] = await phone.evaluate(middle(bubbleOf("Which one?")));
      await phone.swipe([x, y], [x + 4, y - 90]);
      same("moving up answers nothing", await phone.evaluate("!!document.querySelector('button[aria-label=\"রিপ্লাই বাদ দিন\"]')"), false);
      const [x2, y2] = await phone.evaluate(middle(bubbleOf("Which one?")));
      await phone.swipe([x2, y2], [x2 + 30, y2]);
      same("a short pull answers nothing", await phone.evaluate("!!document.querySelector('button[aria-label=\"রিপ্লাই বাদ দিন\"]')"), false);
      await phone.swipe([x2, y2], [x2 + 110, y2 + 4]);
      await phone.until("!!document.querySelector('button[aria-label=\"রিপ্লাই বাদ দিন\"]')", "what is answered, above the line");
      await phone.until("document.activeElement.tagName === 'TEXTAREA'", "the cursor in the line");
      await phone.write("The blue one");
      await phone.evaluate("document.querySelector('form button[type=submit]').click()");
      for (const [who, page, name] of [["the buyer", phone, "Nusrat Jahan"], ["the seller", computer, "You"]]) {
        await page.until(`!!${bubbleOf("The blue one")}`, `the answer for ${who}`);
        same(`the quote for ${who}`, await page.evaluate(`${bubbleOf("The blue one")}.querySelector("button").innerText.split("\\n")`), [name, "Which one?"]);
      }
      await phone.picture("runs/ui/chat-answer-390.png", false);
      same("the bar is gone", await phone.evaluate("!!document.querySelector('button[aria-label=\"রিপ্লাই বাদ দিন\"]')"), false);

      // With a mouse: the button beside the message. The quoted one is far up and not loaded yet.
      await call("POST", `/conversations/${ids.conversation}/messages`, { token: buyer, body: { content: "Far away", reply_to_id: first } });
      await computer.until(`!!${bubbleOf("Far away")}`, "the answer to the old message");
      await computer.evaluate(`${bubbleOf("Far away")}.querySelector("button").click()`);
      await computer.until(`(() => { const b = document.getElementById("message-${first}")?.getBoundingClientRect(); return !!b && b.top > 0 && b.bottom < innerHeight; })()`, "the old message in sight");
      await computer.evaluate(`document.getElementById("message-${first}").parentElement.querySelector('button[aria-label="Reply"]').click()`);
      await computer.until("document.body.innerText.includes('Reply to yourself')", "the bar");
      await computer.press({ key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await computer.until("!document.body.innerText.includes('Reply to yourself')", "Escape to put it away");
      for (const page of [phone, computer]) same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await Promise.all([phone.close(), computer.close()]);
    }
  }, { id: "F49" });

  await step("a voice message is recorded, sent, heard on the other side, and can be thrown away", async () => {
    const phone = await inChat(people.buyer, { width: 390, mic: true });
    const computer = await inChat(people.seller, { width: 1440, locale: "bn" });
    const press = (page, label) => page.evaluate(`document.querySelector(${JSON.stringify(`button[aria-label="${label}"]`)}).click()`);
    const voices = "document.querySelectorAll('[role=log] audio').length";
    try {
      const before = await computer.evaluate(voices);
      await press(phone, "Record a voice message");
      await phone.until("document.body.innerText.includes('Recording')", "the recording");
      await press(phone, "Discard the recording");
      await phone.until("!!document.querySelector('textarea')?.checkVisibility()", "the line again");
      await press(phone, "Record a voice message");
      await phone.until("document.body.innerText.includes('0:02')", "two seconds");
      await phone.picture("runs/ui/chat-recording-390.png", false);
      await phone.evaluate("[...document.querySelectorAll('button[aria-label=Send]')].find((b) => b.checkVisibility()).click()");
      await phone.until(`${voices} === ${before + 1}`, "the voice message on the phone");
      await computer.until(`${voices} === ${before + 1}`, "the voice message on the computer");
      await computer.until(`document.querySelector('a[href="/inbox/${ids.conversation}"]').innerText.includes('ভয়েস মেসেজ')`, "the preview in the list");
      await computer.picture("runs/ui/chat-voice-1440.png", false);
      // Heard to the end, which only works when the file is whole and of a kind this browser knows.
      await computer.evaluate("[...document.querySelectorAll('[role=log] button[aria-label=\"চালান\"]')].at(-1).click()");
      await computer.until("[...document.querySelectorAll('[role=log] audio')].at(-1).currentTime > 0.5", "the sound to run");
      await computer.until("[...document.querySelectorAll('[role=log] audio')].at(-1).ended", "the end of it");
      const file = await computer.evaluate("fetch([...document.querySelectorAll('[role=log] audio')].at(-1).src, { headers: { range: 'bytes=0-99' } }).then((r) => [r.status, r.headers.get('content-type').split('/')[0]])");
      same("Safari asks for a part of the file", file, [206, "audio"]);
      for (const page of [phone, computer]) same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await Promise.all([phone.close(), computer.close()]);
    }
  }, { id: "F50" });

  await step("a new shop waits in Admin to be told to everybody, and an admin can stop it", async () => {
    const shop = await call("POST", "/shops", { token: seller, body: { shop_name: "Pocket Bakery", description: "Cakes", shop_type: "Food" } });
    const about = async () => (await call("GET", "/admin/broadcasts", { token: admin })).waiting.find((b) => b.link_id === shop.id);
    same("it waits", [(await about()).title_en, (await about()).automatic], ["New shop: Pocket Bakery", true]);
    const page = await openAs(CHECK, people.admin, { width: 390, locale: "bn" });
    const row = "[...document.querySelectorAll('#waiting ~ ul > li')].find((li) => li.innerText.includes('Pocket Bakery'))";
    try {
      await page.go(`${CHECK.web}/admin/notifications`);
      await page.until(`!!${row}`, "the shop in the list");
      same("who wrote it", await page.evaluate(`${row}.innerText.includes("সাইট নিজে লিখেছে")`), true);
      same("its buttons", await page.evaluate(`[...${row}.querySelectorAll("button")].map((b) => b.innerText.trim()).length`), 1);
      await page.evaluate(`${row}.scrollIntoView({ block: "center" })`);
      await page.picture("runs/ui/announcement-390.png", false);
      await page.evaluate(`${row}.querySelector("button").click()`);
      await page.until("!!document.querySelector('[role=alertdialog]')", "the question");
      await page.evaluate("[...document.querySelectorAll('[role=alertdialog] button')].at(-1).click()");
      await page.until(`!${row}`, "the row to go");
      same("nobody gets it", await about(), undefined);
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
    }
  }, { id: "F51" });

  await step("nobody is logged out by a second tab, a lost answer or the chat", async () => {
    await forgetLogins(CHECK);
    const login = () => call("POST", "/auth/login", { body: { email: PEOPLE.buyer[0], password: PASSWORD } });
    // Three requests that really overlap, against several server processes.
    const { refresh_token: one } = await login();
    const renewed = await Promise.all([1, 2, 3].map(() => call("POST", "/auth/refresh", { token: one })));
    let { refresh_token: now } = await call("POST", "/auth/refresh", { token: renewed.at(-1).refresh_token });
    // One tab is a step behind the other, and both ask in the same moment.
    for (let i = 0; i < 15; i++) {
      const { refresh_token: next } = await call("POST", "/auth/refresh", { token: now });
      const both = await Promise.all([next, now].map((token) => call("POST", "/auth/refresh", { token })));
      now = both[i % 2].refresh_token;
    }

    // The 15 minutes are over. The page and the live line both notice, in two tabs of one browser.
    const person = { access_token: "over" };
    const page = await openAs(CHECK, person, { width: 1440 });
    try {
      await page.cookie("refresh_token", (await login()).refresh_token, `${CHECK.api}/auth`, { path: "/auth", httpOnly: true });
      await page.go(`${CHECK.web}/inbox`);
      await page.until("location.pathname === '/inbox' && !!document.querySelector('a[href^=\"/inbox/\"]')", "the chats of the person");
      await page.evaluate(`Promise.all([1, 2, 3].map(() => fetch("${CHECK.api}/auth/refresh", { method: "POST", credentials: "include" }))).then((a) => a.map((r) => r.status).join())`)
        .then((answers) => same("three more at once", answers, "200,200,200"));
      await page.cookie("access_token", "over", CHECK.api, { path: "/", httpOnly: true });
      await page.go(`${CHECK.web}/inbox`);
      await page.until("location.pathname === '/inbox' && !!document.querySelector('a[href^=\"/inbox/\"]')", "the chats, still logged in");
    } finally {
      await page.close();
    }
  }, { id: "F52" });

  await step("an open chat hears again after its login token ran out, and shows what was written meanwhile", async () => {
    await forgetLogins(CHECK);
    const say = (content) => call("POST", `/conversations/${ids.conversation}/messages`, { token: seller, body: { content } });
    const shown = (text) => `document.querySelector("[role=log]").innerText.includes(${JSON.stringify(text)})`;
    const { refresh_token } = await call("POST", "/auth/login", { body: { email: PEOPLE.buyer[0], password: PASSWORD } });
    const page = await openAs(CHECK, people.buyer, { width: 1440 });
    try {
      await page.cookie("refresh_token", refresh_token, `${CHECK.api}/auth`, { path: "/auth", httpOnly: true });
      await page.go(`${CHECK.web}/inbox/${ids.conversation}`);
      await page.until("!!document.querySelector('[role=log]')", "the chat");
      await say("Before the deploy");
      await page.until(shown("Before the deploy"), "a live message");
      // The 15 minutes are over, nobody touches the page, and a deploy cuts every line.
      await page.cookie("access_token", "over", CHECK.api, { path: "/", httpOnly: true });
      await compose("--profile e2e restart --timeout 2 backend");
      for (let i = 0; i < 300 && !(await fetch(`${CHECK.api}/health`).then((r) => r.ok, () => false)); i++) await new Promise((done) => setTimeout(done, 100));
      await say("Before the line was back");
      await page.until(shown("Before the line was back"), "what was written before the line was back", 40_000);
      await say("Live again");
      await page.until(shown("Live again"), "a live message after that");
    } finally {
      await page.close();
    }
  }, { id: "F53" });

  await step("an admin finds what is not among the newest 100: by search, by filter, in order, and in the file", async () => {
    const all = async (path, query = "") => (await call("GET", `/admin/${path}?limit=500${query}`, { token: admin })).items;
    const old = (await all("listings")).find((l) => l.id === ids.listing);
    for (let i = 0; i < 100; i += 20)
      await Promise.all(Array.from({ length: 20 }, (_, n) => call("POST", "/listings", { token: seller, body: { title: `Filler ${i + n}`, description: "Sample", price: "10", condition: "new", fulfillment_type: "pickup", pickup_address: "Gate" } })));
    const page = await openAs(CHECK, people.admin, { width: 1440 });
    const rows = "[...document.querySelectorAll('tbody tr')]";
    const put = (element, kind, value) =>
      page.evaluate(`(() => { const e = ${element}; Object.getOwnPropertyDescriptor(${kind}.prototype, "value").set.call(e, ${JSON.stringify(value)}); e.dispatchEvent(new Event(${kind} === HTMLInputElement ? "input" : "change", { bubbles: true })); })()`);
    const search = (words) => put("document.querySelector('main input[type=search]')", "HTMLInputElement", words);
    const pick = (label, value) => put(`document.querySelector('main select[aria-label="${label}"]')`, "HTMLSelectElement", value);
    const order = (column) => page.evaluate(`[...document.querySelectorAll("thead button")].find((b) => b.innerText.trim() === ${JSON.stringify(column)}).click()`);
    const shows = (code, what) => page.until(`(() => { const rows = ${rows}.map((r) => r.innerText); return ${code}; })()`, what);
    const title = JSON.stringify(old.title);
    try {
      await page.go(`${CHECK.web}/admin/listings`);
      await shows("rows.length === 100", "the newest 100");
      same("the old item is among them", await page.evaluate(`${rows}.some((r) => r.innerText.includes(${title}))`), false);
      // The last word of the title and the first of the name: two columns, in any order.
      await search(`${old.title.split(" ").at(-1)} ${old.seller.full_name.split(" ")[0]}`);
      await shows(`rows.length > 0 && rows.length < 100 && rows.some((r) => r.includes(${title}))`, "the old item to be found");
      await search("");
      await shows("rows.length === 100", "the list again");

      await pick("Status", "sold");
      await shows("rows.length > 0 && rows.every((r) => r.includes('Sold'))", "only what was sold");
      same("all that was sold", await page.evaluate(`${rows}.length`), (await all("listings", "&status=sold")).length);
      await pick("Status", "");

      await order("Price");
      await order("Price");
      const dear = (await all("listings", "&sort=price"))[0];
      if (dear.title.startsWith("Filler")) throw new Error("the sample has nothing that costs more than the fillers");
      await shows(`rows.length === 100 && rows[0].includes(${JSON.stringify(dear.title)})`, "the dearest item of all on top");

      await page.evaluate("URL.createObjectURL = (file) => (file.text().then((text) => (window.file = text)), 'blob:nothing')");
      await page.evaluate("[...document.querySelectorAll('main button')].find((b) => b.innerText.trim() === 'Export CSV').click()");
      await page.until("!!window.file", "the file");
      const file = await page.evaluate("window.file");
      same("rows in the file", file.trim().split("\n").length - 1, (await all("listings")).length);
      same("the old item is in it", file.includes(old.title), true);

      await page.go(`${CHECK.web}/admin/users`);
      await pick("Role", "admin");
      await shows(`rows.length === ${(await all("users", "&role=admin")).length} && rows.some((r) => r.includes(${JSON.stringify(PEOPLE.admin[0])}))`, "only the admins");
      await page.go(`${CHECK.web}/admin/shops`);
      const [shop] = await all("shops", "&sort=opened&up=true");
      await search(shop.shop_name);
      await shows(`rows.length > 0 && rows.every((r) => r.includes(${JSON.stringify(shop.shop_name)}))`, "the oldest shop");
      await page.go(`${CHECK.web}/admin/audit`);
      await search("no such thing anywhere");
      await page.until("document.querySelector('main').innerText.includes('Nothing matches')", "an empty answer that says so");
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
    }
  }, { id: "F54" });

  await step("an admin opens the page of one person from the list: what they sell, a report, a review, and shuts them out and in again", async () => {
    const page = await openAs(CHECK, people.admin, { width: 1440 });
    const says = (text) => `document.querySelector("main")?.innerText.includes(${JSON.stringify(text)})`;
    const press = (text, where = "main") => page.evaluate(`[...document.querySelectorAll(${JSON.stringify(`${where} button`)})].find((b) => b.innerText.trim() === ${JSON.stringify(text)}).click()`);
    const [, name] = PEOPLE.seller;
    try {
      // More than the page shows of one kind. The oldest item has to be found all the same.
      for (let i = 0; i < 20; i++) await call("POST", "/listings", { token: seller, body: { title: `One of many ${i}`, description: "Sample", price: "5", condition: "new", fulfillment_type: "pickup", pickup_address: "Gate", custom_category: "Odd things" } });
      await page.go(`${CHECK.web}/admin/users`);
      await page.until(`[...document.querySelectorAll("tbody a")].some((a) => a.innerText.includes(${JSON.stringify(name)}))`, "the seller in the list");
      await page.evaluate(`[...document.querySelectorAll("tbody a")].find((a) => a.innerText.includes(${JSON.stringify(name)})).click()`);
      await page.until(`location.pathname === "/admin/users/${ids.seller}" && document.querySelector("h1")?.innerText === ${JSON.stringify(name)}`, "the page of the seller");
      for (const text of [PEOPLE.seller[0], "One of many 19", "Batighar Stationery", "Exactly as described.", "Sample report"]) await page.until(says(text), text);
      same("what was said in a chat is on the page", await page.evaluate(says("Is the table still there?")), false);
      same("the menu still shows where we are", await page.evaluate(`document.querySelector("nav a[aria-current=page]")?.getAttribute("href")`), "/admin/users");

      await press("Deactivate");
      await page.until("!!document.querySelector('[role=alertdialog]')", "the question");
      same("without a reason", await page.evaluate(`[...document.querySelectorAll("[role=alertdialog] button")].find((b) => b.innerText.trim() === "Deactivate").disabled`), true);
      await page.evaluate("(() => { const e = document.querySelector('#removal-reason'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, 'spam'); e.dispatchEvent(new Event('change', { bubbles: true })); })()");
      await page.until("[...document.querySelectorAll('[role=alertdialog] button')].some((b) => b.innerText.trim() === 'Deactivate' && !b.disabled)", "the button to wake up");
      await press("Deactivate", "[role=alertdialog]");
      await page.until(`${says("Closed until")} && ${says("Deactivated a user")}`, "the new state, and its entry in the record");
      await press("Reactivate");
      await page.until(`${says("Reactivated a user")} && !${says("Deactivated\n")}`, "the person is in again");

      const path = `/admin/listings?person=${ids.seller}`;
      await page.evaluate(`document.querySelector('a[href="${path}"]').click()`);
      const field = "document.querySelector('main input[type=search]')";
      await page.until(`location.pathname + location.search === "${path}" && !!${field}`, "the list of everything they sell");
      await page.evaluate(`(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(${field}, "Study table"); ${field}.dispatchEvent(new Event("input", { bubbles: true })); })()`);
      await page.until(`document.querySelectorAll("tbody tr").length === 1 && ${says("Study table with two drawers")}`, "their oldest item");

      await page.go(`${CHECK.web}/admin/users/00000000-0000-0000-0000-000000000000`);
      await page.until(says("Nobody here"), "a page that says nobody is there");
      same("problems in the browser", page.problems().filter((p) => !expected.test(p) && !/^404 /.test(p)), []);
    } finally {
      await page.close();
      await call("PATCH", `/admin/users/${ids.seller}/active?is_active=true`, { token: admin });
    }
  }, { id: "F55" });

  await step("the way to the first sale: each step opens the list of who stopped there, and the filter survives the way back", async () => {
    const page = await openAs(CHECK, people.admin, { width: 1440 });
    const names = "[...document.querySelectorAll('tbody a')].map((a) => a.innerText)";
    try {
      const path = await call("GET", "/admin/path", { token: admin });
      const { stopped } = path.steps.find((s) => s.step === "details");
      if (!stopped) throw new Error("the sample has nobody with their details and nothing on sale");
      await page.go(`${CHECK.web}/admin`);
      const line = "document.querySelector('a[href=\"/admin/users?stopped=details\"]')";
      await page.until(`!!${line}`, "the line of who has nothing on sale");
      same("its number", await page.evaluate(`${line}.innerText.trim().startsWith("${stopped} ha")`), true);
      await page.evaluate(`${line}.click()`);
      await page.until(`location.search === "?stopped=details" && ${names}.length === ${stopped}`, "exactly these people");
      same("the filter says so", await page.evaluate("document.querySelector('main select[aria-label=\"How far they came\"]').value"), "details");
      same("the seller is not among them", await page.evaluate(`${names}.some((n) => n.includes(${JSON.stringify(PEOPLE.seller[0])}))`), false);
      await page.evaluate("document.querySelector('tbody a').click()");
      await page.until("/^\\/admin\\/users\\/./.test(location.pathname) && !!document.querySelector('h1')", "one of them");
      await page.evaluate("history.back()");
      await page.until(`location.search === "?stopped=details" && ${names}.length === ${stopped}`, "the same list after going back");
      await page.go(`${CHECK.web}/admin/users?stopped=sold`);
      await page.until(`${names}.some((n) => n.includes(${JSON.stringify(PEOPLE.seller[0])}))`, "the seller among those who sold something");
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
    }
  }, { id: "F56" });

  await step("the Overview keeps itself up to date: who comes online, a new item, and what needs a look opens its list", async () => {
    const page = await openAs(CHECK, people.admin, { width: 1440 });
    const says = (text) => `document.querySelector("main")?.innerText.includes(${JSON.stringify(text)})`;
    const online = `[...document.querySelectorAll("[aria-labelledby=online] li")].some((li) => li.innerText.includes(${JSON.stringify(PEOPLE.buyer[1])}))`;
    let other;
    try {
      await page.go(`${CHECK.web}/admin`);
      await page.until(`${says("Needs a look")} && ${says("Live, ")}`, "the live Overview");
      same("the buyer is online before they came", await page.evaluate(online), false);
      // Nobody touches the page from here on.
      await page.evaluate("window.untouched = true");
      other = await openAs(CHECK, people.buyer, { width: 390 });
      await other.go(`${CHECK.web}/inbox`);
      const item = { title: "Just now on the rope", description: "Sample", price: "15", condition: "new", fulfillment_type: "pickup", pickup_address: "Gate", custom_category: "Odd things" };
      for (let n = 0; n < 2; n++) await call("POST", "/listings", { token: seller, body: item });
      await page.until(online, "the buyer among who is online", 30_000);
      await page.until(`${says("Just now on the rope")} && ${says("Listings that are there twice")}`, "the new item and the double", 30_000);
      same("without a reload", await page.evaluate("window.untouched"), true);
      await other.close();
      other = null;
      await page.until(`!${online}`, "the buyer gone again", 30_000);

      const now = await call("GET", "/admin/now", { token: admin });
      for (const [key, href] of [["doubles", "/admin/listings?mark=double"], ["no_category", "/admin/listings?mark=no_category"]]) {
        const { count } = now.waiting[key];
        if (!count) throw new Error(`the sample has no ${key}`);
        await page.go(`${CHECK.web}/admin`);
        await page.until(`!!document.querySelector('a[href="${href}"]')`, `the way to ${key}`);
        await page.evaluate(`document.querySelector('a[href="${href}"]').click()`);
        await page.until(`location.pathname === "/admin/listings" && document.querySelectorAll("tbody tr").length === ${Math.min(count, 100)}`, `exactly the ${count} of ${key}`);
      }
      await page.go(`${CHECK.web}/admin/shops?goods=none`);
      await page.until(says("Nothing matches"), "no empty shop in the sample");
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      await other?.close();
    }
  }, { id: "F57" });

  await step("visitors of the website are counted once a day, the team is not, and the Overview shows them", async () => {
    const count = async () => (await call("GET", "/admin/visitors", { token: admin })).site.today;
    const before = await count();
    const seen = [];
    const visit = async (who, agent, routes) => {
      const page = await openAs(CHECK, who, { width: 390, agent });
      try {
        for (const route of routes) {
          await page.go(CHECK.web + route);
          await page.settle();
        }
        seen.push(...page.problems().filter((p) => !expected.test(p)));
      } finally {
        await page.close();
      }
    };
    await visit(null, `${ANDROID} visitor`, ["/", "/shops", "/"]);
    same("somebody who opened three pages", (await count()) - before, 1);
    await visit(people.buyer, `${ANDROID} one`, ["/"]);
    await visit(people.buyer, `${ANDROID} two`, ["/listings"]);
    same("and a person on two phones", (await count()) - before, 2);
    await visit(people.admin, ANDROID, ["/"]);
    await visit(null, undefined, ["/"]); // names itself as a machine
    same("not the team, and not a machine", (await count()) - before, 2);
    same("problems in the browser", seen, []);

    const page = await openAs(CHECK, people.admin, { width: 1440 });
    try {
      await page.go(`${CHECK.web}/admin`);
      const panel = "document.querySelector('[aria-labelledby=visitors] section[aria-label=\"On the website\"] dd')";
      await page.until(`${panel}?.innerText === "${before + 2}"`, "the number of today on the Overview");
    } finally {
      await page.close();
    }
  }, { id: "F58" });

  await step("an item is removed with a reason, the seller reads it, and the mistake is taken back", async () => {
    const { id } = await call("POST", "/listings", { token: seller, body: { title: "Removed by mistake", description: "Sample", price: "90", condition: "new", fulfillment_type: "pickup", pickup_address: "Gate", custom_category: "Odd things" } });
    const page = await openAs(CHECK, people.admin, { width: 390 });
    const put = (selector, kind, value, event) => page.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(${kind}.prototype, "value").set.call(e, ${JSON.stringify(value)}); e.dispatchEvent(new Event("${event}", { bubbles: true })); })()`);
    const button = (name) => `[...document.querySelectorAll("[role=alertdialog] button")].find((b) => b.innerText.trim() === "${name}")`;
    const told = async () => (await call("GET", "/notifications", { token: seller })).items.filter((n) => n.body?.includes("Removed by mistake"));
    try {
      await page.go(`${CHECK.web}/admin/listings`);
      await put("main input[type=search]", "HTMLInputElement", "Removed by mistake", "input");
      const remove = "document.querySelector('[aria-label=\"Remove Removed by mistake\"]')";
      await page.until(`!!${remove} && document.querySelectorAll("tbody tr").length === 1`, "the item");
      await page.evaluate(`${remove}.click()`);
      await page.until(`!!${button("Remove")}`, "the question");
      same("without a reason", await page.evaluate(`${button("Remove")}.disabled`), true);
      await put("#removal-reason", "HTMLSelectElement", "counterfeit", "change");
      await put("#removal-note", "HTMLTextAreaElement", "The logo is not real.", "input");
      await page.until(`!${button("Remove")}.disabled`, "the button to wake up");
      await page.evaluate(`${button("Remove")}.click()`);
      const back = "document.querySelector('[aria-label=\"Give back Removed by mistake\"]')";
      await page.until(`!!${back}`, "the way back");
      await call("GET", `/listings/${id}`, { status: 404 });
      const [bad] = await told();
      same("what the seller reads", bad.body, '"Removed by mistake" was removed by a moderator for counterfeit. They wrote: The logo is not real.');

      await page.evaluate(`${back}.click()`);
      await page.until(`!!${button("Give back")}`, "the question");
      await page.evaluate(`${button("Give back")}.click()`);
      await page.until(`!!${remove}`, "the item as it was");
      same("on sale again", (await call("GET", `/listings/${id}`)).status, "active");
      same("the seller is told", (await told()).map((n) => n.type).sort(), ["listing_removed", "restored"]);
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
    }
  }, { id: "F59" });

  await step("a review is taken out with a reason, the average follows, and it comes back", async () => {
    const page = await openAs(CHECK, people.admin, { width: 1440 });
    const button = (name, where) => `[...document.querySelectorAll(${JSON.stringify(`${where} button`)})].find((b) => b.innerText.trim() === "${name}")`;
    const rated = async () => (await call("GET", `/users/${ids.seller}`, { token: buyer })).rating_count;
    const row = "document.querySelector('tbody tr')?.innerText";
    try {
      const before = await rated();
      await page.go(`${CHECK.web}/admin/reviews?stars=5`);
      await page.evaluate("(() => { const e = document.querySelector('main input[type=search]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, 'exactly described'); e.dispatchEvent(new Event('input', { bubbles: true })); })()");
      await page.until(`document.querySelectorAll("tbody tr").length === 1 && ${row}.includes("Exactly as described.")`, "the review");
      await page.evaluate(`${button("Remove", "tbody")}.click()`);
      await page.until("!!document.querySelector('#removal-reason')", "the question why");
      await page.evaluate("(() => { const e = document.querySelector('#removal-reason'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, 'spam'); e.dispatchEvent(new Event('change', { bubbles: true })); })()");
      await page.until(`!${button("Remove", "[role=alertdialog]")}.disabled`, "the button to wake up");
      await page.evaluate(`${button("Remove", "[role=alertdialog]")}.click()`);
      await page.until(`${row}.includes("Removed")`, "the new state");
      same("ratings of the seller", await rated(), before - 1);
      await page.evaluate(`${button("Give back", "tbody")}.click()`);
      await page.until(`!!${button("Give back", "[role=alertdialog]")}`, "the question");
      await page.evaluate(`${button("Give back", "[role=alertdialog]")}.click()`);
      await page.until(`${row}.includes("Shown")`, "the review again");
      same("ratings afterwards", await rated(), before);
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
    }
  }, { id: "F60" });

  await step("a person is limited for three days: told why, kept from writing, and free again when an admin ends it", async () => {
    const page = await openAs(CHECK, people.admin, { width: 390 });
    const buyerId = (await call("GET", "/auth/me", { token: buyer })).id;
    const choose = (selector, value) => page.evaluate(`(() => { const e = document.querySelector("${selector}"); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(e, "${value}"); e.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    const button = (name, where) => `[...document.querySelectorAll("${where} button")].find((b) => b.innerText.trim() === "${name}")`;
    const says = (text) => `document.querySelector("main")?.innerText.includes(${JSON.stringify(text)})`;
    const write = (status) => call("POST", `/conversations/${ids.conversation}/messages`, { token: buyer, body: { content: "Am I free?" }, status });
    try {
      await page.go(`${CHECK.web}/admin/users/${buyerId}`);
      await page.until(`!!${button("Limit", "main")}`, "the page of the buyer");
      await page.evaluate(`${button("Limit", "main")}.click()`);
      await page.until("!!document.querySelector('#sanction-days')", "the question");
      await choose("#sanction-days", "3");
      await choose("#removal-reason", "harassment");
      await page.until(`!${button("Limit", "[role=alertdialog]")}.disabled`, "the button to wake up");
      await page.evaluate(`${button("Limit", "[role=alertdialog]")}.click()`);
      await page.until(`${says("Limited until")} && ${says("Limited a user")}`, "the new state, and its entry in the record");
      await write(403);
      const other = await openAs(CHECK, people.buyer, { width: 390, locale: "bn" });
      try {
        await other.go(`${CHECK.web}/inbox/${ids.conversation}`);
        await other.until("!!document.querySelector('textarea')", "the chat of the buyer");
        await other.evaluate("(() => { const e = document.querySelector('textarea'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(e, 'হ্যালো'); e.dispatchEvent(new Event('input', { bubbles: true })); })()");
        await other.evaluate("document.querySelector('textarea').closest('form').requestSubmit()");
        await other.until("document.body.innerText.includes('আরও ৩ দিন সীমিত')", "why it is not sent, in Bangla");
      } finally {
        await other.close();
      }
      await page.evaluate(`${button("End the limit", "main")}.click()`);
      await page.until(`!${says("Limited until")} && ${says("Ended a limit")}`, "the limit to be gone");
      await write(201);
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      await call("DELETE", `/admin/users/${buyerId}/limit`, { token: admin });
    }
  }, { id: "F61" });

  await step("two people report the same item: one case with both reasons and the past of the seller, decided once", async () => {
    const { id } = await call("POST", "/listings", { token: seller, body: { title: "Twice reported", description: "Sample", price: "40", condition: "new", fulfillment_type: "pickup", pickup_address: "Gate", custom_category: "Odd things" } });
    for (const [token, reason_code, note] of [[buyer, "spam", "The first one"], [admin, "counterfeit", "The second one"]])
      await call("POST", "/reports", { token, body: { target_type: "listing", target_id: id, reason_code, note } });
    const page = await openAs(CHECK, people.admin, { width: 390 });
    const says = (text) => `document.querySelector("main")?.innerText.includes(${JSON.stringify(text)})`;
    const row = "[...document.querySelectorAll('main ul button')].filter((b) => b.innerText.includes('Twice reported'))";
    try {
      await page.go(`${CHECK.web}/admin/reports`);
      await page.until(`${row}.length === 1 && ${row}[0].innerText.includes("2 reports")`, "one case for both");
      await page.evaluate(`${row}[0].click()`);
      for (const text of ["The first one", "The second one", "2 people reported this", `What we know about ${PEOPLE.seller[1]}`]) await page.until(says(text), text);
      const choice = "[...document.querySelectorAll('main button:not([disabled])')].find((b) => b.innerText.includes('Nothing else happens.'))";
      await page.until(`!!${choice}`, "the choices");
      await page.evaluate(`${choice}.click()`);
      const answer = "[...document.querySelectorAll('[role=alertdialog] button')].find((b) => b.innerText.trim() === 'Dismiss')";
      await page.until(`!!${answer} && document.querySelector("[role=alertdialog]").innerText.includes("all 2 reports")`, "the question");
      await page.evaluate(`${answer}.click()`);
      await page.until(`${row}.length === 0`, "the case to be closed");
      const all = (await call("GET", "/admin/reports?limit=500", { token: admin })).filter((r) => r.target_id === id);
      same("both are closed", all.map((r) => r.status), ["resolved_dismissed", "resolved_dismissed"]);
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
    }
  }, { id: "F62" });

  await step("the page about the health of the site: everything works, then Redis is away and it says so, then it is back", async () => {
    const page = await openAs(CHECK, people.admin, { width: 390 });
    const says = (text) => `document.querySelector("main")?.innerText.includes(${JSON.stringify(text)})`;
    const again = "[...document.querySelectorAll('main button')].find((b) => b.innerText.trim() === 'Look again').click()";
    try {
      await page.go(`${CHECK.web}/admin/health`);
      await page.until(`${says("Everything works.")} && ${says("Live chat (Redis)")}`, "all parts to work");
      await compose("--profile e2e stop --timeout 1 redis");
      await page.evaluate(again);
      await page.until(`${says("1 part does not work.")} && ${says("Messages are saved, but arrive late.")}`, "the broken part, and what it means", 20_000);
      await compose("--profile e2e start redis");
      for (let i = 0; i < 20 && !(await page.evaluate(says("Everything works."))); i++) {
        await new Promise((done) => setTimeout(done, 1000));
        await page.evaluate(again).catch(() => {});
      }
      await page.until(says("Everything works."), "all parts to work again");
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await compose("--profile e2e start redis");
      await page.close();
    }
  }, { id: "F63" });

  await step("a setting is changed in the admin panel, works at once, and is taken back from the list of changes", async () => {
    const page = await openAs(CHECK, people.admin, { width: 390 });
    const says = (text) => `document.querySelector("main")?.innerText.includes(${JSON.stringify(text)})`;
    const limit = async () => (await call("GET", "/navigation")).limits.listing_photos;
    const type = (value) => page.evaluate(`(() => { const e = document.querySelector("#setting-listing_photos"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, "${value}"); e.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    const save = "document.querySelector('#setting-listing_photos').form.querySelector('button')";
    try {
      await page.go(`${CHECK.web}/admin/settings`);
      await page.until("document.querySelector('#setting-listing_photos')?.value === '8'", "the setting");
      await type("99");
      same("a number that makes no sense", await page.evaluate(`${save}.disabled`), true);
      await type("10");
      await page.until(`!${save}.disabled`, "the button to wake up");
      await page.evaluate(`${save}.click()`);
      await page.until(says("8 → 10"), "the change in the list");
      same("the site knows it", await limit(), 10);
      await page.evaluate("[...document.querySelectorAll('main button')].find((b) => b.innerText.trim() === 'Back to 8').click()");
      await page.until(`${says("10 → 8")} && document.querySelector("#setting-listing_photos").value === "8"`, "the number of before");
      same("the site knows that as well", await limit(), 8);
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
    }
  }, { id: "F64" });

  await step("a watched word marks an item and nothing else happens to it; staff say it is fine, and the mark is gone", async () => {
    await call("PUT", "/admin/settings/watched_words", { token: admin, body: { value: "first copy\nreplica" } });
    const { id } = await call("POST", "/listings", { token: seller, body: { title: "A First Copy watch", description: "Sample", price: "400", condition: "new", fulfillment_type: "pickup", pickup_address: "Gate", custom_category: "Odd things" } });
    const page = await openAs(CHECK, people.admin, { width: 390 });
    try {
      await page.go(`${CHECK.web}/admin`);
      const way = "document.querySelector('a[href=\"/admin/listings?mark=watched\"]')";
      await page.until(`!!${way}`, "the way to it on the Overview");
      await page.evaluate(`${way}.click()`);
      await page.until("document.querySelectorAll('tbody tr').length === 1 && document.querySelector('tbody').innerText.includes('Watched word')", "the marked item");
      same("still on sale", (await call("GET", `/listings/${id}`)).status, "active");
      await page.evaluate("document.querySelector('[aria-label=\"A First Copy watch is fine\"]').click()");
      await page.until("!document.querySelector('tbody').innerText.includes('Watched word')", "the mark to be gone");
      same("nothing waits any more", (await call("GET", "/admin/now", { token: admin })).waiting.watched.count, 0);
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      await call("PUT", "/admin/settings/watched_words", { token: admin, body: { value: "" } });
    }
  }, { id: "F65" });

  await step("a notification goes to the sellers only, and the reminders are off until somebody switches them on", async () => {
    const page = await openAs(CHECK, people.admin, { width: 390 });
    const chip = (name) => `[...document.querySelectorAll('main button[aria-pressed]')].find((b) => b.innerText.trim() === ${JSON.stringify(name)})`;
    const setting = async (key) => (await call("GET", "/admin/settings", { token: admin })).settings.find((s) => s.key === key).value;
    try {
      const { people: sellers } = await call("GET", "/admin/broadcasts/reach?audience=sellers", { token: admin });
      await page.go(`${CHECK.web}/admin/notifications`);
      await page.until(`!!${chip("Sellers")}`, "the groups");
      await page.evaluate(`${chip("Sellers")}.click()`);
      await page.until(`${chip("Sellers")}.ariaPressed === "true" && document.querySelector("main [aria-live=polite]")?.innerText.includes("${sellers} ${sellers === 1 ? "person" : "people"}")`, "how many that are");

      await page.go(`${CHECK.web}/admin/settings`);
      const toggle = "document.querySelector('#setting-remind_answer')";
      await page.until(`!!${toggle}`, "the switch");
      same("off at first", await setting("remind_answer"), false);
      await page.evaluate(`${toggle}.click()`);
      await page.until("document.querySelector('main').innerText.includes('Off → On')", "the change in the list");
      same("on now", await setting("remind_answer"), true);
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      await call("PUT", "/admin/settings/remind_answer", { token: admin, body: { value: false } });
    }
  }, { id: "F66" });

  await step("a moderator switches the second step on, a new login has to give the code, and a colleague resets it", async () => {
    // As an authenticator app does it (RFC 6238).
    const codeOf = (secret, away = 0) => {
      const bits = [...secret].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
      const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
      const count = Buffer.alloc(8);
      count.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + away));
      const hash = createHmac("sha1", key).update(count).digest();
      return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
    };
    const buyerId = (await call("GET", "/auth/me", { token: buyer })).id;
    await call("PATCH", `/admin/users/${buyerId}/role`, { token: admin, body: { role: "moderator" } });
    const says = (text) => `document.body.innerText.includes(${JSON.stringify(text)})`;
    const type = (page, code) => page.evaluate(`(() => { const e = document.querySelector("main input"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, "${code}"); e.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    const open = async () => {
      await forgetLogins(CHECK);
      const { access_token, refresh_token } = await call("POST", "/auth/login", { body: { email: PEOPLE.buyer[0], password: PASSWORD } });
      const page = await openAs(CHECK, { access_token }, { width: 390 });
      await page.cookie("refresh_token", refresh_token, `${CHECK.api}/auth`, { path: "/auth", httpOnly: true });
      return page;
    };
    let page = await open();
    try {
      await page.go(`${CHECK.web}/admin/security`);
      const button = (name) => `[...document.querySelectorAll("main button")].find((b) => b.innerText.trim() === "${name}")`;
      await page.until(`!!${button("Set it up")}`, "the page");
      await page.evaluate(`${button("Set it up")}.click()`);
      await page.until("!!document.querySelector('main svg[role=img] path')", "the picture to scan");
      const secret = await page.evaluate("[...document.querySelectorAll('main p')].map((p) => p.innerText.replaceAll(' ', '')).find((t) => /^[A-Z2-7]{32}$/.test(t))");
      await type(page, codeOf(secret));
      await page.until(says("Keep these spare codes"), "the spare codes");
      same("how many", await page.evaluate("document.querySelectorAll('[aria-labelledby=spare] li').length"), 8);
      await page.evaluate(`${button("I have kept them")}.click()`);
      await page.until(says("8 spare codes left."), "that it is on");
      await page.close();

      page = await open();
      await page.go(`${CHECK.web}/admin/reports`);
      await page.until(says("One more step"), "the question for the code");
      same("the menu of the panel", await page.evaluate("!!document.querySelector('a[href=\"/admin/listings\"]')"), false);
      await type(page, "000000");
      await page.until(says('That code is wrong or has expired.'), "that it is wrong");
      await type(page, codeOf(secret, 1));
      await page.until("!!document.querySelector('a[href=\"/admin/listings\"]') && document.querySelector('h1')?.innerText === 'Reports'", "the panel");
      await page.go(`${CHECK.web}/admin/listings`);
      await page.until("document.querySelectorAll('tbody tr').length > 0", "the next page without a question");

      await call("DELETE", `/admin/users/${buyerId}/second-step`, { token: admin });
      await page.close();
      page = await open();
      await page.go(`${CHECK.web}/admin/reports`);
      await page.until("document.querySelector('h1')?.innerText === 'Reports'", "the panel without a code after the reset");
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      await call("DELETE", `/admin/users/${buyerId}/second-step`, { token: admin });
      await call("PATCH", `/admin/users/${buyerId}/role`, { token: admin, body: { role: "user" } });
      await forgetLogins(CHECK);
    }
  }, { id: "F67" });

  await step("staff add Cosmetics with its own drawing, and people who read Bangla see Bangla names for it and its parts", async () => {
    const find = async (name) => (await call("GET", "/categories")).find((c) => c.name === name);
    const page = await openAs(CHECK, people.admin, { width: 390 });
    const reader = await openAs(CHECK, null, { width: 1440, locale: "bn" });
    try {
      await page.go(`${CHECK.web}/admin/categories`);
      const add = "[...document.querySelectorAll('main button')].find((b) => b.innerText.trim() === 'Add a category')";
      await page.until(`!!${add}`, "the page");
      await page.evaluate(`${add}.click()`);
      await page.type("#category-name", "Cosmetics");
      // The box stays the last one.
      await page.evaluate("[...document.querySelectorAll('[role=dialog] button[aria-pressed]')].at(-2).click()");
      await page.evaluate("document.querySelector('[role=dialog] button[type=submit]').click()");
      await page.until("!!document.querySelector('main button[aria-label=\"Delete Cosmetics\"]')", "the new category");
      const made = await find("Cosmetics");
      same("the emoji for the phone app", made.icon, "💄");
      await call("POST", "/admin/categories", { token: admin, body: { name: "Hair Care", parent_id: made.id } });

      await reader.go(`${CHECK.web}/listings?category=cosmetics`);
      await reader.until("document.querySelector('aside').innerText.includes('কসমেটিকস') && document.querySelector('aside').innerText.includes('চুলের যত্ন')", "the Bangla names");
      const drawing = (name) => `[...document.querySelectorAll('aside button')].find((b) => b.innerText.includes(${JSON.stringify(name)})).querySelector('svg').innerHTML`;
      same("a drawing that is not the box", await reader.evaluate(`${drawing("কসমেটিকস")} !== ${drawing("অন্যান্য")}`), true);
      same("problems in the browser", [...page.problems(), ...reader.problems()].filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      await reader.close();
      const made = await find("Cosmetics");
      for (const c of [...(made?.children ?? []), ...(made ? [made] : [])]) await call("DELETE", `/admin/categories/${c.id}`, { token: admin });
    }
  }, { id: "F68" });

  await step("on a phone, an admin shares today's poster as it is, copies its caption, ticks it off, and the next one waits for tomorrow", async () => {
    const posts = JSON.parse(readFileSync("frontend/content/facebook-posts.json", "utf8"));
    const sizeOf = (key) => { const file = readFileSync(`frontend/public/facebook/${key}.png`); return [file.readUInt32BE(16), file.readUInt32BE(20)]; };
    same("posters that are not 2160 x 2700", posts.filter((p) => String(sizeOf(p.key)) !== "2160,2700").map((p) => p.key), []);
    same("posters without a full caption", posts.filter((p) => !p.caption.includes("https://kenabechaju.com/app") || p.caption.length < 200).map((p) => p.key), []);
    const daily = posts.filter((p) => !p.day && !p.when);
    const page = await openAs(CHECK, people.admin, { width: 390 });
    const button = (name) => `[...document.querySelectorAll("main button")].find((b) => b.innerText.trim() === ${JSON.stringify(name)})`;
    const title = () => page.evaluate("document.querySelector('section[aria-labelledby=facebook-today] img').alt");
    try {
      // This Chrome has no share sheet and no clipboard: what the page hands to them is kept.
      const watch = `navigator.canShare = () => true; navigator.share = async ({ files: [f] }) => { window.shared = [f.name, f.type, f.size]; }; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text) => { window.copied = text; } } });`;
      await page.go(`${CHECK.web}/admin`);
      await page.evaluate(watch);
      // Inside the site, so that the two stay.
      await page.evaluate("(() => { const a = document.querySelector('a[href=\"/admin/facebook\"]'); a.click(); })()");
      await page.until(`!!${button("Share photo")}`, "the picture to be ready to share");
      const first = await title();
      const post = posts.find((p) => `Poster: ${p.title}` === first);
      await page.evaluate(`${button("Share photo")}.click()`);
      await page.until("!!window.shared", "the picture to be shared");
      same("the file itself", await page.evaluate("window.shared"), [`kenabecha-${post.key}.png`, "image/png", statSync(`frontend/public/facebook/${post.key}.png`).size]);
      await page.evaluate(`${button("Copy caption")}.click()`);
      await page.until("!!window.copied", "the caption to be copied");
      same("the whole caption", await page.evaluate("window.copied"), post.caption);

      await page.evaluate(`${button("Mark as done")}.click()`);
      await page.until(`document.body.innerText.includes("Posted today") && !!${button("Not posted yet")}`, "it to be ticked off");
      await page.go(`${CHECK.web}/admin/facebook`);
      await page.until("document.body.innerText.includes('Posted today')", "the same after coming back");
      same("still today's", await title(), first);
      const following = daily.find((p) => p.key !== post.key);
      await page.until(`document.body.innerText.includes(${JSON.stringify(`For tomorrow: ${following.title}`)})`, "the one for tomorrow");
      await page.evaluate("[...document.querySelectorAll('main button[aria-pressed]')].at(-1).click()");
      await page.until("document.querySelectorAll('main section ul li').length === 1", "the list of what is posted");
      await page.evaluate("document.querySelector('main section ul li button').click()");
      await page.until(`!!document.querySelector('[role=dialog] a[download="kenabecha-${post.key}.png"]')`, "the poster from the list");
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
      for (const { key } of (await call("GET", "/admin/facebook-posts", { token: admin })).done) await call("PUT", `/admin/facebook-posts/${key}`, { token: admin, body: { done: false } });
    }
  }, { id: "F69" });

  await step("somebody new who opens a listing is one more visitor since the first day, and the website that built the page is none", async () => {
    const numbers = () => call("GET", "/admin/visitors", { token: admin });
    const before = await numbers();
    let after;
    const [{ id }] = (await call("GET", "/listings?limit=1")).items;
    const visitor = await openAs(CHECK, null, { width: 390, agent: `${ANDROID} looker` });
    try {
      await visitor.go(`${CHECK.web}/listings/${id}`);
      // The browser reports the visit and opens the listing by itself, a moment after the page stands.
      for (const end = Date.now() + 10_000; Date.now() < end; await visitor.settle()) {
        after = await numbers();
        if (after.site.today > before.site.today && after.listings.today > before.listings.today) break;
      }
    } finally {
      await visitor.close();
    }
    const more = (kind) => ["today", "week", "month", "all"].map((span) => after[kind][span] - before[kind][span]);
    same("one person in all of them", [more("people"), more("listings"), more("site")], [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]]);
    const page = await openAs(CHECK, people.admin, { width: 390 });
    try {
      await page.go(`${CHECK.web}/admin`);
      const figures = "[...document.querySelectorAll('[aria-labelledby=visitors] section[aria-label=\"All visitors\"] dd')].map((d) => d.innerText.replaceAll(',', ''))";
      await page.until(`${figures}.length === 4`, "the numbers");
      same("since the first day, 30 days, 7 days, today", await page.evaluate(figures), ["all", "month", "week", "today"].map((span) => String(after.people[span])));
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
    }
  }, { id: "F70" });

  await step("a JU email needs a phone number and nothing else, and gives the badge; another email gives the number, and the rest fills itself in", async () => {
    await forgetLogins(CHECK);
    const email = "20251961829@juniv.edu";
    const page = await openAs(CHECK, null, { width: 390 });
    const says = (text) => page.until(`document.body.innerText.includes(${JSON.stringify(text)})`, `the page to say "${text}"`);
    const press = (text) =>
      page.evaluate(`[...document.querySelectorAll("form button, main a")].find((b) => b.innerText.trim() === ${JSON.stringify(text)}).click()`);
    const replace = async (id, text) => {
      await page.evaluate(`document.querySelector("#${id}").select()`);
      await page.type(`#${id}`, text);
    };
    const asked = () => page.evaluate(`[...document.querySelectorAll("form input, form select")].map((e) => e.id)`);
    const start = async (name, address) => {
      await page.go(`${CHECK.web}/signup?next=/listings/new`);
      await page.type("#full_name", name);
      await page.type("#email", address);
      await page.type("#password", PASSWORD);
      await press("Next");
    };
    try {
      await start("Sample Archaeologist", "archaeologist@juniv.edu");
      await says("A JU email begins with your registration number");
      await replace("email", email);
      await press("Next");
      await says("Your JU email already tells us the rest.");
      same("what a JU email still has to say", await asked(), ["phone"]);
      await press("Create an account");
      await says("Enter a Bangladeshi mobile number");
      await page.type("#phone", "01712345611");
      await press("Create an account");
      await says(`We sent a 6-digit code to ${email}`);
      await page.type("[autocomplete=one-time-code]", await signupCode(CHECK, email));
      await says("You are verified");
      await press("Log in");
      await page.type("#email", email);
      await page.type("#password", PASSWORD);
      await press("Log in");
      await page.until(`location.pathname === "/listings/new" && !!document.querySelector("main form")`, "the form for selling");
      const { access_token: token } = await call("POST", "/auth/login", { body: { email, password: PASSWORD } });
      const me = await call("GET", "/auth/me", { token });
      same("read from the email", [me.ju_verified, me.profile_complete, me.batch, me.department.name], [true, true, 54, "Archaeology"]);
      await page.go(`${CHECK.web}/profile/${me.id}`);
      await says("JU Verified");

      const other = await openAs(CHECK, null, { width: 390 });
      try {
        await other.go(`${CHECK.web}/signup`);
        await other.type("#full_name", "Sample Gmail");
        await other.type("#email", "gmail.person@example.com");
        await other.type("#password", PASSWORD);
        await other.evaluate(`document.querySelector("form button[type=submit]").click()`);
        await other.until(`!!document.querySelector("#registration_no") && document.querySelectorAll("#department_id option").length > 1`, "the JU details");
        await other.type("#registration_no", "20230657095");
        await other.until(`document.body.innerText.includes("Batch 52") && document.querySelector("#department_id").selectedOptions[0].innerText === "Computer Science and Engineering"`, "batch and department by themselves");
        same("what another email has to say", await other.evaluate(`[...document.querySelectorAll("form input, form select")].map((e) => e.id)`), ["registration_no", "department_id", "hall_id", "phone"]);
        same("problems in the browser", other.problems().filter((p) => !expected.test(p)), []);
      } finally {
        await other.close();
      }
      same("problems in the browser", page.problems().filter((p) => !expected.test(p)), []);
    } finally {
      await page.close();
    }
  }, { id: "F72" });
}

const missing = world ? only.filter((id) => !ran.has(id)) : [];
if (keep) console.log(`Still running: ${CHECK.web}   sign in as ${PEOPLE.seller[0]}, ${PEOPLE.buyer[0]} or ${PEOPLE.admin[0]}, password ${PASSWORD}\nStop it with: docker compose -p kenabecha-check -f compose.check.yml --profile e2e down --volumes`);
else await finish();
console.log(`      ${((Date.now() - began) / 1000).toFixed(1)} s in all`);
if (missing.length) stop(`no step for ${missing.join(", ")} yet`, "a feature needs a check that fails before it is built", 'add it first: step("what must hold", async () => { ... }, { id: "' + missing[0] + '" }) in scripts/e2e.mjs');
process.exit(failures.length ? 1 : 0);
