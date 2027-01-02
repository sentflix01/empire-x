# Project Brain Changelog

## 2027-01-02 — Earned rewards in Amharic

- The 29 texts of the earned rewards, and of the window where an admin gives a reason, are approved in `language/amharic.xlsx`. The
  test for the profile covers them. A native speaker should read them.

## 2027-01-02 — Rewards a business earns

- Businesses earn First 10, 50 and 100 customers, and Highly rated, from completed orders and reviews (`migrate154`, `backend/lib/businessRewards.ts`,
  daily job `business-rewards`). They show on the business card and under About. See DECISIONS 2027-01-02 "Rewards a business earns".
- Admins can take a reward away or give it back, and remove a false certificate, on the profile itself. The owner gets the reason.
- The new lines are in the translation workbooks and show in English until their Amharic is approved. The two notifications have Amharic; a native
  speaker should read it.

## 2027-01-02 — The weekly website report email has its symbols back

- Its subject and text showed `?` and `??` where 🩺, —, ·, ✓ and → belong, since the file was once saved in the wrong encoding. The
  original characters are restored (`backend/scripts/showroom-digests.js`), and tests check the subject and the text.
- Owners get it only once the live app can send email (TD-031).

## 2027-01-02 — Plan dates in Addis Ababa time

- The English notifications and emails about a plan name its last day in Addis Ababa, like the Amharic. They used the server's day,
  one day early for a plan that ends between midnight and 3 am. Dates are written "13 January 2027" (`enDay`, `backend/lib/notices.ts`).
- The notification and email about a date request say "for an event" or "for an engagement", not "for a other" or "for a engagement".

## 2027-01-02 — Posts and About, certificates and the readiness checklist in Amharic

- The 64 texts added with these screens, and 16 others on the same screens (the page guides, Skills, Education and so on), are approved in `language/amharic.xlsx`. A test fails when one is missing. A native speaker should read them.
- "Personal", "Business" and "Message" on a profile were fixed in English in the code; they now follow the language.

## 2027-01-02 — No Vercel previews for automated branches

- Branches named `claude/…`, `ccr-…` and `dependabot/…` no longer build a preview, so the live website can be updated within the
  free 100 deployments a day. End a branch name with `-preview` to get one. See DECISIONS 2027-01-02.

## 2027-01-01 — Notifications in Amharic

- Notifications about orders, bookings, payments, messages, posts, follows, plans, moderation and the rest are saved in English and
  Amharic (`backend/lib/notices.ts`, `backend/lib/orderNotices.ts`, migrate153). The list and the pop-up show the language the app
  is in and switch with it.
- The phone message that goes with one follows the account's language (`users.language`).
- The saved English is unchanged: both versions saved the same texts in the database tests. Three phone messages now use the words
  of the list: low stock ("units left"), a return request ("for order") and a payment through Chapa ("was confirmed").
- Older notifications stay in English. What a person typed stays as typed. Telegram messages are still English. A native speaker should
  read the Amharic.

## 2027-01-01 — Certificates, awards and a readiness checklist

- People add certificates and awards under About on their profile (new table `owner_credentials`, `migrate152`). Owners also see what each business
  still misses. See DECISIONS 2027-01-01 "Certificates, awards and a readiness checklist".
- Education and experience on About show the school and company again.
- The new lines are in the translation workbooks; their Amharic followed on 2 January 2027.

## 2027-01-01 — Posts and About on the business profile

- The Business view of a profile has the same two buttons as Personal. Posts lists each business as its Business feed card; About has the person
  and each business apart. See DECISIONS 2027-01-01 "Posts and About on the Business view of a profile".
- A business found in Search opens its own full page, and "See full page" under About opens that page.
- The new lines are in the translation workbooks; their Amharic followed on 2 January 2027.

## 2027-01-01 — Create account, sign in and Marketplace no longer log an error in Amharic

- On most visits after the first, `/register`, `/login`, `/forgot-password`, `/choose-mode`, `/marketplace` and
  `/auth/telegram/callback` failed to hydrate for people who use the app in Amharic: the saved language was on before the page's
  content, which sits inside `<Suspense>`, had hydrated. Nothing looked wrong, but React threw the server's HTML away and built it again.
- `components/PageSuspense.tsx` replaces `<Suspense>` in `app/` and `views/`: what is inside starts in English, like the server's
  HTML, then switches. A test stops a plain `<Suspense>` from coming back there. See DECISIONS 2026-11-25.

## 2027-01-01 — Amharic drafts for the new sections, the design options and the plan page

- 581 first drafts in `language/amharic.xlsx`: the 12 new website sections, backgrounds, layouts, pages, editing on the page,
  website history, the plan and billing page, and the words visitors see. Nothing is live until the owner approves it.
- 54 older drafts corrected: some gave the wrong plan level or an old price because the English had changed since, and some
  called the feed "food" (ምግብ).
- `language:export` now also marks a draft "English changed - please check" when its English changes. Before, only approved rows.
- Five more rows are marked "legal text, needs legal review": the payment plan note, how memberships are paid, and who sees a
  visitor's details.

## 2027-01-01 — Deleting a business: the refund text matches the Refund Policy

- The delete window said time left on a plan is never refunded. The Refund Policy gives a full refund within 14 days of paying or renewing.
  The delete window and the request to close now both say so, in English and Amharic, with a link to the policy. The request had no refund text.
- The policy in the app says how to ask for a plan refund: by email, with the name of the business.
- A lawyer and a native speaker should read both texts.

## 2027-01-01 — "Download my data" leaves out the codes of customers' orders

- A seller's download held the internal codes of their orders. With one of them a seller could have opened a guest buyer's private order
  link within 24 hours. The download and the orders page now leave out the same columns (`backend/lib/clientOrder.ts`).
- The buyer's own orders, and everything else in the file, are unchanged, except that the same codes are left out there too.

## 2027-01-01 — Seller emails in Amharic

- The emails a seller gets about orders, menu orders, bookings, tours, appointments, enrolments, quotes, enquiries, applications and
  reported payments are written in the language their account uses (`backend/lib/sellerEmails.ts`). English wording is unchanged:
  both versions sent the same emails in the database tests.
- The app saves the language a signed-in person chose (`PUT /api/auth/language`, `users.language`, migrate151). Until then: English.
- What the customer picked on the form ("with operator", "2 litres") is in Amharic too; what they typed stays as typed.
- Still English: notifications in the app and on the phone, sign-in codes and other account emails. A native speaker should read the Amharic.

## 2027-01-01 — Order, booking and request emails in Amharic

- Every email to a customer about an order is written in the language they ordered in: orders, menu orders, rooms, rentals, tours,
  appointments and their reminder, classes, memberships, quotes, applications and enquiries, then the price, payment, decline and
  expiry emails (`backend/lib/orderEmails.ts`). English wording is unchanged: both versions sent the same emails in the database tests.
- The app sends its language with every order (`X-App-Language`); `orders.buyer_language` keeps it. Earlier orders get English.
- The words the server adds to an order's title ("3 nights", "Quote:", the date) are in Amharic too; names stay as typed.
- Still English: emails to sellers (their language is not stored), notifications in the app, and the website waiting-list email.
  A native speaker should read the Amharic.

## 2027-01-01 — Phone sign-up with Telegram and WhatsApp (off)

- People can sign up and sign in with a phone number instead of an email. Both ways are behind flags that are off; the owner
  sets them up with `docs/operations/PHONE_SIGN_IN.md`.
- `users.email` can now be empty, only for accounts made with a phone. Code that reads it must allow for that.
- The Amharic texts are drafts in `language/amharic.xlsx`, so these screens stay in English until they are approved.

## 2027-01-01 — Gift card emails in Amharic

- The buyer's four emails (order received, the gift code, payment not received, order expired) are written in the language
  they ordered in, English or Amharic (`backend/lib/giftEmails.ts`). English wording is unchanged.
- The code is sent later, when the business confirms the payment, so the language is kept with the order
  (`orders.buyer_language`, migrate148). Older orders get English. See DECISIONS 2027-01-01.
- Still English: every other order email, and the notifications in the app. A native speaker should read the Amharic.

## 2027-01-01 — Password reset errors in Amharic, with a way forward

- 15 more server answers for resetting and changing a password, signing in and signing up are in the person's language
  (`auth.server`), such as "Reset link has expired" and "Current password is incorrect".
- `/reset-password` offers "Request a new link" under the error when the link is wrong or expired. Before, it was a dead end.

## 2027-01-01 — Patched glob in all three packages

- The npm override for `glob` moves from 14 to 15.0.21 in `backend/`, `frontend-next/` and `.github/tools/vercel-cli/`, for six
  Dependabot alerts (2 advisories, moderate and low). It comes in through Sentry's build plugin, Jest, `exceljs` and the Vercel CLI;
  our own code does not call it.
- Do not use `npm audit fix --force` for this: it would downgrade Sentry and Jest.

## 2027-01-01 — Gift cards and packages in Amharic

- 106 lines approved (owner, 1 Jan 2027): the gift card part of Edit in My business (selling, using a code, sold codes), the
  website section and buying sheet, the gift lines in Orders and on the order page, the Studio section and the tour steps.
- The owner's screen and the order lines were written in the code; they are now in `gifts` (`manage`, `orderLine`), English
  unchanged except "1 visit" (was "1 visits").
- The API's refusals (code not found, expired, "only 600 ETB is left") are shown in the person's language by
  `lib/giftText.ts`; a test checks that the API still sends those exact words. Any other message stays as sent.
- Still English: the emails and notifications the server sends, the one with the gift code included.
- A native speaker should read them.

## 2027-01-01 — The invite-friends page in Amharic

- `/referral` had its English written in the code, so the Amharic corrected on 31 December never showed. Its text is now in
  `referral` (English unchanged), with the invitation that is shared, the server's two refusals and the page tour's steps.
- "Referral" is ግብዣ (invitation) in the menu, on this page and at sign-up. It was ጥሪ, which means a call.
- On phones the page scrolls far enough that the floating buttons no longer cover "Apply".
- `test/referral/referralLanguage.test.tsx` opens the page and fails when English is left. A native speaker should read the texts.

## 2027-01-01 — Deleting a business in Amharic

- 78 lines approved (owner, 1 Jan 2027): the "Delete this business" part of Edit in My business (delete, request to close,
  request status), its tour step and the receipts of deleted businesses.
- The app's usual Amharic "Cancel" (ሰርዝ) also means "delete", so these windows have their own Cancel, ተመለስ ("go back"),
  as in the delete-account window. English is unchanged.
- Messages under a missing field came from the server in English; they are now in the person's language.
- A native speaker and a lawyer should read them: deleting is permanent and the text says plan time is not refunded.

## 2027-01-01 — Messages in Amharic

- The chat list, the chat room, the message menu, block, report and delete, groups and channels, quick replies, the product and order
  cards, and the page tour steps of these screens. The older tour text was wrong and is rewritten.
- Text that was written in the code is now in `en.json` (`messages.*`): last seen, pinned messages, reactions, search results, people
  picker, and order statuses on chat cards. Apart from the order card's status words, the English on screen is the same.
- Days and dates follow the language. What people write, names and saved quick replies are never translated.
- Cancel in the delete, block and leave windows is ተመለስ ("go back"), because the usual word, ሰርዝ, can be read as "delete".
  The quick-reply editor does the same, and leaving a reply or an edit says ተው ("leave it") to screen readers.
- Chat refusals the API sends as English sentences are shown in the person's language (`messages.server`, `lib/serverText.ts`).
- Accessibility: darker small text on tinted bubbles, unread times and "Add people" (WCAG 1.4.3); the order card's link and the
  pinned bar are named by what they show (WCAG 2.5.3).
- A native speaker should read the block, report and delete text before the production launch.

## 2027-01-01 — The last English pieces around the menus in Amharic

- The Page guide button, the notifications page, the "turn on notifications" card's close button, the landing page's light/dark
  button, "Skip to main content" and the "this section failed to load" box. English on screen is unchanged.
- "5 minutes ago" follows the chosen language wherever `fromNow` (`lib/date.ts`) is used, not only in notifications.
- On narrow phones "Mark all read" moves under the heading instead of running off the screen.
- Still English: names (AI Assistant, Nodbusiness Pro) and the notifications' own text, which the server writes.

## 2026-12-31 — Sign in, Create account and the password pages in Amharic

- `/login`, `/register`, the date-of-birth and Terms step, the name screen after signing up, `/forgot-password`, `/reset-password`,
  the "private business" notice and their page tour steps. Older lines were corrected to the polite form and to ፓስወርድ.
- The sign-in API often sends an English sentence without an error `code`. `lib/serverText.ts` shows the listed ones
  (`auth.server` in `en.json`) in the person's language; a test checks that the API still sends those exact words.
- The Google button follows the chosen language. It was always in English.
- The logo on the name screen has `role="img"`, so its label is allowed and read out (WCAG 4.1.2).
- A native speaker and a lawyer should read the consent and age text before the production launch.

## 2026-12-31 — Four small Amharic corrections

- Two appeal refusals from the server (the 180 days are over; the appeal session ended) are now in Amharic.
- The Demo is called ማሳያ everywhere. The landing page tour's Demo step now says what the English says: activity stays separate
  from real accounts.
- The invite-friends page uses the word for friends the rest of the app uses (ጓደኞች) and the polite form.

## 2026-12-31 — Account standing, appeals and the sign-in code step in Amharic

- The text of `/account/standing`, `/appeal` and the two-factor step of `/login` was written in the code. It is now in `appeals`
  and `mfaChallenge` (English unchanged), with 84 lines approved in Amharic, page tour steps included.
- Common server refusals on these pages (wrong code, too many tries, already appealed) are shown in the person's language, by
  their error `code`. Others stay as the server wrote them, and so do the reason and note our team typed.
- The "Community Guidelines" link on both appeal pages is underlined, not only coloured (WCAG 1.4.1).
- A native speaker and a lawyer should read the appeal text before the production launch.

## 2026-12-31 — Menus and side panels in Amharic

- 117 lines approved: the sidebar, phone menu and bottom bar, right-hand panel, guest bar, language picker and "+" quick actions.
  The Demo notice was written in the code; it is now in `shell` (`demo…`), English unchanged.
- Corrected: "Friends" in the menu is ጓደኞች, as on its page; the search box said "tasks" instead of showrooms.
- "AI Assistant" stays in English, as a name.

## 2026-12-31 — Account settings and "My location" in Amharic

- 123 lines approved: `/account` (`account`), two-factor sign-in (`mfa`), "My location" on `/privacy` (`locationSharing`), and
  their menu names and tour steps. "Password" is ፓስወርድ everywhere, as in the rest of the app. English is unchanged.
- The "show password" buttons on `/account` were 16 px; they are now 36 px (WCAG 2.2, 2.5.8).
- Still in English: server error messages, and times such as "5 minutes ago".
- A native speaker should read the two-factor and location text before the production launch.

## 2026-12-31 — Email can be sent through Gmail over HTTPS

- Render's free plan blocks the ports the current email setup uses (TD-031). The backend can now send through the Gmail API
  (`backend/utils/gmail.ts`), with permission to send only. Off until the owner adds three `GMAIL_*` variables:
  [setup](../docs/operations/ENVIRONMENT_VARIABLES.md#gmail-over-https). See DECISIONS 2026-12-31.
- If the first email provider fails, the next one that is set up is tried; `/health` can show `gmail`.

## 2026-12-31 — The AI Assistant explains location sharing

- Its guide now describes "My location" in Privacy & Security as the page works: Private, Friends only or Selected friends only, an area of
  about 1 km, gone after 24 hours. It must never say where a person is (`backend/lib/aiGuidePrompt.ts`).
- For privacy questions it gave `privacy@nodbusiness.app`, which the site does not use. It now gives the address the page shows.

## 2026-12-31 — A true note replaces two switches that did nothing

- On `/privacy`, "Usage Analytics" and "Marketing Emails" saved nothing and reset on reload. A note in English and Amharic
  replaces them (DECISIONS 2026-12-31): no marketing emails, no analytics or advertising cookies.
- The AI Assistant's instructions for that page are corrected: its settings are saved, and two-factor sign-in works.

## 2026-12-31 — My business in Amharic; the business type on the map

- Every text on My business, and the same texts on the menu, profile, product list and quick actions, is in Amharic (`myBusiness`).
  A test fails when one is missing.
- `/api/maps/nearby` and `/api/maps/nearby/product-search` also return `business_type` and `business_main_category`, so the map shows
  "Hair Salon" and not the older category. The map's filter and the "publish as a business" window show the older names in Amharic.

## 2026-12-31 — My business reminds owners to choose their type

- A live business without a type gets a card on My business that opens the type picker (`TypeReminder` in
  `frontend-next/views/MyBusiness.tsx`), in English and Amharic. No server or data change.

## 2026-12-31 — The main Search finds businesses by Amharic type

- `GET /api/search` turns an Amharic search into the English type or category it means (`backend/lib/amharicBusinessSearch.ts`), in
  any app language. The names are generated from `language/amharic.xlsx`; `language:check` fails when they differ.

## 2026-12-31 — Finance documents corrected

- `docs/finance/`: Ethiopian tax section added and the Delaware route marked as undecided; the seller survey lists the plans on sale;
  controls for one founder added and billing rules match the app; old limits and targets corrected (`DECISIONS.md` 2026-12-31).

## 2026-12-31 — Invoices and receipts give the address the team reads

- Order invoices and plan receipts printed `support@nodbusiness.app`. They now print `CONTACT_EMAIL` (`frontend-next/lib/legalIdentity.ts`).

## 2026-12-30 — Several pages on one website

- Design options, step 4 (DECISIONS 2026-12-30): with Pro, Home and up to six named pages, each with its own address and title.
  Below Pro the sections are on one page. The public website is drawn in `app/showroom/[slug]/layout.tsx`. Flag `site_pages`.
- A request for a website item now sends the price the buyer saw (`listed_price`), only to choose between items with the same
  name, such as "Basic" in two price lists. The recorded price is always the website's own. The billing page says when several
  pages or a Premium style is the reason (`cause`).

## 2026-12-30 — Use a website section more than once

- Design options, step 3 (DECISIONS 2026-12-30): with Premium, 23 section types can be used up to five times each, such as
  two photo sections. On Free, visitors see the first of each type. Flag `section_copies`.

## 2026-12-31 — Amharic push notification texts corrected

- Five approved texts said "sprout" for browser, "get up" for get notified and "friends" for likes (`push.subtitle`, `push.failed`
  and three under `profile`). They now use the app's usual words and the polite form. A native speaker should read them.

## 2026-12-31 — Business type names in Amharic

- The 300 business types, 10 main categories and 9 older category names are in `locales/en.json` (`businessType.type`, `.main`,
  `.older`) with approved Amharic. They show translated in the type picker, the website builder's template steps, profiles, the
  feed, Businesses, Search, My business, Analytics and the map (`lib/businessTypeName.ts`).
- The English name is still what is saved and compared. A type an owner typed is shown as written.
- The type picker and the template search also accept Amharic, with letters that sound the same treated as equal (ሰ/ሠ, ጸ/ፀ).
- The profile badge, the map and the Analytics switcher showed the stored key ("shop"); they now show the business type.
- A native speaker should read the names, the medical and technical ones first.

## 2026-12-31 — Business details in Amharic

- The 48 new texts of the business details (Edit on the business profile, the profile card, the legal name at checkout and
  "Owner verified") have approved Amharic. The 197 older
  texts of the same screens (form, business type groups, map, hours, reviews, profile page) were reviewed and approved too
  (owner, 31 Dec 2026); 44 were corrected or newly written, such as "guest feeds", which said "guest foods".
- Still drafts: deleting a business, in My business, because it is permanent and names refunds.
- A native speaker should read them; the license, registration and tax words need the most care.

## 2026-12-31 — Privacy & Security and the delete-account window in Amharic

- The `/privacy` page was written in English in the code. Its text is now in `privacyPage` (`locales/en.json`), English
  unchanged, and it and the delete-account window (`accountDeletion`) have approved Amharic: 126 lines.
- The "Usage Analytics" and "Marketing Emails" switches stay in English (owner). They save nothing: to decide before launch.
- A native speaker should read the delete-account text, and a lawyer should review it before the production launch.

## 2026-12-30 — Push notifications can be turned on again

- Second part of the readiness audit branch (pull request 479): NB-527, NB-528 and NB-529. Saving a browser for push always failed;
  `migrate119` adds the missing column and unique address. Turning push off called a path that did not exist.
- Settings shows push as on only when it is saved for this account. Signing out turns it off on that device, so the next person
  on a shared phone does not see someone else's notifications; the banner offers it again after signing in.
- The server only sends to known browser push services (`backend/lib/pushEndpoint.ts`).
- Push also stops when a different person signs in on the same browser, and on every device after "sign out everywhere" or a
  password change or reset. A device is saved again when the same person signs back in.

## 2026-12-25 — Choose a layout for the cards of a website section

- Design options, step 2 (DECISIONS 2026-12-25): 18 section types can show their cards as a grid or a list on every level,
  and as slides with Premium. Existing websites look the same until their owner chooses. Flag `section_layouts`.

## 2026-12-25 — Choose a background for each website section

- Design options, step 1 (DECISIONS 2026-12-25): white, grey, blue, violet, green, sand and rose on every level, a photo
  with Premium. Existing websites look the same until their owner chooses. Flag `section_backgrounds`.

## 2026-12-30 — Admin powers need two-factor sign-in everywhere; safer emails and carts

- First small part of the readiness audit branch (pull request 479), rebuilt on today's `main`: NB-306, NB-476, NB-505 and NB-574.
- Admins without two-factor sign-in could still change other people's posts, products, businesses, orders and chats, and open
  ID photos. These routes now follow the same rule as the admin pages (`isAdminWithMfa`), and each use is audit-logged. A test
  refuses new bare role checks.
- Every payment account change is logged with a masked number. Drafts and removed products can't be put in a cart, saved or
  watched for price. Member text in the order confirmation and the weekly website report is escaped.
- No database change. The other parts of 479 that are still missing follow in their own pull requests.

## 2026-12-30 — Click the banner's video to stop it, double-click for full screen

- Owner decision (DECISIONS 2026-12-30): the button beside the arrows stops only the slides, a click stops the video, and a
  double click or ▶ with the title shows it full screen.

## 2026-12-30 — Investor documents: break-even, seller value and legal pages corrected

- `docs/finance/investor-model.mjs` now also shows the value of a seller after the cost of free websites, the real marketing
  cost for each new payer, and that no size tested breaks even. The documents say so. The startup law, SAFE example and
  accelerator terms were updated (`DECISIONS.md` 2026-12-30, "One investor model", update).

## 2026-12-30 — The feed banner's pause button is clearer and remembered

- Owner decision (DECISIONS 2026-12-30): the banner slides by default; a button beside the arrows pauses the slides and the
  video, and the device remembers it.

## 2026-12-30 — One investor model, and investor documents rebuilt from it

- Added `docs/finance/investor-model.mjs` and registered it as the source of investor and finance figures. All files in
  `docs/investor/` and `docs/finance/FINANCIAL_MODEL.md` now use it; older figures stay under "History"
  (`DECISIONS.md` 2026-12-30).

## 2026-12-30 — YouTube slides play by themselves in the feed banner

- Owner decision (DECISIONS 2026-12-30): YouTube slides play muted while shown; the pause button stops them. With one in
  the list the banner is taller, with the title and buttons below the video, as YouTube's embed rules require.

## 2026-12-31 — The page guide waits for an open menu

- On a first visit the page guide could open by itself on top of the **+** menu, and the first tap on "Skip guide" only
  closed the menu. It now waits until no menu or dialog is open (`components/PageGuide.tsx`, `PAGE_GUIDED_TOURS.md`).

## 2026-12-30 — Deploy tool: patched tar and minimatch

- The pinned Vercel CLI's overrides in `.github/tools/vercel-cli/package.json` now require `tar` 8.2.1 or later and
  `minimatch` 11.0.31 or later (two moderate advisories). Dependabot cannot raise overrides itself. The CLI version is unchanged.

## 2026-12-30 — Translation tools keep the spaces around a text

- `language:export` and `language:import` removed spaces at the start and end of translations, which joins texts such as
  " (done)" to the word before. A translation now takes the same ones as its English (`matchEdgeSpaces` in
  `frontend-next/scripts/language/shared.mjs`). Three Amharic drafts that lost
  theirs get them back on the next export.

## 2026-12-31 — Patched ws, and a test that failed at the end of a month

- `ws` (live messages) is now 8.23.4 or later in `backend/` and `frontend-next/`: four advisories that let one connection
  slow or crash the server. They blocked the security check on every pull request.
- `qaPass2.db.test.js` expected 31 December plus two months to be 3 March; the app rightly says 28 February.

## 2026-12-30 — New scripts are TypeScript or JavaScript

- Owner decision (DECISIONS 2026-12-30), now a working rule in `AGENTS.md`. The 12 sample photo scripts have JavaScript
  versions in `note/2026-12-11-sample-photos/scripts/`; the Python ones stay, marked superseded.

## 2026-12-30 — Landing page: the floating buttons no longer come out by mistake while scrolling down

- On some phone widths the cursor after the hero's line had a line of its own. When it went, after 3.8 seconds, the page
  got a line shorter and jumped. It now takes no room and is drawn as a shadow (`HeroLine` in `LandingContent.tsx`).
- Safari's engine then moved the page up by that line to keep the reader's place, and the buttons took it for scrolling
  up and covered text. They now allow for it (`useTuckedWhileScrollingDown` in `AiAssistant.tsx`).
- This made the Safari landing check fail now and then on unrelated pull requests. Tests: `AiAssistant.tuck.test.tsx`,
  and "the hero keeps its height when the line's cursor goes" in `landing-hero-fit.spec.ts`.

## 2026-12-30 — Two accessibility fixes: the profile's Back button, small text on blue

- The Back button on a profile is named by the word it shows, in every language. Its hidden name was English, so voice
  control in Amharic did not find it (WCAG 2.5.3). The icon-only one on Edit Profile now has an Amharic name.
- Small text on the blue Privacy and Security header, chat header, Wallet balance and Admin revenue cards is full white:
  5.2:1 or more, from 2.9 to 3.6:1 (WCAG 1.4.3 asks 4.5:1).
- The signed-in accessibility test opened `/privacy-security`, which does not exist. It now opens `/privacy`, and
  `/wallet` too (`frontend-next/e2e/signed-in-a11y.spec.ts`).

## 2026-12-29 — Privacy settings always come from your own profile

- A person with a business profile has several profile rows. "Who can message me", online status, the default comment
  setting, the Privacy screen and the "Latest news" website section read whichever row came first, so a business
  profile with the open defaults could override what the person chose. All now read the personal profile
  (`ownProfileSql` in `backend/lib/personProfile.ts`).
- Tests: `backend/test/db/privacyProfile.db.test.js`, `backend/test/db/siteNews.db.test.js`.

## 2026-12-29 — Follow requests: focus moves only after the list is drawn

- Opening Friends from the follow request notice could sometimes leave the page unscrolled and unfocused, because the
  browser's next frame could come before the list was drawn. The same could happen after Accept or Decline. Both now
  move focus once the new list is on the page. This also fixes a test that failed now and then on main.
- Test: `frontend-next/test/friends/followRequests.test.tsx` ("moves focus only after the list is drawn").

## 2026-12-29 — Payment status checks the reference first; code scanning stays on GitHub's default setup

- The payment status route checks the reference's format before looking it up, otherwise 404. A scan showed this second
  path to the alert fixed on 28 December.
- Owner decision: keep GitHub's default CodeQL setup. It cannot skip test files, so alerts in tests are dismissed as
  "Used in tests" (`note/2026-12-22-code-scanning/README.md`, "Update, 29 December 2026").

## 2026-12-29 — Outbound requests check the address they connect to

- Webhooks and external data sources check the server address at the moment of connecting, so a hostile DNS server can no
  longer switch to a private address after the check. Replies are capped at 2 MB (64 KB for webhooks). Closes TD-030.

## 2026-12-29 — The landing page says "Social feed" everywhere

- Owner decision (DECISIONS 2026-12-25, update of 29 Dec): the two-feeds lead, the "Two feeds" card and the animation's
  description now match the "Social feed" caption, in English and Amharic.

## 2026-12-29 — On phones, the landing page's floating buttons tuck aside while you scroll down

- Page Guide and AI Assistant slide into the side margin on scrolling down and come back on scrolling up, so they no
  longer cover the ends of lines while reading (DECISIONS 2026-12-29). Dragged buttons, computers and other pages are
  unchanged. Tests: `frontend-next/test/AiAssistant.tuck.test.tsx`, `frontend-next/e2e/landing-hero-fit.spec.ts`.

## 2026-12-29 — Email that cannot be sent fails in seconds, and digests say so

- Render's free plan blocks the email ports 25, 465 and 587. Each email waited 2 minutes for a connection, so the daily
  digest job ran up to its 20-minute limit and then reported "sent 0" as done. An email now gives up after 15 seconds.
- The digest job stops after 3 failures in a row, counts what failed, and fails with `digests_not_sent` when nothing
  could be sent. A module that cannot load is an error too.
- Emails still need a provider reached over HTTPS: TECHNICAL_DEBT TD-031 (owner to choose).

## 2026-12-28 — Follow requests, part 2: the screens (QA pass 3, T-22)

- One Follow button with three states, Follow / Requested / Unfollow, on profiles (new there), Friends and the profile
  window from a post. A post's menu asks the same way.
- Friends starts with "Follow requests" when someone is waiting: Accept, Decline, "Show more requests".
- A profile whose posts are for approved followers says so instead of "No posts yet".
- Privacy and Security says the setting covers posts and personal stories, that people who already follow you stay, and
  links to your followers and requests. The new Friends and profile texts are in English and Amharic.
- Tests: `frontend-next/test/friends/followRequests.test.tsx`, `frontend-next/e2e/follow-requests.spec.ts`.

## 2026-12-28 — Follow requests, part 1: the server (QA pass 3, T-22)

- Following someone whose posts are for "My followers" or "Only me" sends a request. Nothing opens until they accept.
- Personal stories follow "Who can see my posts" too; before, any signed-in person could open them. Business stories are
  unchanged.
- Pressing Follow twice at the same moment no longer fails or miscounts followers. A removed or blocked follower stops
  getting your online status at once.
- New table `follow_requests` (migrate145), `backend/lib/follows.ts`; tests in `backend/test/db/followRequests.db.test.js`.
- DECISIONS 2026-12-28 "Follow requests".

## 2026-12-28 — Code scanning: sign-in accepts only our own sites, 20 alerts down to 11

- Every write under `/api/auth` now checks the Origin header. Before, another website could post a sign-in form and
  leave a visitor signed in to the attacker's account (login CSRF); only refresh, logout and Demo were checked.
- Cookies are parsed only for `/api/auth`; the Demo cookie is read by name (`backend/lib/cookies.ts`). This also ends
  GitHub's "Locations for an alert exceeded limits" warning.
- Nine alerts are fixed in code. The other 11 (10 in tests, 1 false positive) are for the owner to dismiss:
  `note/2026-12-22-code-scanning/README.md`, "Update, 28 December 2026".

## 2026-12-28 — QA pass 3 low items: feed, stories, uploads, websites

- Voting in a poll no longer breaks the post card (T-25). Votes at the same moment are all counted, and polls follow
  the post's visibility and blocks (T-16).
- Comments load 100 at a time, with "Load more comments" and "Show more replies" (T-20).
- A story counts one view per person; its replies hide blocked people and stop at the newest 100 (T-17).
- "People you may know" leaves out blocked and "not in search" people, and stays fast for popular accounts (T-10).
- Upload forms limit text fields (T-18). Creating a website no longer shows database errors (T-19).
- DECISIONS 2026-12-28 "QA pass 3 low items: feed, stories, uploads, websites"; tests in
  `backend/test/db/qaPass3LowFeed.db.test.js`.

## 2026-12-28 — QA pass 3 low items: messages

- A message you deleted for yourself no longer shows in search, pins or its reactions (T-11).
- Saved holds only messages from chats you are in (T-12).
- A block stops reactions and pins in a direct chat; you can still take your own reaction back (T-13).
- A request from a website with no linked business waits in Requests unless the receiver follows the sender (T-15).
- The chat list can be filtered by business again (T-20, first half).
- People added to a chat together are always saved in the same order, names beside the right ids (found by the full
  test run; it was already on main).
- The owner confirmed the Saved (T-12) and Requests (T-15) choices on 28 Dec 2026.
- DECISIONS 2026-12-28 "QA pass 3 low items: messages"; tests in `backend/test/db/qaPass3Low.db.test.js`.

## 2026-12-28 — The feed banner's buttons never cover the phone in the clip

- Owner decision (DECISIONS 2026-12-27, update of 28 Dec): on phones the title pill and Get Started keep clear of the
  phone in the banner's clips on every slide, for guests and signed-in people, and titles are no longer cut off.

## 2026-12-27 — Nothing floats over dialogs; the first banner slide's phone is clear of the title

- Owner decision (DECISIONS 2026-12-27, update): the shared dialog, sheet and alert dialog are `aria-modal`, so the
  floating Page guide and AI buttons hide while one is open (they covered the banner player's full-screen button).
  The first banner slide has a new clip with the phone on the right (`migrate144`).

## 2026-12-27 — QA pass 3 owner choices: blocks, followers, pins, two-factor

- Blocked either way, a profile answers "not found" (T-21).
- You can remove a follower from Privacy and Security (T-22). Follow requests come later.
- Only admins pin in groups and channels, and 3 pins per chat is enforced on the server (T-23, T-14).
- Accounts with no password confirm two-factor changes with an emailed code; turn-off tries are capped (T-24).
- DECISIONS 2026-12-27 "QA pass 3 owner choices"; tests in `backend/test/db/qaPass3Choices.db.test.js`.

## 2026-12-27 — QA pass 3 fixes: sign-up codes, who sees a post, people lists

- The sign-up code no longer signs in to verified accounts, and resends are capped (T-1). Sign-in and two-factor
  code tries are counted before the comparison (T-4).
- Hashtag pages, search and trending follow the author's "who sees my posts" and blocks (T-2, T-3, T-9).
- Suggestions never show an email and leave out blocked and "not in search" people (T-7). The unfiltered profile
  list is admin-only (T-8).
- A removed chat member no longer gets the chat back after a reconnect (T-5). Moderated comments cannot be edited
  (T-6).
- Closing the page guide no longer scrolls the page to the footer in Safari (focus goes back without scrolling);
  this was the WebKit landing e2e failure.
- DECISIONS 2026-12-27 "QA pass 3 fixes"; tests in `backend/test/db/qaPass3Fixes.db.test.js`.

## 2026-12-27 — QA pass 3 findings

- QA pass 3 reviewed accounts, messaging and social, and business websites and search. It found 20 issues (3 high)
  and 4 questions for the owner, written up in `note/2026-12-24-qa-pass/README.md`, "Pass 3". Docs only: no code
  was changed; the owner chooses the fixes.

## 2026-12-27 — The feed banner is a video slider the admin manages; a language button for guests

- Owner decision (DECISIONS 2026-12-27): the feed banner slides through videos every 6 s, moved by arrows, dots or
  a swipe, with a title pill and a pause instead of "Join free" and the round buttons. Nine built-in slides (the
  banner clip and the landing page's eight videos, `migrate143`) can be reordered or switched off in the new Admin →
  Banner slides, where admins also add YouTube links and small uploads (`/api/banner-slides`). YouTube loads only
  when a video is played.
- Guests get a language button in the top bar instead of the person icon, and names in post headers are at least
  24 px tall to tap (WCAG 2.5.8).

## 2026-12-26 — Floating help and assistant buttons say the words they show

- Owner decision (DECISIONS 2026-12-26): the Page guide and AI Assistant buttons are named with the words on their
  coins (WCAG 2.5.3), and the assistant button says whether the chat is open. Nothing changes on screen.

## 2026-12-26 — Two React effect warnings fixed

- The live-notification effect in `AppLayout.tsx` and the first-page effect in `views/Home.tsx` read the latest
  translation and loader through `useEffectEvent`, as `views/ShowroomCreate.tsx` does. Lint has two warnings fewer; no
  behaviour change.

## 2026-12-26 — Business picker for stories; stories follow the business's plan

- Owner decision (DECISIONS 2026-12-25 "Stories on profile pictures…", update 2026-12-26): an owner of several
  businesses picks which one a story is for. Stories of a business without a live plan are hidden from everyone
  but its owner, and posting one answers 403 `BUSINESS_NOT_LIVE`.

## 2026-12-25 — Two D-6 choices confirmed

- Owner decision (DECISIONS 2026-12-25, QA pass 2 D-6): the 7-day window after which an unconfirmed cash-on-delivery
  order closes, and buyer-only edits of the buyer's contact details on an order, are confirmed. No code change.

## 2026-12-25 — Stories on profile pictures; a demo button for guests; Showrooms in the bottom bar

- Owner decision (DECISIONS 2026-12-25): the stories row left the feed. A ring on a person's picture (Social feed)
  or a business logo (Business feed) opens their stories, and "+" on your picture adds one, for your business in
  the Business feed (`migrate142`, `?kind=personal|business`, only the owner posts as the business). Guests see
  "Try the demo" instead of Join, and Showrooms instead of Friends in the bottom bar.

## 2026-12-25 — QA pass 2 smaller fixes

- Owner request (DECISIONS 2026-12-25, QA pass 2 D-6): a retried gift redemption is taken once; quotes with a coupon
  code share the coupon check's limit; cash-on-delivery orders check options and the business and expire after 7 days
  (Proposed); only the buyer changes their contact details on an order (Proposed); each Stripe webhook keeps its own
  event record; appeal-code tries are counted before the check. Migration 141.

## 2026-12-25 — Appeal reversals undo only their own decision

- Owner decision (DECISIONS 2026-12-25, QA pass 2 D-5): a reversed appeal lifts only the ban its decision caused
  (`migrate140`, `users.ban_decision_id`) and gives back content a reversed warning or suspension removed. The
  moderation purge keeps files that an evidence hold, a product or a website still uses.

## 2026-12-25 — Admin actions are audited; admin deletions are soft removals

- Owner decision (DECISIONS 2026-12-25, QA pass 2 D-4): verification approve and reject, review hide and show,
  feature flag changes, and admin deletion of someone else's post, comment, message or group now write an audit row.
  Admin deletions through the ordinary delete routes are soft removals kept as evidence.

## 2026-12-25 — Gift terms are saved on the order

- Owner decision (DECISIONS 2026-12-25, QA pass 2 D-3): a gift card or package code is issued with the value, visits
  and validity the buyer saw when ordering, even if the offer is edited before the payment is confirmed
  (`migrate139`).

## 2026-12-25 — Coupon uses are reserved when the order is placed

- Owner decision (DECISIONS 2026-12-25, QA pass 2 D-2): an open order holds one use of its coupon, so a single-use
  code can no longer be spent by many unpaid orders (422 `COUPON_USED_UP`). Cancelled and expired orders give the use
  back.

## 2026-12-25 — Limits on free holds by guests

- Owner decision (DECISIONS 2026-12-25, QA pass 2 D-1): at most 3 open unpaid bookings and 10 places per customer per
  business, and a guest confirms the booking from the emailed link; until then it holds its place for 30 minutes and
  the business is not told. Rooms, rentals, tours, classes and appointments; `migrate138.js`.

## 2026-12-24 — QA pass 2: payments, bookings and moderation

- Three reviews of the older flows that handle money and safety (`note/2026-12-24-qa-pass/README.md`, pass 2):
  13 bugs fixed with 16 tests that fail on the old code. Among them: held evidence could be deleted, an admin could
  dismiss a report on their own post, a hidden review could be replaced, lapsed booking holds could be confirmed, a
  paid gift card could stay without a code, sellers saw the guest's replay key, and the receipt form was unbounded.
- Six items need the owner (D-1 to D-6), led by free capacity holds by guests and coupon reservation.

## 2026-12-24 — QA pass: waiting list limits and memberships

- QA pass on the local stack (`note/2026-12-24-qa-pass/README.md`): four bugs fixed with tests (the daily email limit
  could be reset, a membership could block account deletion, sending after the plan ended, a long phone number).
- Waiting list (owner: "Apply both"): at most 10 of the 30 daily emails and 200 new people a day per website; a join no
  longer tells whether someone is listed (DECISIONS "Waiting list section (Pro)", points 6 to 8).

## 2026-12-24 — The page guide no longer scrolls the page for its first step

- In Safari, opening the guide on the landing page scrolled the page away under the fixed header. A step already in view
  inside a fixed header or bar is no longer scrolled to (`components/PageGuide.tsx`).
- Studio's accessibility tests wait until a panel has finished fading in (`settled()` in `e2e/studio.ts`).

## 2026-12-24 — Admins see how much data deleted accounts still have

- Admin → Deletions shows totals for accounts deleted before the shop eraser, and what the `account-erasure` job still
  has to finish. Read only, no names. `GET /api/admin/deleted-accounts`. The clean-up itself waits for the owner.

## 2026-12-24 — Owner answers on the last Proposed items

- DECISIONS: the owner confirmed the 24-hour payment reminder (a reported payment does not hold an order open), the plan
  level rules of 23 Dec and the AI report limit, no notice or compensation for Premium's API data before launch, and the
  Connected businesses plan as the direction, built only with a pilot company. Nothing in the code changes.

## 2026-12-24 — Nine new website sections

- Free: Text & photo, Good to know, Latest news. Premium: Table or size guide, Downloads, Countdown, Compare, Our journey,
  Payment plan. New public route `GET /api/showrooms/:id/news` and flag `latest_news` (DECISIONS 2026-12-24; the
  owner accepted showing Latest news to everyone).
- Pro: Waiting list. Visitors ask to be told once when something is back or a place is free (`waiting_list_entries`,
  migrate135, flag `waiting_list`, daily job `waiting-list-cleanup`; DECISIONS 2026-12-24).
- Pro: Loyalty card. A stamp for each order the seller confirmed as paid, and a reward the owner gives (`loyalty_cards`,
  migrate136, flag `loyalty_card`; DECISIONS 2026-12-24).
- Pro: Memberships. Customers join a plan of 1 to 12 months and pay the business directly; the time starts when the seller
  confirms the payment, and one reminder comes 3 days before the end (`memberships`, migrate137, flag `memberships`,
  job `membership-reminders`; DECISIONS 2026-12-24). This was the last of the 12 new sections.

## 2026-12-24 — The deletion window tells people what they lose, and offers a copy first

- Delete Account shows what stops it, unused gift cards of customers, what is deleted and kept, and a data download.
  The download now holds the whole shop. `GET /api/auth/me/deletion-summary`.
- Privacy Policy: rows for the shop, bank details and gift cards; the period for removed content corrected.
- `account-erasure` also runs on a timer in the server. Browser test of the whole flow: `e2e/delete-account.spec.ts`.
- Part 4, the last of the plan in DECISIONS 2026-12-23.

## 2026-12-23 — Deleting an account erases its shop and cancels its Stripe plan

- Websites, never-ordered products and uploaded photos are deleted; what past orders point at is emptied. Files are
  queued (`migrate134.js`) and retried by the new `account-erasure` job. Switch: `account_deletion_erase_shop`.
- The plan-expiry job no longer removes the business of a deleted account, which orders and gift cards still need.
- Part 3 of the plan in DECISIONS 2026-12-23.

## 2026-12-23 — My business: one place for owners

- New owner page `/business`: what waits for the owner, whether customers can see the website, the last 7 days and every
  tool. A menu entry ("Start a business" without one) and a card on the own profile lead to it; Analytics shows in
  Settings for owners only. Flag `my_business` (DECISIONS 2026-12-23).
- Phone bottom bar: More, Businesses, Marketplace, My business. Settings sits beside Log out in the More menu, Friends is
  under More → Discover, and the profile has no log-out icon.
- `GET /api/businesses/mine/overview`, `todo` and `business_id` on `GET /api/orders`, `has_business` on `/api/auth/me`.

## 2026-12-22 — Plan for companies that already have a website

- **AI is part of every plan; only Enterprise has no limit.** The monthly AI count is removed (hourly limits stay). Pro has
  20,000 products and services. Admin → Enterprise puts a business on Enterprise until an agreed day (DECISIONS 2026-12-23).
- **New levels: the type of a section decides the plan**, not the number. Every level has one published website; products
  and services count together (50 / 10,000 / 20,000); coupons and feed card choice from
  Premium; rooms, tours, rentals, classes, staff, deposits, partner sales and the report on Pro. Existing websites keep their
  sections. Storage and priority support are no longer named (DECISIONS 2026-12-23, "The type of a section").
- **Plan audit: ten problems fixed**, each with a test. An old checkout no longer buys more than was paid; product and
  website limits cannot be passed by detaching products, unpublishing or sending requests together; card customers can
  move to ETB; a failed card renewal gives no free time; Free owners of two lapsed businesses can edit both; the feed
  hides sections above the plan; charts are locked on the server (DECISIONS 2026-12-23, "Plan audit").
- **Every level gets what its plan says, and the server checks it.** Fixed: website and product limits on Premium, the
  product catalogue on Premium, online booking and full analytics open to Free, plans of owners with several businesses,
  and Pro sections after moving to Premium. Table: `docs/backend/SUBSCRIPTIONS.md` (DECISIONS 2026-12-23).
- "Start from scratch" in Studio now starts with a page that publishes on Free in every category (it had 6 or more sections
  in nine of ten), and the plan page says how to publish free when only the sections need Premium.
- New prices: Premium ETB 700 / USD 9, Pro ETB 1,500 / USD 19, 12 months for the price of 10; sellers who paid earlier keep
  their ETB price until 23 Dec 2027 (DECISIONS 2026-12-23).
- Added the seller price survey (English, Amharic draft) and its answer sheet in `docs/finance/`.
- Added `docs/finance/PRICING_RESEARCH.md` and `docs/finance/pricing-model.mjs`: cost of the paid production app,
  other platforms, the market and proposed prices (DECISIONS 2026-12-23, Proposed). No price changed.
- Free publishes one small website, and small websites move to Free when a plan ends (DECISIONS 2026-12-22, "Free
  publishes one small website").
- The Normal plan is no longer sold: Free, Premium, Pro and Enterprise remain. External API data is
  Enterprise only and coming soon (DECISIONS 2026-12-22, "Normal plan removed").
- Added `docs/product/CONNECTED_BUSINESS_PLAN.md` (planned, not built) and its line in the document register;
  linked from `docs/product/DEVELOPER_PLATFORM_PLAN.md` (DECISIONS 2026-12-22, "Connected businesses").

## 2026-12-23 — A deleted account's business is hidden and its payment details are deleted

- Its business page leaves search, the map, lists, link previews, the sitemap and the AI assistant, and takes no new
  orders, bookings or chats. Bank details, API keys, webhooks, data sources and newsletter sign-ups are deleted.
- Part 2 of the plan in DECISIONS 2026-12-23.

## 2026-12-23 — Account deletion removes only the person's own files

- Uploads record their uploader (`uploaded_files`, `migrate120.js`, `migrate131.js`). Deleting an account no longer
  deletes a photo the person only linked to, or one that someone else still uses.
- Part 1 of the approved plan to erase shops with their account (DECISIONS 2026-12-23).

## 2026-12-23 — Database backup: same URL reading as the app, pinned pg_dump, failure reason

- `backup-database.js` gives `pg_dump` the connection the app itself uses, so a password with `%`, `@` or a space no
  longer breaks backups or ends up in the error text. `pg_dump` is pinned to 17 (`docs/operations/BACKUPS.md`).
- A failed backup job now answers with a fixed `reason` code. The first live run answered `invalid_database_url`.
- An unusable `BACKUP_DATABASE_URL` is ignored with a warning, and the app's own `DATABASE_URL` is used.
- The daily job fails when no permanent copy was stored, for example without a private bucket (DECISIONS 2026-12-23).

## 2026-12-22 — Payment report alerts and correct Business Analytics totals

- Sellers get a push and an email when a buyer reports a payment, one reminder in the last day, and a message when such
  an order closes (`lib/paymentReportAlerts.ts`, `migrate130.js`; DECISIONS 2026-12-22).
- Business Analytics counts all orders on the server, per business and per currency (`GET /api/orders/sales-summary`;
  DECISIONS 2026-12-22).

## 2026-12-22 — Database backup address fixed; open work on GitHub audited

- `backup-database.js` dumps through the Supabase session pooler (IPv4) instead of the direct host, which is IPv6
  only on the free plan (`docs/operations/BACKUPS.md`). The live cause of the daily failure is still to be confirmed.
- Open pull requests, unmerged branches and scheduled runs: `note/2026-12-22-git-audit/README.md`.

## 2026-12-22 — GitHub code scanning alerts checked and fixed

- All 55 open CodeQL alerts were reproduced and checked. 32 are fixed in code (all 4 Critical ones), 23 are false
  positives or test code for the owner to dismiss: `note/2026-12-22-code-scanning/README.md` lists each one.
- API lists sort only by known columns; other `sort` values mean newest first (`docs/backend/API.md`).
- Writes that carry the Demo cookie are refused from other sites, and `es-toolkit` moved to 1.54.0
  (GHSA-mc5p-3gj7-h877, which failed the blocking security audit).

## 2026-12-22 — Website history: the last 10 versions, with Restore and Delete

- An Update of a published website keeps the version it replaces (`showroom_versions`, `migrate129.js`, flag
  `website_history`). Owner-only routes list, open and delete them (DECISIONS 2026-12-22, "Website history").
- Part 2: Studio → More → "Website history" shows them with a preview, Restore (opens in Studio, never live by itself)
  and Delete.

## 2026-12-22 — Vercel no longer deploys main by itself

- `frontend-next/vercel.json` turns off Vercel's Git deployments for `main`. `deploy.yml` stays the only way to
  production (DECISIONS 2026-12-22, "One production deploy per merge").
- Deploy guard: `deploy.yml` stops when a newer version is already live, so re-running an old deploy can no longer
  put old code back (DECISIONS 2026-12-22, "Deploy guard").

## 2026-12-15 — Sample photos from Flickr through Openverse

- Sample photos can also come from Flickr, found through Openverse, under the same licence and credit rules as
  Wikimedia Commons ("author (licence) on Flickr"). The rules are Proposed (DECISIONS 2026-12-15). Pexels (no new
  API keys) and Pixabay (owner account, no hotlinking) are not used yet.
- Openverse batch: 12 more items in 12 types show a Flickr photo (keyboard, oil drums, elderly care, floor
  levelling, goat transport, container fitting, children's bicycle, copyright advice, guard training, herbicide
  spraying, Simien expedition, style guide); 202 items with a sample photo in total, 31 searched items still
  without one (`note/2026-12-11-sample-photos/README.md`, "Openverse batch results").
- Second Openverse round: 4 more items (acne follow-up, industrial detergent 20 L, pet nail clipping, villa with
  garden); 206 items with a sample photo.
- Unsplash batch 4 (new search words): 12 more items (cement, car wash kit and fitting, mole check, therapy
  visit, medical-waste briefing, Ertib, brand book, outbound and after-hours calls, dewormer, full leg wax);
  218 items with a sample photo, 15 still without one.
- Unsplash batch 5: 2 more items (underarm wax, facial steamer); 220 items with a sample photo, 13 still without
  one.
- Unsplash batch 6: 6 more items (office water dispenser, barber cape, septic emptying, minibus, travel medical
  cover, Taekwondo class); 226 items with a sample photo, 7 still without one. Europeana and other free sources
  were checked; the list is in `note/2026-12-11-sample-photos/README.md`, "Photo sources checked".
- Unsplash batch 7: 2 more items (desert camp bed, wound spray); 228 items with a sample photo, 5 still without
  one.
- Unsplash batch 8: 1 more item (clip-in extension removal); 229 items with a sample photo, 4 still without one
  (two camera items, a gas-station shop, a speech-therapy parent session).
- Unsplash batch 9: 3 more items (camera body, wedding shoot kit, speech-therapy parent session); 232 items with
  a sample photo, 1 still without one (Gas Station "Shop").
- Unsplash batch 10: a blurred placeholder for Gas Station "Shop"; 233 items with a sample photo and none of the
  named items left without one. The weakest fits are listed in the photo README for the owner to replace.
- Unsplash batch 11: replaced the four weakest item photos (Gas Station "Shop", Speech Therapy "Parent guidance
  session", Camera Rental "Wedding shoot kit", Sports Academy "Taekwondo") with sharper, better-fitting photos.
- Unsplash batch 12: replaced 4 more weak item photos found in a review of all 196 (juice case, bird-watching
  endemics trip, private guiding, baptism gift set); 4 weak ones remain for the owner's own photos.
- Unsplash batch 13: replaced 2 weak Flickr item photos (container fitting, pet nail clipping) with Unsplash
  photos; 198 Unsplash and 35 Commons/Flickr item photos.
- Unsplash batch 14: Barber Supply "Clipper blades" now shows clipper blade teeth instead of an old hand
  clipper; 199 Unsplash and 34 Commons/Flickr item photos.
- Unsplash batch 15: the two roll-up banner items show a blank banner stand instead of a large-format printer.
- Photo batch 16: Sports Academy "Taekwondo" shows a taekwondo team in doboks (Flickr, CC BY-SA 2.0, credited)
  instead of a silhouette kick; 198 Unsplash and 35 Commons/Flickr item photos.
- Unsplash batch 17: Ice Supply "Block ice" shows a real block of ice instead of a rendered cube.
- Unsplash batch 18: new hero photos for Flooring Install (a plank and saw on a subfloor), Virtual Assistant and
  Weight Loss (both had the same hero as another type); hero overrides now live in `picks_added.py` (`H`).
- Unsplash batch 19: new hero photos for Dairy Processing (cheese vats in a dairy) and Feed Mill (sacks of feed pellets).
- Unsplash batch 20: Photography Class gets its own hero photo (two people adjusting cameras) instead of sharing Camera Rental's.
- Unsplash batch 21: new hero photos for Agri Training (farmers learning in a field) and Medical Waste (a used syringe in a disposable dish).
- Unsplash batch 22: About-photo overrides (`B` in `picks_added.py`); Coffee Tour gets its own hero, and Organic Certification and Weight Loss their own About photos, instead of sharing them with another type.
- Unsplash batch 23: Medical Tourism, Prefab Buildings and Vocational Training get their own About photos instead of sharing one with another type.
- Unsplash batch 24: new About photos for Body Sculpting (no longer shared with Resort & Spa), Notary Public, Cooking Classes and Adult Literacy.
- Unsplash batch 25: new About photos for Cleaning Services, Flooring Install and Security Consulting (no longer shared with Security Services).
- Unsplash batch 26: new About photos for Permanent Makeup and Visa Service (no longer shared with Immigration) and a new License Assistance hero; no two types share a hero or About photo any more.
- Unsplash batch 27: Architecture Firm, Real Estate Developer, Chiropractic, Construction Company and Waste Management get their own About photos instead of another type's hero.
- Unsplash batch 28: Nutrition Coaching, Toys & Children, Farm Producer, Travel Agency and Language School get their own About photos instead of another type's hero.
- Unsplash batch 29: Feed Mill, School Supply, Printing & Branding, Religious Products, Resort & Spa and Veterinary Services get their own About photos; no About photo is now another type's hero.
- Unsplash batch 30: Mental Health "Family session", Special Needs "Parent support group", Port Handling "Container clearing and forwarding" and Taxi Service "Airport pick-up" get their own item photos instead of another type's hero.
- Unsplash batch 31: Spa & Wellness "Relaxation massage", Food Delivery "Lunch box", Horticulture "Garden setup" and Event Equipment "Chairs and tables" get their own item photos instead of another type's hero.
- Unsplash batch 32: Nutrition Coaching "Meal plan", Cooperative "Grain for buyers", Moving Service "Office move" and Podiatry "Foot assessment" get their own item photos instead of another type's hero.
- Unsplash batch 33: Flooring Install, Architecture Firm, Environmental, Extension Services, Organic Certification and Chiropractic get their own item photos instead of another type's hero.
- Unsplash batch 34: Real Estate Developer, Architect & Interior, Computer Training, Cosmetics Store and Aromatherapy get their own item photos instead of another type's hero.
- Unsplash batch 35: Addiction Treatment (two items), Parenting Workshop and Speech Therapy get their own item photos instead of another type's hero.
- Unsplash batch 36: Agro-Processing "Edible oil" and Pilgrimage Tour "Lalibela pilgrimage" get their own item photos instead of another type's hero.
- Unsplash batch 37: Sleep Clinic, Herbal Medicine, Oncology Center and Body Sculpting get their own "Follow-up visit" photo instead of one photo shared by five clinics.
- Unsplash batch 38: Nutrition Coaching "Follow-up session" and Language School "Placement test" get their own photos instead of sharing another type's item photo.
- Unsplash batch 39: Medical Tourism, Wedding Venue, Waste Management, Dental Clinic, Bottled Water, Law Firm and Beauty School each get their own item photo instead of sharing another type's (48 shared item photos left).
- Unsplash batch 40: Surveying, Travel Insurance, Prefab Buildings, Cattle Ranch and Horticulture each get their own item photo instead of sharing another type's (44 shared item photos left).
- Unsplash batch 41: Waterproofing, Real Estate Appraisal, Podiatry and Canteen Service each get their own item photo instead of sharing another type's (40 shared item photos left).
- Unsplash batch 42: Weight Loss (two items), Agro-Processing, Aromatherapy and Teacher Training get their own item photos instead of sharing another type's (36 shared item photos left).
- Unsplash batch 43: Bed & Breakfast, Safety Training, Cooking Classes and Demolition get their own item photos instead of sharing another type's (32 shared item photos left).
- Unsplash batch 44: Roadside Help, Printing & Design, Natural Soap, Cooperative and Vocational Training get their own item photos instead of sharing another type's (27 shared item photos left).
- Unsplash batch 45: Educational Toys, Street Food Aggregator, Vehicle Import, Meal Prep Service and Lake Cruise get their own item photos instead of sharing another type's (22 shared item photos left).
- Unsplash batch 46: Cleaning Services, Mountain Climb and Waxing Salon get their own item photos instead of sharing another type's (19 shared item photos left).
- Unsplash batch 47: Cleaning Services gets its own office-cleaning photo (18 shared item photos left); Auto Parts & Garage and the Car Battery gallery drop the photos whose credit showed a review-site web address; the photo script can now replace a gallery photo (`G` in `picks_added.py`).
- Unsplash batch 48: Plumbing & Electrical, Gas Station and Medical Clinic get their own item photos (emergency plumber, engine oil, blood pressure check); 15 shared item photos left.
- Unsplash batch 49: Snacks Brand (kolo) and Truck Stop (benzine, diesel) get their own item photos; 12 shared item photos left.
- Unsplash batch 50: Scholarship Info (application review) and Veterinary Clinic (farm visit) get their own item photos; 10 shared item photos left.
- Unsplash batch 51: Translation (certified translation) and Tej & Traditional (tibs, shiro) get their own item photos; 7 shared item photos left.
- Unsplash batch 52: Sports Equipment (running shoes) and Tourist Car Rental (airport transfer) get their own item photos; 5 shared item photos left.
- Unsplash batch 53: Agri Supplies (hand sprayer) gets its own item photo; 4 shared item photos left.
- Unsplash batch 54: six item photos credited to company accounts (Mediamodifier, Point3D) replaced with photographers' photos (business cards x2, newborn set, personalised mug, shower screens, tile fitting); 11 company-account photos left.
- Unsplash batch 55: four more company-account photos replaced (move-out clean, everyday numbers, staff health insurance, Waxing Salon About); 9 company-account photos left.
- Unsplash batch 56: five more company-account photos replaced (Bed & Breakfast double room, Business Registration About, Elevator Services, Teacher Training and Home Healthcare galleries); 4 company-account photos left.
- Unsplash batch 57: the last four company-account gallery photos replaced (Medical Clinic, Nursing School, Public Health, Printing & Design); no photo in use credits a company account.
- Unsplash batch 58: six brand-account photos replaced (Visa Service and Public Speaking heroes; Public Speaking, Immigration and Eye Care & Optical galleries; Eye Care "Glasses frames").
- Unsplash batch 59: six slots using Sincerely Media (brand-account) photos replaced in Physiotherapy, Occupational Therapy and Chiropractic.
- Unsplash batch 60: all seven National Cancer Institute (organisation-account) photo slots replaced in Diagnostic Lab, Lab Supplies and Weight Loss.
- Unsplash batch 61: five brand- or studio-account photo slots replaced (Fertility Clinic, Pediatric Clinic, Natural Soap, Pharmacy & Drugstore).
- Unsplash batch 62: seven studio-, business- or company-account photo slots replaced (Gym & Fitness hero, Sports Academy About, Fitness Wear, Hair Salon, Men's Salon and Car Wash galleries, Baby & Maternity "Baby carrier").
- Unsplash batch 63: seven company-account photo slots replaced (Adult Literacy hero, Language School gallery, Travel Insurance, Gym & Fitness and Building Inspection About photos, Educational Toys "Early reading books", Engineering "Building assessment"); the Adult Literacy hero is no longer shared with an item.
- Unsplash batch 64: seven archive-, studio-, brand- or agency-account photo slots replaced (Engineering hero, Patent Agent and Skin Care galleries, Cosmetics Store and Marketing Agency About photos, Study Abroad "University application help", Medical Tourism "Treatment planning call").
- Sample-photo rule (owner, 21 Dec 2026): the clearest photo wins, whatever the source; Commons may now replace a weak Unsplash photo (DECISIONS 2026-12-21).
- Unsplash batch 65: seven gallery photos replaced (Sports Equipment and Entrepreneurship, which were credited to web addresses, plus Architect & Interior, Notary Public, HR & Recruitment, Test Prep Center and Virtual Assistant).
- Unsplash batch 66: five slots replaced (the Travel Agency and Visa Service visa items, which shared the Immigration hero, plus the Makeup Agency About photo, a Natural Soap gallery photo and an Organic Certification item).
- Unsplash batch 67: two slots replaced (the Public Health About photo and the Chiropractic "Follow-up session" item).
- Sample photos batch 68: Wikimedia Commons photos replace three Unsplash item photos that reused another type's main photo (Hotel Restaurant "Fasting platter", Tour Operator "Lalibela day trip", Historical Tour "Northern circuit"); `picks_added.py` gains a `D` list to remove an Unsplash item photo in favour of a clearer Commons one.
- Sample photos batch 70: the Data Entry and Medical Tourism hero photos, which did not show the business, replaced with a typing-at-a-keyboard photo and a doctor's consultation (batch 69 found nothing that passed the photo tests).
- Sample photos batch 71: the Waterproofing, Security Services, Mountain Climb and Insulation hero photos, which did not show the business, replaced (a roof coating being sprayed, security cameras, hikers on a mountain trail, spray foam insulation).
- Sample photos batch 72: the Cultural Guide hero (a city skyline) replaced with a guide talking to a group of visitors.
- Sample photos batch 73: the Parenting Workshop hero (an empty lounge) replaced with parents walking hand in hand with their child, seen from behind.
- Sample photos batch 74: two studio-account item photos replaced (Occupational Therapy "Assessment" with a grip-strength trainer, Lash Extensions "Lash removal" with a lash technician at work).
- Sample photos batch 75: the Special Needs hero (an empty classroom) and the License Assistance hero (a hand on a steering wheel) replaced with sensory balls and a learner-driver L sign.
- Sample photos batch 76: the Occupational Therapy About photo (a studio account's dumbbell exercise) replaced with a clinician fitting a wrist splint.
- Sample photos batch 77: the License Assistance hero (a learner-driver L sign) replaced with a driving examiner and a candidate on a cone course.
- Sample photos batch 78: Container Sales "Container delivery" and Beverage Distributor "Soft drinks" no longer share a photo with another business type; they now show a truck carrying a plain container and a row of unlabelled soda bottles.
- Sample photos batch 79: the Speech Therapy hero (an empty lounge) is now a child with an alphabet puzzle, one Speech Therapy gallery photo now shows picture-and-letter puzzle pieces, and the Refrigerated Transport hero is now a white trailer truck on the road.
- Sample photos batch 80: Speech Therapy "Speech assessment" (a blank notebook) is now a form being filled in on a clipboard, and its About photo (a desk) is now two children pointing at pictures in a storybook.
- Sample photos batch 81: new About photos for Courier Service (the old one had a readable Uber Eats label), Tattoo Studio, Waterproofing and Addiction Treatment.
- Sample photos batch 82: new About photos for Translation, Generator Supply, Study Abroad and Photography Class.
- Sample photos batch 83: 13 item photos and three About photos that were too dark or showed the wrong thing are replaced, after viewing all 937 Unsplash item photos at phone size.
- Sample photos batch 84: nine more unclear or misleading item photos replaced, including the batch 83 brow and camera photos.
- Sample photos batch 85: nine more misleading or dark item photos replaced, and the Generator Supply "Generator service" photo corrected.
- Sample photos batch 86: sixteen item photos that did not show the product or service replaced, after a new review of all item photos.
- Sample photos batch 87: eleven unclear item photos and the Airport Shuttle hero (readable number plate) replaced.
- Sample photos batch 88: eleven item photos that were blurry, dark or needed English to read replaced.
- Sample photos batch 89: ten misleading or unclear item photos replaced. The Studio accessibility test now waits for the section toolbar to finish fading in before it measures contrast.
- Sample photos batch 90: nine misleading or unclear item photos replaced.
- Sample photos batch 91: nine misleading or unclear item photos replaced.
- Sample photos batch 92: nine misleading or unclear item photos replaced.
- Security (2026-12-22): `es-toolkit` (used only by `recharts`) updated from 1.49.0 to 1.54.0 in `frontend-next/package-lock.json`, for GHSA-mc5p-3gj7-h877 (high). The affected `template` function is not used by `recharts` or our code.
- Sample photos batch 93: six misleading or unclear item photos replaced.
- Sample photos batch 94: eight misleading or unclear item photos replaced.
- Sample photos batch 95: seven misleading or unclear item photos replaced.
- Sample photos batch 96: seven weak item photos replaced after a full check of the item photos.
- Sample photos batch 97: eight weak item photos replaced (law, HR, juice, water tanks, veneers, insecticide, team workshop).
- Sample photos batch 98: nine weak item photos replaced after a full check of the item photos.
- Sample photos batch 99: first full check of the About and gallery photos; ten weak photos replaced.
- Sample photos batch 100: ten weak gallery photos replaced.
- Sample photos batch 101: twelve weak gallery photos replaced.
- Sample photos batch 102: nine weak About and gallery photos replaced.
- Sample photos batch 103: nine weak About and gallery photos replaced.
- Sample photos batch 104: eight weak About and gallery photos replaced.
- Sample photos batch 105: seven weak gallery photos replaced.
- Sample photos batch 106: six weak gallery photos replaced.
- Sample photos batch 107: eight weak gallery photos and one About photo replaced; the photo review scripts are now kept in the repository.
- Sample photos batch 108: four weak top photos, two About photos and three gallery photos replaced.
- Sample photos batch 109: five weak top photos, one About photo and three gallery photos replaced.
- Sample photos batch 110: one weak top photo, three About photos and four gallery photos replaced.
- Sample photos batch 111: two dark About photos and six weak gallery photos replaced.
- Sample photos batch 112: one weak top photo, four About photos and three gallery photos replaced.
- Sample photos batch 113: three weak About photos and six gallery photos replaced.
- Sample photos batch 114: one weak top photo, one About photo and six gallery photos replaced.
- Sample photos batch 115: eight dark or unclear photos replaced (Canteen Service, Beauty School top and About, Beauty Equipment, Elevator Services, Airport Greet, Aromatherapy, Auto Parts & Garage). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 116: eight dark, repeated or unclear photos replaced (Horse Riding, Gas Station, Home Healthcare, Irrigation, Ice Supply, Hair Salon, Herbal Beauty, Hospitality Training). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 117: eight repeated, dark or unclear gallery photos replaced (Natural Soap, Music Instruments, Men's Salon, Maternity Clinic, Oncology Center, Online Learning, Mailing Service, Extension Services). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 118: eleven dark, repeated or unclear photos and photos with readable names replaced (Patent Agent, Perfume Shop, Photography Class, Photo Tour, Real Estate Appraisal, Religious Products, Pet Shop, Organic Certification, Public Speaking). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 119: seven photos that were dark, repeated, unclear or showed an operator's name replaced (Tour Charter, Travel Agency, Tattoo Studio, Taxi Service, Spice Farm, Seed Multiplication, Soil Testing). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 120: seven dark or misleading photos replaced (Food Delivery, Auto Body Repair, Engineering, Tourist Car Rental, Driving School, Funeral Services, Language School). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 121: five dark or unclear photos replaced (Business Registration, Motorcycle Parts, Sleep Clinic, Vocational Training, Bicycle Shop). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 122: seven dark or misleading photos replaced (Religious School, Event Management, Personal Stylist, Aromatherapy, Farm Software, Immigration, Engineering). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 123: five dark or branded photos replaced (Fish Market, Home Healthcare, Metal Fabrication, Photography Class, Lab Supplies). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 124: seven dark or unclear photos replaced (Computer Training, Cosmetic Dentistry, Dairy Processing, Teacher Training, Fish Farm, Event Equipment, Bicycle Shop). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 125: eight dark, blurred or repeated photos replaced (Home Healthcare, Pilgrimage Tour, Aviation Training, Courier Service, Building Inspection, Farm Machinery, Fire Safety, Gym & Fitness). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 126: six dark, blurred or misleading photos replaced (Music Instruments, License Assistance, Graphic Design, Study Abroad, Medical Waste, Skin Care). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 127: six dark, repeated or unclear photos replaced (Driving School, Airport Greet, Barber Supply, Roadside Help, Farm Machinery, Immigration). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 128: six dark or unclear photos replaced (Notary Public, Dairy Processing, Tour Charter, Security Services, Visa Service, Farm Software). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 129: five dark or unclear photos replaced (Tour Charter, Tattoo Studio, Gym & Fitness, Tire Shop, Data Entry). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 130: five dark or unclear photos replaced (Livestock Transport, Airport Greet, HR & Recruitment, Men's Grooming, Business Registration). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 131: five photos with readable names, licence numbers or logos replaced (Livestock Transport top and gallery, Men's Grooming About and gallery, Driving School). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 132: five dark photos or photos with readable names or logos replaced (Driving School, Courier Service, Permanent Makeup, Refrigerated Transport twice). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 133: five dark photos or photos with readable names replaced (Refrigerated Transport, Visa Service, Quantity Surveyor, Gas Station, Immigration). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 134: five photos with readable names, logos or a recognisable person replaced (Tourist Info twice, Spice Shop, Livestock Transport, Courier Franchise). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 135: six photos with readable names or a single religion's symbol replaced (Tourist Info three times, Courier Franchise, Spice Shop, Religious School). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 136: five unclear, repeated or named photos replaced (Insulation twice, Religious School, Tourist Info, Air Cargo). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 137: five photos with airline names, repeated ideas or tiny subjects replaced (Air Cargo three times, Notary Public, Courier Franchise). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 138: six photos with readable business names, dark scenes or tiny subjects replaced (Bakery & Pastry twice, Airport Shuttle twice, Accounting & Tax, Bike Tour). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 139: seven photos with a readable plate, screen or company name, dark scenes or tiny subjects replaced (Car Wash twice, Car Rental, Call Center, Cattle Ranch, Event Management, Farm Machinery). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 140: eleven photos with a readable person's, company's or maker's name, number plate or faces, or a dark or fading subject, replaced (Hair Extensions, Fish Market, Fire Safety, Bike Tour, Car Rental twice, Event Management, Car Wash, Car Care Products twice, Flower Export). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 141: fourteen photos with a readable company or brand name, number plate, passport number or face, or a dark or dated subject, replaced (Fuel Transport twice, Hostel, Hotel Restaurant, Image Consultant, Immigration, Home Healthcare, Import/Export twice, Ice Cream Shop twice, Gym & Fitness, Gift Shop, Hair Salon). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 142a (privacy): eight places changed because the old stock photo showed readable personal or company details, or small print on a medical scan (Diagnostic Lab, Maternity Clinic three times, Fertility Clinic, Cosmetic Dentistry, Business Registration, Notary Public). Details in `note/2026-12-11-sample-photos/README.md`.
- Sample photos batch 142: nine photos with a readable brand, price, notice, house number, label or handwriting, or a dark or unrelated subject, replaced (Juice Bar, Gift Shop, Veterinary Clinic, Hotel Restaurant, Lounge & Café, Mailing Service, Event Equipment, Law Firm, Patent Agent). Details in `note/2026-12-11-sample-photos/README.md`.

## 2026-12-14 — Photo credit line on template cards and the preview; Wikimedia Commons support

- Each template card has a credit line for the sample photos it shows ("Photos: A and B on Unsplash."), and the
  foot of Studio's website preview credits the sample photos still on the page
  (`components/showroom/SamplePhotoCreditLine.tsx`).
- Sample photos can also come from Wikimedia Commons (public domain, CC0, CC BY, CC BY-SA only), credited with
  author, licence and source, for items Unsplash has no photo for. The licence rules are Proposed (DECISIONS
  2026-12-14); photos are added with `note/2026-12-11-sample-photos/scripts/commons_add.py`.
- First Commons batch: 21 items in 17 types now show a photo (krar, hand crosses, kitfo, beyaynetu, tej, birz,
  teff, Axum, Lake Tana and others); 190 items with a sample photo in total.

## 2026-12-14 — Missing item photos, batch 3

- 56 more items show a sample photo (52 new photos), by the same rules; 169 items, 123 types and 2,057 library
  photos in total (`note/2026-12-11-sample-photos/README.md`, "Item photos added").
- Download pings for the new photos are queued and sent by `ping.py` within the demo key's hourly limit.

## 2026-12-14 — Missing item photos, batch 2

- 32 more items show a sample photo (30 types, 28 new photos), by the same rules; 114 items and 2,005 library
  photos in total (`note/2026-12-11-sample-photos/README.md`, "Item photos added").
- `add_items.py` adds to the download-ping queue instead of replacing it; the pings for all 93 new photos are sent
  by `ping.py` within the demo key's hourly limit.

## 2026-12-14 — Missing item photos, batch 1

- 82 more items now show a sample photo (63 types), chosen and viewed by the same rules as the photo library.
  Added without the original search cache: `added_photos.json`, `scripts/picks_added.py` and
  `scripts/add_items.py` in `note/2026-12-11-sample-photos/` (README "Item photos added").
- Work continues in batches because the demo Unsplash key allows 50 searches an hour.

## 2026-12-14 — Template cards look like the business feed

- Studio's template step shows each template as the business feed card its site will get, from the template's own
  sample (name, cover, Spotlight strip with photos and prices, contact bar), with a "Starter | Premium" switch and a
  "Sample photos" label. Clicking a tile still opens the website preview below (DECISIONS 2026-12-14).
- A grid size control ("−  N per row  +") lets each person choose how many templates fit in a row, within limits per
  screen size, remembered on the device.
- Proposed: a site's cover picture is its top photo first, then About, then Gallery, so Starter sites get a picture
  in the feed (`lib/showroomCover.ts`). Server message and API.md updated.
- Tests: `test/showroom/templateFeedTiles.test.tsx` (cover order, card data, all 300 types x 2 have a cover, no
  product requests, switch, selection, grid limits and storage).
- Checked in a real browser on the local stack (desktop 1440 px and iPhone 13): 30 cards, grid size 1-3 on the phone
  and 2-5 on the desktop's grid, Premium switch, selection opens the website preview, no page errors, no product
  requests.
- Found (follow-up): in the Starter cards' item strip, 157 of 300 types have a photo on every item, 131 on some and
  11 on none (Electronics & Appliances, Gift Shop, Supermarket & Grocery, Printing & Branding, Eye Care & Optical,
  Dermatology, Herbal Medicine, Medical Waste, Beverage Distributor, Teff Farming, Travel Insurance); Real Estate
  Agency's strip is empty (its listings are not a strip section). Item photos come from the photo library
  (`note/2026-12-11-sample-photos/`), so filling them is a photo-library task.

## 2026-12-14 — main merged into this branch

- This branch's migrations were renumbered 104–115 first (DECISIONS 2026-12-14), so main's migrate93–103 keep
  their numbers and file names in `migration_ledger`.
- Conflicts resolved keeping both sides:
  - checkout (`routes/directOrders.ts`, `PurchaseModal.tsx`): the multi-item checkout with coupons, delivery and
    farm options now also takes main's `Idempotency-Key`, for one product and for a cart;
  - Orders, order page, request pricing, subscription return: this branch's order kinds with main's translation
    keys; the English for those keys says "the business" instead of "the seller", as this branch already did;
  - feature flags, public flag checks, scheduled jobs (appointment reminders run with main's job leases),
    publicPaths, Studio sections, Edit Business (delivery, appointments, gifts and main's Delete business);
  - `locales/en.json` holds both sides' keys; the old Amharic review sheets went into `language/amharic.xlsx` as
    drafts (main moved translation review to the workbooks);
  - the public flag checks are now one route with a literal list of paths, which main's API-doc generator
    requires; `openapi.json` and `API_REFERENCE.md` regenerated.
- After the merge: the ten visitor forms that start with a signed-in visitor's name and email also fill them
  in when the account loads after the form opened (main's `useAccountPrefill`), keeping anything already typed.

## 2026-12-12 — Owner and visitor journeys after the 300-type run

- Checked what the run did not cover: owners receive every request, parcel tracking, the owner's Orders for every
  kind of request, owner set-up of appointments, rooms and tours, and the visitor's payment loop
  (`note/2026-12-11-300-type-build-run/README.md`, F8–F14).
- Owner set-up of classes, equipment hire and gift cards (F15–F18): gear-hire businesses start on "Manage
  equipment", a new machine no longer requires an operator's licence by default, a paid gift card has no shipping
  step, and a hired machine is counted as a machine.
- Small wording (F19): "Price per place" for enrolments, no "People" box when hiring a machine, weekly
  bookings say "each week" instead of "per lesson".
- Salon with stylists and a deposit, and a visitor cancelling (F20–F23): the owner's card says who the booking is
  with, "Confirm deposit received" and "Deposit paid", prices with thousands separators, and cancelling asks once
  more.
- Packages of visits (F24–F26): a package is no longer called a gift card, a refused use says why next to the Use
  button, and gift dates are day first.
- A signed-in visitor (F27–F31): forms start with their name and email, Orders opens on their purchases, cards
  name the business, cancelling asks first, and bookings show no delivery tracking.
- Owner decision recorded in DECISIONS 2026-12-12: paid services go straight to completed.

## 2026-12-11 — 300-type build run

- Built all 600 samples on the local stack the way a no-code owner does, then visited and used each site
  (`note/2026-12-11-300-type-build-run/README.md`).
- Fixed:
  - template example text going live;
  - 20 section types missing from the Sections panel;
  - "Add dishe"-style labels;
  - empty Opening hours sections going live;
  - silent grey Send buttons on 11 visitor forms.
- Recorded in DECISIONS 2026-12-11 (300-type build run); builder-B server checks planned in
  `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## 2026-12-11 — Template sample photos for all 300 types

- Every template type now shows matching Unsplash example photos (1,912, each marked `nb-sample=1` and credited); a Starter sample no longer carries a hidden About photo as its share picture. Recorded in DECISIONS 2026-12-11 (sample photos, "All 300 types filled"); method, per-category table and unmatched items in `note/2026-12-11-sample-photos/README.md`.

## 2026-12-11 — Ninth review: sample photos, price per size, payment publish

- Fixed: Food photos never reached the builder (type name read from the page address); paying for a plan published a draft with sample photos or unconfirmed topics; a sample share picture could stay; price-per-size edge cases. Recorded in DECISIONS 2026-12-11 (sample photos, "Ninth review") and 2026-12-10 (price per size); API docs updated (`docs/backend/API.md`, regenerated `openapi.json`).

## 2026-12-11 — Price per size on website items

- Owner decision recorded in DECISIONS 2026-12-10 (Reference websites, "Price per size"): an item's first choice list can carry a price per value; Studio field, site card, order dialog and server (`listed_price_text`) use it. API docs (`docs/backend/API.md`, regenerated `openapi.json`), FEATURE_FLAGS `item_choices`, the reference-sites review note and the developer plan §7a updated.

## 2026-12-11 — Eighth review: reference-site promises checked in all 600 samples

- Fixed the missing Concrete Cutting branches and offer and about 120 wrong-for-type texts, price disagreements, missing units and broken choices across all ten categories; new `test/business/sampleChoices.test.ts`; review recorded in `note/2026-12-10-reference-sites-review/README.md` and DECISIONS 2026-12-10 (Reference websites).

## 2026-12-11 — Template sample photos

- New decision (DECISIONS 2026-12-11): template photos are examples only; the server refuses to publish a site that still has one (`409 sample_photos`), Studio marks each one and credits the photographer, and the top of the page can take a background photo. API docs updated (`docs/backend/API.md`, regenerated `openapi.json`).

## 2026-12-10 — Reference websites review (all ten categories)

- Compared every category with its reference sites (`comparison/01` to `10`) and recorded the links to replace (`links-to-replace.md`); updated the decision (DECISIONS 2026-12-10, Reference websites) and added one builder-B subsection per category to `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.
- Regenerated `docs/backend/openapi.json` and `API_REFERENCE.md` (route line numbers only).
- Review: reference packs no longer drop Premium sections by accident (`lib/starterMerge.ts`); plan prices show their period with a separator; Blood Bank, Education shops and Tattoo Studio samples filled in; Fleishers added to `links-to-replace.md`.
- Second review: Business & Commerce reference packs use the same merge rule (`lib/commerceStarterContent.ts`), with a regression test in `test/business/starterMerge.test.ts`; Beauty's duplicate wig and hair-bundle products fixed.
- Third review: a test that Premium keeps each Starter section (or its fuller replacement); farm licences, Marketing Agency packages, Electronics questions and travel-services About restored in Premium.
- Fourth review: `test/business/samplesRender.test.tsx` renders every section of all 600 sample templates (no crash, React error or leftover value); no new bugs found.
- Fifth review: all audit scripts re-run in a browser on the local stack and compared with the evidence; results in `note/2026-11-29-category-batches-review.md` (Reference-sites reviews). No new bugs found.
- Sixth review: independent code review of the reference-sites code; four item-choice bugs fixed (`backend/lib/itemChoices.ts`, `backend/routes/directOrders.ts`, `frontend-next/lib/itemChoices.ts`, `BuilderForm.tsx`), tests added, `docs/backend/API.md` updated, OpenAPI regenerated.

## 2026-12-10 — Reference websites review (Business & Commerce first)

- Registered `note/2026-12-10-reference-sites-review/` (capture and brief scripts, per-category comparisons) and its decision (DECISIONS 2026-12-10, Reference websites).
- Added the `item_choices` flag (`docs/product/FEATURE_FLAGS.md`), item choices and the metre unit to `docs/backend/API.md`, and the Business & Commerce builder-B items to `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## 2026-12-10 — Agriculture & Farming audit; units, repeat requests, export lots, animals, farm visits

- Registered the Agriculture & Farming audit (`note/2026-12-10-agriculture-farming-audit/`) and its decision (DECISIONS 2026-12-10, Agriculture). This completes the review of all ten template categories.
- Added the Agriculture guide topic to the compliance checklist and the builder-B plan (EUDR traceability, ECTA and ECX links, farm and herd management, input marketplaces, price feeds, e-vouchers, sensors) to `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## 2026-12-10 — Construction & Trade audit; project quotes, home visits, equipment hire, property enquiries

- Registered the Construction & Trade audit (`note/2026-12-10-construction-trade-audit/`) and its decision (DECISIONS 2026-12-10, Construction).
- Added the Construction guide topic to the compliance checklist and the builder-B plan (project management and client portal, estimating and BOQ, crew dispatch, drawings and BIM, permit and CRIS links, solar design tools, payment protection) to `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## 2026-12-10 — Transport & Logistics audit; trip details, parcel tracking, rental options, cars for sale

- Registered the Transport & Logistics audit (`note/2026-12-09-transport-logistics-audit/`) and its decision (DECISIONS 2026-12-10).
- Added the Transport guide topic to the compliance checklist and the builder-B plan (dispatch and driver app, live GPS, fleet and routes, proof of delivery, carrier and customs links) to `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## 2026-12-09 — Education audit; enrolments, class sizes, school applications, weekly lessons

- Registered the Education audit (`note/2026-12-09-education-audit/`) and its decision (DECISIONS 2026-12-09).
- Added the Education guide topic to the compliance checklist and the builder-B plan (LMS, school management, parent portal, fee instalments) to `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## 2026-12-09 — Professional Services audit; quote requests, job applications, meeting choice

- Registered the Professional Services audit (`note/2026-12-05-professional-services-audit/`) and its decision (DECISIONS 2026-12-05).
- Added the licensed-professions guide topic to the compliance checklist and the builder-B plan (client portal, documents, e-signature, practice-management sync, applicant tracking) to `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## 2026-12-04 — Hospitality & Tourism audit; tours, date requests, rentals, stay rules

- Registered the Hospitality & Tourism audit (`note/2026-12-04-hospitality-tourism-audit/`) and its decision (DECISIONS 2026-12-04).
- Added the tourism guide topic to the compliance checklist and the builder-B plan (channel manager, iCal, tour systems) to `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## 2026-11-30 — Before you publish: topic confirmations and seller guide

- Registered the decision (DECISIONS 2026-11-30) and its record (`note/2026-11-30-publish-acknowledgements/`).
- Added the seller guide (`/guide`, draft awaiting legal review) to the compliance checklist, and the builder-B rule (no bypass) to `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## 2026-11-29 — Food & Beverage audit; menu basket, ready times, tables, catering

- Registered the Food & Beverage audit (`note/2026-11-29-food-beverage-audit/`) and its decision (DECISIONS 2026-11-29).
- Added the builder-B plan for Food & Beverage to `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a (planned, not built).
- Registered the review of the first three batches (`note/2026-11-29-category-batches-review.md`).

## 2026-11-29 — Beauty & Personal Care audit; stylists, deposits, gift cards

- Registered the Beauty & Personal Care audit (`note/2026-11-28-beauty-personal-care-audit/`) and its decisions (DECISIONS 2026-11-28: two kinds of builder; Beauty & Personal Care booking, deposits and gift cards).
- Added the builder-B plan for Health & Medical and Beauty & Personal Care to `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a (planned, not built).

## 2026-11-28 — Health & Medical audit and appointment booking

- Registered the Health & Medical audit (`note/2026-11-28-health-medical-audit/`) and its decision (DECISIONS 2026-11-28, service-only reviews and booking without health details).

## 2026-11-28 — Business & Commerce audit and developer platform plan

- Registered the Business & Commerce audit (`note/2026-11-27-business-commerce-audit/`) and the checkout decision (DECISIONS 2026-11-28).
- Registered the developer platform plan (`docs/product/DEVELOPER_PLATFORM_PLAN.md`) as planned, not built; its open questions await the owner.
## 2026-12-09 — Owner's standing instructions

- Recorded that this app is the pre-launch reference for the production clone, that free options come first, and that agents bring researched recommendations and keep the owner informed (amended the same day: the ask-first rule stays) (`DECISIONS.md` 2026-12-09, `AGENTS.md`).

## 2026-11-05 — Registered agent tooling and the international audit

- Registered the shared Claude Code setup (`.claude/settings.json`, `.claude/skills/`) and recorded the decision.
- Registered the 2026-11 audit work note and its finding format. No existing document was moved or rewritten.

## 2026-10-19 — Added AI guide source reference

- Registered the maintained AI assistant guidance document and its runtime prompt source.
- Added an optional page-scoped conversational tour with localized start/end controls.

## 2026-10-15 — Documented Demo showcase boundaries

- Recorded the Demo storefront scope: supported orders and inquiries only,
  with unsupported external integrations clearly identified as unavailable.
- Linked the decision to the Demo workspace deployment guide.

## 2026-10-13 — Initial project-specific reference system

- Added a central index, source-precedence rules, and document register for
  the existing Nodbusiness monorepo handbook.
- Added a project glossary and an evidence-based record of contributor
  agreements, observed documentation conflicts, and open questions.
- Added repository-level working guidance that directs maintainers and coding
  assistants to the brain and relevant existing documentation before work.
- Kept existing application code and handbook documents in place; no existing
  notes or requirements were moved or rewritten.
