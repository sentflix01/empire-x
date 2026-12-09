# backend/routes/orders.ts

## 1. What is this?

**Express API route module.** Hand-written note, frozen on 2026-12-09; the code and the API reference win.

## 2. Why does it exist?

Money core: COD order creation (field allowlisted), order status transitions role-scoped buyer vs seller, Stripe Checkout sessions (multi-seller cart, server-side pricing, rounding adjustment line), Stripe webhooks (atomic idempotency claim, fulfillment, refunds, wallet topups) and Chapa checkout + verify callback + sandbox pages + status polling. A validated profile-partnership code can be attached to one product checkout; the agreed rate is snapshotted on the order and a creator commission is recorded when the order completes. Stripe refunds reverse or proportionally reduce it.

## 3. What does it do?

Endpoints, auth and request shapes: see the generated [API reference](../../../backend/API_REFERENCE.md), section `orders` (CI keeps it current; this note no longer copies the table).

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.
