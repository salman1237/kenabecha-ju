# Decisions

Newest first. Record the why; the diff already shows the what. The long history is in `PLAN.md`.

| Date | Decision | Why |
| --- | --- | --- |
| 2027-01-02 | The badge JU Verified means a confirmed JU email from now on. Who had it before keeps it | The owner wants people to come with their JU email. Taking a badge away from people who did all that was asked would be unfair, and can still be done later |
| 2027-01-02 | Batch and department are read from the registration number. Two codes (18, 22) and one institute are asked for | The codes fit all 63 people on the live site whose number could be compared. A guess for the other three would be wrong on somebody's profile |
| 2027-01-02 | The hall stays compulsory for people without a JU email, and the phone number for everybody who sells | The owner decided both. Buyers meet sellers on campus and call them |
| 2027-01-02 | An account that was never confirmed and never used gives its student ID away to the next who types it | Nobody checks the ID anyway, so the first who typed it has no better right, and the confirmed one is a real person |
| 2027-01-02 | Views by our own server are marked `s:` in `listing_views`, not deleted, and `listings.view_count` stays | 1,580 of 2,420 views were the website building its pages. What sellers see is the owner's decision |
| 2027-01-02 | Visits and listing views have the same hash for somebody without a login | Else one person is two in the total. Nothing new is kept, and the privacy page says it |
| 2027-01-02 | The posters for the Facebook page are files of the website, drawn by `marketing/posters/`. The database only knows which ones were posted | They reach the phone without a copy in between, so nothing makes them worse, and they can be drawn again. The price: a new poster needs a deploy. Their names are public, as the posters are |
| 2027-01-02 | Sharing hands over the picture alone, loaded before the press | Some phones hide "Save Image" when words come with it, and a phone only opens its share sheet right after a press |
| 2027-01-02 | Cosmetics was made in the admin panel, not by a migration. Its Bangla names and its drawing are in the code | The panel works at once and writes the record. Names and drawings are the two things it cannot hold |
| 2027-01-01 | The second step guards the admin panel, not the login | The installed phone app does not know such a step, and a login that asks for one would lock admins out of it. What needs guarding is the panel |
| 2027-01-01 | Our own QR code (`core/qr.py`, one size) and TOTP with the standard library | One package less for 90 lines. Compared with the library segno and the examples of RFC 6238 |
| 2027-01-01 | The secret of the second step is locked with a key from `JWT_SECRET_KEY` | A copy of the database opens nothing. The price: a new `JWT_SECRET_KEY` makes phone codes useless. Spare codes still work, and another admin can reset it |
| 2027-01-01 | Reminders are off at first, and only reach who signed up in the last 30 days | Switching them on must not wake up everybody at once |
| 2027-01-01 | Settings are one row in `site_settings`, and their history is the audit log | No migration for the next setting, and nothing that could say something else than the record |
| 2027-01-01 | Visitors are counted by a salted hash and a request from the browser, not by a cookie or an outside tool | The privacy page promises no analytics cookies. A request from the browser leaves out most machines. The price: one person with two devices and no login counts twice |
| 2027-01-01 | What a listing was before staff removed it is in the audit entry, not in a new column | The entry decides anyway whether staff or the owner removed it, and is written with the removal |
| 2027-01-01 | A review that is taken out keeps its row (`hidden_at`) | Deleted, its writer could write the next one. Every question that reads ratings needs `VISIBLE` |
| 2027-01-01 | An account that was closed for some days is opened by a look every minute, with an entry by "KenaBecha" | The record must not say that an admin did it |
| 2027-01-01 | The backend may read the folder of the backups (`:ro`) | The age of the last backup is the one thing that nobody notices until it is needed |
| 2027-01-01 | The Overview asks every 20 seconds instead of getting events over the live line | One small question while an admin looks. Events would need a place in every service that changes something |
| 2027-01-01 | "Last here" is the last renewal of a login, not a new column | It is there already, for the past as well, and right to 15 minutes. A write with every request would cost more than it tells |
| 2027-01-01 | The admin panel counts chats and never shows them, and the privacy page says what admins see | People write there as in private. A reported part can come later, with an audit entry |
| 2027-01-01 | `/favicon.ico` is a rewrite to `favicon-default.ico`, not a file of that name | Browsers ask for it by themselves when a page is left early. A file in `app/` would add a second icon to every page |
| 2027-01-01 | Lists of the admin panel are searched, filtered and put in order by the server (`admin_list_service`), never by the page in the rows it has. The CSV asks for all parts first | With more than 100 items the panel said "nothing matches" about the older ones, and showed one of three admins |
| 2027-01-01 | The server opens a live line also when it refuses it, closes it with 4401, and says `ping` at once on a line it takes | Browsers hide why a handshake was refused. The first word lets a page know that the line holds, so it can ask for what it missed |
| 2027-01-01 | A login lasts 180 days and starts over with every use. A used refresh token still works while its successor is unused, or within 60 seconds. Anything else ends that one login, not all devices | People were logged out by a lost signal, a second tab or the chat. A stolen token that is really behind is still noticed |
| 2026-12-30 | A new shop is announced half an hour after it opened, not at once | Nobody approves shops, so anybody could write to every phone. An admin can cancel it in that time, and the shop has a logo by then. Posts are approved by staff, so they go out at once |
| 2026-12-30 | What the site announces is a row in `broadcasts` (`automatic`), with the id of the shop or post as its key | Same clock, same list, same count of who opened it, and never twice |
| 2026-12-30 | Voice messages are kept as the phone or browser recorded them. Browsers are asked for AAC first | Every phone plays AAC. Turning files into one format would need ffmpeg on the server, which doubles the image |
| 2026-12-30 | A tap starts a recording and a tap sends it. Nobody has to hold a button | Holding is hard on a computer, for a screen reader, and for a long message |
| 2026-12-30 | A shop keeps every link it ever had (`shop_old_slugs`), and no other shop can get one of them. The website sends people on with a redirect that is not permanent | Links are shared in Facebook groups. The first name may come back, and a browser would remember a permanent redirect |
| 2026-12-30 | Only a shop name without English letters is spelled out for its link (`core/bangla.py`), by simple rules without a dictionary | Whoever writes "দ্যুতি-Duti" has chosen the link. The rules sometimes miss a vowel, which only the link shows |
| 2026-12-30 | The way from the website to the phone app: a home page section, a badge in the footer, and a bar on Android phones that stays closed once closed (a cookie, so the server knows and the page never jumps) | The owner chose all three. iPhones see no bar, because there is no app for them |
| 2026-12-30 | The bar falls back on `/app`, which leads to the store, not on the store's own address | Chrome hands a store address only to the Play Store app. Where that does not answer, the button did nothing (tried in Chrome on Android) |
| 2026-12-30 | `frontend/public/.well-known/assetlinks.json` names the phone app and four keys: the three Google Play signs with, and the one of the APK on the release page | Android then opens our links in the app without asking. If one key is missing, links stay in the browser for part of the people |
| 2026-12-29 | Blocking closes the chat in both directions and says nothing about who did it | Google Play wants it for apps with chat. Who blocks should not have to fear an answer elsewhere |
| 2026-12-29 | The terms stand next to the Google button on the login page, too | A first login with Google makes an account, and everybody has to agree before they can post |
| 2026-12-29 | Planned notifications are sent by a loop inside every server process, which looks each 15 seconds. The row is locked, and marked in the same transaction | No queue and no cron on the server. Four processes look, one gets it, and a restart loses nothing |
| 2026-12-29 | Planning is in campus time, also when the computer is set to another zone | "Friday at ten" means the students' Friday |
| 2026-12-29 | Who opened a notification is kept only as a hash of person and message (`broadcast_opens`) | The team needs the number, not the names |
| 2026-12-29 | A phone with the app is known also without a login (`device_tokens.user_id` may be empty, `PUT /notifications/phone`) | The owner wants news to reach everybody who has the app. Such a phone gets only what goes to everybody. A login that ran out is refused there, so nobody becomes a visitor by accident |
| 2026-12-29 | What an admin writes is one row in `broadcasts`, plus one notification per person. Sending to phones happens after the answer, in the same process, without a retry | A few thousand phones take seconds, and there is no queue on the server. If a deploy cuts it off the history says "Stopped halfway"; sending again by itself could reach people twice |
| 2026-12-29 | At most 3 messages a day to a group, their own Android channel, and a switch per phone | One push too many and people switch all of them off, chats too |
| 2026-12-29 | Phones load the picture of a push through the resizer of the site (`/_next/image`, 828 wide) | Uploads may have 5 MB, Android takes no picture above 1 MB |
| 2026-12-28 | The oldest phone app that works is a setting in Admin (`site_info.app_min_version`), not a value in the code | It has to be changed at the moment a new app is in the store, without a deploy. In `GET /navigation`, because the app asks for that at every start anyway |
| 2026-12-28 | Deleting an account empties its row (`users.deleted_at`) instead of removing it. Chats and ratings stay, with "Deleted account" for a name | Every chat and rating hangs on that row and belongs to somebody else as well. The API says `is_deleted`, so both apps can write it in Bangla |
| 2026-12-28 | Who only uses Google sets a password by email before deleting | One way to prove who it is, for the website and the phone app, and it can be tested without Google's keys |
| 2026-12-28 | 15 of the 28 live items had a category their seller had typed. Migration `9a52a02604f5` puts them into real ones by their id, and staff can do it in Admin from now on | "Jewellery" looked empty although 11 pieces were for sale. By id, because the typed words do not say earrings or rings |
| 2026-12-28 | The hero is a moving rope (design A of "KenaBecha hero ideas"). "Top" items come first, then the newest, at most two of each shop | The owner found the hero old-fashioned on a phone: only words on the first screen. Most viewed, the rule before, would show the same things for ever now that nothing expires |
| 2026-12-28 | Listings no longer expire, and the 28 expired ones came back (migration `a0e94a4081af`) | The owner's choice: the site had become empty. Accepted price: items that are long sold can stay online until somebody takes them down |
| 2026-12-28 | Limits per account: 40 messages a minute, 80 photos in 10 minutes, 500 a day. A request has at most 6 MB (`max_body_size`) | Per account, because a hall can share one internet address. Far above what a person does |
| 2026-12-28 | Every refusal has a code. Several refusals may share one (`listing_status_changed`, `list_changed`) when the person can do the same about them | Bangla readers get Bangla, without a text for every line of code. `detail` keeps its English words for the phone app |
| 2026-12-28 | Who is online is kept in Redis, renewed by the heartbeat. While Redis is away only the own process counts | Better an email too many than none |
| 2026-12-28 | The image is built with `MEDIA_API_URL=http://backend:8000` for photos | `next build` fixes that address. `INTERNAL_API_URL` would also change what pages ask for during the build |
| 2026-12-28 | While Redis is away each server process delivers to its own connections and holds the event for the others, then sends it on when Redis is back. At most 1,000 events, never "typing" | Works for the phone app too, which nobody here can change. Closing all connections would have needed every app to reload by itself |
| 2026-12-28 | A decision on a report leaves one audit entry: that of the removal or the ban with the report as its detail, else "Decided a report" | Two lines for one click would make the log harder to read |
| 2026-12-28 | A warning is a notification of its own kind (`warning`) and an email. It says what and why, not who reported it, and never shows the note of the team | People must know what to change, and a reporter must be safe |
| 2026-12-28 | Admin has a frame of its own, without the header of the site, and every text in both languages | It is a tool, and part of the team reads Bangla |
| 2026-12-28 | The banner and the assistant are set on `/admin/site`, no longer on the overview | The overview answers one question: is something waiting? |
| 2026-12-28 | Names of home page sections live in `messages/`, the registry only holds their fields and limits | Every text exists in both languages |
| 2026-12-28 | An admin picks one of nine drawings for a category; the database still stores an emoji | The phone app shows the emoji |
| 2026-12-28 | A shop post is turned into React elements (`postText`), so `dompurify` is gone | No raw HTML from people reaches the page |
| 2026-12-28 | A shop is opened and edited on pages of its own | The form is long, and a page can be reloaded and linked |
| 2026-12-28 | A person can leave a shop team (`/collaborators/me`) | Until now only the owner could end it |
| 2026-12-28 | In a shop chat every message of the team is on "our" side | The buyer talks to the shop, not to one person |
| 2026-12-28 | A person's profile page is not for search engines, and is edited in Settings only | A student did not ask to be found by name; one place to edit |
| 2026-12-28 | Selling is four steps on a phone and one page on a desktop, with the buttons in place of the bottom menu | Few fields at a time, and the next button is always in reach |
| 2026-12-28 | Sign-up has three steps and asks for the password once, with a button to show it | Fewer fields; the typing mistake is visible instead of repeated |
| 2026-12-28 | After login only addresses of this site are followed (`safeNext`) | People land where they expect to |
| 2026-12-28 | The home page is built on the server, each section loads its own data (`lib/api/server.ts`) | The content is there before JavaScript, and a hidden section costs no request |
| 2026-12-28 | Pages built on the server never contain phone numbers (`lib/api/server.ts`) | Their HTML is open to every robot; the site shows a number only after login |
| 2026-12-28 | The filters of the browse page live in the address | A search can be shared, reloaded and gone back to |
| 2026-12-28 | The first message to a seller is written on the item page | One step less than opening a chat first |
| 2026-12-28 | `GET /shops` also returns `preview_images` | A shop card shows what the shop sells; one query for all shops |
| 2026-12-28 | Categories keep their emoji in the database, the site draws its own pictures (`CategoryIcon`) | The phone app shows the emoji |
| 2026-12-28 | On phones "Account" opens a menu instead of a page | Language, dark mode, shops and posts had no other place on a phone |
| 2026-12-28 | Animations are CSS only | They run before and without JavaScript, and the page loads one library less |
| 2026-12-28 | The font files are ours, cut by `scripts/fonts.py`, not loaded with `next/font` | Google's Bangla file weighs 448 KB, and the Taka sign alone makes every page load it. An English page now loads 57 KB |
| 2026-12-27 | Redesign: one font family (Anek Bangla), pink acts, green means trust, yellow is only for prices. Approved on 2026-12-28 | Latin and Bangla look like one voice, and a colour always means the same |
| 2026-12-27 | `docs/api.txt` lists the whole API, and every check compares it | A deploy cannot update the phone app on somebody's phone |
| 2026-12-27 | `.claude/settings.json` only forbids and asks. It allows nothing in advance | What may run without a question is each person's own choice |
| 2026-12-27 | Known bugs are tests that are expected to fail, each waiting for its feature | The suite stays green, nobody forgets the bug, and the feature starts with a red test |
| 2026-12-27 | Old lint findings were frozen, not fixed (25 in 21 files). None is left since the redesign | Repairing them touched most pages, and the redesign replaced those pages anyway |
| 2026-12-27 | Checks run in their own containers, ports and in-memory database | A check can never read or damage development data |
| 2026-12-27 | Commands are npm scripts without packages | `make` is not installed on the owner's machine; Node is needed anyway |
| 2026-10-19 | Listings and buyer messages of a shop belong to its whole team | A buyer should not wait for the one person who made the listing |
| 2026-09-28 | Options with own prices, only for shops; no size and colour grid | Shops sell the same thing in sizes and packs; a grid was more than anyone asked for |
| 2026-09-22 | An invited team member sells for the shop without JU details | They work for an owner who is verified already |
| 2026-09-05 | The phone app sends a token; the web keeps its cookies | A phone app has no cookie jar, and the web did not have to change |
| 2026-08-22 | Editing a published post sends it back to the moderators | Otherwise an approved post could turn into anything |
| 2026-08-12 | GitHub Actions only reports; Dokploy deploys every push to `main` | Two deploy paths ran at once and hid each other's failures |
| 2026-08-12 | The assistant calls the real search and shows only what it returned | It can never invent an item |
| 2026-08-08 | Redis carries live messages between the server processes | Each process knows only its own connections |
| 2026-08-07 | Sellers set sold, out of stock and paused by hand; `quantity` is gone | Without orders nothing could count the stock down |
| 2026-08-06 | Landing page sections: the kinds are code, their order and text are data | The team changes the page without a deploy, and no page builder is needed |
| 2026-08-06 | The audit log stores the person's email and role, not only a link | Otherwise a deleted account would erase its own history |
| 2026-08-06 | Migrations run when the backend starts, before it answers | A deploy cannot forget them |
| 2026-08-05 | Rate limits live in Postgres | Four processes with own counters would allow four times as much |
| 2026-08-05 | Tests use a real Postgres | SQLite accepts things Postgres refuses |
| 2026-08-02 | No cart, orders or payments | Students meet on campus; the app brings them together through chat, call and WhatsApp |
| 2026-08-02 | Google is enough to buy; selling needs JU details | Buying stays easy, and every seller is a known student |
| 2026-08-02 | shadcn/ui on Base UI, not Radix | Parts are combined with `render`, never `asChild` |
