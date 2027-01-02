# Functional requirements

Read when: building a feature. Each row is something a person can do. `feature_list.json` names the requirement of every feature, and the command that proves it.

| ID | Requirement |
| --- | --- |
| FR-1 | Sign up with a JU email and a phone number, or with another email and JU details, confirm with a code by email, log in, stay logged in, reset a forgotten password, delete the account |
| FR-2 | Sign in with Google: a JU email gives the JU Verified badge at once, any other is enough to buy and chat. What is missing is given before selling |
| FR-3 | A public profile with name, photo, bio, active listings and reviews |
| FR-4 | Sell an item: photos, a price or negotiable or free, condition, category, tags, pickup or delivery or both |
| FR-5 | Keep a listing current: edit, pause, sold, out of stock, relist. A buyer can ask to be told when it is back |
| FR-6 | Shop products with options, each with its own price and unit |
| FR-7 | Find things: search, category, price, condition, tags, sort order, suggestions, related items |
| FR-8 | Save listings for later |
| FR-9 | Open a shop with logo, cover and a page of its own. Others follow it |
| FR-10 | Run a shop as a team: invite by email, everyone manages its listings and answers its buyers |
| FR-11 | Shop posts with formatted text, photos and linked products, public after a moderator approves them |
| FR-12 | Chat about a listing, live: text, photos, typing, read marks, unread counts |
| FR-13 | Notifications in the app, by email when offline, by push in the phone app. News from the team also reaches phones without a login |
| FR-14 | Rate a seller or shop after a real deal |
| FR-15 | Report a listing, shop or person. An admin dismisses, removes, warns or bans |
| FR-16 | A shopping assistant that answers in chat and shows only real items and shops |
| FR-17 | Moderate listings, shops and posts, one by one or many at once |
| FR-18 | Manage people and roles, with an audit log that nobody can edit |
| FR-19 | Change the landing page, categories, menus, announcement and site info without a deploy |
| FR-20 | Numbers for the team: growth, activity, what people look at |
| FR-21 | Everything in English and Bangla, in light and dark |
| FR-22 | Everything works on a phone and on a desktop, by touch and by keyboard |
| FR-23 | The phone app uses the same API, with tokens instead of cookies |
| FR-24 | Listings, shops and posts are found by search engines and look right when shared |
| FR-25 | Every page follows the redesign in `docs/Design.md` |
| FR-26 | Posters with captions for the Facebook page, ready to post from a phone, one for each day |

## Acceptance details

- **FR-17, categories:** a seller may type a category that is not in the list. Nobody finds such an item by category, so Admin, Listings shows it as "No category", and staff put it into one, alone or many at once.
- **FR-1:** password 8 to 128 characters. The code has 6 digits, lasts 10 minutes, allows 5 tries, and can be sent again after 60 s. A reset link works once, for 60 minutes, and ends every session.
- **FR-1, staying logged in:** until the person logs out, or has not been here for 180 days. A lost signal, a second tab, a deploy or the chat never logs anybody out. A new password, a ban and a logout do, at once.
- **FR-1, deleting:** needs the password, at most 5 tries in 15 minutes. Personal data, photos, items, shops and posts go at once. The emptied row stays, so chats and ratings of others keep working and show "Deleted account"; nobody can write to it. What the person put up for somebody else's shop passes to that shop's owner. The last admin cannot leave. The same email and student ID can sign up again.
- **FR-1, one student one account:** a student ID and a registration number belong to one account. One whose email was never confirmed, and that nobody ever used, lets go of them as soon as somebody else gives them. Whoever confirms that email later gives the details again. Google under the same address confirms an account as well, and removes a password that was typed before.
- **FR-1, FR-2, JU Verified:** a confirmed email (by Google or by the code) that is `@juniv.edu` and begins with the 11 digits of a registration number gives the badge. Number, session, batch and department are read from it. A JU email without the number gives no badge.
- **FR-1, FR-2, what is asked:** everybody who sells gives a phone number. With a JU email that is all, plus the department where the number does not tell it. Others also give registration number, department and hall. The session is only asked when the number does not tell it, and nobody is asked for a student ID. The phone app from before may still send it.
- **FR-2:** opening a shop and personal listings need these details. Selling for a shop as an invited team member does not.
- **FR-4:** at most 8 photos (JPEG, PNG or WebP, 5 MB each) and 10 tags. A personal item needs a condition, a shop product never has one. Pickup needs an address.
- **FR-5:** a listing stays online until its owner takes it down. Nothing expires. `POST /listings/{id}/renew` and `expires_at` are only there for the phone app. When an item is back, everyone who asked is told.
- **FR-6:** at most 20 options, only for shops. The listing shows the lowest price. No stock counts.
- **FR-7:** a search word matches anywhere in a title or tag. Sold, paused and removed items never appear, nor items of deactivated people. Featured items come first. Several tags mean any of them.
- **FR-9, link:** it comes from the name, a Bangla name in English letters. After a new name the links from before still open the shop, on the website and in the app.
- **FR-10:** an invitation goes to one exact email address of an existing person. Only the owner invites, removes people and deletes the shop.
- **FR-11:** at most 6 photos and 20 linked products of that shop. Editing a published or rejected post sends it back to the moderators. Followers are told when it is published.
- **FR-12:** a conversation belongs to one listing and one buyer. For a shop the whole team reads, answers and is notified. Messages have at most 4,000 characters.
- **FR-12, answering:** a message can answer another one of the same chat. The quote shows who said it and its words, and leads there. Pulled to the right by a finger, or by the button beside it.
- **FR-12, voice:** at most 3 minutes, as AAC, Opus in WebM or in Ogg. A phone app from before shows "🎤 Voice message" instead of a player.
- **FR-12, blocking:** a person can block another in a chat or on a profile. Then neither can write to the other, about any item, and typing is not shown. What was said stays readable. The other side is not told, and only reads that writing is not possible. For a shop, a block by anybody on its team counts. Settings lists who is blocked and takes it back. Items stay visible to both. The Play Store demands blocking for apps with chat.
- **FR-14:** possible once per listing, when it is sold or out of stock and the person wrote to the seller about it.
- **FR-15:** reasons are spam, scam or fraud, inappropriate, counterfeit, harassment, other. Moderators see reports, admins decide.
- **FR-16:** off until an admin switches it on. It never names an item or shop that a real search did not return.
- **FR-17:** many at once means at most 100. Each one is handled on its own, and the answer says which ones failed.
- **FR-17, FR-18, lists:** in the admin panel the search, the filters, the order and the file (CSV) cover everything. The page shows 100 rows at a time. Each word of a search has to be somewhere in the row: title, seller and shop for a listing; name, email and student ID for a person.
- **FR-18, one person:** Admin, Users leads to a page for each person, for admins only: JU details and what is missing, online or last here (right to about 15 minutes, from the login), what they sell, reports about and by them, reviews, and what the team did. Chats are counted, and what was said is never shown.
- **FR-20, Overview:** it asks the server again every 20 seconds while somebody looks: who is online, today next to yesterday at the same time (days begin at midnight in Bangladesh), the newest things, and what needs a look. Each of those numbers opens the list that holds exactly these. A chat waits when a buyer had the last word a day ago or longer and the item is still on sale.
- **FR-20, the way to the first sale:** signed up, email confirmed, JU details, something on sale, a message from a buyer, something sold. Everybody stands at the last step they took, so who sold without a message counts for the steps before. Each step opens the list of who stopped there. Filters of the admin lists are in the address, so the way back finds them again.
- **FR-20, visitors:** everybody on the website counts once for each day, without a cookie: a salted hash of the account, or of IP address and browser. The team and machines do not count. Next to it, how many opened a listing, which is counted for longer and includes the phone app. The app itself is not counted yet.
- **FR-20, all visitors:** above that stands how many people came since the first day, in the last 30 and 7 days, and today: on the website, opened a listing (also in the app) or signed up. Whoever did all three is one person. The team does not count when it is logged in. Before 2 January 2027 only the last two are known. The website itself and crawlers open no listing: a view counts when a browser or the phone app asks.
- **FR-17, removing:** staff say why (a reason, and words for the owner, who reads both). What staff removed can be given back as it was, in the lists. What the owner deleted stays deleted.
- **FR-14, FR-17, reviews:** staff take a review out with a reason. It then counts nowhere, its writer is told and cannot write another one about the same item, and staff can give it back.
- **FR-15, FR-18, for some days:** an admin limits somebody for 1 to 365 days: they log in and read, and take things off sale, but do not sell, post, review or write. Or closes the account until a day, or until an admin opens it. Both say why, and both end by themselves. Logging in tells how many days are left.
- **FR-15, cases:** open reports about the same thing are one case with one decision and one entry in the record. Beside it stands what is known about the person: other reports, how many the team agreed with, and what the team did before. Moderators see that without who did it.
- **FR-20, health:** Admin, Health shows the database, Redis, broken requests, the disk, the nightly backup and planned notifications. The server looks every minute. After two bad looks every admin gets a message in the bell, on the phone and by email, and one when it works again. If the server or the database is gone, nobody is left to send it.
- **FR-19, settings:** Admin, Settings changes numbers and switches without a deploy: photos of a listing, days of featuring, when a buyer waited too long, what the site announces and when, reminders, watched words. Each has a range. The page lists who changed what, and takes the last change back.
- **FR-17, marks:** the site marks listings on sale with a watched word, that are there twice, or have no category or no photo. It only marks them. Staff say that one is fine, and it is not marked again until somebody changes it. Buyers and sellers do not see marks.
- **FR-19, groups:** a notification can also go to sellers, to who never put anything on sale, to who has not given their JU details, and to who was not here for 30 days.
- **FR-19, reminders:** off until an admin switches them on. Who has not given their JU details hears it once, some days after signing up. A seller who lets a buyer wait hears it once for each chat. In the bell and on the phone, in the language of the phone, by day only, without an email.
- **FR-18, second step:** staff can switch on a code from their phone (any authenticator app) before the admin panel opens. Each device is asked once a week. Logging in and the phone app do not change. Eight spare codes, each for one time. It is switched off with a code, or reset by another admin. Ten tries in 15 minutes.
- **FR-18:** nobody changes their own role. The last active admin cannot be removed. Losing a role or being deactivated ends every session.
- **FR-19:** a new landing page section starts hidden. A category with items or children asks where they should move before it is deleted.
- **FR-19, notifications:** in Admin, Notifications, an admin writes in both languages to everybody, to shop owners or to one person. A picture, and a shop or an item that opens on a touch, are optional. It goes into the bell and to phones, also to phones where nobody is logged in (only what is for everybody). At most 3 a day to a group. The same message sent twice arrives once. Nobody gets an email. A phone can switch these off and keep chats.
- **FR-19, planned notifications:** it goes out now, or at a time within the next 60 days, in Bangladesh time. While it waits it can be changed or cancelled. When its time comes it is not sent if the item or shop is gone, the person or the writer is no longer there, or the server was away for more than an hour. The page says why. The three a day count in any 24 hours, waiting ones included.
- **FR-19, by itself:** everybody gets a notification about a new shop, half an hour after it opened, and about a new post when staff approve it. Not at night: only from 9:00 to 22:00 in Bangladesh time. Each shop and post once. The owner does not get it, and followers of the shop only get the one they always got. Admins see it in the same list and can cancel it while it waits. It does not count as one of the three a day.
- **FR-19, opened:** the page shows how many opened each one, from the phone or the bell. A person counts once, and so does a phone without a login. Nobody can see who it was.
- **FR-23, old apps:** in Admin, Navigation, "Phone app", an admin names the oldest version that still works. An older app shows only the way to the new one. Empty means that every version works. It asks first, because it locks people out. The app reads it from `site_info` in `GET /navigation`.
- **FR-23, links:** on Android, a link to an item, shop, post, profile, chat, notification or dashboard page opens in the phone app when it is installed. The home page and the admin pages stay in the browser. Android reads `/.well-known/assetlinks.json` for it, without a redirect.
- **FR-23, finding the app:** the home page has a section for it (Admin, Landing page moves, words or hides it), with a code to scan on wide screens. The footer has a badge. On Android a bar offers to open the page in the app, or the store where the app is missing. Not on login pages, forms, the inbox, the dashboard or admin pages. `/app` is the short address of the store page.
- **FR-26:** Admin, Facebook posts shows one poster for today: the next of the daily ones, or one for a certain day from that day on for three days. The picture is the file itself, 2160 x 2700, also when it is shared, saved, or held with a finger. What an admin ticks off is ticked off for all admins, is in the audit log, and can be taken back. The site posts nothing by itself. Posters and captions come from `marketing/posters/` (`node marketing/posters/draw.mjs`), captions are in Bangla only.
- **FR-21:** `frontend/messages/en.ts` and `frontend/messages/bn.ts` have the same keys, enforced by the compiler.

## Not part of the product

No cart, orders, payments, delivery tracking or stock counts. The deal happens in person. See `DECISIONS.md`.
