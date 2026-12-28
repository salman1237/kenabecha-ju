import { readFileSync } from "node:fs";

/** What Claude Code sends to a hook on stdin. */
export function readEvent() {
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
}

/** Exit code 2 stops the tool call, and the agent reads stderr. */
export function decide(problem) {
  if (!problem) process.exit(0);
  process.stderr.write(`${problem}\n`);
  process.exit(2);
}
