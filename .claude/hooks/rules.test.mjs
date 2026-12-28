import assert from "node:assert/strict";
import { test } from "node:test";
import { checkBash, checkFile, goesLive } from "./rules.mjs";

const git = (verified, branch = "main") => ({ branch, verified: () => verified });

const BLOCKED = [
  "rm -rf frontend",
  "cd backend && rm -r -f media",
  "sudo rm --recursive --force /srv",
  "bash -c 'rm -fr x'",
  "git reset --hard HEAD~1",
  "git -C frontend reset --hard",
  "git checkout -- .",
  "git checkout HEAD -- .",
  "git restore .",
  "git push --force origin feature",
  "git push -f",
  "git push origin +main",
  "git clean -fd",
  "docker compose down -v",
  "docker-compose -f docker-compose.yml down --volumes",
  "docker volume rm kenabecha-ju_db_data",
  "docker system prune -af",
  `docker compose exec db psql -U kenabecha -c "DROP TABLE users"`,
  `echo 'truncate listings;' | docker compose exec -T db psql -U kenabecha -c "truncate listings"`,
  "cat backend/.env",
  "grep SMTP .env.prod",
  "cd backend && source .env",
  "docker compose exec backend cat .env",
  "head -3 .dokploy.key",
  "jq .private_key backend/firebase-service-account.json",
  "docker compose config",
  "docker compose -f docker-compose.prod.yml config",
  "npx eslint . --suppress-all",
  "npx shadcn@latest init",
  "npx shadcn@latest add button --overwrite",
];
const ALLOWED = [
  "docker rm kb-prof",
  "docker rm -f kenabecha-check-db-1",
  "rm -r frontend/.next",
  "rm notes.md && ls -rf",
  "npm run test -- tests/test_auth.py",
  "git restore frontend/app/page.tsx",
  "git restore --staged .",
  "git add . && git status",
  "git checkout main",
  "git push --dry-run origin main",
  "docker compose down",
  "docker compose config --quiet",
  "docker compose -f compose.check.yml config",
  `docker compose exec db psql -U kenabecha -c "select count(*) from users"`,
  "grep -rn 'DROP TABLE' backend/alembic",
  "cp backend/.env.example backend/.env",
  "cat backend/.env.example .env.prod.example",
  "ls -la backend/.env",
  'grep -n ".env" README.md',
  "npx eslint . --prune-suppressions",
  "npx shadcn@latest add tooltip",
  `git commit -m "Block rm -rf and git reset --hard"`,
  "git commit -F - <<'EOF'\nExplain why git push --force is blocked\nEOF",
];
test("dangerous commands are blocked", () => {
  for (const command of BLOCKED) assert.match(checkBash(command, git(true)) ?? "allowed", /^ERROR/, command);
});
test("ordinary commands are not", () => {
  for (const command of ALLOWED) assert.equal(checkBash(command, git(true)), null, command);
});

test("a push is live only when it reaches main", () => {
  const live = [
    ["git push", "main"],
    ["git add -A && git commit -m x && git push", "main"],
    ["git push origin main", "redesign"],
    ["git push -u origin HEAD", "main"],
    ["git push origin HEAD:main", "redesign"],
    ["git push origin HEAD:refs/heads/main", "redesign"],
    ["git -C /srv/app push origin main", "redesign"],
    ["git push --all", "redesign"],
    ["gh pr merge 12 --squash", "redesign"],
  ];
  const quiet = [
    ["git push", "redesign"],
    ["git push -u origin redesign", "main"],
    ["git push origin main-menu", "main"],
    ["git push --tags", "main"],
    ["git push -n", "main"],
    ["gh pr create --base main", "redesign"],
    ["git log main && echo push", "main"],
  ];
  for (const [command, branch] of live) assert.ok(goesLive(command, branch), command);
  for (const [command, branch] of quiet) assert.equal(goesLive(command, branch), null, command);
});
test("a live push needs verified code", () => {
  assert.match(checkBash("git push origin main", git(false)), /npm run verify/);
  assert.equal(checkBash("git push origin main", git(true)), null);
  assert.equal(checkBash("git push origin redesign", git(false, "redesign")), null);
});

test("files a script owns are not edited by hand", () => {
  const has = (path) => !path.includes("new");
  for (const path of [
    "/repo/feature_list.json",
    "/repo/evidence/F01.log",
    "runs/verified.json",
    "backend/.env",
    "/repo/.env.prod",
    "frontend/.env.local",
    "/repo/backend/alembic/versions/d3f8a2c6e5b1_add_listing_variant_unit.py",
    "frontend/package-lock.json",
    "frontend/eslint-suppressions.json",
  ])
    assert.match(checkFile(path, has) ?? "allowed", /^ERROR/, path);
  for (const path of [
    "backend/.env.example",
    ".env.prod.example",
    "frontend/.env.local.example",
    "backend/alembic/versions/0a1b2c3d4e5f_new_table.py",
    "frontend/package.json",
    "docs/Rules.md",
  ])
    assert.equal(checkFile(path, has), null, path);
});
