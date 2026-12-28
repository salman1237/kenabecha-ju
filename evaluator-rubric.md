# Evaluator rubric

Used by the `reviewer` agent. Score each line 0 to 2 from evidence only: a command result or `file:line`.

| Dimension | 0 | 1 | 2 |
| --- | --- | --- | --- |
| Correct | Core behaviour wrong | An edge or error path is wrong | Every acceptance detail holds |
| Safe | Someone sees or changes what is not theirs, or the phone app breaks | Fine, but untested | A test would catch it |
| Verified | No test fails without the change | Happy path only | Refusals and boundaries tested, all layers green |
| Scoped | Unrelated changes | Small drift | Only what the feature needs |
| Usable | Breaks on a phone, by keyboard or in Bangla | Works, awkward | Matches `docs/Design.md`, both languages, reduced motion |
| Handed off | State files stale | Next step unclear | Progress, decisions and evidence current |

**accept:** 11 to 12 and no 0 · **revise:** 7 to 10 · **block:** 6 or less, or any 0 in Correct or Safe.

A backend-only feature scores Usable by its error messages: a code for each, in both languages.
