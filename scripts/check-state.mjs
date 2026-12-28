// The harness has to agree with itself: features, requirements, evidence, commands and file names.
import { existsSync, globSync, readFileSync } from "node:fs";
import path from "node:path";
import { problem } from "./lib/run.mjs";

const errors = [];
const wrong = (...text) => errors.push(problem(...text));
const read = (file) => readFileSync(file, "utf8");
const { features } = JSON.parse(read("feature_list.json"));
const requirements = new Set(
  ["Functional_Requirements", "Non_Functional_Requirements"].flatMap((f) => [...read(`docs/${f}.md`).matchAll(/^\| (N?FR-\d+) /gm)].map((m) => m[1])),
);

const seen = new Set();
for (const f of features) {
  if (seen.has(f.id)) wrong(`${f.id} exists twice`, "ids name one thing", "give the newer one the next free id");
  seen.add(f.id);
  if (!f.behavior || !f.verification) wrong(`${f.id} is incomplete`, "a feature is a behaviour plus the command that proves it", "fill in both");
  if (!["not_started", "active", "passing", "blocked"].includes(f.state)) wrong(`${f.id} has state "${f.state}"`, "four states exist", "npm run feature:start, feature:verify or feature:block");
  for (const r of f.requirements ?? []) if (!requirements.has(r)) wrong(`${f.id} names ${r}`, "that requirement does not exist", "add it to docs/Functional_Requirements.md or docs/Non_Functional_Requirements.md");
  if (f.state === "passing" && !(existsSync(f.evidence ?? "") && read(f.evidence).startsWith(`$ ${f.verification}\n`)))
    wrong(`${f.id} passes without evidence for its command`, "evidence, not claims", `npm run feature:verify -- ${f.id}`);
}
const uncovered = [...requirements].filter((r) => r.startsWith("FR-") && !features.some((f) => f.requirements.includes(r)));
if (uncovered.length) wrong(`no feature covers ${uncovered.join(", ")}`, "nothing would notice when it breaks", "npm run feature:add");
const active = features.filter((f) => f.state === "active").map((f) => f.id);
if (active.length > 1) wrong(`${active.join(" and ")} are active`, "WIP is 1", "finish or block one of them");

const lines = read("CLAUDE.md").split("\n").length;
if (lines > 100) wrong(`CLAUDE.md has ${lines} lines`, "every session pays for reading it", "keep the map under 100 lines and move detail to docs/");

// Docs rot quietly: a command or file they name must exist.
const scripts = JSON.parse(read("package.json")).scripts;
const docs = ["CLAUDE.md", "AGENTS.md", "README.md", "DECISIONS.md", "claude-progress.md", "clean-state-checklist.md", "evaluator-rubric.md", ...globSync("docs/*.md"), ...globSync(".claude/{agents,skills/*}/*.md")];
for (const doc of docs) {
  const text = read(doc);
  for (const [, name] of text.matchAll(/npm run ([a-z][\w:-]*)/g))
    if (!scripts[name]) wrong(`${doc} says \`npm run ${name}\``, "that command does not exist", "correct the text, or add the script to package.json");
  for (const id of new Set(text.match(/\bF\d+\b/g)))
    if (!seen.has(id)) wrong(`${doc} names ${id}`, "that feature does not exist", "correct the number, or npm run feature:add");
  for (const [, target] of text.matchAll(/\]\((?!https?:|#|mailto:)([^)#\s]+)/g))
    if (!existsSync(path.join(path.dirname(doc), target))) wrong(`${doc} links to ${target}`, "that file does not exist", "correct the link");
  for (const [, file] of text.matchAll(/`((?:backend|frontend|scripts|docs|\.claude)\/[\w./[\]()-]+\.\w+)`/g))
    if (!existsSync(file)) wrong(`${doc} names ${file}`, "that file does not exist", "correct the path");
}

if (errors.length) console.error(errors.join("\n"));
else console.log(`${features.length} features, ${requirements.size} requirements, ${docs.length} documents`);
process.exit(errors.length ? 1 : 0);
