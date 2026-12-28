// npm run migration -- "add colour to listings"
// Compares the models with a fresh, fully migrated database and writes the difference as a new migration.
import { backendImage, compose } from "./lib/docker.mjs";
import { stop } from "./lib/run.mjs";

const message = process.argv.slice(2).join(" ").trim();
if (!message) stop("no description", "it becomes the file name", 'npm run migration -- "add colour to listings"');
await backendImage();
const project = `kenabecha-check-${process.pid}`;
// As you, not as root: otherwise the new file could not be edited.
const user = `${process.getuid()}:${process.getgid()}`;
const result = await compose(
  `--profile test run --rm -T --user ${user} -e HOME=/tmp -v "$PWD/backend/alembic/versions:/app/alembic/versions" -e MIGRATION="$MIGRATION" test sh -c 'alembic upgrade head && alembic revision --autogenerate -m "$MIGRATION"'`,
  { project, env: { MIGRATION: message } },
);
await compose("--profile test down --volumes", { project });
const file = /Generating \/app\/(\S+)/.exec(result.text)?.[1];
if (!result.ok || !file) stop(`no migration was written\n${result.text}`, "the models could not be compared", "read the message above");
console.log(`backend/${file}\nRead it: Alembic misses new enum values and renames, and an empty upgrade() means the models did not change.`);
