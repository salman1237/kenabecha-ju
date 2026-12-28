---
name: review-diff
description: Read a diff before it is merged or pushed to main.
---

Read every changed line and answer:

- Do these APIs, imports and options really exist in the installed version?
- Does it change only what the task needs?
- Was a test weakened, skipped or deleted?
- Are errors, empty states, slow networks and expired sessions handled?
- Could someone see or change what is not theirs? Is there a test that says no?
- Does the phone app still work? A `-` line in `docs/api.txt` means no.
- Is every new text there in Bangla too, and does it say something a student would say?
- Does the migration work on a table with rows?
- Can you explain every line? If not, do not merge it.
