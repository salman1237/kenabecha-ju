# Agent instructions

`CLAUDE.md` is the single source of truth for every coding agent. Read it first.
Agents without Claude Code hooks must follow the same rules by hand:

- Run `npm run check` before saying a change is finished, and `npm run verify` before saying a feature is.
- Never push to `main` or merge into it without a green `npm run verify`: it is live within minutes.
- Never run `rm -rf`, `git push --force`, `git reset --hard`, `docker compose down -v`, `DROP` or `TRUNCATE`.
- Never edit `feature_list.json`, `evidence/` or a committed migration by hand.
- Never read `.env` files or print their values.
