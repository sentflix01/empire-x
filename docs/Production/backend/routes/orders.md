# backend/routes/orders.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Money core: COD order creation (field allowlisted), order status transitions role-scoped buyer vs seller, Stripe Checkout sessions (multi-seller cart, server-side pricing, rounding adjustment line), Stripe webhooks (atomic idempotency claim, fulfillment, refunds, wallet topups) and Chapa checkout + verify callback + sandbox pages + status polling. A validated profile-partnership code can be attached to one product checkout; the agreed rate is snapshotted on the order and a creator commission is recorded when the order completes. Stripe refunds reverse or proportionally reduce it.

## 3. What does it do?

**Admin changes (audit NB-552, 2026-12-20).** On `PUT /api/orders/:id`, an admin who is not the buyer or seller must send `reason` (5–500 characters, else `422`) and may only: freeze an open order (`→ disputed`), cancel one paid outside Nodbusiness (`→ cancelled`, not once shipped), or settle a delivered or disputed order (`→ completed`). They cannot set `paid`, `confirmed`, `shipped` or `refunded`, reassign the order, or attach a payment id. Each change writes an `order.admin_override` audit entry with the reason and the before and after values.

**Cash on delivery (audit NB-551).** `POST /api/orders` allows quantity 1–1000, at most 10 pending COD orders per buyer and 3 per product (`429 TOO_MANY_PENDING_ORDERS`), and 20 new orders an hour. Each order gets `payment_expires_at` 7 days ahead (`COD_HOLD_DAYS`). `expireStaleCodOrders()` closes pending orders past it (or created more than 7 days ago before the field existed), returns their stock and notifies both sides; `lib/directOrderExpiry.ts` runs it every 15 minutes.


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
