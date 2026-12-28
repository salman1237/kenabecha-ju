# Technical requirements

Read when: adding a dependency, or changing Docker, CI or the environment.

| Need | Choice | Why |
| --- | --- | --- |
| Site | Next.js 16 (App Router), React 19, TypeScript strict | Pages can be rendered on the server for speed and search engines |
| Look | Tailwind 4, shadcn/ui on Base UI, Lucide icons, next-themes; animations are CSS | Accessible parts we own and can restyle |
| Forms | react-hook-form, zod | |
| Shop posts | Tiptap to write, nh3 on the server to clean, `postText` in the browser turns the rest into React elements | People paste anything |
| Reordering | dnd-kit | Works by keyboard and touch |
| API | FastAPI, Pydantic 2, Python 3.12 | Async, and it describes itself (`docs/api.txt`) |
| Database | PostgreSQL 16, SQLAlchemy 2 (async), Alembic | `pg_trgm` for search, real enums |
| Between processes | Redis 7 | Live messages |
| Sign-in | Own JWT, Argon2, Google Identity Services | |
| Assistant | Any OpenAI-compatible service, set by `OPENAI_BASE_URL` and `OPENAI_MODEL` | Not tied to one company |
| Tests | pytest on a real Postgres; Chrome driven by `scripts/lib/browser.mjs` | Nothing extra to install |
| Hosting | Docker, Dokploy on one VPS | `DEPLOYMENT.md` |

## Rules for dependencies

- Prefer 30 lines of our own code to a package. Record a new one in `DECISIONS.md`.
- Frontend: `npm ci`, never `npm install`, unless you add a package. Then make `package-lock.json` on Linux with Node 22 (`docker run --rm -v "$PWD/frontend:/app" -w /app node:22-alpine npm install --package-lock-only <package>`), because other systems leave out parts the server needs.
- Backend: `backend/pyproject.toml` allows ranges and has no lock file, so a build can pick newer versions than the last one. `npm run test` rebuilds its image when the file changes.

## Environments

| | Development | Checks | Production |
| --- | --- | --- | --- |
| File | `docker-compose.yml` | `compose.check.yml` | `docker-compose.prod.yml` |
| Start | `npm run up` | `npm run test`, `npm run e2e` | a push to `main` |
| Database | kept in a volume | in memory, new every time | kept, nightly dump |
| Migrations | `npm run up` runs them | from empty | when the backend starts |
| Ports | 3000, 8000, 5432, 6379 | 3130, 8130 | behind Traefik |

- Values: `backend/.env.example`, `frontend/.env.local.example` and `.env.prod.example` list and explain them. `backend/app/core/config.py` checks them.
- Everything that starts with `NEXT_PUBLIC_` is fixed when the image is built and visible to everybody.
- Emails go to the backend log while `SMTP_HOST` is empty. Sign-up codes too: `docker compose logs backend`.
- An address in `ADMIN_EMAILS` becomes admin when that person signs up or logs in.
- `npm run ui -- --dev` puts three sample people and their things into your development database. Sign in as `seller@example.com`, `buyer@example.com` or `admin@example.com`; the password is in `scripts/lib/site.mjs`.
- An old frontend container on port 3000 can hide your changes. `docker ps` shows it.
- `NEXT_PUBLIC_API_URL` and `CORS_ORIGINS` must name each other's address exactly, or every call fails.

## CI

`.github/workflows/ci.yml` runs migrations, tests, types and a build on every push. It reports; it does not stop a deploy. `npm run verify` does, through the hook in `.claude/hooks/guard-bash.mjs`.
