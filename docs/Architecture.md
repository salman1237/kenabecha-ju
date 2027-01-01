# Architecture

Read when: changing structure, or following a request from the browser to the database.

```
browser ──┐                    ┌─ frontend  Next.js, one process, port 3000
          ├─ Traefik (HTTPS) ──┤
phone app ┘                    └─ backend   FastAPI, four processes, port 8000
                                     ├─ Postgres   all data, and the rate limits
                                     ├─ Redis      live messages between the four processes
                                     ├─ /media     uploaded photos, on a volume
                                     └─ Google sign-in, SMTP, Firebase push, assistant (each optional)
```

The browser talks to the backend directly, on its own address (`NEXT_PUBLIC_API_URL`). The frontend server talks to it only for the home page, menus, sitemap and page titles (`INTERNAL_API_URL`).

## Folders

| Folder | Holds | May use |
| --- | --- | --- |
| `backend/app/routers/` | Web addresses, who may call them, status codes | services, schemas |
| `backend/app/services/` | Every rule of the business. Saves (`commit`) here | models, schemas, core |
| `backend/app/models/` | Tables | nothing above |
| `backend/app/schemas/` | What goes in and out as JSON | models (enums only) |
| `backend/app/core/` | Settings, sign-in checks, errors, rate limits, search helpers | models |
| `backend/app/websocket/` | Live connections | services |
| `frontend/app/` | Pages. Most run in the browser and load their own data | everything below |
| `frontend/components/` | Parts, by topic. `ui/` holds the basic controls | lib, context, messages |
| `frontend/lib/api/` | One function per API call, all through `client.ts` | types |
| `frontend/context/` | Signed-in person, language, menus | lib |
| `frontend/messages/` | Every text, English and Bangla | |

`npm run check` stops an import that goes the wrong way.

## One request

A tap on "Save" → `components/listings/SaveButton.tsx` → `lib/api/dashboard.ts` → `apiFetch` in `lib/api/client.ts` (sends cookies, refreshes an expired session once, turns errors into `ApiError` with a code) → `routers/dashboard.py` → `services/dashboard_service.py` → Postgres. The answer is typed by hand in `frontend/types/api.ts`; `npm run check` compares its lists with the backend's.

## Sessions

- An access token for 15 minutes and a refresh token for 180 days that starts over with every use, both in cookies that scripts cannot read. The phone app sends the access token as `Authorization: Bearer`. The cookie is looked at first.
- Refreshing replaces the refresh token. An old one still works while nobody has used its successor (the answer got lost), or within 60 seconds (two tabs). Otherwise it ends that one login, on that device only. There is exactly one shared refresh in `lib/api/client.ts`, used by the chat as well. Never add a second one.
- The second step of staff is a claim in the access token (`second`), and `refresh_tokens.second_until` renews it for a week. `get_current_staff` and `get_current_admin` ask for it. Every new door for staff has to use one of these two.
- Who may call what: `get_current_user`, `get_optional_user`, `get_seller` (JU details complete), `get_current_staff` (moderator or admin), `get_current_admin`, all in `backend/app/core/dependencies.py`.

## Who may touch a listing or shop

- Daily work on a shop: the owner and accepted team members, through `has_shop_access` and `get_shop_with_access`. Deleting the shop and managing the team: the owner only, through `get_owned_shop`.
- The server decides and says so: `can_manage` on every listing. The frontend never works it out by itself.
- A conversation about a shop listing is stored with the shop's owner as the seller. The whole team can read it, answer it and is notified.

| Staff action | Moderator | Admin |
| --- | --- | --- |
| Numbers, listings (remove, mark as top), shops (remove), posts (all) | yes | yes |
| Reports | read | decide |
| Reviews (take out, give back), giving back listings and shops, the past of a reported person | yes | yes |
| People, roles, limits, closing accounts, audit log, metrics, health, featured items | no | yes |
| Categories, landing page, menus, site info, announcement, assistant | no | yes |

## Live messages

One connection per open tab: `/ws`, `frontend/lib/ws/client.ts`. It answers pings, reconnects by itself, and refreshes the session once when the server closes with 4401. The server opens the line before it closes it like that, because a browser hears the code only on an open line, and its first word is a ping. After a gap the page is told `back` and asks for what it missed. A message is saved first, then sent to every server process through the Redis channel `ws:broadcast`, and each process hands it to the connections it holds. While Redis is away a process serves its own connections, tries again every second, and passes on what the others missed when Redis is back. Such events can come out of order, so a client sorts messages by `created_at`, as `mergeMessages` does.

## Photos

Checked by their first bytes, not their name, and stored under `/media/{avatars,listings,shops,posts,chat,site}`. The browser asks the frontend, which fetches from the backend and makes a smaller copy. That inner address is fixed when the image is built: `MEDIA_API_URL` in `frontend/Dockerfile`.

## Good to know

- `frontend/proxy.ts` is the middleware of this Next.js version. It only sends signed-in people away from login and sign-up.
- The language is a cookie read on the server, so every page is rendered per request.
- Deleting is hiding: check `is_active` and `deleted_at` in every new query.
- `/shop-invites` has an address of its own, because `/shops/{slug}` would swallow it.
- Reordering endpoints want the complete list of ids, not the ones that moved.
- Settings that admins change live in `site_settings`. A missing key means the default in the code.
