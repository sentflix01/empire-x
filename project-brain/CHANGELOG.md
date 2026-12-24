# Changelog

The one changelog of the project since 2026-12-21, newest first. Releases have no version numbers: a release is a
deployed commit (`GET /health` → `commit`). Older deploys: `docs/operations/CHANGE_LOG.md`.

## 2026-12-24 — Readiness audit branch brought up to date with main

- Plan limits and billing periods follow the plan levels of 23 December; `lib/productAllowance.ts` is outdated and only
  calls `lib/freeSite.ts`. A plan's end date moves only when an invoice is paid, and a subscription Stripe ends stops then.
- Fixed: the Business feed still listed the website of an account deleted before 23 December. The nearest-first list
  follows the same rule (`utils/crud.ts` `ownerActiveClause`).
- A paid tool asked for with another person's business answers 404, a malformed `business_id` 400.

## 2026-12-22 — The last Medium findings: private chats, AI data, plan limits, safer deletion (audit Medium batch 33)

- Changed: admins can open a chat they are not in only while a message in it is reported or under review, only to read
  it, and each time is logged. They can no longer forward from or write in it (NB-314).
- Changed: the AI assistant gets a person's own shop, orders and sales only when the question is about them, and a new
  switch under the chat turns that off. The Privacy Policy now says what is sent (NB-585).
- Changed: plan product limits are enforced (50 / 10,000 / unlimited). Existing products stay (NB-483).
- Fixed: removing an unpaid business on day 10 deleted its products and any reported content as evidence. It now archives
  products, keeps receipts, writes an audit entry and waits while something is reported (NB-309).
- `migrate128`: 50 indexes on foreign keys, with a test that catches new ones without (NB-308).
- Separate signing keys for short-lived tokens (NB-313). System Health and the start-up log say when keys are weak,
  payments use test keys, or the database ignores the 10-second query limit (NB-313, NB-449, NB-311).
  Admins see these under "Server settings" on the Admin and DevOps pages.
- Fixed: the first deploy with new migrations would have stopped, because it asked the older live backend for a backup job
  it does not have. It now falls back to the daily backup job. Steps: `docs/operations/DEPLOY_2026-12-22.md`.
- The deployed backend image has Alpine's security updates and no npm, whose bundled libraries had known vulnerabilities.
- Fixed: on phones under 380 px wide, a wider fallback font pushed "Watch how it works" off the landing screen.
- Owner steps written down: bucket lock and a read-only key for backups (NB-346), regions (NB-348), a second person on
  alerts (NB-350).

## 2026-12-22 — Photo check ready but off; staging blueprint; solid colours (audit Medium batch 32)

- Fixed: in dark mode the frames around QR codes, switch knobs and white buttons turned dark. Decorative gradients are now
  solid brand colours; the colour check covers `globals.css` and gradients (NB-337).
- Fixed: a hashtag page and the price alerts that could not load said they were empty. They now show an error and "Try
  again". Five screens share one cache that is emptied when the person changes (NB-090).
- New, off by default: a check of uploaded photos for nudity and violence that only creates reports (`IMAGE_CHECK`, NB-093).
- New: `render.staging.yaml` and the free limits to know before using it (NB-096).
- Order expiry, order messages and chat search moved out of the route files, which may no longer grow (NB-051, TD-031).
- Outdated law numbers replaced. Found: the data law asks for storage in Ethiopia, which is not met (NB-030).
- `npm run language:progress` shows how much Amharic people see: 21% (NB-074). CI refuses date-only page changes (NB-318).
- The team's Privacy Policy page no longer says order details go to sellers' own systems; that was never built (NB-003).

## 2026-12-22 — The API is described and checked; real numbers for the targets (audit Medium batch 31)

- Fixed: signing out now removes unsent message drafts and messages waiting to be sent. Before, on a shared phone, the
  next person could read the drafts, and queued messages could be sent from the next person's account (F-069).
- `openapi.json` shows request fields, real status codes and 56 answer formats; tests compare real answers with it
  (NB-111, NB-182). `docs/backend/SOCKET_EVENTS.md` lists every live event (NB-183).
- The API only grows: rules, a process for retiring endpoints, standard `Deprecation` and `Sunset` headers, a complete
  changelog, and a CI check that stops breaking changes (NB-087, NB-185).
- `npm run metrics` calculates the North Star and 27 other numbers. What nobody measures says so (NB-187).
- `GET /api/metrics` shows requests, errors and response times of the last hour. Service targets fit the free plans and
  have a source (NB-191).
- Found: chat messages carry an internal search column (TD-038).

## 2026-12-21 — Old documents say they are old; repository process (audit Medium batch 30)

- 62 planning files from August 2026, the copied specs and two feature lists are marked historical. Open ideas are on one
  page: `docs/strategy/OPEN_IDEAS.md` (NB-140, NB-149, NB-154). `note/README.md` lists every note with its status.
- One changelog (this file) and one register of open documentation items (`docs/DOCUMENTATION_AUDIT.md`)
  (NB-150, NB-152, NB-177).
- The November audit says what happened to each finding: 48 fixed, 12 open. The validator refuses "fixed" without
  evidence (NB-153).
- The SOP separates rules from aims; `docs/best-practice/` is reference reading (NB-176, NB-190).
- The messaging audit and the page-guide specification no longer point to a missing file or a retired wallet tour (NB-178).
- New: pull request template and `CODEOWNERS` (NB-180).
- Found: the page guide still opens by itself on the live site, against the decision of 2026-11-06 (F-059, owner step).
  Unsent message drafts stay in the browser after sign-out (F-069; fixed on 2026-12-22).

## 2026-12-21 — Stories can be reported; one moderation policy; an honest roadmap (audit Medium batch 29)

- New: a Report button in the story viewer and on personal profiles. A removed story is hidden at once, can be appealed,
  and is deleted after 180 days; a reported one is kept past its 24 hours as evidence. Needs `migrate127` (NB-116).
- Fixed: on phones the story reply box ran off the screen and hid its Send button.
- `docs/trust-safety/MODERATION_POLICY.md` is the one policy for actions, reply targets and appeals; the older
  documents point to it (NB-120).
- Block, mute, restrict, comment and message settings are explained for the team and for sellers (NB-121).
- PRD-004 and PRD-005 say what shipped; PRD-007 to PRD-011 cover orders, ETB plans, closing a business, messages and
  reviews (NB-133, NB-134).
- The roadmap is Now / Next / Later. Lending, insurance and an own payment network are marked as conflicting with the
  rule that Nodbusiness never holds customers' money (NB-135).
- Seller handbook, partnership and strategy pages corrected (NB-137, NB-138, NB-139). Open: TD-037.

## 2026-12-21 — Legal and privacy documents match the product (audit Medium batch 28)

- Fixed: deleting an account now removes a child's name, age and date of birth, and a gift recipient's name, from the
  person's orders. The published Privacy Policy now mentions these details and newsletter sign-ups.
- Accounts deleted before this deploy are not changed. To count them (reads only):
  `SELECT COUNT(*) FROM orders o JOIN users u ON u.id = o.buyer_id WHERE u.deleted_at IS NOT NULL AND (o.learner_name IS NOT NULL OR o.gift_recipient_name IS NOT NULL);`
- Terms, Seller Agreement and DPA drafts promise only what exists and follow one governing law (NB-124, 125, 126, 129).
- New: `docs/operations/DATA_REQUESTS.md`, how to answer a personal data request (NB-132).
- Data governance: agreements "Not evidenced" until recorded; date of birth and storage described as they are (NB-186).
- Accessibility rows follow the published WCAG 2.2 AA statement (NB-131).

## 2026-12-21 — Lighter pages, translatable settings, shared page states (audit Medium batch 27)

- Pages download only the English they show: about 190 KB less script per page before compression, 47 to 58 KB less
  compressed (11 to 16%), measured on six pages. Tests check the split files and the imports (NB-333).
- Privacy & Security, Telegram settings, business analytics, the share button and the last storefront texts come from
  the language files, with Amharic drafts to approve (NB-098).
- Loading, empty and failed screens use shared components; feed, marketplace, orders, messages, websites and
  notifications have loading shapes in their own layout (NB-341).
- Found: two switches on Privacy & Security are not connected to anything (TD-036, owner decision).

## 2026-12-21 — Real dialogs, readable text, translatable pages (audit Medium batch 26)

- The phone menu, quick profile view, business QR code, admin verification form and website full preview are named
  dialogs: keyboard focus goes in, stays in and returns, and Escape closes them (NB-332).
- No text is smaller than 12px, in charts and on maps too (NB-338).
- The appeal pages, community guidelines, parcel tracking and the class, tour and delivery pages take their text from
  the language files, with Amharic drafts waiting for approval in `language/amharic.xlsx` (NB-327, TD-035).
- New tests stop all three from coming back: `test/a11y/uiFloors.test.ts`, `test/i18n/hardcodedEnglish.test.ts`.

## 2026-12-21 — Docs that match the code, checked by tests (audit Medium batch 25)

- Incident playbook: names the secrets in use today, points to `audit_logs`, and says how to rotate `JWT_SECRET`
  without locking out everyone with two-step sign-in (NB-161). SECURITY.md lists the live secrets (NB-114).
- One postmortem template with one deadline (72 hours), and SEV-1 to SEV-4 everywhere on the on-call page
  (NB-163, NB-164).
- The table inventory gains 27 tables and the feature-flag page the right state of `two_factor_auth`; tests now fail
  when either page differs from the code (NB-104, NB-136).
- New migrations are shown in the exported style with a rollback note; `migrate104`–`115` are listed (NB-106).
- State management, CI/CD, current state and README describe what runs today: server data loading, queued (never
  cancelled) deploys, queue workers off, Supabase Storage first (NB-101, NB-160, NB-172, NB-174).

## 2026-12-21 — Ordered deploys, optimised product images, one confirmation pattern (audit Medium batch 24)

- The frontend deploys only after the new backend is live; pushes to `main` no longer deploy straight from Vercel's Git
  integration (`frontend-next/vercel.json`), so CI is the only production path; previews are unchanged (NB-343, NB-282).
- Product page, cart, orders and marketplace cards load resized images; the product photo loads first; images fall
  back to the original if the free optimiser quota is used up (NB-328, TD-034).
- Every confirmation and text prompt uses the app's own translated dialog instead of the browser's; lint forbids
  `alert`, `confirm` and `prompt` (NB-331).

## 2026-12-21 — Faster maps, backup before migrations, proxy retry, job failure reasons (audit Medium batch 23)

- Map searches filter on a latitude/longitude box first, so the location indexes are used (NB-513).
- Deploys with pending migrations back up the database first and stop if the backup fails; an emergency override
  variable exists (NB-344).
- The frontend retries a GET once when the Vercel proxy cannot reach a sleeping backend; the sitemap gives up after
  5 s (NB-352).
- Failed scheduled jobs answer with a short reason code, shown in the workflow log; a `jobs_failed` alert lists them.
  The daily `database-backup` 500s in Sentry are runs with no durable backup (NB-351).

## 2026-12-21 — ID verification queue, lighter pages, safer deploy installs (audit Medium batch 22)

- Admins review ID verification requests in Admin → Verification: documents through short-lived audited links,
  approve, or reject with a note the person sees (NB-471).
- PDF and chart libraries load only when needed; the feed card loads the profile overlay on demand (NB-335, TD-033).
- Deploy, backup, restore-drill and migration workflows install packages without running install scripts (NB-347).
- `render.yaml` lists the storage variables production needs and no longer sets the sandbox email sender; the
  environment check enforces required variables (NB-349).

## 2026-12-21 — Paged comments, bounded friend suggestions, Web Vitals (audit Medium batch 21)

- Post comments load 20 threads at a time with "Load more comments"; each response is bounded and the per-comment
  subqueries are gone (NB-510).
- Mutual-friend suggestions read a bounded number of follows, with new indexes (NB-482, migrate126).
- A 10% sample of real page loads reports LCP, INP, CLS, FCP and TTFB to `/api/vitals`; admins see p75 per route in
  `/api/metrics` (NB-334).
- SECURITY.md no longer claims a 24-hour age-refusal hold; it is off by default (NB-353).

## 2026-12-21 — Order emails retried, public business pages, honest errors, labelled forms (audit Medium batch 20)

- Order emails are stored and retried until sent (after 1 minute up to 6 hours, 6 tries); an alert names emails that
  failed every try. Bodies are cleared once sent; rows are kept 7 days (sent) or 30 days (failed) (NB-086, migrate125).
- Guests and search engines see a business's public page at `/profile/:ownerId` instead of a sign-in prompt, and
  those pages can be indexed (NB-323).
- Websites, Explore, Cart and the rooms, tours, classes and deliveries pages show an error with Retry when loading
  fails, instead of an empty list; Cart shows a skeleton while loading (NB-324).
- Profile, coupon, business, product and DevOps form fields are named by their labels, groups by their captions; lint
  now fails on an unlinked label (NB-326).

## 2026-12-21 — Lighter Business feed, Amharic font, clearer selected state (audit Medium batch 19)

- The Business feed sends only the columns and sections a card draws; a site with 200,000 characters of sections no
  longer sends them all for each card. View counts and removal details are no longer sent (NB-511).
- The brand is spelt "Nodbusiness" everywhere, and a test keeps it so (NB-336).
- Amharic text uses Noto Sans Ethiopic, downloaded only for pages that show Ethiopic text (NB-339, Proposed).
- The current page in the navigation is announced (`aria-current`) and marked by a bar and bold text; the Orders
  switch and the home-feed buttons say which side is on (`aria-pressed`) (NB-325).
- The Google button shows the app's focus ring, is 44 px tall and speaks the user's language (NB-342).

## 2026-12-21 — Clean module layers, punctual alerts, honest API docs (audit Medium batch 18)

- Push, Telegram sending, hashtags, partner commissions and webhook signing moved from route files into `lib/`; the
  old route files re-export them. A test fails when a lib module imports a route or one route imports another; the
  order expiry jobs are the one known exception (TD-031) (NB-052).
- `alert-checks` and `auth-state-cleanup` also run inside the backend every 15 minutes, behind their job leases,
  because GitHub delays scheduled runs by hours; a `jobs_late` alert names a 15-minute job not run for 2 hours. The
  Actions cost worry is gone: the repository is public, so the minutes are free (NB-069).
- The API reference states the three error shapes in use with their counts, and gains generated Rate limits and
  Pagination sections; rate-limit answers carry `code: RATE_LIMITED`; a test stops the number of non-standard error
  responses from growing (NB-109, NB-110, NB-050 guard).
- SECURITY.md's middleware order matches `index.ts`, and a test keeps it so (NB-113).

## 2026-12-21 — Audit trail for admin actions, security scans, coverage floors (audit Medium batch 17)

- Every admin, moderation, flag and money state change writes an audit entry: business-review hide/show, the DevOps
  board, and `admin.override` when an admin acts on another person's direct order, business, product or website
  link, or opens a chat they are not in. A test scans the routes and fails on an admin change without one (NB-056).
  The board now sets `resolved_at` on `done` and answers 400 to an unknown status.
- New `security-scans.yml`: CodeQL for the code and the workflows, CycloneDX SBOMs, and a Grype scan of the backend
  image that fails on a fixable high or critical vulnerability; weekly and on every change, free on this public
  repository. Grype instead of Trivy, whose action tags were hijacked in March 2026. A test keeps every action pinned
  to a commit SHA (NB-097).
- Backend unit, backend DB and frontend tests run with coverage in CI and fail below floors 1 point under today's
  coverage (NB-094).

## 2026-12-20 — Safe migrations and deploys (audit Medium batch 16)

- Every migration connection has a 5 s lock timeout, so a migration waiting for a busy table fails instead of freezing
  the app; `createIndexConcurrently` builds indexes without blocking writes; the expand/contract rule is in
  DATABASE.md, and a test checks new migration files (NB-307).
- The post-deploy health check polls for 5 minutes and fails the run when the backend or frontend stays unhealthy
  (NB-065).
- The manual production migration runs only from `main`, with a typed confirmation, through the `production`
  environment (NB-068). The owner adds required reviewers to that environment.

## 2026-12-20 — Ready for more than one backend instance (audit Medium batch 15)

- Cache invalidation reaches every instance and survives restarts: each prefix has a version in Redis, and a change is
  one `INCR` instead of deleting the keys one process remembered (NB-082).
- Every rate limiter shares its counts through Redis when it is configured, so a second instance no longer doubles
  each allowance; a test fails when a new limiter has no shared store (NB-085).
- `API_PROXY_SECRET` is listed in `render.yaml`, and admins see on `/health` whether visitor addresses are forwarded
  and whether limits are shared (NB-039). The owner still has to set the secret in Render and Vercel.
- Batch 14 decision (account data map) recorded as Accepted.

## 2026-12-20 — Complete data export and deletion, accurate privacy texts (audit Medium batch 14)

- Every table that refers to an account is in one map with what the export and deletion do with it and why; a test
  fails when a new one is missing (NB-037). The export gained the tables it missed, never includes two-step sign-in
  keys, and names lists cut at 10,000 rows. Deletion now removes two-step sign-in, mutes, restricts, reactions, job
  applications and business reviews, and stops the person's listings. DECISIONS 2026-12-20 (account data map), Proposed.
- The in-app retention notice and the privacy policy say what the code does with removed content (180 days) and
  evidence holds (1 year), also after account deletion (NB-316).
- The Ethiopia data protection file no longer claims transfer consent, clauses or AML screening that do not exist
  (NB-317); the DPA template and related pages no longer cite Supabase backups the free plan does not have (NB-319).
- Batch 13 decision (per-person limits) recorded as Accepted.

## 2026-12-20 — Abuse limits and data retention (audit Medium batch 13)

- Posting, commenting, reacting and following have per-person hourly limits (NB-092). DECISIONS 2026-12-20
  (per-person limits), Proposed.
- Liking again, or reacting again, no longer notifies the author again (NB-514; migrate124 `notifications.actor_id`).
- Daily `data-retention` job: audit logs and internal events after a year (except accounts under an evidence hold),
  error events and payment webhook ids after 90 days; account deletion removes the person's email from audit logs
  (NB-089, NB-218). Privacy notice §9 gaps closed.
- The trust and safety framework lists the report reasons that exist and no longer promises a 15-minute response
  (NB-026); the ERD lists every report target type (NB-105).
- Batch 12 decision (hashtags) recorded as Accepted.

## 2026-12-20 — Reviews, hashtags, the audit gate and socket floods (audit Medium batch 12)

- A buyer can review every item of a paid cart order, not only the first one (NB-477).
- Product reviews load 20 at a time with "Show more reviews"; the person's own review is fetched on its own (NB-478).
- A post links at most 10 hashtags in one statement; trending counts different people over the last 7 days and leaves
  out removed posts (NB-512). DECISIONS 2026-12-20 (hashtags), Proposed.
- The npm audit gate fails closed when the audit report is empty or failed, so a registry outage no longer passes it
  (NB-345).
- Each live-chat connection has an event budget and a flooding connection is closed; ids are checked before any query
  (NB-303).
- Batch 11 decision (feature-flag overrides, NB-310) recorded as Accepted.

## 2026-12-20 — Kill switches that stay off, real error counts, honest payment page (audit Medium batch 11)

- Admin feature-flag overrides are kept in the database until changed or cleared, reach every instance within a
  minute, show in the admin list and are audit-logged (NB-310; they were Redis keys that expired after one hour).
- The error-spike alert counts every error, not distinct fingerprints (NB-304; migrate123 `error_counts_minute`).
- The payment return page says paid only when the order is paid, and shows no currency the order lacks (NB-320).
- `/` and the installed app open the feed when signed in (NB-321); `/p/<id>` opens that profile, not the viewer's own
  (NB-322); Privacy & Security shows the real two-step sign-in status instead of "coming soon" (NB-329).
- Batch 10 decision (accessibility lint) recorded as Accepted.

## 2026-12-20 — Accessibility lint, field labels and launcher motion (audit Medium batch 10)

- The frontend lint runs the jsx-a11y recommended rules as errors and fails on any warning (NB-070). Fixed what they
  found: modal backdrops and sheets (the panel is the dialog; the backdrop is a mouse shortcut), Escape closes the
  header menus, the mobile drawer and the guest sign-up sheet, keyboard buttons for the DevOps rows and the field-mapper
  key chips, named pagination links and alert titles. DECISIONS 2026-12-20 (accessibility lint), Proposed.
- Fields that showed only a placeholder have names: password change (visible labels, `autocomplete`, named eye
  buttons), display name, header and map search, the Search page, the post composer, order updates, returns and refunds,
  and the price alert (NB-072).
- The page-guide and AI launchers flip once, in under five seconds, and the AI launcher's name contains its visible
  words; the signed-in axe scan no longer leaves them out (NB-073).

## 2026-12-20 — Search speed, scheduled jobs and strict types (audit Medium batch 9)

- Scheduled jobs run on one instance at a time: in-process timers and the scheduled-jobs workflow share one lease per
  job (NB-081; new `lib/jobLease.ts`).
- Showroom and business search use indexes (NB-084; migrate122, built without locking tables).
- The frontend's own `tsconfig.json` is strict; the last 11 strict errors (all in tests) are fixed (NB-057).
- Batch 8 decision (sessions and sign-up) recorded as Accepted.

## 2026-12-20 — Sessions, sign-up and outbound requests (audit Medium batch 8)

- Refresh tokens work once (atomically); a reused token ends that whole sign-in and is audit-logged; a sign-in lasts at
  most 30 days (NB-079; DECISIONS 2026-12-20 sessions, Accepted).
- Sign-up answers the same whether or not an address has an account and emails the owner instead (NB-078; same entry).
- Showroom data sources and webhooks are protected against DNS rebinding, with a body cap and deadline (NB-080).
- Redis commands time out after 2 s (NB-083).
- Batch 7 decision (billing) recorded as Accepted.

## 2026-12-20 — Billing, privacy and reliability (audit Medium batch 7)

- Stripe plans: a failed renewal no longer extends the paid period, unknown statuses count as unpaid, and a cancelled
  plan ends when Stripe ended it (NB-570). A duplicate paid checkout is cancelled and refunded; checkout reuses the stored
  customer (NB-571). DECISIONS 2026-12-20 (billing), Accepted.
- Expired stories take their photo or video with them (NB-305); the privacy policy retention row is updated.
- Browser error reports are scrubbed of emails, phone numbers and tokens on both sides, capped at 10 a page, and no
  longer include `console.error` output (NB-340).
- Email sending cannot hang: Resend 10 s timeout, pooled SMTP with timeouts (NB-312).
- Batch 6 decision (money safety) recorded as Accepted.

## 2026-12-20 — Money safety (audit Medium batch 6)

- Withdrawals and payment-account changes need a fresh "confirm it is you" (password, authenticator code, or an
  emailed code), are limited and checked, and the owner is emailed (NB-315, NB-575; DECISIONS 2026-12-20, Accepted).
- Admin changes to someone else's order follow a short list of allowed moves, need a reason and are audit-logged (NB-552).
- Cash-on-delivery orders are capped per buyer and product and expire after 7 days, giving the stock back (NB-551).
- Batch 5 decision (lockout and Telegram linking) recorded as Accepted.

## 2026-12-19 — Sign-in and integration safety (audit Medium batch 5)

- Sign-in answers no longer show whether an account exists; a lockout from one network no longer locks the owner
  out everywhere (NB-375; DECISIONS 2026-12-19, Accepted).
- Google sign-in needs a one-time nonce from the server (NB-330).
- Telegram is linked through the bot with a one-time link; typed chat ids are refused and earlier ones get no
  alerts until linked again (NB-530; migrate121; DECISIONS 2026-12-19, Accepted).
- Live location goes to the business the owner chose (NB-531). NB-499 was the same bug as NB-525, fixed earlier.

## 2026-12-19 — Moderation cannot be bypassed (audit Medium batch 4)

- Admin powers on someone else's data need two-factor sign-in, as the admin tools do, and are audit-logged (NB-505).
- Reported, held or removed posts, comments and messages cannot be edited or deleted by their author until reviewed;
  deleting a post or comment with a kept reply hides it instead of deleting the reply (NB-506, NB-550; DECISIONS
  2026-12-19, Accepted).
- Post edits, comments, comment edits and message edits get the content check (NB-507).

## 2026-12-19 — Abuse limits on uploads, stories, push and polls (audit Medium batch 3)

- Uploads record who sent them (`migrate120`). Deleting an account, or purging removed content, deletes only that
  person's own files, so someone else's photo referenced in a post survives (NB-576). Older files used by two or
  more accounts are kept (DECISIONS 2026-12-19, Accepted).
- Stories take only the person's own uploads, an image or video type and one emoji per reaction (NB-532).
- Push subscriptions only on browser push services, valid keys, at most 10 per account, a 10 s send timeout (NB-529).
- Poll votes cast at the same moment all count, and counts match the total (NB-509).
- Verification documents: 10 uploads an hour and at most 4 unsent files per account (NB-473).

## 2026-12-18 — Who sees what (audit Medium batch 2)

- Message search and pinned messages leave out messages deleted or cleared for the person (NB-549).
- Mutual friends leaves out blocked people, and suggestions leave out people who turned off "appear in search"
  (NB-481).
- Trending holds only public authors' posts and, per viewer, drops blocked, hidden and muted ones; suggested
  people respect "appear in search"; polls follow the author's "who sees my posts" and blocks (NB-504).
- Browsing profiles respects "appear in search" and blocks and returns at most 60 (NB-508).

## 2026-12-18 — Privacy and data-exposure fixes (audit Medium batch 1)

- Saved messages need membership of the chat (NB-548); the public Chapa callback no longer returns the order with
  buyer details (NB-553); order-confirmation and digest emails escape member text and subjects drop line breaks
  (NB-306); cart, wishlist and price alerts only take and show visible products (NB-476).
- Push: turning it off works (NB-527); a shared browser's subscription moves to the account signed in, and sign-out
  drops it (NB-528). Found on the way: subscribing had always failed with 500 because the table had no unique
  endpoint; `migrate119` adds it.
- Verification decisions: approve only from pending, reject of an approved request removes the badge, one
  transaction (NB-474). Found on the way: badge grant/revoke also changed `users.is_verified`, the email check,
  so revoking a badge sent people back through email verification and blocked password reset; badge changes now
  touch the profile only.

## 2026-12-18 — Withdraw identity verification

- The profile's verification card can withdraw a pending request or delete the ID photos after a review; the photos
  are deleted at once (after an evidence hold, if one applies). The badge stays after a review (owner decision).

## 2026-12-18 — Identity documents deleted 30 days after review (audit NB-472)

- Verification selfies and ID documents are deleted 30 days after approval or rejection; uploads never submitted
  after 24 hours; account deletion now removes every verification upload, not only the submitted pair. Admin
  approvals, rejections and document views are audit-logged, and granting a badge from the admin screen closes the
  pending request. Privacy Policy §9 and the in-app notice updated (DECISIONS 2026-12-18, Accepted).

## 2026-12-18 — Accessibility: dialogs, Stories, quote form, page titles (audit NB-297 to NB-300)

- Hand-built modal dialogs keep keyboard focus inside and return it on close (`useDialogFocus`), now also the
  messaging dialogs, photo viewer and chat members. The Stories viewer can be paused (button, press and hold),
  works with Escape and the arrow keys and is a labelled dialog. The public site's "Get a quote" form has labelled
  fields, autofill hints, an Ethiopian phone example and a sign-in link back to the site. About 48 pages that all
  read "Nodbusiness" now have their own title; signed-in pages are marked noindex.

## 2026-12-18 — Feed performance (audit NB-013, NB-014)

- The ranked home feed scores only the newest 500 visible posts of the last 7 days, then shows older posts newest
  first by keyset, so each request reads a bounded number of rows (DECISIONS 2026-12-18, Proposed). The Business
  feed's nearest first now finds the nearest businesses in SQL instead of among the newest 300.

## 2026-12-18 — Backup and safety jobs no longer green when nothing ran (audit NB-296, NB-301)

- The daily `database-backup` job now answers `500` when a run made no durable backup (skipped or left on local
  disk), so the scheduled-jobs run goes red. The scheduled-jobs, storage-backup and restore-drill workflows fail
  when their secrets are missing, unless the repository variable `ALLOW_UNCONFIGURED_SAFETY_JOBS` is `true`
  (DECISIONS 2026-12-18, Proposed). The 50-hour backup page (owner decision 10) is unchanged; a 26-hour page is
  recommended to the owner.

## 2026-12-18 — Audit request-limit deviation accepted

- The owner accepted the 26-vs-25 public request deviation of audit NB-AUDIT-20261218-0023 (DECISIONS
  2026-12-18). The prompt's limit is unchanged, and the owner chose to keep it for future audits: 25 requests,
  app hosts only, no provider pricing or terms pages.

## 2026-12-18 — Audit scope: `folder/` excluded (owner instruction)

- Audits and their QA runs no longer open or raise findings about `folder/`, which holds the owner's
  production-ready documents; they cover the working app (nodbusiness.vercel.app and what it uses) only
  (DECISIONS 2026-12-18, Accepted). Rule added to the audit prompt, the QA prompt (blocking test A0) and the prompt
  README; nothing in `folder/` changed.

## 2026-12-18 — Global audit prompt, report QA prompt and six proposed release gates

- Added `note/2026-12-18-global-audit-prompt/`: a read-only, file-by-file and page-by-page audit prompt, a QA (test)
  prompt for its report, and repository inventories at commit `0581839`. No application change.
- Six release gates recorded as Proposed (DECISIONS 2026-12-18). Found while preparing: the repository is public on
  GitHub, although the docs describe it as private.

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
