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
