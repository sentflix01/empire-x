# Page guide audit, 29 Dec 2026

> Last reviewed: 2026-12-30

The owner asked for a page by page check that the **Page guide** works and points exactly at what its words describe.
No app code was changed. Everything ran on the local stack
(`note/2026-11-05-international-audit/scripts/local-stack.sh`) with made-up data; the database was restored afterwards.

## What was run

- 66 page visits (11 signed out, 55 signed in as an owner who is also an admin), each at 375 and 1280 px wide. The
  guide was started on each page and stepped to the end, recording what was highlighted and what was skipped.
- All 223 guide texts were compared with what the pages show, and each missing step was looked up in the code.

Not covered: Amharic texts, Safari, a screen reader, the production site.

## Result

| | Number of guide texts |
|---|---|
| Seen on a page at least once | 115 of 223 |
| Never shown because the marker is not on the page (92), or is there but can never be used (3) | 95 |
| Not shown in this run, but the marker exists and depends on the page's state (verification code, completed order, badge…) | 13 |

Phone and computer give the same result: 171 of 345 steps skipped. On 15 page visits every step is skipped. On 29
the last step is one with nothing highlighted.

## Findings

Paths are under `frontend-next/`. All were reproduced on the local stack.

| # | Severity | Finding | Standard |
|---|---|---|---|
| PG-1 | High | **95 steps point at nothing.** `components/PageGuide.tsx` looks for markers (`data-page-guide`) that the pages do not have. No step works on: Nearby, website view, Showroom Studio (create, samples, templates), Plan and billing, Scorecard, Analytics, Admin, Dev Ops, Forgot password, How-to guides, Community guidelines, Choose account, Track. Most steps are lost on: product page, add/edit product, cart, Products, create/edit business, Settings, Privacy, Coupons, Referral, Showrooms. | ISO 9241-110 self-descriptiveness; Nielsen 10 |
| PG-2 | High | **The screen goes dark with no card.** Each missing step waits 2 s. When the first steps are missing nothing is shown meanwhile: 10 s on Plan and billing, up to about 16 s in Studio (8 steps). Then only the last card ("Subscription done") appears. | Nielsen 1 |
| PG-3 | Medium | **Missing steps in the middle flash past.** The words of the missing step show over the previous highlight for 2 s, then change by themselves (Settings: steps 2 to 7, 12 s). **Back** cannot get past them: it lands on a missing step, which moves forward again. | WCAG 2.2 SC 2.2.1; Nielsen 3 |
| PG-4 | High | **The words say the opposite of the page.** Wallet "Add funds: top up with Stripe or Chapa" points at "The wallet no longer accepts top-ups". "Wallet tour done" says to pay with the balance at checkout; the platform holds no money. | Nielsen 2; ISO 9241-110 conformity with expectations |
| PG-5 | Medium | **The words describe something else than the highlight.** Register "Confirm your password" points at the show-password eye (there is no confirm field). Onboarding "Personal or Business?" points at the name box. Wallet "Filter by date, type, or status" points at History / Withdraw. Friends "Switch tabs" points at a title. Another person's profile says "Your profile". Edit business and Edit product use the create words and end with "Business created" and "Your product is live" before anything is saved. Landing "What's included: six merchant tools, 27+ templates" points at the who-is-it-for cards. Scan says it finds a product in the Marketplace; the page adds to your own stock. The search guide's "No results yet" shows before anything is typed. | Nielsen 2 |
| PG-6 | Medium | **The highlight covers the whole page and the card hides its top.** "Product name", "Business name", "Your referral code", "Account settings", "Privacy", "Explore" and "Product details" mark the page container (up to 7,214 px tall) instead of the field. | ISO 9241-110 self-descriptiveness |
| PG-7 | Medium | **Markers that exist but never work.** Marketplace products: the marker is only on the loading placeholder (`views/Marketplace.tsx:222`). Search results: it is passed to `CollapsibleSection` (`views/Search.tsx:410`), which drops it. | ISO/IEC 25010 functional correctness |
| PG-8 | Medium | **Hidden words describe features that are not on the page**, so adding the marker alone is not enough: Scorecard streak and badges (the page is a production readiness scorecard), Explore categories, following a hashtag, saving a product as draft, request price, selecting several products, language and theme in Settings, top posts and followers in Analytics. | Nielsen 2 |
| PG-9 | Low | **Simple pages get a guide that says nothing.** Website texts, Rooms, Classes, Tours, Deliveries, Businesses and Account standing show "This is the main area for this page. Use its visible controls to continue." On pages without the app header (Forgot password, How-to guides, Community guidelines, Choose account, Track) even that points at nothing. | Nielsen 10 |
| PG-10 | Low | On phones, landing "Create an account" points at a button that is hidden there, and "Feed tour complete" says "Explore the sidebar", which phones do not have. | Nielsen 2 |
| PG-11 | Low | No test compares the guide's steps with the pages, so markers disappeared or were never added without anything failing. `docs/product/PAGE_GUIDED_TOURS.md` says descriptions are attached only to controls that are on the page. | ISO/IEC 25010 testability |

## Works well

My business, Messages, a chat, Notifications and the Feed: every step was shown and points at the right place (the Feed's last
words aside, PG-10). Most of Orders, Edit Profile, own Profile and Sign in are right too.

## Order of work

1. **Done, 29 Dec 2026 (owner: "Fix guide basics first"):** only steps whose control is on the page are shown and
   counted, no waiting on a dark screen, Back works (PG-2, PG-3); the false words that people could see are corrected
   (PG-4, PG-5, PG-10); the Marketplace and Search markers work (PG-7). The same 66 page visits were walked again at both sizes:
   no step points at nothing.
2. **Done, 30 Dec 2026 (owner: "Do page by page"):** every step points at one field, button or heading (PG-1, PG-6);
   each text was checked against the page's code and names its real button (PG-8); Plan and billing, Showrooms,
   Website texts, Rooms, Classes, Tours, Deliveries, Businesses, Account standing, Track, Forgot and Reset password,
   Choose account, the rules pages and the payment result pages have guides of their own (PG-9);
   `frontend-next/test/PageGuide.markers.test.ts` fails when a step has no marker (PG-11).

## Second check for missed pages (30 Dec 2026), fixed

All 73 `page.tsx` routes were compared with the guide list, and pages were walked as a visitor, as a new person with
nothing yet, and as a seller.

| ID | Severity | Finding | Standard |
|---|---|---|---|
| PG-16 | Medium | **Nine pages had no guide of their own:** order link, appeal, Service Agreement, one rule, group members, payment return, plan receipt, offline, and a profile seen signed out. | Nielsen 10 |
| PG-17 | Medium | **A person without a business was told nothing useful** on My business, Rooms, Classes, Tours, Deliveries and Plan and billing; they now get "Start a business" or "Make your business first" on the real button. | Nielsen 10 |
| PG-18 | Low | **Steps about things an empty page does not have:** an empty line on Analytics, "tap any conversation" with none, the whole Friends page. | Nielsen 1 |

The marker test now also fails when a page of the app has no guide of its own. Not covered: Amharic texts, Safari, a
screen reader.

## Third check: other states of the same page (30 Dec 2026), fixed

28 steps had never been shown in any walk, because no sample data triggered them. Data was added for them and 52 page
states were walked on both sizes as a visitor, a buyer, a new person and a seller, then every page once more.

| ID | Severity | Finding | Standard |
|---|---|---|---|
| PG-19 | Medium | **Message screens had no guide:** 404, sign in first, website unavailable or taken down, product, profile, chat, order or receipt not found, could not load, and two-factor needed in Admin. | Nielsen 9 |
| PG-20 | Low | **Orders:** one step ringed the whole list and said to tap the card (only the arrow opens it), and the status colours it named were not the real ones. | Nielsen 2 |
| PG-21 | Low | **Order link:** the button to cancel a booking had no step. | Nielsen 3 |

Never shown in a walk, only checked in code: the Google buttons and email code on Sign in and Register, the camera light,
and the code step of Appeal (they need Google, a real email or a real camera).

## Fourth check: links, tabs, forms, screen sizes and Amharic (30 Dec 2026)

- Every link a visitor, a buyer and a seller can click was followed: no page without a guide.
- 41 more places were walked on phone and computer: tabs inside pages, addresses with extra words, and members-only pages opened by a visitor.
- 90 pages were walked again on a very small phone (320 wide), on a tablet and in Amharic: no step points at something missing.
  On the very small phone the guide's card covers up to half of a few tall parts, such as the profile header.

| ID | Severity | Finding | Standard |
|---|---|---|---|
| PG-24 | Low | **An open form had no steps:** adding a room, class, tour or coupon, changing the password, two-step sign-in, a return request, a delivery update, group details, an appeal, a price alert and the verification request. Fixed with two shared steps, "Fill this in" and "When you are done". | Nielsen 10 |

The appeal form was checked only in code.

## Fifth check: page files, names, pop-ups and dark mode (30 Dec 2026)

- All 73 page files were compared with the walks: 67 were walked, and the other 6 only forward to a page that was.
- Every button name a guide text uses was compared with the app: all shown names are right. 36 older guide texts are not used by any step.
- 90 pages (398 steps on phone, 399 on computer) were walked again after merging main: no step points at something missing.
- Dark mode was looked at on four pages (Home, Orders, Rooms, My business): the ring and the card are clear.
- While a real pop-up is open (Buy, New message, Add people, New Item) the guide button is covered, so pop-ups have no guide.

| ID | Severity | Finding | Standard |
|---|---|---|---|
| PG-25 | Medium | **Starting the guide with the phone's More menu open** put it behind the menu: it ringed menu entries while describing the page. Fixed: the menu closes when the guide starts. | Nielsen 1 |

## Sixth check: every section, keyboard, first visit, sideways phone (30 Dec 2026)

- The headings on 84 page views were compared with the guide's steps, to find sections that no step points at.
- Keyboard only (three pages): Enter opens the guide, Tab stays inside it, the arrow keys move, Escape closes it and focus returns to the button. axe finds no WCAG A or AA problem in the card.
- First visit, with the flag on: it opens by itself on Marketplace, Home and Showrooms, never on Sign in or the 404 page, and stays closed after Skip guide.
- Phone held sideways (740 x 360), five pages: the card and its buttons always fit.

| ID | Severity | Finding | Standard |
|---|---|---|---|
| PG-26 | Medium | **Edit business stopped halfway:** payment accounts, pickup and delivery, online booking, booking hours, staff, gift cards, using a code and deleting the business had no step. Fixed: eight steps. | Nielsen 10 |
| PG-27 | Low | **Product page:** Reviews had no step. Fixed: two steps. | Nielsen 10 |

Left without a step on purpose: the numbered chapters of the Community Guidelines and the reading parts of the landing page.

## Seen on the way (30 Dec 2026), not changed

| ID | Severity | Finding | Standard |
|---|---|---|---|
| PG-12 | Medium | **The heart on a product saves to a wishlist that no page shows.** `views/ProductDetail.tsx` writes to `/api/wishlists`, but no page lists it; Bookmarks reads only bookmarks and price alerts. The guide says only what is true: the heart stays filled. | Nielsen 1 |
| PG-13 | Low | **"Near You" on Businesses is not about distance.** `views/Businesses.tsx` takes the most visited businesses that have a place on the map; the visitor's place is never used. The guide says "With a place on the map". | Nielsen 2 |
| PG-14 | Low | **Hints for a mouse on phones:** Nearby says "Hover pin to preview, Double-click to open profile". **Fixed 30 Dec 2026:** one tap, click or Enter opens the profile on both maps, and the hint says "Tap a pin to open the profile". Pins were also redrawn hundreds of times a second under the mouse, which lost clicks; fixed too. | WCAG 2.2 SC 2.5.1 |
| PG-15 | Low | **Deactivate Account and Google Sheets are buttons that only say "coming soon".** They are left out of the guides. | Nielsen 10 |
| PG-22 | Low | **The owner of a taken-down website sees it as a normal draft with Edit and Delete when it is opened by its number** (`/showrooms/<id>`); only the address with its name (`/showroom/<slug>`) shows "Your website was taken down". Saving is still refused by the server. Seen with a hand-made local record. **Fixed 30 Dec 2026**, with four more places that said "no website yet" or opened the editor. | Nielsen 1 |
| PG-23 | Low | **The guides for Sign in, Register, Onboarding and the password pages cannot be opened by anyone,** because the button is hidden there on purpose. | Nielsen 10 |

The Page guide button is hidden on the sign-in, register and other account pages on purpose (`data-auth-page` in
`app/globals.css`), so nothing covers the form.

