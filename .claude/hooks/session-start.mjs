// Clock in: every session starts knowing where the last one stopped.
import { readFileSync } from "node:fs";
import path from "node:path";
import { git, ROOT } from "../../scripts/lib/green.mjs";

const read = (file) => readFileSync(path.join(ROOT, file), "utf8");
const { features } = JSON.parse(read("feature_list.json"));
const ids = (state) => features.filter((f) => f.state === state).map((f) => f.id).join(", ") || "none";
const active = features.find((f) => f.state === "active");
const next = features.find((f) => f.state === "not_started");

console.log(read("claude-progress.md").trim());
console.log(`\n## Features\n\nActive: ${active ? `${active.id} ${active.behavior}` : "none"}`);
console.log(`Next: ${next ? `${next.id} ${next.behavior}` : "none"}\nBlocked: ${ids("blocked")}`);
console.log(`Branch: ${git(["branch", "--show-current"])}, ${git(["status", "--porcelain"]).split("\n").filter(Boolean).length} uncommitted files`);
console.log("\nRun ./init.sh before changing anything.");
