# Design

Read when: touching anything people see.

The design, approved by the owner on 2026-12-28 (private link): <https://claude.ai/artifact/8CWgHSdjW8ZyQW5C5veXZG>.
68 screens: every page, phone and desktop, plus Bangla and dark. Exact values: [design/kit.css](design/kit.css).
An agent signed in as the owner can read the HTML of a screen with the claude-artifacts tools: `read_file`, slug `3a4b70fe-110d-4f9a-a077-a086b9f0d5df`, path `project/<Screen>.dc.html`.

## The idea

A clothesline on a hall balcony. Things for sale hang from pegs, and each has a paper price tag that swings when you touch it. The colours come from the campus lakes: deep green water, lily pink, pollen yellow.

One thing is loud on every page: the price tag. Everything else stays quiet.

## Colour has a job

| Role | Light | Dark | Only for |
| --- | --- | --- | --- |
| `flower` | `#C2185B` | `#FF6B9F` | The one main action, and what is selected |
| `leaf` | `#0A6B43` | `#5FD39A` | Trust: JU Verified, online, done |
| `pollen` | `#FFD21F` | `#FFD84A` | Price tags and numbered steps. Never a button |
| `pad` | `#0E2B20` | `#11301F` | Deep ground: footer, my own chat messages, side panels |
| `sky` | `#1B62A5` | `#7DB8F0` | Information, and the focus ring |
| `brick` | `#B93A0E` | `#FF9470` | Danger and errors |
| `bg` / `surface` / `sunk` | `#F2F5F6` / `#FFFFFF` / `#E6ECED` | `#0B1511` / `#14231C` / `#1D3027` | Page, card, inset |
| `ink` / `ink2` | `#0F211A` / `#4B5B55` | `#EDF4F0` / `#A9BBB2` | Text, quieter text |
| `line` / `ctl` | `#D9E1E0` / `#7B8C86` | `#2A3E34` / `#748A7F` | Dividers, edges of controls |

No gradients. A status is always an icon and a word, never a colour alone.

As classes: `bg-page` for `bg`, then `bg-surface`, `text-ink2`, `bg-flower text-on-flower` and so on. All of them are in `frontend/app/globals.css`.

## Type

One family for English and Bangla: **Anek Bangla** (variable: width 75 to 125, weight 100 to 800). The files are our own, in `frontend/public/fonts`, cut by `scripts/fonts.py`: an English reader loads 57 KB.
Styles are classes: `t-display`, `t-h1` to `t-h4`, `t-lead`, `t-num`.

| Style | Weight / width | Size / line height |
| --- | --- | --- |
| Display | 740 / 112% | 38 to 74 / 0.98 |
| Heading 1, 2, 3, 4 | 720 / 110%, 700 / 108%, 680 / 104%, 650 / 100% | 30 to 42, 25 to 31, 21, 18 |
| Lead, body, small | 400 | 18 to 20 / 1.55, 17 / 1.5, 15 / 1.45 |
| Price | 800 / 78% | 16.5 to 42 |

- Nothing under 13 px. Bold (600 or more) only from 17 px; at 15 px use at most 580, or Bangla letters fill up.
- Bangla headings: line height 1.16 to 1.24, width 102 to 104%, no letter spacing.

## Layout

- Content is 1280 px wide (32 px sides, 16 px on phones). Gaps: 8 chips, 12 rows, 16 fields, 24 cards, 36 rows of cards, 92 sections.
- Corners: 8 labels, 14 buttons and fields, 18 photos, 22 panels, round chips. Shadows only under things that float.
- Every control is at least 44 px, normally 50.
- Phones have a bar at the bottom: Home, Browse, Sell, Inbox, Account. Account opens a menu with everything a person can reach, language and dark mode included. The desktop dashboard and admin have a rail on the left that never disappears.
- Icons are Lucide with a stroke of 1.9 (1.6 from 28 px up). Categories have eleven drawings of their own. No emoji.

## Parts

Take them from `frontend/components/ui`, never draw a second one.

| For | Part |
| --- | --- |
| Something happens | `Button`. A link in the same clothes is `ButtonLink`: screen readers and "open in a new tab" need a real link |
| Forms in steps, forms that need a login | `Steps`, `LoginNeeded`, `ProfileNeeded` |
| Fields | `FormField` (several under one name: `FieldGroup`) with `MoneyInput`, `Input`, `Textarea`, `NativeSelect`, `PasswordInput`, `OtpInput`; `Choice` and `PickCard` to tick, `Switch`, `Slider` |
| Choosing | `Chip`, `Segmented`, `Tabs`, `TabLinks` |
| Price | `PriceTag`; for a listing `ListingPrice` |
| Listings, shops, people | `ListingCard`, `ListingRow`, `ShopCard`, `ShopRow`, `UserAvatar`, `Stars`, `CategoryIcon` |
| The line with pegs | `Clothesline`, `Hanging`, `Peg` |
| What a listing is and may become | `ListingStatus`, `useListingMoves` |
| Asking first | `ConfirmButton`, `ConfirmDialog` |
| My pages, admin pages | `AccountShell`, `PageTitle`; `AdminShell`, `useAdminList`, `DataTable`, `OrderRow` with `RowActions`, `DayChart` |
| State | `PageFailed` for a page without its data, `Status`, `EmptyState`, `ErrorState`, `Skeleton` with `shimmer`, `toast` |
| Opening | `Dialog`, `AlertDialog`, `Sheet` (from below on phones), `Popover`, `DropdownMenu` |
| Page | `wrap` for the width, `Panel`, `SectionHeading`, `cards` and `cards-big` for a grid, `cards-slide` for cards that slide on phones, `slide-row` for a row that slides |

## Motion

| Move | Time | Where |
| --- | --- | --- |
| swing | 0.95 s | A price tag when its card is touched, or a price changes |
| settle | 3.4 s | The clothesline of the login and "not found" pages, once |
| along | 6 s for each thing | The rope on the home page moves along, for ever. A button stops it, a finger pulls it |
| sway | 4.4 to 6 s | What hangs on that rope |
| rise | 0.55 s, 50 ms apart | Cards and rows when they arrive |
| grow, slide up, pop in | 0.26 to 0.6 s | Progress, sheets, menus and dialogs |

Curves: `--snap` (0.2, 0.9, 0.25, 1) and `--glide` (0.22, 1, 0.36, 1). Everything is readable before it moves, and still under reduced motion.

## Words

Short, concrete, polite. Buttons say what happens ("Send code"), the message afterwards uses the same word ("Code sent"). An error says what to do next. An empty page offers the first step.

## Which screen belongs to which page

| Page | Screens |
| --- | --- |
| Colours, controls, movement | Colour, Components, Motion |
| `/` | Main, HomePhone, HomeBangla, HomeBanglaPhone, HomeDark |
| `/listings` | Browse, BrowsePhone, FiltersPhone, BrowseBangla |
| `/listings/[id]` | Listing, ListingPhone, ListingOptions, ListingBangla, ListingDark |
| `/listings/new`, `/listings/[id]/edit` | Sell, SellPhone, EditListing |
| `/shops`, `/shops/[slug]` | Shops, Shop, ShopPhone |
| `/shops/dashboard` and below, `/shops/invites` | MyShops, EditShop, ShopPosts, Invites |
| `/posts`, `/posts/[slug]`, `/profile/[id]` | Posts, Post, Profile |
| `/inbox`, `/inbox/[conversationId]` | Inbox, InboxPhone, ChatPhone, InboxDark |
| Bell and assistant (on every page) | Notifications, NotificationsPhone, Assistant, AssistantPhone |
| `/dashboard` and below | Dashboard, DashboardPhone, DashboardDark, MyListings, MyListingsPhone, Saved, Settings |
| `/login`, `/signup` and the rest of signing in | Login, LoginPhone, Signup, SignupPhone, Verify, Forgot, Reset, CompleteProfile |
| `/admin` and below | AdminOverview, AdminReports, AdminReportsPhone, AdminListings, AdminPosts, AdminUsers, AdminShops, AdminAudit, AdminLanding, AdminCategories, AdminNavigation, AdminSite |
| Wrong link (`app/not-found.tsx`), errors, empty, loading, legal | NotFound, States, Terms |

Names, numbers and drawings in the screens are samples. Real photos take the place of the drawings.

## How it is checked

- `npm run ui -- <pages>` opens them on a phone and a desktop, light and dark, English and Bangla. It fails on sideways scroll, cut-off text, text under 13 px, touch areas under 44 px, weak contrast, another font, emoji as icons, broken pictures, and parts that are invisible until JavaScript runs. The proposed screens pass the same check.
- It saves pictures in `runs/ui/`. Compare them with the screens: a machine cannot see whether it is beautiful.
- By hand: use the page with the keyboard only, and once with reduced motion switched on.
- An exception is written in the markup with its rule: `data-ui-ok="contrast"` for text on a photo, or `"tap"`.

## What this replaces, so it does not come back

Inter next to Noto Sans Bengali, an emerald gradient on everything, emoji as icons, 9 to 11 px labels, 20 to 36 px controls, controls that only appear when a mouse passes over them, four different page widths.

## The phone app on the website

`PhoneAppSection` on the home page, the badge in `Footer`, and `AppBar` above the header on Android (64 px high, one line and a quieter one, "Open" in `ink`, because the pink button belongs to the page). Our own button and words, not Google's badge picture. The pictures in `frontend/public/phone-app` are real screens of the app, in both languages, cut out of the store pictures. Make them again when the app's home changes.

## The rope on the home page

`frontend/lib/rope.ts` chooses what hangs there, at most ten things with a photo: first everything an admin marked as "Top", then the newest, at most two of each shop or person and those not side by side. Categories fill the free places. On a phone it is the first thing people see, so the subtitle is only on wide screens and the "Ask" button comes after the first screen.
