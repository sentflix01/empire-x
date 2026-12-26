# QA pass, 24 Dec 2026

> Last reviewed: 2026-12-24

The owner asked for a QA pass on the main flows after the feature clips ("QA pass on the app", 24 Dec 2026). Everything
ran on the local stack (`note/2026-11-05-international-audit/scripts/local-stack.sh`), never on hosted services. The
plan put the newest code first: the website sections of 24 Dec (waiting list, loyalty card, memberships, latest news),
the deletion summary and the data download.

## What was run

| Check | Result |
|---|---|
| Backend `npm run test:db` (112 suites, 922 tests) | 921 passed. 1 failed because of the environment: `appeals.db.test.js` needs a database with no other admins, and the local database holds the E2E seed admin. CI uses a fresh database. |
| Frontend e2e, project `chromium` (123 tests), against `next dev` | 107 passed, 9 skipped, 7 failed. |
| The same 7 specs (21 tests) as CI runs them: production build, `E2E_ALLOW_API_MOCKS=1`, `ALLOW_E2E_SEED=1` | 21 passed. The failures came from the dev server: mocked pages that the server looks up, the seed flag, and the typing-speed budget measured on a dev build. |
| Server review of the new routes: waiting list, loyalty, memberships, site news, deletion summary, data download | 6 findings, below. |
| Flows in the browser with database checks: tracking number, `/track`, guest booking and `/order/<token>`, price and payment confirmation, tours, classes, rentals, gift cards, quotes and jobs | Passed while the feature clips were recorded the same day (`frontend-next/scripts/promo/real/capture-track.mjs`, `capture-kinds.mjs`); nothing needed a fix. |

## Findings

| # | Severity | Finding | Status |
|---|---|---|---|
| Q-1 | High | **Waiting list: the daily email limit could be reset.** The limit of 30 emails a day counts people already told by email. Anyone with an entry's id could delete it without signing in, told or not, so the count went back down (`DELETE /api/showrooms/:id/waiting-list/:entryId`). A Pro owner could repeat join → tell → delete and send about 960 unverified emails a day from one address, with their own text in the subject. That uses up the free email allowance that sign-in codes need. OWASP API6:2023, OWASP A04:2025. | **Fixed:** `leave` deletes only entries still waiting (`backend/lib/waitingList.ts`). Test: "cannot reset the daily email limit…". |
| Q-2 | Medium | **A seller could block a member from deleting their account.** `PUT /api/orders/:id {"status":"processing"}` was allowed on a paid membership. The deletion check and the job that completes finished memberships know only `paid`/`confirmed`, so the member's account stayed blocked by an "open order" forever. GDPR Art. 17, ISO/IEC 25010:2023 reliability. | **Fixed:** processing, shipped and delivered are refused for memberships (`backend/routes/orders.ts`). Test in `memberships.db.test.js`. |
| Q-3 | Low | **Waiting list: sending worked after the paid plan ended.** `tell` checked the plan level but not the paid period. The comment in the code says sending is part of Pro. OWASP A01:2025. | **Fixed:** `tell` needs a running paid plan (`backend/routes/waitingList.ts`); the owner still sees the list. Test: "sends nothing once the paid plan is over…". |
| Q-4 | Low | **Waiting list: a 21-character phone gave a server error.** The pattern allowed 21 characters, the column 20. ISO/IEC 25010:2023 reliability. | **Fixed:** the phone is checked for at most 20 characters, and the error now says "Enter a valid phone number". Test in "checks what is written". |
| Q-5 | Medium | **Waiting list: one website or one owner can take everything.** 2000 made-up phone numbers fill a list, so real visitors see "list full". The join limit is 10 per 15 minutes per address, so this takes about 2 days from one address and less from a few. One owner can also use all 30 of the platform's daily emails. OWASP API6:2023. | **Fixed** after the owner's answer ("Apply both"): see below. |
| Q-6 | Low | **Waiting list: joining tells whether someone is already listed.** A duplicate gets `entry_id: null`, a new person an id, so typing someone's email or phone shows whether they wait for this item. OWASP API3:2023. | **Fixed** after the owner's answer ("Apply both"): see below. |

Checked and fine: owner checks and scoping by business on all six areas (IDOR), unique keys and locks against double
stamps, joins and starts, plan levels on joining, cards and membership orders, no mass assignment, site news shows no
author data, the deletion summary shows only the caller's own counts, and the data download leaves out other customers'
cards, memberships and waiting entries. The guest order link (`/api/direct-orders/link/:token`) uses hashed tokens with
a length check and a rate limit. Tracking (`/api/track/:ref`) shows only the steps and the business, with a rate limit.

## Owner's answer (24 Dec 2026, "Apply both")

- **Q-5:** one website uses at most 10 of the 30 daily emails (`SITE_EMAILS_PER_DAY`) and takes at most 200 new people
  in 24 hours (`SITE_JOINS_PER_DAY`; then 429 `list_busy`). Tests: "stops at the platform limit when other websites used
  the emails", "takes at most a day's new people per website…", and the per-website share in "…stops at the daily email
  limit".
- **Q-6:** someone already waiting gets an id-shaped answer that removes nothing. Test: "adds a person once…".
- Recorded in `project-brain/DECISIONS.md`, "Waiting list section (Pro)", points 6 to 8.

## Recommendations as first written


- **Q-5, recommended:** a per-website share of the daily emails (for example at most 10 of the 30 per website a day)
  and at most 200 new people per website a day. Both are numbers in `lib/waitingList.ts` and easy to change. The other
  option is to verify each email address before it counts, which costs a second email per person.
- **Q-6, recommended:** answer a duplicate with an id-shaped value too, so a join no longer tells. The browser's "you are
  on the list" check then says not waiting for that value, which is true for this browser. It is a small change.

## Pass 2: older flows that handle money and safety (24 Dec 2026)

The owner chose "QA the older flows" next. Three read-only reviews covered payments and subscriptions, coupons, gift
cards and bookings, and moderation and admin. Each finding below was checked again in the code before it was fixed.
The tests are in `backend/test/db/qaPass2*.db.test.js`.

### Fixed

| # | Severity | Finding | Fix |
|---|---|---|---|
| R-1 | High | **Held evidence could be deleted.** A post, comment, group chat or review under a child-safety evidence hold could be deleted by its owner, and foreign keys cascaded the held rows with it. OWASP A04:2025. | Deleting content that is held, or that contains held content, answers 423 `EVIDENCE_HOLD` (`deletionHitsHold` in `lib/moderation.ts`). |
| R-2 | High | **An admin could decide a report about their own content.** `dismiss` restored their own hidden post and released its hold. Only warn and ban were refused. OWASP A01:2025. | Every action on a report about the admin's own content or account is refused (`SELF_ACTION`). |
| R-3 | High | **A hidden review could be undone.** The reviewer could delete it and write a new one, or edit its text. | A hidden review cannot be deleted, edited or replaced by its writer (409 `REVIEW_HIDDEN`). |
| R-4 | High | **The daily limit on urgent reports was racy.** Parallel child-safety reports each counted only committed rows, so many could hide content at once. | Each reporter's urgent reports are counted under an advisory lock. |
| R-5 | Medium | **Expired holds could be confirmed.** After a booking hold lapsed, its room, seat or time was free for others, but the seller could still confirm or price the old order until the expiry job ran, which caused double booking. | Confirm and set-price refuse a lapsed hold (409 `HOLD_LAPSED`). This matches DECISIONS 2026-12-22: the order closes after its window. |
| R-6 | Medium | **A paid gift card could be left with no code for good.** If issuing the code failed after the payment was confirmed, both a second confirm and a resend answered 409. | Resend issues the first code for a paid order that has none. |
| R-7 | Medium | **Sellers saw the guest's idempotency key.** Replaying it returned the guest's private order link. OWASP API3:2023. | The key is removed from every order the API returns. |
| R-8 | Medium | **A buyer could block a calendar.** "Disputed" was allowed on a booking confirmed without payment, which held the place with no way out for the seller. | A dispute needs a confirmed payment; otherwise the buyer cancels. |
| R-9 | Medium | **Simultaneous status changes could leave a live order with released stock** (a cancel and a confirm at the same moment). | A status change applies only while the order still has the status it was decided on. |
| R-10 | Medium | **A business's first two paid plan payments at once counted as one month**, because there was no subscription row to lock yet. | The business row is locked first (`lib/subscriptionPayments.ts`). |
| R-11 | Medium | **An admin could ban another admin**, become the only admin and then review their own decisions' appeals. | Admins are demoted first (`TARGET_IS_ADMIN`), as in moderation. The self-ban check now ignores letter case. |
| R-12 | Medium | **"Underage" decisions could be reviewed by the same admin.** Only child safety needed a second admin. | `underage` is added to `SECOND_ADMIN_ONLY_REASONS`. |
| R-13 | High | **The receipt upload read unlimited form fields into memory** before the order link was checked, so anyone could exhaust the process's memory. OWASP API4:2023. | The form now has limits on fields, parts and field size. |

### Needs the owner (not built)

| # | Finding | Recommendation |
|---|---|---|
| D-1 | **Done 25 Dec 2026** (owner: "3 holds, 10 places", "Yes, 30-minute hold"; DECISIONS 2026-12-25). **Guests can hold all of a business's capacity for free.** One request holds every room for 30 nights for 48 hours, or 50 tour seats; free classes and pay-at-visit times are held with no expiry check. The only limit is 10 requests per 15 minutes per address. | Cap open unpaid holds per email or phone and per business (for example 3 open holds and 10 rooms or seats per contact), and have the business confirm large holds. Verifying the email first is safer, but uses the small free email allowance. |
| D-2 | **Done 25 Dec 2026** (owner: "Coupon reservation"; DECISIONS 2026-12-25). **A single-use coupon can be used by many unpaid orders.** The use is counted when the seller confirms the payment (the decision of 2026-10), so many orders can be placed before one is paid. | Reserve the use when the order is placed, and give it back when the order is cancelled or expires. The cost: an unpaid order holds the code for up to 7 days. |
| D-3 | **Done 25 Dec 2026** (owner: "Gift card terms"; DECISIONS 2026-12-25). **Gift card terms can change after the order.** The code is issued from the offer as it is at confirmation. | Save the value, visits and validity on the order when it is placed (one migration). |
| D-4 | **Done 25 Dec 2026** (owner: "Admin audit records"; DECISIONS 2026-12-25). **Several admin actions write no audit row:** verification approve and reject, review hide and show, feature flags, admin deletion of messages and posts. | Write an audit row for each, and make admin deletions soft removals. This is a larger change, best in its own PR. |
| D-5 | **Done 25 Dec 2026** (owner: "Appeal reversals"; DECISIONS 2026-12-25). **A reversed appeal can lift an unrelated ban**, and **content removed by a reversed warn or ban is not restored.** Moderation purges also ignore files that a held item shares. | Record the source of each ban, restore on reversal, and keep held files. These need their own PR and tests. |
| D-6 | Smaller items: a retried gift-card redemption can deduct twice (no idempotency key); quotes reveal whether a coupon is valid at a higher rate than the coupon check; COD orders skip option prices and hidden-business checks, and never expire; either party can rewrite buyer contact fields; both Stripe webhooks share one event-id table; appeal-code attempts are counted after the check. | **Done 25 Dec 2026** (owner: "Start the smaller fixes"). All six fixed; migrate141; DECISIONS 2026-12-25 "QA pass 2 smaller fixes" (the 7-day COD window and buyer-only contact edits were confirmed by the owner); tests in `backend/test/db/qaPass2SmallFixes.db.test.js`. |
