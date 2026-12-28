# Non-functional requirements

Read when: speed, safety, scale.

| ID | Target | How it is checked |
| --- | --- | --- |
| NFR-1 | On slow 4G and a cheap phone the largest text or picture shows within 2.5 s | `npm run e2e`: the home, browse and listing pages |
| NFR-2 | Accounts are safe: hashed passwords, cookies that scripts cannot read, sessions that can be ended, limits on guessing | `backend/tests/test_auth.py`, `backend/tests/test_guards.py`. Limits for messages, uploads and the size of a request: `backend/tests/test_limits.py` |
| NFR-3 | Each person sees and changes only what is theirs | `backend/tests/test_guards.py`, `backend/tests/test_shop_chat.py`, `npm run e2e` ("doors stay shut") |
| NFR-4 | Live messages arrive whichever of the four server processes holds the connection | `npm run e2e`, `backend/tests/test_live_delivery.py`. They survive a Redis restart: same two checks |
| NFR-5 | Usable by everyone: contrast 4.5:1, touch areas of 44 px, text of 13 px or more, reduced motion | `npm run ui`. Keyboard use: by hand |
| NFR-6 | Every text exists in English and Bangla | The compiler, in `npm run check` |
| NFR-7 | The phone app keeps working: the API only grows | `npm run check` compares the API with `docs/api.txt` |
| NFR-8 | Every privileged action leaves an entry, in the same transaction | `backend/tests/test_audit.py`, `backend/tests/test_reports.py` |
| NFR-9 | Text written by people is never run as code | `npm run check` (raw HTML only in two places), `backend/tests/test_posts.py` |
| NFR-10 | A deploy never serves an old database | `backend/entrypoint.sh` migrates before the server answers. `npm run test` migrates from empty |
| NFR-11 | Data survives an accident | A nightly dump on the server (`DEPLOYMENT.md`). **Not checked:** restoring one, and a copy outside the server |

## Limits

| Action | Limit per IP address |
| --- | --- |
| Sign up | 5 per hour |
| Confirm the code | 20 per 15 minutes |
| Send the code again | 10 per hour |
| Log in | 10 per 5 minutes |
| Sign in with Google | 20 per 5 minutes |
| Forgot password | 5 per hour |
| Reset password | 10 per hour |

They live in Postgres, because four server processes share no memory.

## Personal data

- Email, phone, student ID and registration number are personal. Do not put them anywhere new: not in a page for visitors, a log, a URL, a card or an error.
- Never log passwords, codes, tokens or message text.
