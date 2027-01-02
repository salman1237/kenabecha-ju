# Progress

Read at the start of a session, update at the end. Write only what you verified.

## Current state (2027-01-01)

- The redesign is finished: F21 to F33 are passing. All 40 pages are green in `npm run ui` (phone, desktop, dark, Bangla, on production images).
- The old look is gone: old colour names, unused parts, `motion`, `dompurify`, `tw-animate-css`, 81 unused texts, all frozen lint findings.
- F14 (login) and F19 (slow browse and item pages) were solved on the way.
- F13 is repaired: Remove, Warn and Ban of a report do what they say, tell the person and leave one entry. One new migration (`warning notifications`).
- F12 is repaired: live chat comes back by itself after a Redis restart, sending never fails meanwhile, and what was sent arrives late but live.
- All known repairs are done: F15 (shop owner and a teammate's listing), F16 (every refusal has a code), F17 (kinds of notifications), F18 (photos over the internal network), F20 (limits), F34 (no email to people who are online). No feature is open.
- F35: listings no longer expire, and the 28 expired ones came back with migration `a0e94a4081af`.
- F36: the home page starts with a moving rope (design A). Live since 2026-12-28.
- F37: staff put items into the right category in Admin, Listings. Migration `9a52a02604f5` does it for the 15 that had none. Live since 2026-12-28.
- F38: people delete their own account in Settings (`POST /auth/me/delete`). No migration. Needed by the phone app for the Play Store. Live since 2026-12-28.
- F39: an admin can stop old versions of the phone app (Admin, Navigation, "Phone app"). No migration. Live since 2026-12-29, the field is empty: every version works.

- F40: Admin, Notifications. An admin writes in both languages, with a picture and a shop or an item to open, to everybody, to shop owners or to one person. Phones without a login get what goes to everybody. One new migration (`4a9713e770c1`). Live since 2026-12-29. A push with a picture reached the owner's phone from the live server, and a touch opened the shop.

- F41: notifications go out at a chosen time, and can be changed or cancelled until then. F42: the page counts who opened them. One new migration (`a242024cce94`). Live since 2026-12-29. One planned for the owner alone went out 14 seconds after its time, reached the phone, and was counted when it was touched.

- F43: people can block each other (chat, profile, Settings). One new migration (`c50f3dab48fd`). Live since 2026-12-29. The app needs it for A59, and the Play Store for its review.

- F44: Android opens links to the website in the phone app (`/.well-known/assetlinks.json`). No migration. Live since 2026-12-30.

- F45: the website shows the phone app: home page section, footer badge, bar on Android phones, `/app`. One new migration (`e14522b34063`). Live since 2026-12-30. "Open" was tried in Chrome on an emulator, with and without the app.

- F46: new categories: Toys & Games (Soft Toys, Board Games & Puzzles, Collectibles) and Home Decor under Hostel & Living. One new migration (`52c11b7cdee4`), which also moves four items of the live site. Live since 2026-12-30: the four items lie in their new categories.

- F47: a push to a phone without the app no longer blocks the database. That stopped the chat of the live site on 2026-12-30 from 12:10 UTC.

- F48: links of shops. Old ones keep working after a new name, a Bangla name gives a readable one. One new migration (`f81320084215`), which moves স্বরূপ from `/shops/shop` to `/shops/sworup`. Tried on a copy of the live data. Live since 2026-12-30.

- F49, F50: answering a message by pulling it, and voice messages, in the chat of the website. One new migration (`a865d37f8f73`), three new fields in a message (`reply_to`, `audio_url`, `audio_seconds`) and `POST /conversations/{id}/voice`. Live since 2026-12-30 13:09 UTC. Recording was tried with the made-up microphone of Chrome, and with the phone app on an emulator: a browser on a real phone and Safari were not.

- F51: everybody gets a notification about a new shop (after 30 minutes) and an approved post. One new migration (`bb5ded209e17`). Live since 2026-12-30.

- F52: people stay logged in until they log out. The server took a lost answer, a second tab or the chat for theft and ended every login of the person. No migration, no change of the API, the installed phone app profits without an update. Live since 2027-01-01 09:02 UTC.

- F53: an open tab of the website gets its live line back after its login token ran out (every deploy, every lost network after 15 minutes), and shows what was written meanwhile. No migration. The phone app had its own way around it and keeps working. Live since 2027-01-01 15:07 UTC.
- F54: the lists of the admin panel search, filter and sort in everything, and the CSV has every row. New optional parameters and `GET /admin/shops/types`, no migration. Live since 2027-01-01 15:07 UTC.
- F55, F56, F57: step 1 of the richer admin panel. A page for each person (`GET /admin/users/{id}`), the way from signing up to the first sale (`GET /admin/path`), and an Overview that keeps itself up to date (`GET /admin/now`). New filters for people, listings and shops. No migration. The privacy page says what admins can see. Live since 2027-01-01 23:02 UTC.
- F58: visitors of the website, and how many opened a listing, on the Overview. One new migration (`9bd79b81d178`). Live since 2027-01-01 23:02 UTC.
- F59 to F63: step 2 of the richer admin panel. Removing with a reason and giving back, reviews, limits and closing for some days, reports as cases with the past of the person, and the health of the site with alerts. Three new migrations (`a00a37a08d2d`, `a1c876231d63`, `bf38fafaf65c`) and a read-only folder of backups for the backend in `docker-compose.prod.yml`. Live since 2027-01-01 23:02 UTC.
- F64 to F67: step 3 of the richer admin panel. Settings without a deploy, marks that only mark, more groups and reminders for notifications (off at first), and a second step for staff. Three new migrations (`6e4d9d335a86`, `91455259c07d`, `d8ab225d19b7`). Live since 2027-01-01 23:02 UTC.
- F68: Cosmetics has its own drawing, and the categories that staff added (Cosmetics with 11 parts, Hair Accessories, Perfume, Digital Products, Earrings & Earcuffs) have a Bangla name. The categories themselves were made in the admin panel on 2027-01-02, so only the live database has them. No migration. Live since 2027-01-02 02:38 UTC.
- F69: Admin, Facebook posts. 52 posters with captions, one for each day, to share, save and tick off from a phone. Drawn by `marketing/posters/`. No migration. Live since 2027-01-02 03:31 UTC.
- F70: all visitors since the first day, in 30 and 7 days, and today, on the Overview. Views by our own server no longer count: they were 1,580 of 2,420. One new migration (`5e7e02dc24b6`), which marks those rows `s:` and can be taken back. `listings.view_count` still holds them, the owner decides. Live since 2027-01-02 04:09 UTC.
- F71: an account whose email was never confirmed lets go of its student ID when the person comes back another way. 14 held one on the live site. Google under the same address now confirms an account. One new migration (`7bc9f170536b`) for the three who did that before. And a poster about it in Admin, Facebook posts. Live since 2027-01-02 06:32 UTC.
- F72: a JU email (`@juniv.edu`, beginning with the registration number) gives the badge JU Verified as soon as it is confirmed, and number, session, batch and department are read from it. Such people only add a phone number before they sell. Others give registration number, department, hall and phone; the number fills in batch and department. The badge is its own column `ju_verified` now. Migration `a543789ffdac`, tried on a copy of the live data: 80 people could sell before and after, nobody loses the badge, 10 get it. The installed phone app still shows its long form and its own idea of the badge. **Not live yet.**
- Backup from just before steps 1 to 3: `2027-01-02-before-admin-steps`, on the server and on the owner's computer.

## Next steps

1. The redesign is live since 2026-12-28 06:50 UTC (`36999b4` on `main`). Left from `docs/Going_Live.md`: the owner tests by hand, hides the weekly email section and chooses the logo.
2. `DEPLOYMENT.md` still names the old address `kenabechaju.deshlet.com`.

## Blocked on the owner

- The phone app gets a new kind of notification, `warning`. Kinds were added after it before (shop invites), but nobody here can check that an old app shows an unknown one.
- The home page promises a weekly email. The app only stores the addresses: nothing sends it, and there is no way to unsubscribe.
- Open questions about safety are with the owner, not in this public repository.
- `frontend/public/logo.png` and `logo-mark.png` are not used by the new design. They belong to the owner, so they stayed.

## Not verified

- F69 on a real phone: the share sheet with "Save Image" on an iPhone, and what Android offers there.
- Steps 1 to 3 of the admin panel: on a real phone, and the alerts and reminders as a push. On the live site every new page was opened and read, no button was pressed (remove, limit, hide, a changed setting). The QR code of the second step was not scanned by a real phone.
- If every admin loses phone and spare codes at once, only the database helps (`second_on_at` of one of them to null).
- F53 in a browser on a real phone. F54 was tried on the live site with 118 items and 142 people: search, status and role filter, order by price. Not the CSV there.
- A message to everybody from the admin page. On 2026-12-29 the owner got the page's test on their phone, and a push reached that phone after Log out and opened its item.
- The email after deleting an account (no mail server in the checks), and the hint for people who only use Google in a real browser.
- How an installed phone app shows the new refusals: 429 for more than 40 messages a minute or 80 photos in 10 minutes, 413 for a request above 6 MB.
- Google sign-in, real email, push to phones and the assistant's answers: they need keys that the checks do not have.
- The admin pages with the keyboard only, saving the banner by hand, and the CSV download.
- Restoring a database backup. Try it once on another machine.
- Bangla texts of the new design, the Bangla terms and privacy pages and the category names: a native speaker should read them.
