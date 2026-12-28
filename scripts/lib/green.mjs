// Remembers which exact code was green, so a push to `main` can be tied to what was really checked.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "../..");
const FILE = path.join(ROOT, "runs/green.json");
// What a push to `main` puts on the server.
const LIVE = ["backend", "frontend", "docker-compose.prod.yml"];

export function git(args, env = {}) {
  try {
    const options = { cwd: ROOT, encoding: "utf8", env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "ignore"] };
    return execFileSync("git", args, options).trim();
  } catch {
    return "";
  }
}

/** Git's id for everything on disk, committed or not. A temporary index keeps the real one untouched. */
export function onDisk() {
  const dir = mkdtempSync(path.join(tmpdir(), "kenabecha-"));
  const env = { GIT_INDEX_FILE: path.join(dir, "index") };
  git(["read-tree", "HEAD"], env);
  git(["add", "--all"], env);
  const tree = git(["write-tree"], env);
  rmSync(dir, { recursive: true });
  return tree;
}

/** The part of a commit or tree that would go live. */
export const live = (tree) => LIVE.map((part) => git(["rev-parse", `${tree}:${part}`])).join(" ");

export const green = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {});

/** Pass the id taken before the run: code that changed meanwhile was not checked. */
export function remember(layer, tree) {
  mkdirSync(path.dirname(FILE), { recursive: true });
  writeFileSync(FILE, `${JSON.stringify({ ...green(), [layer]: tree }, null, 2)}\n`);
}
