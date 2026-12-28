# KenaBecha JU

## Goal

Reliable, verified work over speed. "Done" means a check passed, not that it looks right.

## Project overview

A marketplace for students of Jahangirnagar University: used things, small campus shops, live chat,
ratings. No payments, people meet on campus. English and Bangla.
Next.js 16 in `frontend/`, FastAPI in `backend/`, PostgreSQL 16, Redis 7, Docker.
A phone app uses the same API. Dokploy deploys every push to `main`.

## Start

1. Read `claude-progress.md`, then `DECISIONS.md`.
2. Run `./init.sh`. If it is red, fix that before anything else.
3. Continue the `active` feature in `feature_list.json`, else start the first `not_started` one.

## Commands

| Purpose | Command |
| --- | --- |
| First time: packages, env files, check image | `npm run setup` |
| Site on http://localhost:3000, API on :8000 | `npm run up` · `npm run down` |
| Fast gate, after every change | `npm run check` |
| Backend tests on a real Postgres | `npm run test` · `npm run test -- tests/test_auth.py -k otp` |
| Whole journey and every page, production images | `npm run e2e` |
| Design rules on phone, desktop, dark, Bangla | `npm run ui -- /listings` |
| All of it, log in `runs/`, needed before a push to `main` | `npm run verify` |
| Start or finish a feature | `npm run feature:start -- F12` · `npm run feature:verify -- F12` |
| New migration | `npm run migration -- "what changes"` |
| New endpoint or field | `npm run api` |
| Clean-exit check | `npm run clean-state` |

## Hard constraints

1. **A push to `main` is live within minutes, whatever CI says.** Only when the owner asks, only after `npm run verify`.
2. **No cart, orders, payments or stock counts.** They were removed on purpose.
3. **The API only grows.** Installed phone apps use it: never rename, remove or tighten anything.
4. **Every text exists in English and Bangla**, in `frontend/messages/`.
5. **The server decides who may do what.** The frontend shows owner buttons only when `can_manage` says so.
6. **Layers:** `routers/` → `services/` → `models/`. In the browser everything goes through `frontend/lib/api/client.ts`.
7. **A staff action writes its audit entry in the same transaction.**
8. **Never edit a committed migration.** Add a new one.
9. **WIP = 1.** One active feature. Do not touch files it does not need.
10. **Never edit `feature_list.json` states by hand.** `npm run feature:verify` moves them.
11. **Never weaken, skip or delete a test** to get green.
12. **Never read, print or commit secrets.** This repository is public. `.env*` is off limits except the examples.
13. **Never experiment on the server.** Other people's apps run there too.

## End

Run `npm run verify`, update `claude-progress.md` and `DECISIONS.md`, run `npm run clean-state`.
Commit when the owner asks.

## Topic docs (open only what the task needs)

- `docs/Architecture.md`: before changing structure or tracing a request.
- `docs/Rules.md`: before writing any code.
- `docs/Technical_Requirements.md`: before adding a dependency or changing Docker, CI or the environment.
- `docs/Functional_Requirements.md`: before building a feature.
- `docs/Non_Functional_Requirements.md`: for speed, safety, scale or personal data.
- `docs/Design.md`: before touching anything people see.
- `DEPLOYMENT.md`: before touching the server or Dokploy.

`PLAN.md`, `AUDIT_REPORT.md`, `gap_analysis.md`, `improvement.md` and `prompt.md` are history. Search them for
the story behind something. Where they disagree with the documents above, the documents above win.

## When something fails

Find the harness layer that let it happen (instructions, tools, environment, state, feedback),
fix that layer, log it in `docs/failure-log.md`, then re-run.
