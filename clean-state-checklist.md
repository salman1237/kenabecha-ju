# Clean-exit checklist

`npm run clean-state` checks the starred lines.

- [ ] ★ `npm run check` is green: types, lint, rules, API, state files, guards
- [ ] ★ This exact code passed `npm run verify`: all tests, old ones too, and the journey on the production images
- [ ] ★ `feature_list.json` is valid, at most one feature is active, every passing one has evidence
- [ ] ★ No debug code, no stray files
- [ ] ★ `claude-progress.md` was updated with the code and names the exact next step
- [ ] New choices are in `DECISIONS.md`, failures in `docs/failure-log.md`
- [ ] `./init.sh` still works from a fresh clone (try it when `scripts/`, Docker or packages changed)
- [ ] Work is committed, or the progress file says why not
