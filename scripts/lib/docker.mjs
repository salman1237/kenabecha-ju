// The isolated check stack (compose.check.yml). Nothing here touches local development data.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { run, stop } from "./run.mjs";

const IMAGE = "kenabecha-check-test";
// The image holds dependencies only; the source is mounted. So its tag follows the files that pin them.
const DEPS = createHash("sha256")
  .update(readFileSync("backend/pyproject.toml"))
  .update(readFileSync("backend/Dockerfile"))
  .digest("hex")
  .slice(0, 10);

/** `docker compose` on the check stack. A project name of its own keeps parallel runs apart. */
export const compose = (args, { project = "kenabecha-check", ...rest } = {}) =>
  run(`docker compose -p ${project} -f compose.check.yml --progress quiet ${args}`, {
    ...rest,
    env: { BACKEND_DEPS: DEPS, ...rest.env },
  });

/** Makes sure Docker runs and the backend check image matches pyproject.toml. */
export async function backendImage() {
  if (!(await run("docker info")).ok)
    stop("Docker is not running", "the backend needs its container and a real Postgres", "start Docker, then run this again");
  if ((await run(`docker image inspect ${IMAGE}:${DEPS}`)).ok) return `${IMAGE}:${DEPS}`;
  console.log("building the backend check image (first run, or its dependencies changed)...");
  const old = (await run(`docker images ${IMAGE} --format '{{.Repository}}:{{.Tag}}'`)).text.trim();
  const built = await compose("--profile test build test");
  if (!built.ok)
    stop(`the backend image does not build\n${built.text}`, "tests run inside it", "fix backend/Dockerfile or backend/pyproject.toml");
  if (old) await run(`docker rmi ${old.split("\n").join(" ")}`);
  return `${IMAGE}:${DEPS}`;
}
