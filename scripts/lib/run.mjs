// Helpers shared by the harness scripts. No packages on purpose: these must run before `npm ci`.
import { spawn } from "node:child_process";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "../..");
process.chdir(ROOT);

/** Runs a shell command. Resolves { ok, text, seconds } and never throws. */
export function run(cmd, { cwd = ".", env = {}, live = false } = {}) {
  const started = Date.now();
  const vars = { ...process.env, NO_COLOR: "1", ...env };
  delete vars.FORCE_COLOR;
  return new Promise((done) => {
    let text = "";
    const child = spawn(cmd, { cwd: path.join(ROOT, cwd), shell: true, env: vars });
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (chunk) => {
        text += chunk;
        if (live) process.stdout.write(chunk);
      });
    child.on("close", (code) => done({ ok: code === 0, text, seconds: (Date.now() - started) / 1000 }));
  });
}

/** Runs named steps side by side, one line each. Only a failing step shows what it printed. */
export async function together(steps) {
  const results = await Promise.all(
    Object.entries(steps).map(async ([name, step]) => {
      const { ok, text, seconds } = await step();
      const output = ok ? "" : `\n${text.trim().split("\n").slice(-60).join("\n")}\n`;
      console.log(`${ok ? "ok  " : "FAIL"}  ${name.padEnd(10)} ${seconds.toFixed(1)} s${output}`);
      return ok;
    }),
  );
  return results.every(Boolean);
}

/** Every check in this repo reports the same three lines, so a failure says how to repair it. */
export const problem = (what, why, fix) => `ERROR  ${what}\nWHY    ${why}\nFIX    ${fix}\n`;

export function stop(what, why, fix) {
  console.error(problem(what, why, fix));
  process.exit(1);
}
