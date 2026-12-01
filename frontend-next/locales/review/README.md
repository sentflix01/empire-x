# Translation review sheets

`am-2026-11-22.csv` holds draft Amharic for the 233 strings that were still
English in `am.json` (landing page, sign-in, onboarding, reviews, rooms,
distance filter). The drafts were machine-written and **must be checked by a
native speaker** before they ship.

`am-2026-11-25.csv` holds draft Amharic for the 89 strings of the business
type picker on Create/Edit Business and Showroom Studio's template groups
(`businessType.*`: wording, the 49 subcategory names and the 6 website
layouts). Business type names (e.g. "Dental Clinic") stay English for now.
Same review steps; apply it with the same command and this file's name.

`am-2026-11-26.csv` holds draft Amharic for the 5 navigation labels added by
the navigation redesign (Social, Business, Feed, Settings, More).

How to review (any spreadsheet app; keep the file as UTF-8 CSV):

1. Read `english` and `amharic_draft`.
2. Set `status` to `approved` if the draft is right, or write the correct
   text in `amharic_final` and set `status` to `edited`. Leave other rows
   empty: they stay in English.
3. Keep every `{{placeholder}}` exactly as in the English.
4. From `frontend-next/`:
   `node scripts/apply-locale-review.mjs locales/review/am-2026-11-22.csv am`

The script refuses rows whose placeholders differ from the English and keys
that no longer exist. `--all-drafts` applies every draft, for a preview build
only.

`am-2026-11-27.csv` holds draft Amharic for the 24 strings of the language
picker (`languagePicker.*`). Language and country names come from CLDR and
need no review.

`am-2026-11-28.csv` holds draft Amharic for 63 strings: the app frame (top
bar, sidebar, phone bottom bar and menus, right-hand panel: `shell.*`), and
texts that had no translation key yet (`reviews.*`, `landing.contact`,
`landing.switchTo*`, `bookmarks.untitled`, `wallet.withdrawSuccess`,
`cart.itemCount_one`). Brand names (Nodbusiness, Nodbusiness Pro) stay as
they are.

`test/i18n/usedKeys.test.ts` fails when code uses a translation key that is
not in `en.json`, so a raw key never reaches the screen.

`am-2026-11-29.csv` holds draft Amharic for 228 strings of the feed: post and
comment menus, the post card, report and edit dialogs, reactions (including
the reaction names read to screen readers), photo viewer, business spotlight
(tab names such as Products, Menu, Services), the business feed and the Home
page messages.

`am-2026-11-29-profile.csv` holds draft Amharic for 283 strings of the
profile area: the profile page, personal and business tabs, the quick profile
peek, Edit Profile (personal and business forms, business types, ticker
types), identity verification, profile partnerships, and the website panels
on the business profile. Business type and team size are saved in English;
only their labels are translated.

`am-2026-11-30-messages.csv` holds draft Amharic for 108 strings of
messaging: the inbox and its tabs, the chat header, composer, message list
and bubbles, message actions, search, new message / group / channel dialogs,
forward, pinned messages, quick replies, and the read ticks (Sent, Delivered,
Seen).

`am-2026-12-01-checkout.csv` holds draft Amharic for 178 strings of checkout
and orders: the Buy window (payment accounts, contact form, next steps), the
buyer's private order page and its statuses, the Orders page (statuses, seller
actions, delivery tracking, returns) and the seller's price answer to a
request. Words between `<b>` and `</b>` (or `<a>` and `</a>`) are shown bold
(or as a link): keep the tags around the matching Amharic words.

`am-2026-12-01-marketplace.csv` holds draft Amharic for 140 strings of the
marketplace and products: the Marketplace page and its payment banners, the
product page (wishlist, price alerts, stock), the product form (list and edit,
what a seller must set up before buyers can order), the barcode scanner and
"Scan many".

`am-2026-12-01-businesses.csv` holds draft Amharic for 71 strings of business
setup: the Businesses directory, Create / Edit Business (logo, cover, contact
details, map pin, what is public, pickup address, theme colour), payment
accounts, and who can view a business (public / private).

`am-2026-12-01-billing.csv` holds draft Amharic for 128 strings of the
subscription and billing pages: plans, usage, cancelling, the Chapa checkout
panel (months, amount, upgrade notes), billing history, the test-mode helper,
the page shown after paying, and the receipt. Words between `<b>` and `</b>`
are shown bold: keep the tags around the matching Amharic words.

`am-2026-12-01-account.csv` holds draft Amharic for 87 strings: Account
Settings (change password, push notifications), two-factor sign-in (setup,
recovery codes, turning it off), the Wallet (top-up banners, withdrawals) and
the Notifications page. Words between `<b>` and `</b>` are shown in a
different style: keep the tags around the matching Amharic words.

`am-2026-12-01-search-friends.csv` holds draft Amharic for 23 strings: the
Search page's sort options, voice search and price filter, and the Friends
page (sections, empty states, errors, mutual count).

`am-2026-12-01-chat-room.csv` holds draft Amharic for 107 strings of the open
chat screen (menu, request banner, mute / report / block / delete dialogs,
photo limits, toasts) and group and channel info (members, admins, adding
people, leaving, deleting). Words between `<b>` and `</b>` are shown bold:
keep the tags around the matching Amharic words.
