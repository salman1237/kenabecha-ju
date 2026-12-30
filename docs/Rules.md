# Rules

Read when: writing any code. ★ = `npm run check` stops you.

## Everywhere

- ★ Import only downwards, see `docs/Architecture.md`.
- ★ No `print`, `console.log`, `debugger`, skipped or focused tests.
- Never log or return passwords, codes, tokens, message text or a raw error of another service.
- A comment says why, never what. Match the file you are in.
- Change only what the task needs. Note other problems in `claude-progress.md`.

## Backend

- A router checks who is calling and calls one service function. Queries belong in services.
- Refuse with `AppError(status, ErrorCode.X, "...")` or `not_found(...)`. ★ Never a plain `HTTPException`: without a code, Bangla readers see English. ★ A new code also needs a text in both languages. Numbers go into `params`, so the text can name them as `{max}`. In a schema raise `InputError(ErrorCode.X, "...")`.
- ★ Every list of fixed values exists twice: in the model and in `frontend/types/api.ts`.
- ★ Search text from people goes through `like_contains()` and `escape=LIKE_ESCAPE`.
- ★ Settings come from `get_settings()`, never `os.environ`. ★ Times are `datetime.now(UTC)`.
- An action by staff calls `audit_service.record(...)` before the same `commit`.
- Never assign a list to a relationship of a saved object (`listing.images = [...]`). Add and delete rows.
- Everything runs in one async loop: no blocking call inside `async def`, and never a second loop (`asyncio.run`) in the app.

## Database

- `npm run migration -- "what changes"`, then read the file. Alembic misses new enum values, renames and data.
- Never touch a migration that is committed; a hook stops it. ★ There is one head.
- The live table has rows: a new required column needs a server default.
- Removing an enum value needs the old rows cleaned in the same migration, or loading them crashes.

## API

- The phone app in people's hands uses it too. Add fields and endpoints; never rename, remove or tighten one.
- ★ `docs/api.txt` lists every endpoint and field. `npm run api` adds what is new and refuses to drop anything.

## Frontend

- This Next.js is newer than your memory. Read the page in `frontend/node_modules/next/dist/docs/` before using an API you are not sure about.
- ★ The browser reaches the backend only through `lib/api/client.ts`, a server component only through `serverGet` in `lib/api/server.ts`, or `serverFind` for the one thing a page is about (it answers 404).
- A number with its word is `fmt.count(n, t.counts.listings)`, so that English says "1 listing". A category name goes through `categoryName`.
- No text in a component: add it to `messages/en.ts` and `messages/bn.ts`, use `t` and `fmt` from `useLanguage()`. (The compiler checks that both files have the same keys, not that you used them.)
- ★ No `any`, `@ts-ignore`, `asChild`, Radix, `alert` or `confirm`.
- ★ `dangerouslySetInnerHTML` is only for the search engine data. A shop post becomes React elements through `postText`, never raw HTML.
- `listing.can_manage` from the server decides who sees owner buttons.
- Load data in an event or a server component where you can. ★ New `setState` inside an effect is refused by lint. `frontend/eslint-suppressions.json` is empty and stays empty.
- Content is visible before any animation starts, and complete under reduced motion.
- ★ Every page is listed in `scripts/lib/pages.mjs`, so the checks open it.
- `docs/Design.md` for anything people see. Parts come from `components/ui`; a link that looks like a button is `ButtonLink`, never `Button`.

## Tests

- Watch a new test fail for the right reason before you make it pass.
- Known bugs are tests marked `xfail(strict=True, raises=...)` with their feature id. After the repair remove the mark, nothing else.
- Helpers are in `backend/tests/conftest.py`: `make_user`, `make_listing`, `login`. Each test is rolled back, so nothing needs cleaning.
- Never weaken, skip or delete a test to get green.

## Error format for our own checks

```
ERROR  what is wrong, with file:line
WHY    the reason the rule exists
FIX    what to do instead
```
