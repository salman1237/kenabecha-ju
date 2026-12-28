# Going live with the redesign

Done on 2026-12-28 at 06:50 UTC. Kept for the way back and for the steps after it.

A plan. Nothing in it is done until the owner approves the step. Facts checked on 2026-12-28.

## What we know

- `main` and the live site are both at `7725215`. The new version is the branch `redesign`. Every push to `main` goes live, whatever CI says.
- The database gets one small addition (`d56518fa296d`, a kind of notification). No data changes.
- No new setting is needed in Dokploy.
- **Going back needs preparation.** The old backend does not start on the new database: `Can't locate revision identified by 'd56518fa296d'`. The old version plus that migration and the word `warning` in `models/notification.py` does start: the branch `way-back`. Tried on this computer: its 344 tests, and a switch from the new version back to it on the same data. People stay logged in and can read what the new version wrote.
- The new frontend needs the new backend (`preview_images`), so never put back only the backend. Compose starts the backend first.
- Building the site needs 1.2 GB of memory at most. The server has room for that.
- All 28 items for sale expired by 2026-11-20. The site shows no items today, in either design. The new pages were tried with the live shops and no items: they work.
- The nightly backup covers the database, not the photos.

## Before

1. **Owner:** the two safety steps named in the chat. New values in Dokploy count from the next deploy.
2. **Claude:** the branch `way-back`, the old version that starts on the new database, tested. Done.
3. **Claude:** `redesign` and `way-back` on GitHub, with a pull request, so that CI runs. Nothing goes live.

## The day itself, at a quiet hour

4. **Claude:** make a fresh backup of the database and the photos, on the server and as a copy on the owner's computer.
5. **Owner says go. Claude:** `npm run verify`, then merge into `main`. Dokploy builds and restarts. The site is away for a short moment.
6. **Claude, at once:** `npm run smoke -- https://kenabechaju.com https://api.kenabechaju.com`, health of all containers, version of the database, errors in the log.
7. **Owner, right after:** log in with Google, send a message between two accounts, see that an email arrives, ask the assistant something, and do the same in the phone app.

## Going back

If people cannot log in, see items or send messages, and it is not repaired within 15 minutes: put the content of `way-back` on `main` as a new commit: `git switch main`, `git restore --source way-back --staged --worktree .`, commit, push. The guard in `.claude/hooks` may refuse this push to Claude, because the old version has no `npm run verify`; then the owner runs it. Data stays. The backup is only for damaged data, because restoring it loses everything since.

## After

8. Done in another way: listings no longer expire, and the expired ones are back.
9. **Owner, in Admin:** hide the weekly email section until something sends it, and choose the logo: the uploaded one replaces the new one.
10. **Claude:** correct the old address in `DEPLOYMENT.md`, `.env.prod.example` and `docker-compose.prod.yml`. The last one goes live by itself, so together with the next real change.
