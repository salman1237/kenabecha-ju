// Everything, on exactly the code that is on disk now: fast gate, all tests, production images, whole journey.
// Only when all of it is green does the hook let this code go to `main`, because `main` deploys at once.
import { mkdirSync, writeFileSync } from "node:fs";
import { onDisk, remember } from "./lib/green.mjs";
import { run } from "./lib/run.mjs";

const tree = onDisk();
const started = new Date();
const log = [];
const step = async (name, command) => {
  const { ok, text, seconds } = await run(command);
  log.push(`$ ${command}\n${text.trim()}\n`);
  console.log(`${ok ? "ok  " : "FAIL"}  ${name.padEnd(28)} ${seconds.toFixed(1)} s${ok ? "" : `\n${text.trim()}\n`}`);
  return ok;
};

let green = (await Promise.all([step("fast gate", "npm run --silent check"), step("all backend tests", "npm run --silent test")])).every(Boolean);
// Alone, because it measures how fast pages show.
if (green) green = await step("the journey, every page", "npm run --silent e2e");

mkdirSync("runs", { recursive: true });
const file = `runs/verify-${started.toISOString().slice(0, 19).replace(/:/g, "")}.log`;
writeFileSync(file, log.join("\n"));
if (green && tree !== onDisk()) {
  console.error("Files changed while this ran, so nothing is proven. Run it again.");
  green = false;
}
if (green) remember("verify", tree);
console.log(green ? `\nVerified. Log: ${file}` : `\nNot verified. Log: ${file}`);
process.exit(green ? 0 : 1);
