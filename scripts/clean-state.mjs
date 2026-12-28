// Clock out: the starred lines of clean-state-checklist.md.
import { globSync, readFileSync } from "node:fs";
import { git, green, live, onDisk } from "./lib/green.mjs";
import { problem, run } from "./lib/run.mjs";

const errors = [];
const wrong = (...text) => errors.push(problem(...text));

const check = await run("node scripts/check.mjs");
if (!check.ok) wrong(`\`npm run check\` is red\n${check.text.trim()}`, "the next session would start on a broken base", "repair it first");
const code = live(onDisk());
if (code !== live(green().verify) && code !== live("origin/main"))
  wrong("this exact code was never verified", "tests and the end-to-end check ran on something else, or not at all", "npm run verify");

const stray = globSync("**/*.{orig,rej,bak,tmp}", { exclude: (f) => /node_modules|\.next|\.git$/.test(String(f)) });
if (stray.length) wrong(`stray files: ${stray.join(", ")}`, "agents copy what they find", "delete them by name");

const dirty = git(["status", "--porcelain"]).split("\n").filter(Boolean).map((line) => line.slice(3));
const touched = (part) => dirty.some((file) => file.startsWith(part));
if ((touched("backend/") || touched("frontend/")) && !touched("claude-progress.md"))
  wrong("code changed, claude-progress.md did not", "the next session starts with no memory but that file", "write down the current state and the exact next step");
if (!/^## Next steps\n\n1\. /m.test(readFileSync("claude-progress.md", "utf8")))
  wrong("claude-progress.md names no next step", "the next session would have to guess", "start `## Next steps` with a numbered step");

if (dirty.length) console.log(`note   ${dirty.length} uncommitted files`);
if (errors.length) console.error(errors.join("\n"));
else console.log("clean");
process.exit(errors.length ? 1 : 0);
