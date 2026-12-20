# backend/routes/subscriptions

<!-- AUTO-STUB  2026-08-29 — curate narrative below -->

## 1. What is this?

**Express API route module.** Newly added module — narrative pending curation.

Size: roughly 385 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Stripe billing rules since audit NB-570/NB-571 (Dec 2026):
- A new checkout reuses the business's stored Stripe customer. Checkout is refused while a plan is active, trialing or past due.
- A second checkout that completes while the business already pays (two tabs, a retry) is cancelled at Stripe and its payment refunded (reason `duplicate`); the first subscription is kept and the audit log records `subscription.duplicate_cancelled`.
- `customer.subscription.updated` moves the paid period on only when the status is active or trialing. A failed renewal (past_due, unpaid) keeps the period that was paid for, so access ends with it. Statuses the code does not know count as past_due.
- `customer.subscription.deleted` ends the period when Stripe ended the subscription (`ended_at`), never later than the stored end.


### Endpoints (5)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/subscriptions/plans` | public | 88 |
| `GET` | `/api/subscriptions/my` | auth | 124 |
| `POST` | `/api/subscriptions/create` | auth | 159 |
| `POST` | `/api/subscriptions/cancel` | auth | 263 |
| `POST` | `/api/subscriptions/webhook` | public | 307 |

## 4. What does it touch?

**Source:** `backend/routes/subscriptions.ts`
