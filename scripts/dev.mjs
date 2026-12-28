// Local development: starts docker-compose.yml and brings its database up to date.
import { existsSync } from "node:fs";
import { run, stop } from "./lib/run.mjs";

if (!existsSync("backend/.env") || !existsSync("frontend/.env.local")) stop("an env file is missing", "docker-compose.yml reads both", "npm run setup");
const up = await run("docker compose up -d --build", { live: true });
if (!up.ok) stop("the site did not start", "see the message above; a port in use is the usual reason", "`docker ps` shows who holds 3000, 5432, 6379 or 8000");
// The development image does not migrate by itself; the production one does (backend/entrypoint.sh).
const migrate = await run("docker compose exec -T backend alembic upgrade head");
if (!migrate.ok) stop(`the database was not migrated\n${migrate.text}`, "the app would answer with errors", "read the message above");
console.log("Site  http://localhost:3000\nAPI   http://localhost:8000/docs\nLogs  docker compose logs -f backend   (sign-up codes appear here)");
