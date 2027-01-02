// Draws the posters for the Facebook page, and writes the list that Admin, Facebook posts shows.
//   node marketing/posters/draw.mjs                  all of them
//   node marketing/posters/draw.mjs budget save      only these
// Needs Chrome, and `npm ci` in frontend/ (sharp, the icons).
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { page } from "./kit.mjs";
import { POSTERS } from "./posters.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "../..");
const out = path.join(root, "frontend/public/facebook");
const sharp = createRequire(path.join(root, "frontend/package.json"))("sharp");
const wanted = process.argv.slice(2);
const todo = POSTERS.filter((p) => !wanted.length || wanted.includes(p.key));
mkdirSync(out, { recursive: true });

const keys = POSTERS.map((p) => p.key);
if (new Set(keys).size !== keys.length) throw new Error("two posters have the same key");

async function draw(poster) {
  const html = path.join(here, `.${poster.key}.html`);
  const profile = mkdtempSync(path.join(os.tmpdir(), "poster-"));
  const raw = path.join(profile, "raw.png");
  writeFileSync(html, page(poster));
  await new Promise((done, fail) => {
    // Twice the size of a Facebook post: it is still sharp after Facebook has made it smaller.
    const flags = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-color-profile=srgb", "--allow-file-access-from-files", "--virtual-time-budget=3000", "--force-device-scale-factor=2", "--window-size=1080,1350", `--user-data-dir=${profile}`, `--screenshot=${raw}`];
    const child = spawn(process.env.CHROME ?? "google-chrome", [...flags, `file://${html}`], { stdio: "ignore" });
    const timer = setTimeout(() => child.kill(), 40_000);
    child.on("exit", (code) => (clearTimeout(timer), code ? fail(new Error(`${poster.key}: Chrome ended with ${code}`)) : done()));
  });
  const file = path.join(out, `${poster.key}.png`);
  // Without loss: the same points, only packed tighter. No `effort`: sharp would cut the colours down to 256.
  await sharp(raw).removeAlpha().png({ compressionLevel: 9, palette: false }).toFile(file);
  rmSync(html);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  return statSync(file).size;
}

const sizes = [];
const queue = [...todo];
await Promise.all(Array.from({ length: 4 }, async () => { for (let p = queue.shift(); p; p = queue.shift()) sizes.push(await draw(p)); }));
const list = POSTERS.map(({ key, group, pill, one, two, caption, day, when }) => ({ key, group, about: pill, title: `${one} ${two}`.replace(/<[^>]+>/g, ""), caption, ...(day && { day }), ...(when && { when }) }));
mkdirSync(path.join(root, "frontend/content"), { recursive: true });
writeFileSync(path.join(root, "frontend/content/facebook-posts.json"), `${JSON.stringify(list, null, 2)}\n`);
console.log(`${todo.length} drawn, ${(sizes.reduce((a, b) => a + b, 0) / 1e6).toFixed(1)} MB, ${list.length} in the list`);
