---
name: new-feature
description: Build one item from feature_list.json from start to verified finish. Use for every feature or repair, F12 and the like.
---

1. `npm run feature:start -- <ID>`. It refuses when another feature is active. New work first needs `npm run feature:add`.
2. Read the requirement and its details in `docs/Functional_Requirements.md`. Unclear? Ask before coding.
3. Run the command in `verification` and watch it fail for the right reason. Is there no test yet? Write it first.
4. Build it: model and migration → service → router → `lib/api` → page. Follow `docs/Rules.md`. For a page use the `new-screen` skill.
5. `npm run check` after every change. When you repaired a known bug, remove its `xfail` or `waiting` mark.
6. `npm run feature:verify -- <ID>`. Only this command marks it passing.
7. `grep -rn <ID> docs scripts backend/tests` and correct what still calls it open.
8. Run the `reviewer` agent, repair what it proves, then use the `handoff` skill.
