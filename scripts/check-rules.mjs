// Rules that a type checker cannot see. Each one held for the whole code base on the day it was added.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { ROUTES } from "./lib/pages.mjs";
import { problem, run } from "./lib/run.mjs";

const errors = [];
const read = (file) => readFileSync(file, "utf8");
const files = (await run("git ls-files -co --exclude-standard -- backend/app backend/tests frontend")).text
  .split("\n")
  // git still lists a file that was deleted but not committed.
  .filter((f) => /\.(py|tsx?)$/.test(f) && existsSync(f));

// 1. Patterns that are not allowed in a place. `except` names the files that are allowed to do it.
const LINES = [
  {
    in: /^frontend\//,
    not: /(?<![\w.])fetch\(/,
    except: /lib\/api\/(client|assistant|server)\.ts|lib\/ws\/client\.ts/,
    why: "a second refresh with the same token signs the person out everywhere; lib/api/client.ts shares one",
    fix: "in the browser call apiFetch from a function in frontend/lib/api, on the server serverGet from lib/api/server.ts",
  },
  {
    in: /^frontend\//,
    not: /dangerouslySetInnerHTML/,
    except: /components\/seo\/ListingJsonLd\.tsx/,
    why: "people write this text; raw HTML would run their scripts",
    fix: "render text as text; a shop post goes through frontend/lib/postText.tsx",
  },
  {
    in: /^frontend\//,
    not: /\basChild\b|from "@radix-ui/,
    why: "the components are built on Base UI, not Radix",
    fix: "use the `render` prop",
  },
  {
    in: /^frontend\//,
    not: /@ts-(ignore|nocheck|expect-error)|: any\b|\bas any\b/,
    why: "types are the only check the frontend has",
    fix: "write the real type",
  },
  {
    in: /^frontend\//,
    not: /console\.log\(|\bdebugger;|\bwindow\.(alert|confirm|prompt)\(/,
    why: "leftover debugging, or a browser dialog that cannot be styled or translated",
    fix: "remove it, or use a toast or our dialog",
  },
  {
    in: /^backend\/app\/(services|models|core|tasks|websocket)\//,
    not: /from app\.routers|import app\.routers/,
    why: "routers call services, never the other way round",
    fix: "move the shared code into a service",
  },
  {
    in: /^backend\/app\//,
    except: /core\/errors\.py$/,
    not: /\bHTTPException\b/,
    why: "without a code Bangla readers read English",
    fix: 'AppError(status, ErrorCode.X, "..."), with a text for a new code in both message files',
  },
  {
    in: /^backend\/app\/models\//,
    not: /from app\.(services|schemas|routers)/,
    why: "models are the bottom layer",
    fix: "move the logic into a service",
  },
  {
    in: /^backend\/app\//,
    not: /\bos\.(environ|getenv)\b/,
    except: /core\/config\.py/,
    why: "settings are read once and checked in one place",
    fix: "add a field to Settings in backend/app/core/config.py",
  },
  {
    in: /^backend\/app\//,
    not: /\basyncio\.(run|new_event_loop)\(|run_until_complete\(/,
    why: "a pooled database connection used from a second event loop keeps its locks, and everybody waits",
    fix: "make it async, and put only the blocking part into asyncio.to_thread",
  },
  {
    in: /^backend\/app\//,
    not: /\.ilike\((?!.*escape=LIKE_ESCAPE)/,
    except: /core\/search\.py/,
    why: "without the escape, a search for % or _ matches everything",
    fix: ".ilike(like_contains(text), escape=LIKE_ESCAPE)",
  },
  {
    in: /^backend\/app\//,
    not: /(?<![\w.])text\(["'f]/,
    except: /app\/main\.py/,
    why: "SQL written as a string skips the models and invites injection",
    fix: "use the SQLAlchemy models",
  },
  {
    in: /^backend\/app\//,
    not: /utcnow\(|datetime\.now\(\)|^\s*print\(/,
    why: "a time without a zone shifts by six hours, and print() skips the log format",
    fix: "datetime.now(UTC), or logger.info(...)",
  },
  {
    in: /^backend\/tests\//,
    not: /pytest\.skip\(|mark\.skip/,
    why: "a skipped test looks green and checks nothing",
    fix: "repair the test, or ask the owner to remove it",
  },
];
for (const file of files) {
  const rules = LINES.filter((r) => r.in.test(file) && !r.except?.test(file));
  if (!rules.length) continue;
  read(file)
    .split("\n")
    .forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*|#)/.test(line)) return;
      for (const r of rules) if (r.not.test(line)) errors.push(problem(`${file}:${i + 1}  ${line.trim()}`, r.why, r.fix));
    });
}

// A known bug is a test that is expected to fail. The mark has to name the error it waits for and an open feature,
// or it would hide other mistakes, or outlive the repair.
const open = new Set(JSON.parse(read("feature_list.json")).features.filter((f) => f.state !== "passing").map((f) => f.id));
for (const file of files.filter((f) => f.startsWith("backend/tests/")))
  for (const [mark] of read(file).matchAll(/mark\.xfail\b(\([^]*?reason="[^"]*"|)/g)) {
    const id = /reason="(F\d+):/.exec(mark)?.[1];
    if (!mark.includes("strict=True") || !mark.includes("raises=") || !open.has(id))
      errors.push(problem(`${file}  expected failure without strict, raises or an open feature${id ? ` (${id})` : ""}`, "it would look green and check nothing", 'xfail(strict=True, raises=TheError, reason="F12: what is wrong"), and remove it with the repair'));
  }

// 2. Lists that exist on both sides and must stay the same.
const words = (text) => [...text.matchAll(/["'](\w+)["']/g)].map((m) => m[1]);
function same(name, left, right, where) {
  const missing = left.filter((x) => !right.includes(x));
  const extra = right.filter((x) => !left.includes(x));
  if (missing.length || extra.length)
    errors.push(
      problem(
        `${name} differs: ${[...missing.map((x) => `${x} is only in the backend`), ...extra.map((x) => `${x} is only in the frontend`)].join(", ")}`,
        "both sides name the same values; a missing one fails silently in the app",
        where,
      ),
    );
}

const enums = {};
for (const file of files.filter((f) => f.startsWith("backend/app/models/")))
  for (const [, name, body] of read(file).matchAll(/^class (\w+)\(str, enum\.Enum\):\n((?:(?: {4}.*)?\n)+)/gm))
    enums[name] = [...body.matchAll(/^ {4}\w+ = "(\w+)"/gm)].map((m) => m[1]);
let compared = 0;
for (const [, name, union] of read("frontend/types/api.ts").matchAll(/^export type (\w+) =([^;{]+);/gm))
  if (enums[name]) {
    compared++;
    same(name, enums[name], words(union), "frontend/types/api.ts and backend/app/models");
  }
if (compared < 10) errors.push(problem(`only ${compared} shared lists were found`, "this check has gone blind", "adjust the patterns in scripts/check-rules.mjs"));

const block = (text, start, end) => text.slice(text.indexOf(start), text.indexOf(end, text.indexOf(start)));
const codes = [...block(read("backend/app/core/errors.py"), "class ErrorCode", "class AppError").matchAll(/ = "(\w+)"/g)].map((m) => m[1]);
const translated = [...block(read("frontend/messages/en.ts"), "\n  errors: {", "\n  },").matchAll(/^ {4}(\w+):/gm)].map((m) => m[1]);
same("Error codes", codes, translated.filter((k) => !["generic", "network"].includes(k)), "backend/app/core/errors.py and the `errors` block of frontend/messages/en.ts and bn.ts");

// What a post may contain is written down where it is cleaned, where it is read and where it is typed.
const cleaner = read("backend/app/services/sanitize.py");
const reader = read("frontend/lib/postText.tsx");
const quoted = (text) => [...text.matchAll(/["']([\w-]+)["']/g)].map((m) => m[1]);
const hexes = (text) => [...new Set([...text.matchAll(/#[\da-f]{6}\b/g)].map((m) => m[0]))];
same("Post HTML tags", quoted(/ALLOWED_TAGS = \{([^}]+)\}/.exec(cleaner)[1]), quoted(/const TAGS = new Set\(\[([^\]]+)\]/.exec(reader)[1]), "backend/app/services/sanitize.py and frontend/lib/postText.tsx");
same("Post styles", quoted(/ALLOWED_CSS_PROPERTIES = \{([^}]+)\}/.exec(cleaner)[1]), [...block(reader, "const STYLES", "};").matchAll(/^ {2}"?([\w-]+)"?: "/gm)].map((m) => m[1]), "backend/app/services/sanitize.py and frontend/lib/postText.tsx");
const colours = hexes(block(reader, "const COLOURS", "};"));
same("Post colours in the editor", colours, hexes(block(read("frontend/components/posts/PostEditor.tsx"), "const COLOURS", "] as const")), "frontend/lib/postText.tsx and frontend/components/posts/PostEditor.tsx");
same("Post colours while typing", colours, hexes(block(read("frontend/app/globals.css"), ".post-editor {", "\n}")), "frontend/lib/postText.tsx and frontend/app/globals.css");

// Every page is in the list that `npm run e2e` and `npm run ui` open.
const shape = (route) => route.replace(/\/(\[\w+\]|:\w+)/g, "/*");
const pages = files
  .filter((f) => /^frontend\/app\/(.*\/)?page\.tsx$/.test(f))
  .map((f) => f.replace(/^frontend\/app|\/page\.tsx$|\/\([^)]+\)/g, "") || "/");
for (const route of pages.filter((p) => !ROUTES.map(shape).includes(shape(p))))
  errors.push(problem(`${route} is missing in scripts/lib/pages.mjs`, "no check opens it, so nobody would notice when it breaks", "add it there, under the person who may open it"));
for (const route of ROUTES.filter((r) => !pages.map(shape).includes(shape(r))))
  errors.push(problem(`scripts/lib/pages.mjs lists ${route}, but there is no such page`, "the checks would open nothing", "remove it there, or bring the page back"));

// 3. A font file that is missing shows the device's own letters, and no error anywhere.
const layout = read("frontend/app/layout.tsx");
const fonts = [...read("frontend/app/fonts.css").matchAll(/\/fonts\/([\w-]+)\.woff2/g), ...block(layout, "function preloadFont", "\n}").matchAll(/"([\w-]+-v\d+)"/g)].map((m) => m[1]);
if (fonts.length < 5) errors.push(problem(`only ${fonts.length} font files were found`, "this check has gone blind", "adjust the patterns in scripts/check-rules.mjs"));
for (const font of new Set(fonts))
  if (!existsSync(`frontend/public/fonts/${font}.woff2`))
    errors.push(problem(`frontend/public/fonts/${font}.woff2 does not exist`, "the site would show the device's own font", "python3 scripts/fonts.py, then the same names in frontend/app/layout.tsx"));

// 4. The migrations form one line. Two heads stop the production container from starting.
const dir = "backend/alembic/versions";
const migrations = readdirSync(dir).filter((f) => f.endsWith(".py")).map((f) => read(`${dir}/${f}`));
const parents = migrations.flatMap((s) => words(/^down_revision[^=]*= (.+)$/m.exec(s)?.[1] ?? ""));
const heads = migrations.map((s) => /^revision[^=]*= ["'](\w+)/m.exec(s)?.[1]).filter((r) => !parents.includes(r));
if (heads.length !== 1)
  errors.push(problem(`${heads.length} migration heads: ${heads.join(", ")}`, "`alembic upgrade head` refuses to run, so a deploy fails", "point down_revision of the newer one at the other"));

if (errors.length) console.error(errors.join("\n"));
else console.log(`${files.length} files, ${LINES.length} line rules, ${compared} shared lists, ${migrations.length} migrations`);
process.exit(errors.length ? 1 : 0);
