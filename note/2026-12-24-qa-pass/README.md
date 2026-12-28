# QA pass, 24 Dec 2026

> Last reviewed: 2026-12-27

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

## Pass 3: accounts, messaging and social, business websites and search (27 Dec 2026)

The owner chose "QA pass 3" next. Three read-only reviews covered the flows not reviewed in passes 1 and 2:
- accounts (`auth.ts`, `mfa.ts`, `profiles.ts`, `friends.ts`);
- messaging and social (`messages.ts`, `socket.ts`, stories, notifications, polls, comments and reactions);
- business websites, uploads and search (`showrooms.ts`, uploads, share preview, search, suggestions, hashtags,
  trending, feed).

They checked against OWASP ASVS 5.0 L2, the API Security Top 10:2023 and the Top 10:2025. Known items (NB-078, NB-079,
F-018, F-034, F-058, passes 1 and 2) were left out. I checked each finding below again in the code. T-1 was also
reproduced on the local stack. The owner chose "High and medium" (27 Dec 2026): T-1 to T-9 are fixed, and T-1 was reproduced again on the local stack after the fix (no code for the verified account; the same answer for an unknown email). The owner also accepted the four recommendations below ("Accept all four"); they are built in a separate change.

### What was run

| Check | Result |
|---|---|
| Backend `npm run test:db` (122 suites, 990 tests) | 989 passed. The 1 failure is the known local-only one (`appeals.db.test.js` needs a database with no other admins; it passes in CI). |
| Frontend e2e, project `chromium`, the 8 specs for these areas (auth, signup, Google sign-in, chat, website flow, website sections, website history, signed-in accessibility), against a production build with `E2E_ALLOW_API_MOCKS=1` and `ALLOW_E2E_SEED=1` | 46 passed. |
| T-1 on the local stack: a verified account, `POST /api/auth/resend-otp`, then `POST /api/auth/verify-otp` | A new code was stored and accepted for checking ("Invalid verification code"). An unknown email answers 404 "User not found". |

### Findings

High:

| # | Finding | Where | Recommended fix |
|---|---|---|---|
| T-1 | **Done 27 Dec 2026** (owner: "High and medium"; DECISIONS 2026-12-27). **The sign-up code can be used to sign in to any verified account, with no per-account limit.** `resend-otp` sends a fresh code to verified accounts too, with no hourly cap, and `verify-otp` signs in on a match. Each new code gets 10 fresh guesses, and none of the login lockouts apply. Many IP addresses make takeover of an account without two-factor realistic, and every round emails the victim. The 404 for an unknown email also reveals which accounts exist. ASVS V6.3.1, V6.6.3; API2, API4:2023; A07:2025. | `routes/auth.ts` `resend-otp` and `verify-otp` | Act only on unverified accounts (in the query), give `resend-otp` the hourly per-address cap of `/login-code`, and answer unknown and known emails the same way. |
| T-2 | **Done 27 Dec 2026** (owner: "High and medium"; DECISIONS 2026-12-27). **Guests can read hashtagged personal posts, including from private profiles.** `GET /api/hashtags/:name` has no visibility or block filter; the tag names are listed by `/trending`. `/:name/posts` filters guests but not members (profile visibility, blocks). API1, API3:2023; A01:2025. | `routes/hashtags.ts` | The same filters as the feed: `guestPostSql` for guests, `feedFilterSql(viewer)` for members, on both routes. |
| T-3 | **Done 27 Dec 2026** (owner: "High and medium"; DECISIONS 2026-12-27). **Search returns posts that profile visibility and blocks should hide.** The posts part of `/api/search` filters only removed and seed posts. People search already respects blocks and "appear in search". | `routes/search.ts` (posts queries) | Add `feedFilterSql` and `announcementLiveSql` to the three posts queries. |

Medium:

| # | Finding | Where | Recommended fix |
|---|---|---|---|
| T-4 | **Done 27 Dec 2026** (owner: "High and medium"; DECISIONS 2026-12-27). **Wrong sign-in codes are counted after the check**, so a burst of parallel guesses gets past the 5-try and hourly limits (the race fixed for appeal codes in D-6). It also affects the two-factor step, which needs the password first. | `routes/auth.ts` `/login-code/verify`, `/mfa/verify` | Count first, atomically, and compare only while under the limit. |
| T-5 | **Done 27 Dec 2026** (owner: "High and medium"; DECISIONS 2026-12-27). **A removed group member gets the group's live messages again** if their connection drops and recovers within 2 minutes. Socket.IO restores the old rooms and replays missed events, and membership is not checked again. ASVS V8.3.1; API1:2023. | `socket.ts` (`connectionStateRecovery`) | When `socket.recovered`, check each restored `conv:` room and leave those the user is no longer in. |
| T-6 | **Done 27 Dec 2026** (owner: "High and medium"; DECISIONS 2026-12-27). **Hidden or removed comments can still be edited and reacted to by their author**, so the text a reviewer sees, or a restored comment, can be rewritten. Posts and messages already refuse this. | `routes/posts.ts` comment edit and reactions | Add `removed_at IS NULL` to the lookups and answer 404, as posts do. |
| T-7 | **Done 27 Dec 2026** (owner: "High and medium"; DECISIONS 2026-12-27). **People suggestions can show other users' email addresses** (as the name when no name is set), and include unverified, banned, deleted, blocked and "not in search" accounts. API3:2023; GDPR Art. 5(1)(c), 25. | `routes/suggestions.ts` | Never fall back to the email; filter verified, active, not blocked, `searchable`. |
| T-8 | **Done 27 Dec 2026** (owner: "High and medium"; DECISIONS 2026-12-27). **The unfiltered profile list (`GET /api/profiles`) lists everyone**, up to 500 at a time, ignoring "appear in search" and blocks. The app never calls it without a filter. | `routes/profiles.ts` | For anyone but an admin, require `user_id` or `user_ids`. |
| T-9 | **Done 27 Dec 2026** (owner: "High and medium"; DECISIONS 2026-12-27). **Trending shows the top posts of private and followers-only profiles** to every member, and suggested people ignore "appear in search". | `routes/trending.ts` | Public authors only in the shared cached list; filter `searchable`. |

Low:

| # | Finding | Where | Recommended fix |
|---|---|---|---|
| T-10 | **Done 28 Dec 2026** (DECISIONS 2026-12-28). "People you may know" (`/api/friends/mutual`) includes blocked and "not in search" people, and the query grows with every follower of everyone you follow. | `routes/friends.ts` | Add block and `searchable` filters; cap the work per followed account. |
| T-11 | **Done 28 Dec 2026** (DECISIONS 2026-12-28). Message search, pins and reactions show messages the user deleted for themselves ("Delete for me", "Delete chat for me"). | `routes/messages.ts` search, pins | Add `visibleToSql` as the message list does. |
| T-12 | **Done 28 Dec 2026** (DECISIONS 2026-12-28). Saving a message checks only that it exists, so anyone with a message id can read its current text through Saved. The Save button was removed from the app (DECISIONS M5). | `routes/messages.ts` `/saved` | Check membership when saving and when listing, or retire the endpoint. |
| T-13 | **Done 28 Dec 2026** (DECISIONS 2026-12-28). In a direct chat, a blocked person can still react to and pin messages, and it reaches the other person live. | `routes/messages.ts` reactions, pins | Refuse with `postRefusal` as sending does. |
| T-14 | The 3-pin limit per chat is only in the browser. | `routes/messages.ts` pins | Enforce it on the server. **Done 27 Dec 2026** (with T-23). |
| T-15 | **Done 28 Dec 2026** (DECISIONS 2026-12-28). `/api/messages/inquiry` without a business opens a direct chat in the main inbox, skipping Message Requests. | `routes/messages.ts` `/inquiry` | Put chats from people the receiver does not follow in Requests, as `find-or-create` does. |
| T-16 | **Done 28 Dec 2026** (DECISIONS 2026-12-28). Poll counts can lose votes when two people vote at the same moment (the counts are read and written back as JSON), and polls skip post visibility and blocks. | `routes/polls.ts` | Count from `poll_votes`; apply the post visibility filters. |
| T-17 | **Done 28 Dec 2026** (DECISIONS 2026-12-28). A story's view count goes up on every view by the same person; replies have no block filter and no limit. | `routes/stories.ts` | Count only new views; filter and page replies. |
| T-18 | **Done 28 Dec 2026** (DECISIONS 2026-12-28). The general upload route has no limit on form fields or parts (the class fixed in R-13). | `middleware/upload.ts` | Add `files`, `fields`, `parts` and `fieldSize` limits. |
| T-19 | **Done 28 Dec 2026** (DECISIONS 2026-12-28). Creating a website returns the raw database error (for example a bad id, or a slug taken in a race). API8:2023. | `routes/showrooms.ts` create | Log it, return a generic message, and answer 409 for a taken slug. |
| T-20 | **Done 28 Dec 2026** (DECISIONS 2026-12-28). `GET /api/messages/conversations?business_id=` always fails (a missing `$` in the SQL). The app does not send it today. Comments on a post are returned all at once, with no page limit. | `routes/messages.ts`, `routes/posts.ts` | Fix the placeholder; page the comments. |
| T-25 | Found while planning the fixes: voting in a poll breaks the post card, because the app reads `options` and the API answers `poll_options`. The app has no way to create a poll today. **Done 28 Dec 2026** (DECISIONS 2026-12-28). | `components/feed/PostCard.tsx` | Read `poll_options`; show why a vote was refused. |

### Needs the owner (product or privacy choices)

| # | Question | Recommendation |
|---|---|---|
| T-21 | **Profile pages and blocks.** A blocked person can still open the full profile. Instagram, Facebook and X hide it. DECISIONS 2026-10-18 lists where blocks apply, and profile pages are not named. | Hide it both ways (answer "not available"). **Done 27 Dec 2026** (owner: "Accept all four"; DECISIONS 2026-12-27, owner choices). |
| T-22 | **"Followers only" posts.** Anyone can follow at once and then read them; nothing asks the owner. Instagram and X use follow requests for this. | Let the owner remove a follower now (small), then follow requests for "followers only" profiles. **Remove follower done 27 Dec 2026** (owner: "Accept all four"; DECISIONS 2026-12-27, owner choices). **Follow requests: server done 28 Dec 2026, screens follow** (DECISIONS 2026-12-28, "Follow requests"); personal stories now follow the same setting. |
| T-23 | **Pins in groups and channels.** Any member, including a channel subscriber, can pin and unpin for everyone. | Admins only in channels and groups; both people in a direct chat. **Done 27 Dec 2026** (owner: "Accept all four"; DECISIONS 2026-12-27, owner choices). |
| T-24 | **Two-factor for Google-only accounts** can be turned on with just a signed-in session (no password exists), so a stolen session can lock the owner out. | Ask for a fresh Google sign-in or an emailed code first, and count failures on `/disable` and `/recovery-codes`. **Done 27 Dec 2026** (owner: "Accept all four"; DECISIONS 2026-12-27, owner choices). |

Two smaller questions go with T-7 and T-17: should people who turned off "appear in search" still be suggested
(recommended: no), and should story replies be private to the story's author, as on Instagram and WhatsApp
(recommended: yes).
