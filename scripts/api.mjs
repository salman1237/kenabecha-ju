// docs/api.txt lists every endpoint, field and value. The phone app in people's hands depends on them.
//   node scripts/api.mjs         compares (part of `npm run check`)
//   npm run api                  adds what is new, refuses to drop anything
//   npm run api -- --breaking    drops too: only when the owner has agreed
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { backendImage } from "./lib/docker.mjs";
import { run, stop } from "./lib/run.mjs";

const FILE = "docs/api.txt";
const write = process.argv.includes("--write");
const image = await backendImage();
// Importing the app also finds wrong names and circular imports in every module, without a database.
const { ok, text } = await run(
  `docker run --rm --network none -v "$PWD/backend:/app:ro" -v "$PWD/scripts/lib/api_contract.py:/harness/api_contract.py:ro" -e PYTHONPATH=/app -e ENV=test -e JWT_SECRET_KEY=check-only -e MEDIA_ROOT=/tmp/media ${image} python -W ignore /harness/api_contract.py`,
);
if (!ok) stop(`the backend does not start\n${text.trim()}`, "a module cannot be imported", "read the last lines above");

const now = text.trim().split("\n");
/** A field that the app sends and no longer has to: what it sent until now still works. Never for anything we answer. */
function loosened(line) {
  const [, schema, field, type] = line.match(/^(\w+)\.(\w+) (.+) required$/) ?? [];
  if (!schema) return false;
  const uses = now.filter((other) => !other.startsWith(`${schema}.`) && new RegExp(`\\b${schema}\\b`).test(other));
  if (!uses.length || !uses.every((other) => other.endsWith(` takes ${schema}`))) return false;
  const types = [type, [...type.split(" or "), "null"].sort().join(" or ")];
  return types.some((t) => now.includes(`${schema}.${field} ${t}`));
}
const before = existsSync(FILE) ? readFileSync(FILE, "utf8").trim().split("\n") : [];
const gone = before.filter((line) => !now.includes(line) && !loosened(line));
const added = now.filter((line) => !before.includes(line));
if (gone.length && !process.argv.includes("--breaking"))
  stop(`the API lost or changed ${gone.length} lines\n${gone.map((line) => `  - ${line}`).join("\n")}`, "phone apps already installed still use them", "keep the old field or endpoint next to the new one. If the owner agrees to break it: npm run api -- --breaking");
if (added.length && !write) stop(`docs/api.txt misses ${added.length} new lines\n${added.map((line) => `  + ${line}`).join("\n")}`, "it is the list the phone app is built from", "npm run api");
if (write) writeFileSync(FILE, `${now.join("\n")}\n`);
console.log(`${now.length} lines${write ? `, ${added.length} added, ${gone.length} dropped` : ""}`);
