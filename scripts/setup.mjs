// From a fresh clone to a machine that can run every check. Safe to repeat: it never replaces an env file.
import { copyFileSync, existsSync } from "node:fs";
import { backendImage } from "./lib/docker.mjs";
import { run, stop } from "./lib/run.mjs";

if (Number(process.versions.node.split(".")[0]) < 22)
  stop(`Node ${process.versions.node} is too old`, "the scripts and Next.js need Node 22 or newer (.nvmrc)", "nvm install, or install Node 22");
if (!(await run("docker compose version")).ok) stop("Docker Compose is missing", "the backend, Postgres and Redis run in it", "install Docker, then run this again");

for (const file of ["backend/.env", "frontend/.env.local"])
  if (!existsSync(file)) {
    copyFileSync(`${file}.example`, file);
    console.log(`${file} created from its example`);
  }
console.log("installing frontend packages...");
const install = await run("npm ci --no-audit --no-fund", { cwd: "frontend" });
if (!install.ok) stop(`npm ci failed\n${install.text}`, "types and lint need the packages", "read the message above");
await backendImage();
console.log("Ready. `npm run check` for the fast gate, `npm run up` for the site.");
