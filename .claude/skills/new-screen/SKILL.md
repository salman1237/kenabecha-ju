---
name: new-screen
description: Build or restyle a page or a visible part so it matches the approved design. Use for every redesign feature.
---

1. Read `docs/Design.md`. Find the screens of the page in its table and look at them: phone, desktop, dark, Bangla.
2. List what the page does today, every button, state and permission. The redesign may move things, never lose them.
3. Take colours, sizes and moves from the shared tokens. If a value is missing, add it there, never in the page.
4. Build the phone first, then widen. Every text goes to `messages/en.ts` and `messages/bn.ts`.
5. Render the first content on the server where you can: it has to be there before JavaScript starts.
6. Do the empty, loading, error and signed-out states. They are on the screens States and NotFound.
7. `npm run up`, then `npm run ui -- --dev <page>` until it is green. Open the pictures in `runs/ui/` next to the screens and correct what differs.
8. Use the page with the keyboard only. Then finish with the `new-feature` skill, step 5.
