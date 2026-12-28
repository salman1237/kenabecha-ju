---
name: handoff
description: End a session so the next one starts in minutes.
---

1. `npm run verify`.
2. Update `claude-progress.md`: current state, exact next step, what is blocked and on whom, what was not verified.
3. Add new choices, with the why, to `DECISIONS.md`; add failures to `docs/failure-log.md`.
4. `npm run clean-state`.
5. Commit when the owner asks. A push to `main` is live within minutes, so ask for that one separately.
