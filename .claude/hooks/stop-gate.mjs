// "Done" means checked. If code changed and `npm run check` is red, the failure goes back once.
import { spawnSync } from "node:child_process";
import { git, green, onDisk, ROOT } from "../../scripts/lib/green.mjs";
import { readEvent } from "./io.mjs";

if (readEvent().stop_hook_active) process.exit(0);
const changed = git(["status", "--porcelain", "--", "backend", "frontend", "scripts", ".claude", "feature_list.json"]);
if (!changed || green().check === onDisk()) process.exit(0);
const run = spawnSync("npm", ["run", "--silent", "check"], { cwd: ROOT, encoding: "utf8" });
if (run.status === 0) process.exit(0);
const tail = `${run.stdout}${run.stderr}`.trim().split("\n").slice(-60).join("\n");
const reason = `\`npm run check\` is red, so this is not finished. Repair it, or write in claude-progress.md what blocks you.\n\n${tail}`;
console.log(JSON.stringify({ decision: "block", reason }));
