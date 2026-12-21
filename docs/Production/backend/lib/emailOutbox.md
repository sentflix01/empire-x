# backend/lib/emailOutbox

> Last reviewed: 2026-12-21

## 1. What is this?

**Shared backend library.** Transactional emails that are stored before they are sent, so a mail-provider failure
delays an email instead of losing it (audit NB-086).

## 2. Why does it exist?

Order emails were sent straight to Resend or SMTP with `.catch(() => undefined)`. A provider outage, a timeout or a
deploy mid-send lost the email, and nothing recorded it. The BullMQ queue that could retry them is off (no Redis).

## 3. What does it do?

- `queueEmail(to, subject, html, kind)` inserts an `email_outbox` row, claims it and sends it at once. It never
  throws. If the database fails, it sends directly once instead, so the outbox cannot make delivery worse.
- `drainEmailOutbox()` is the `email-outbox` job (every 15 minutes, in process and from `scheduled-jobs.yml`). It:
  - releases claims older than 15 minutes (a crashed send);
  - sends due rows one at a time, after 1, 5, 30, 120 and 360 minutes; after 6 tries a row is `failed`;
  - deletes sent rows after 7 days and failed rows after 30.
- A row is claimed (`status = 'sending'`, `attempts + 1`) before it is sent, and the job uses
  `FOR UPDATE SKIP LOCKED`, so overlapping runs never send one email twice. The only possible duplicate is after a
  crash between the provider accepting a message and the row being marked sent.
- Once sent, `html` is cleared (it holds order details); the row stays as a delivery record until its retention ends.
- `lib/alerts.ts` raises `email_outbox_failed` when emails failed every try in the last 24 hours.

Used by: order confirmations (`routes/orders.ts`), direct and guest order emails (`routes/directOrders.ts`), and the
cancellation notice when an admin closes a seller account (`routes/admin.ts`). Other emails (sign-in codes, alerts,
digests) still send directly: a sign-in code is useless after its expiry, and admin alerts must not depend on the
outbox they report on.

## 4. What does it touch?

`email_outbox` (`db/migrate125.js`), `utils/mailer.ts` `sendCustomEmail`. Tests: `backend/test/db/emailOutbox.db.test.js`,
`backend/test/alerts.test.js`, `backend/__tests__/inProcessJobs.test.ts`.
