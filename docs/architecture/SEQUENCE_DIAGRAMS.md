# Nodbusiness — Sequence Diagrams

> This file is the authoritative reference for key request flows.

---

## Auth Flow — Register → OTP → Login

```
User             Frontend         Backend          DB / Email
 │                  │                │               │
 │─ fill form ─────▶│                │               │
 │                  │─POST /api/auth/register        │
 │                  │                │─ hash pw ────▶│ INSERT user
 │                  │                │─ generate OTP─▶│ store otp_code
 │                  │                │─ send OTP email (console in dev)
 │                  │◀─ 201 userId ──│               │
 │◀─ show OTP form ─│                │               │
 │─ enter OTP ─────▶│                │               │
 │                  │─POST /api/auth/verify-otp      │
 │                  │                │─ check otp ──▶│
 │                  │                │─ is_verified=TRUE
 │                  │                │─ sign access + refresh tokens
 │                  │                │─ set HttpOnly refresh cookie
 │                  │◀─ { access_token }             │
 │◀─ redirect /feed─│                │               │
```

---

## Auth Flow — Silent Token Refresh (page load with expired access token)

```
User             Frontend/AuthContext    axios interceptor    Backend
 │                  │                        │                   │
 │─ page load ─────▶│                        │                   │
 │                  │─ read localStorage token                   │
 │                  │─ storeToken(token) [hydrate memory]        │
 │                  │─ GET /api/auth/me ────▶│                   │
 │                  │                        │─ Bearer expired ─▶│
 │                  │                        │◀─ 401 ────────────│
 │                  │                        │─ POST /api/auth/refresh (HttpOnly cookie)
 │                  │                        │◀─ { access_token }│
 │                  │                        │─ storeToken(new)  │
 │                  │                        │─ retry GET /me ──▶│
 │                  │                        │◀─ 200 user ───────│
 │                  │◀─ user data ───────────│                   │
 │                  │─ setUser, authChecked=true                 │
 │◀─ render app ────│                        │                   │
```

> Key invariant: `authChecked` is only set inside the `finally` block of the full `await client.get('/api/auth/me')` call. This means `AppLayout`'s redirect to `/login` only fires after the complete refresh + retry chain resolves — never mid-flight.

---

## Order Flow — Pay the Seller Directly (current)

Since 2026-10-16 NodBusiness never holds customer funds and takes no commission
([platform-model-decisions.md §1–2](../decisions/platform-model-decisions.md)).
The buyer pays the seller outside NodBusiness; only the seller can mark an
order paid. Routes: `backend/routes/directOrders.ts` (mounted at
`/api/direct-orders`).

```
Buyer (guest or signed in)  Frontend          Backend                      DB / Email
 │                            │                 │                             │
 │─ open product, click Buy ─▶│                 │                             │
 │                            │─GET /api/direct-orders/checkout-info          │
 │                            │◀─ seller payment accounts, business details ─│
 │─ name, phone, email ──────▶│                 │                             │
 │                            │─POST /api/direct-orders ─▶ INSERT order      │
 │                            │                 │  status=awaiting_payment ─▶│
 │                            │                 │  (guest: private link token,│
 │                            │                 │   only its SHA-256 stored)  │
 │                            │◀─ order + private order link ─│               │
 │ [buyer pays the seller outside NodBusiness: bank transfer, mobile money]   │
 │─ "I've paid" (+ optional receipt)            │                             │
 │                            │─POST /api/direct-orders/link/:token/report-payment
 │                            │   (signed in: /api/direct-orders/:id/report-payment)
 │                            │                 │─ status=payment_reported ──▶│
 │                            │                 │─ notify seller (in-app + socket)
Seller                        │                 │                             │
 │─ confirm ─────────────────▶│─POST /api/direct-orders/:id/confirm-payment   │
 │                            │                 │─ status=paid ──────────────▶│
 │   or "not received" ──────▶│─POST /api/direct-orders/:id/reject-payment    │
 │                            │                 │─ status=awaiting_payment ──▶│
```

> Orders with no confirmation expire after 7 days (`expired`). Requests for
> items without a catalogue price start as `requested` and the seller sets the
> price (`POST /:id/set-price`) before `awaiting_payment`.

### Retired: Stripe/Chapa order checkout

`POST /api/orders/checkout/session` (Stripe) and `POST /api/orders/checkout/chapa`
now return **410 Gone** (`PLATFORM_COLLECTION_RETIRED`) through
`backend/middleware/platformCollectionRetired.ts` (`backend/routes/orders.ts:336, 684`).
Do not build on that flow. Stripe and Chapa are still used for business
**subscriptions** (see [PAYMENT_INTEGRATION.md](../backend/PAYMENT_INTEGRATION.md)).

---

## Payment Flow — Mewacho Group Contribution (Stripe)

```
Member           Frontend         Backend          Stripe          DB
 │                  │                │               │              │
 │─ enter amount ──▶│                │               │              │
 │                  │─POST /api/mewacho/groups/:id/contribute      │
 │                  │                │─ INSERT contribution(pending)│
 │                  │                │─ stripe.checkout.sessions.create
 │                  │                │◀─ { url, id } │              │
 │                  │◀─ { checkout_url }             │              │
 │◀─ redirect ──────│                │               │              │
 │ [user pays on Stripe hosted page] │               │              │
 │                  │  Stripe Webhook → POST /api/mewacho/webhook  │
 │                  │                │─ verify sig ─▶│              │
 │                  │                │─ UPDATE contribution(confirmed)
 │                  │                │─ INSERT activity("Abebe contributed 500 ETB via Stripe")
 │                  │                │─ push notify all members      │
 │◀─ redirect /mewacho/:id?payment=success          │              │
```

---

## AI Product Description Generation

```
Seller           Frontend         Backend          OpenAI/Gemini
 │                  │                │               │
 │─ type title ────▶│                │               │
 │─ click Generate─▶│                │               │
 │                  │─POST /api/ai/generate          │
 │                  │                │─ prompt ─────▶│
 │                  │                │◀─ description─│
 │                  │◀─ { text } ────│               │
 │◀─ filled field ──│                │               │
```

---

## Return Request Flow

```
Buyer            Frontend         Backend          Seller           Wallet
 │                  │                │               │               │
 │─ request return─▶│                │               │               │
 │                  │─POST /api/returns              │               │
 │                  │                │─INSERT return_request ───────▶│
 │                  │                │─notify seller ───────────────▶│
 │                  │◀─ 201 ─────────│               │               │
 │                  │                │               │               │
 │                  │                │  Seller reviews               │
 │                  │                │◀─PUT /api/returns/:id {approved}
 │                  │                │─UPDATE return status=approved │
 │                  │                │─POST /api/wallet/refund ─────▶│
 │                  │                │                               │─ credit buyer
 │                  │                │─notify buyer                  │
```

---

## Nearby Map Search

```
User             Frontend         Backend          PostgreSQL
 │                  │                │               │
 │─ open Nearby ───▶│                │               │
 │                  │─GET /api/maps/nearby?lat=9&lng=38&radius=5
 │                  │                │─ SELECT products WHERE distance < radius
 │                  │                │◀─ [{products with distance}]
 │                  │◀─ products ────│               │
 │◀─ pins on map ───│                │               │
 │                  │                │               │
 │─ hover pin ─────▶│                │               │
 │                  │─GET /api/profiles/by-user/:id  │
 │                  │◀─ profile data─│               │
 │◀─ ProfilePeek ───│                │               │
```
