// The fast gate, under 20 seconds: run it after every change. Nothing here needs the app to be running.
import { existsSync } from "node:fs";
import { backendImage } from "./lib/docker.mjs";
import { onDisk, remember } from "./lib/green.mjs";
import { run, stop, together } from "./lib/run.mjs";

if (!existsSync("frontend/node_modules"))
  stop("frontend/node_modules is missing", "types and lint need the packages", "npm run setup");
await backendImage();
const tree = onDisk();

const green = await together({
  state: () => run("node scripts/check-state.mjs"),
  rules: () => run("node scripts/check-rules.mjs"),
  guards: () => run("node --test .claude/hooks/rules.test.mjs"),
  types: () => run("npx tsc --noEmit", { cwd: "frontend" }),
  // Old violations are frozen in frontend/eslint-suppressions.json and in this number. Both may only shrink.
  lint: () => run("npx eslint . --max-warnings 10", { cwd: "frontend" }),
  // Starts the backend's code without a database and compares the API with docs/api.txt.
  api: () => run("node scripts/api.mjs"),
});
if (green) remember("check", tree);
process.exit(green ? 0 : 1);
