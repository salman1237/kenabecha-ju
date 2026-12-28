// Backend tests the way CI runs them: migrations from empty, models match migrations, pytest.
//   npm run test                                  everything, split over four databases
//   npm run test -- tests/test_auth.py -k otp     only what you name (any pytest arguments)
import { readdirSync, readFileSync } from "node:fs";
import { backendImage, compose } from "./lib/docker.mjs";
import { together } from "./lib/run.mjs";

const PYTEST = "python -m pytest -q -p no:cacheprovider -p pytest_cheap_hash";
const quote = (s) => `'${s.replace(/'/g, `'\\''`)}'`;
const named = process.argv.slice(2);
const parts = {};

if (named.length) parts.tests = `${PYTEST} ${named.map(quote).join(" ")}`;
else {
  parts.migrations = "alembic upgrade head && alembic check";
  // Largest file first, always onto the lightest pile. Each pile gets a Postgres of its own.
  const piles = [1, 2, 3, 4].map(() => ({ size: 0, files: [] }));
  const files = readdirSync("backend/tests")
    .filter((f) => /^test_.*\.py$/.test(f))
    .map((f) => ({ file: `tests/${f}`, size: readFileSync(`backend/tests/${f}`, "utf8").match(/def test_/g)?.length ?? 0 }))
    .sort((a, b) => b.size - a.size);
  for (const { file, size } of files) {
    const pile = piles.reduce((a, b) => (b.size < a.size ? b : a));
    pile.files.push(file);
    pile.size += size;
  }
  piles.forEach((pile, i) => {
    if (pile.files.length) parts[`tests ${i + 1}`] = `${PYTEST} ${pile.files.join(" ")}`;
  });
}

await backendImage();
const projects = Object.keys(parts).map((_, i) => `kenabecha-check-${process.pid}-${i}`);
const clean = () => Promise.all(projects.map((project) => compose("--profile test down --volumes", { project })));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => clean().then(() => process.exit(130)));

let passed = 0;
let waiting = 0;
const steps = Object.entries(parts).map(([name, cmd], i) => [
  name,
  async () => {
    const result = await compose(`--profile test run --rm -T test sh -c ${quote(cmd)}`, { project: projects[i] });
    passed += Number(/(\d+) passed/.exec(result.text)?.[1] ?? 0);
    waiting += Number(/(\d+) xfailed/.exec(result.text)?.[1] ?? 0);
    return result;
  },
]);
const green = await together(Object.fromEntries(steps));
await clean();
console.log(`${passed} tests passed${waiting ? `, ${waiting} more wait for the repair of a known bug (feature_list.json)` : ""}`);
process.exit(green ? 0 : 1);
