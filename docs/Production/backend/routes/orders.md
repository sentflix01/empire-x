# backend/routes/orders.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Money core: COD order creation (field allowlisted), order status transitions role-scoped buyer vs seller, Stripe Checkout sessions (multi-seller cart, server-side pricing, rounding adjustment line), Stripe webhooks (atomic idempotency claim, fulfillment, refunds, wallet topups) and Chapa checkout + verify callback + sandbox pages + status polling. A validated profile-partnership code can be attached to one product checkout; the agreed rate is snapshotted on the order and a creator commission is recorded when the order completes. Stripe refunds reverse or proportionally reduce it.

## 3. What does it do?


### Endpoints (11)

| Method | Path | Auth | Line |
|---|---|---|---|
| `GET` | `/api/orders/` | auth | 94 |
| `GET` | `/api/orders/session/:sessionId` | auth | 125 |
| `GET` | `/api/orders/:id` | auth | 133 |
| `POST` | `/api/orders/` | auth | 188 |
| `PUT` | `/api/orders/:id` | auth | 266 |
| `POST` | `/api/orders/checkout/session` | auth | 336 |
| `POST` | `/api/orders/webhook` | public | 650 |
| `POST` | `/api/orders/checkout/chapa` | auth | 684 |
| `GET` | `/api/orders/chapa/sandbox` | public | 752 |
| `GET` | `/api/orders/chapa/status/:tx_ref` | auth | 766 |
| `GET` | `/api/orders/chapa/verify/:tx_ref` | public | 779 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

## Rules added by QA pass 2 (24 Dec 2026)

- No order the API returns includes `idempotency_key` (it replays a guest's order and returns its private link).
- A buyer can dispute only an order whose payment was confirmed; a booking confirmed without payment is cancelled
  instead (403).
- A status change applies only while the order still has the status it was decided on; otherwise 409 "Order
  changed; refresh and try again" (`updateRecord(..., { whereStatus })`).

See `note/2026-12-24-qa-pass/README.md`, pass 2.
