# backend/routes/directOrders

<!-- AUTO-STUB  2026-10-16 — curate narrative below -->

## 1. What is this?

**Express API route module.** Newly added module — narrative pending curation.

Size: roughly 412 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?


### Endpoints (13)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/direct-orders/checkout-info` | optional | 150 |
| `POST` | `/api/direct-orders/requests` | optional | 244 |
| `POST` | `/api/direct-orders/bookings` | optional | 323 |
| `POST` | `/api/direct-orders/` | optional | 403 |
| `GET` | `/api/direct-orders/link/:token` | public | 515 |
| `POST` | `/api/direct-orders/link/:token/report-payment` | public | 550 |
| `POST` | `/api/direct-orders/:id/report-payment` | auth | 558 |
| `POST` | `/api/direct-orders/:id/confirm-payment` | auth | 568 |
| `POST` | `/api/direct-orders/:id/reject-payment` | auth | 585 |
| `POST` | `/api/direct-orders/:id/set-price` | auth | 604 |
| `POST` | `/api/direct-orders/:id/decline-request` | auth | 633 |
| `GET` | `/api/direct-orders/link/:token/receipt` | public | 657 |
| `GET` | `/api/direct-orders/:id/receipt` | auth | 665 |

## 4. What does it touch?

**Source:** `backend/routes/directOrders.ts`

## Rules added by QA pass 2 (24 Dec 2026)

- `confirm-payment` and `set-price` refuse an order whose hold has lapsed (`payment_expires_at` passed): 409
  `HOLD_LAPSED`. Its room, seat or time is already free for others; the customer orders again.
- A gift order saves the terms the buyer saw (kind, value or visits, days valid; `migrate139`). The code is
  issued from those when the payment is confirmed, even if the owner has edited or withdrawn the offer since
  (DECISIONS 2026-12-25). The validity starts at the confirmation.
- `resend-gift-code` issues the first code for a paid gift order that has none (a fault after the payment was
  confirmed), instead of answering 409.
- The receipt form accepts at most 4 text fields of 1 KB and 5 parts; more answers 400.

See `note/2026-12-24-qa-pass/README.md`, pass 2.

## Limits on free holds (DECISIONS 2026-12-25)

The four capacity bookings (`/bookings`, `/tour-bookings`, `/enrolments` for a class, `/appointments`) call
`checkContactHolds` (`lib/bookingHolds.ts`) inside their transaction: at most 3 open unpaid bookings and 10 places per
customer per business, otherwise 429 `HOLD_LIMIT`. A guest's booking is marked `unconfirmed_until` (30 minutes), and the
emailed link carries a code. `POST /link/:token/confirm-contact` clears the mark and tells the business. The expiry job
closes unconfirmed bookings quietly, and when the email cannot be sent the mark is cleared.

## Cash-on-delivery expiry (25 Dec 2026, QA pass 2 D-6)

`expireStaleDirectOrders` also closes a cash-on-delivery order (`payment_provider = 'cod'`) still `pending` after its
`payment_expires_at` (7 days after it was placed; `routes/orders.ts`), frees its stock and tells the seller and the
buyer that it was not confirmed. Nothing was charged.
