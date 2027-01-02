# Failure log

Each failure points at a harness layer. Fix the layer, not only the symptom.

Layers: instructions, tools, environment, state, feedback.

| Date | What failed | Layer | Fix |
| --- | --- | --- | --- |
| 2027-01-02 | The disk was full in the middle of `npm run e2e`: the build cache of the development site had grown to 10 GB | Environment | `docker compose rm -sfv frontend`, then `npm run up`: only the container and its cache go, the database stays |
| 2027-01-02 | `npm run api` called a field that the app no longer has to send a loss, although old apps still work | Feedback | `scripts/api.mjs` lets a field that is only ever sent become optional with the same type; everything else is still refused |
| 2027-01-02 | Somebody signed up with a university address, got no further, came back with Google, and could not sell: "an account with this student ID already exists" was their own first try. 14 such accounts held a student ID | Feedback | `backend/tests/test_student_id.py` plays the way back. Every test before it used accounts that were confirmed |
| 2027-01-02 | Since September every page of a listing that the website built counted as a view, by somebody at the address of its container: 1,580 of 2,420 views. Nobody saw it, because the tests asked the API and never the website | Feedback | `npm run e2e -- F70` opens a listing in a browser and wants one person more, not two. `test_visits.py` asks as `node` |
| 2027-01-01 | On a phone, "Most viewed listings" of the Overview was 240 px wider than the screen, and both checks said "no sideways scroll". They compared with `innerWidth`, which grows with a page that is too wide, because a phone zooms out | Feedback | `ui.mjs` and `e2e.mjs` compare with `clientWidth`. Red for the Overview before its repair, and all 42 pages are green after it |
| 2027-01-01 | The admin lists searched only the newest 100 rows. Nobody saw it until the live site had 117 items, because every sample has fewer | Feedback | `backend/tests/test_admin_lists.py` asks for one row at a time, and `npm run e2e -- F54` adds 100 items first |
| 2027-01-01 | An open tab got no live messages any more once its 15 minute token was over and the line broke. The server refused it with a code that no browser ever sees, and the tab called every 15 seconds for ever. Nobody noticed: the path for it was written, but never tried in a browser | Feedback | `npm run e2e -- F53` plays a deploy with a token that ran out, and a message written while the line was down |
| 2027-01-01 | People were logged out after minutes: the chat renewed the login by itself, next to the shared renewal, and the server took the second use of a token for theft | Instructions | The rule against a second renewal had an exception for the chat file; it is gone. The server forgives a lost answer and a second tab, and `npm run e2e -- F52` plays both |
| 2026-12-30 | CI was red on three pushes while everything passed here: a test took the first of two notifications with the same time | Feedback | The test looks at what is there, not at the order. A whole backend test is one transaction, so all its rows have one `created_at`. After a push, read CI too |
| 2026-12-30 | Chat stood still for everybody on the live site: a push to a phone without the app deleted its address in a second event loop, and the pooled connection went back with its locks | Feedback | The deletion runs on the loop of the server (F47, `tests/test_push_cleanup.py`), and `check-rules` refuses a second loop in the app |
| 2026-12-30 | F41 was red once in a full run and green alone: after "Change" the test pressed Schedule before the form had heard how many people it reaches | Feedback | The test waits for that number, as its first half always did |
| 2026-12-28 | On phones the "Ask" button and small messages were half hidden behind the menu at the bottom: `--bar` was set once outside of a layer, and that always wins | Feedback | Both values are in the base layer; the F36 step of `npm run e2e` measures the button against the menu |
| 2026-12-28 | The post journey failed right before going live: it pressed "Add items" while the button was still disabled, 1 time in 14 | Feedback | It waits until the button can be pressed. Found by repeating that moment and writing down the state at the press, after a first guess was wrong |
| 2026-12-28 | People who were online got the "you were offline" email: 7 of 12, because each process knew only its own connections | Feedback | Shared in Redis; `npm run e2e` sends 12 messages to one connection and reads the mail log |
| 2026-12-28 | A decision was saved although its message could not be: the audit log said "warned", the person knew nothing | Feedback | Record first, then `notify()`, which commits both; `test_without_the_message_nothing_is_decided` |
| 2026-12-28 | The bookmark journey failed once in four runs: it read "saved" from before the removal and stopped waiting | Feedback | It waits for each change on the server, and also tries fast presses |
| 2026-12-28 | Every journey passed alone, but the full run failed: together they log in more than ten times in five minutes | Feedback | `forgetLogins` in `scripts/lib/site.mjs` empties the counter of the throwaway check database; the limit itself is untouched |
| 2026-12-28 | `npm run check` ran out of time: after hours of edits the development site held 18 GB of memory | Environment | Restart it: `docker compose restart frontend`. The gate then takes 11 s |
| 2026-12-28 | The new home and browse pages carried sellers' phone numbers in their HTML (never live) | Feedback | `serverGet` drops them, and `npm run e2e` looks for them in every public page |
| 2026-12-28 | Pictures of whole pages showed small headings and cut-off photos that no visitor sees | Tools | `picture()` in `scripts/lib/browser.mjs` makes the window as tall as the page instead of capturing beyond it |
| 2026-12-28 | `npm run check` crashed after a file was deleted: git still lists it until the commit | Feedback | `scripts/check-rules.mjs` skips files that are gone |
| 2026-12-27 | An expected failure hid a mistake in the test itself: the helper crashed, and the mark accepted any crash | Feedback | Marks for known bugs name the exact error they wait for (`raises=`) |
| 2026-12-27 | The first version of the page check rejected the approved design: it could not see colours painted by `::before` | Feedback | The check ran against all 68 boards until it accepted them, then against today's pages |
| 2026-12-27 | A broken-off browser check left Chrome running for half an hour | Environment | `scripts/lib/browser.mjs` talks to Chrome through a pipe, so it quits with the script |
| 2026-12-27 | The design check said "email exists" when the login limit was reached, because it took every refusal for "unknown person" | Feedback | `scripts/lib/site.mjs` forgives only the 401 it expects |
| 2026-12-27 | Redis stopped for a moment during a sabotage test, and live chat never came back | Feedback | Repaired: `backend/tests/test_live_delivery.py`, and `npm run e2e` stops Redis under an open chat |
| 2026-12-27 | Production images started without photos: the picture address is fixed when the image is built | Environment | Repaired: the image is built with the internal address, and the check site has no detour any more |
| 2026-12-27 | README said a red CI run stops a deploy. It does not | Instructions | README corrected; a hook stops an unverified push to `main` |
| 2026-12-27 | `frontend/.env.local.example` was named in README but never reached git, because `.env*` was ignored | Environment | The file exists and has an exception in `frontend/.gitignore`; `npm run setup` uses it |
| 2026-12-27 | The test suite took 40 s, most of it hashing passwords | Feedback | Tests hash cheaply (`scripts/lib/pytest_cheap_hash.py`) and run in four parts: 14 s |
| 2026-10-19 | A team member could not manage a listing a teammate had made: the page checked who had made it instead of asking the server | Instructions | `can_manage` from the server decides, a rule in `docs/Rules.md` |
| 2026-09-18 | Sending email hung forever on port 465 | Environment | `backend/app/services/email_service.py` picks the right kind of connection for the port |
| 2026-08-12 | One visitor used up the login limit of everybody: the server saw only the proxy's address | Environment | `TRUST_PROXY_HEADERS` is on in `docker-compose.prod.yml` |
| 2026-08-08 | Messages did not arrive live: four processes, each knowing only its own connections | Feedback | Redis carries them; `npm run e2e` sends one on the production images |
| 2026-08-07 | The footer was invisible until JavaScript ran, because its animation started at opacity 0 | Feedback | `npm run ui` counts parts that are invisible in the server's HTML |
| 2026-08-06 | Old rows with a removed enum value broke the notification bell for good | Instructions | Removing an enum value needs a migration that also cleans the rows (`docs/Rules.md`) |
| 2026-08-06 | Tests sent real emails through the real mail account | Environment | `backend/tests/conftest.py` empties `SMTP_HOST` |
| 2026-08-06 | Tests passed here and failed in CI, because a cookie depends on `ENV` | Environment | `backend/tests/conftest.py` pins `ENV` |
| 2026-08-02 | `shadcn init` overwrote `frontend/lib/utils.ts` | Tools | A hook stops `shadcn init` and `--overwrite` |
