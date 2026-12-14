# Nodbusiness — Sequence Diagrams

> Last reviewed: 2026-12-05

> This file is the authoritative reference for key request flows.

---

## Auth Flow — Register → OTP → Login

```text
User             Frontend         Backend          DB / Email
 │                  │                │               │
 │─ fill form ─────▶│                │               │
 │                  │─POST /api/auth/register        │
 │                  │                │─ hash pw ────▶│ INSERT user
 │                  │                │─ generate OTP─▶│ store otp_code
 │                  │                │─ send OTP email (Resend/SMTP; console in dev)
 │                  │◀─ 201 message ─│               │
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

**In words:** registration stores the user unverified with a hashed password and
a one-time code, emails the code and returns 201 with a message (no session).
`POST /api/auth/verify-otp` checks the code, marks the email verified and, unless
two-factor sign-in is on, returns `{ access_token }` and sets the refresh cookie.

---

## Auth Flow — Session Restore on Page Load

```text
User          Frontend (lib/AuthContext.tsx)      api/client.ts         Backend
 │                  │                                  │                   │
 │─ page load ─────▶│                                  │                   │
 │                  │─ memory token? nb_auth=1 cookie? │                   │
 │                  │   neither → logged out, authChecked=true (stop)      │
 │                  │─ ensureFreshToken() ────────────▶│                   │
 │                  │                                  │─ POST /api/auth/refresh
 │                  │                                  │  (HttpOnly refresh_token cookie)
 │                  │                                  │◀─ { access_token }│
 │                  │                                  │─ storeToken (memory only)
 │                  │◀─ true / false ──────────────────│                   │
 │                  │   false → clear nb_auth, logged out                  │
 │                  │─ GET /api/auth/me (Bearer) ─────────────────────────▶│
 │                  │◀─ 200 user ──────────────────────────────────────────│
 │                  │─ setUser; finally: authChecked=true                  │
 │◀─ render app ────│                                  │                   │
```

**In words:** the access token lives only in memory, never in `localStorage`
(TD-014). On page load, if there is no token in memory and no `nb_auth=1` hint
cookie, the user is treated as logged out at once. Otherwise
`ensureFreshToken()` calls `POST /api/auth/refresh`; the browser sends the
HttpOnly `refresh_token` cookie (7 days, path `/api/auth`) and the backend
returns a new 15-minute access token. If refresh fails, the hint cookie is
cleared and the user is logged out. If it succeeds, the app loads the profile
from `GET /api/auth/me`.

> Key invariant: `authChecked` is set only in the `finally` block, after the
> whole refresh + `/me` chain resolves. `AppLayout`'s redirect to `/login`
> therefore never fires mid-flight.

---

## Auth Flow — Password Login with Two-Factor (MFA)

```text
User            Frontend                  Backend (routes/auth.ts)       DB
 │                 │                           │                          │
 │─ email+pw ─────▶│─ POST /api/auth/login ───▶│                          │
 │                 │                           │─ lockout check (5 fails → 429, 15 min)
 │                 │                           │─ bcrypt compare ────────▶│
 │                 │                           │─ is_verified? else 403   │
 │                 │                           │─ MFA enabled? ──────────▶│
 │                 │◀─ { mfa_required, mfa_token (5 min), methods:[totp, recovery_code] }
 │◀─ code form ────│                           │                          │
 │─ 6-digit code ─▶│─ POST /api/auth/mfa/verify { mfa_token, code }       │
 │                 │                           │─ verify TOTP or recovery code
 │                 │                           │─ signToken: access JWT + refresh cookie
 │                 │◀─ { access_token, used_recovery_code } ──────────────│
 │◀─ app ──────────│                           │                          │
```

**In words:** login first checks the per-account lockout, the password and that
the email is verified. Without two-factor sign-in the response is
`{ access_token }` plus the refresh cookie. With it, the backend returns a
single-use `mfa_token` valid for 5 minutes instead of a session; the frontend
sends that token with a TOTP or recovery code to `POST /api/auth/mfa/verify`,
which issues the session. Five wrong codes lock the challenge for 15 minutes.

---

## Auth Flow — Email Sign-in Code (passwordless)

```text
User            Frontend                  Backend                     Email
 │─ email ────────▶│─ POST /api/auth/login-code { email } ─▶│             │
 │                 │                        │─ store one-time code ─────▶│ send code
 │                 │◀─ 200 (same answer whether or not the account exists)
 │─ code ─────────▶│─ POST /api/auth/login-code/verify { email, code } ─▶│
 │                 │                        │─ MFA challenge if enabled  │
 │                 │◀─ { access_token } + refresh cookie                  │
```

**In words:** the user asks for a code by email, then submits it to
`/login-code/verify`. Two-factor sign-in, when enabled, still applies before a
session is issued. Both routes share the 10-per-15-minutes limiter.

---

## Auth Flow — Google Sign-in

```text
User            Frontend (Google Identity)     Backend                  Google
 │─ click ────────▶│─ get ID token ───────────────────────────────────────▶│
 │                 │◀─ id_token ───────────────────────────────────────────│
 │                 │─ POST /api/auth/google { id_token } ─▶│               │
 │                 │                        │─ verifyIdToken(audience = GOOGLE_CLIENT_ID)
 │                 │                        │─ find or create user (verified email)
 │                 │◀─ { access_token, onboarding_mode } + refresh cookie  │
```

**In words:** the browser gets a Google ID token and posts it as `{ id_token }`.
The backend verifies its signature and audience with `verifyIdToken`; without
`GOOGLE_CLIENT_ID` the route answers 503. A matching user is signed in, or a new
one is created.

---

## Auth Flow — Demo Mode

```text
User            Frontend                  Backend
 │─ Try demo ─────▶│─ POST /api/auth/demo ─▶│
 │                 │                        │─ real refresh session? → 409 REAL_SESSION_MUST_LOG_OUT
 │                 │                        │─ create isolated demo identity + session
 │                 │◀─ { access_token (demo: true), … }
```

**In words:** demo practice runs as an isolated, anonymous identity whose access
token carries `demo: true`. A browser that still holds a real account's refresh
cookie must log out first (409 `REAL_SESSION_MUST_LOG_OUT`), so demo and real
sessions never mix.

---

## Order Flow — Pay the Seller Directly (current)

Since 2026-10-16 Nodbusiness never holds customer funds and takes no commission
([platform-model-decisions.md §1–2](../decisions/platform-model-decisions.md)).
The buyer pays the seller outside Nodbusiness; only the seller can mark an
order paid. Routes: `backend/routes/directOrders.ts` (mounted at
`/api/direct-orders`).

```text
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
 │ [buyer pays the seller outside Nodbusiness: bank transfer, mobile money]   │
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

## Subscription Checkout — ETB via Chapa

```text
Owner           Frontend              Backend (routes/subscriptionsEtb.ts)       Chapa
 │─ choose plan ─▶│─ POST /api/subscriptions/checkout ─▶│                          │
 │                │                     │─ create pending payment, tx_ref "nbsub-…"
 │                │                     │─ initialize transaction ────────────────▶│
 │                │◀─ { checkout_url, tx_ref, … } ──────│                          │
 │─ pay on Chapa (Telebirr, CBE Birr, card) ─────────────────────────────────────▶│
 │                │                     │◀─ POST /api/subscriptions/webhook/chapa ─│
 │                │                     │─ check signature (401 invalid_signature)
 │                │                     │─ ignore tx_ref without "nbsub-"
 │                │                     │─ verifyTransaction(tx_ref) ─────────────▶│
 │                │                     │─ activate / extend subscription
 │                │                     │─ 200 (500 on failure, so Chapa retries)
```

**In words:** a business owner starts an ETB plan purchase; the backend records
a pending payment with a `nbsub-` transaction reference and returns Chapa's
hosted `checkout_url`. After payment Chapa calls the signed webhook. The
backend rejects a bad signature, ignores references that are not subscription
payments, re-verifies the transaction with Chapa's API (it never trusts the
webhook body alone) and then activates the plan. The browser callback is only a
hint; confirmation always re-verifies. Customers' order payments never pass
through this flow.

## Subscription Checkout — USD via Stripe

```text
Owner           Frontend              Backend (routes/subscriptions.ts)          Stripe
 │─ choose plan ─▶│─ POST /api/subscriptions/create ───▶│                          │
 │                │                     │─ requires FF stripe_payments           │
 │                │                     │─ create Checkout session ──────────────▶│
 │                │◀─ { checkout_url, session_id } ──────│                         │
 │─ pay ────────────────────────────────────────────────────────────────────────▶│
 │                │                     │◀─ POST /api/subscriptions/webhook (signed)
 │                │                     │─ verify signature (400 if bad), update subscription
```

**In words:** businesses outside Ethiopia pay USD plans through Stripe. The
route is behind the `stripe_payments` flag; the Stripe webhook is signature
checked (400 `Invalid signature`) before the subscription changes.

---

## Real-time Chat (Socket.IO)

```text
Sender          Backend (REST)                    socket.ts              Recipient
 │─ connect (handshake.auth token) ──────────────────▶│ join user:<id>     │
 │─ join_conversation(id) ───────────────────────────▶│ member? join conv:<id>
 │                                                    │◀─ join_conversation(id)
 │─ POST /api/messages/conversations/:convId/messages ▶│                    │
 │                │─ validate, INSERT message          │                    │
 │                │─ emitNewMessage(conv) ────────────▶│ to conv:<id> ─────▶│ 'new_message'
 │◀─ 201 message ─│                                    │                    │
```

**In words:** sockets authenticate with the access token in the handshake and
join a private `user:<id>` room. A client asks to join a conversation room;
the server joins it only after checking membership. Messages are sent over
REST (rate limited, validated, stored); the route then emits `new_message` to
the `conv:<id>` room. Typing indicators use the `typing` event, and businesses
with live tracking use `join_business_tracking`.

---

## AI Product Description Generation

```text
Seller           Frontend         Backend          AI provider
 │                  │                │               │
 │─ type title ────▶│                │               │
 │─ click Generate─▶│                │               │
 │                  │─POST /api/ai/generate-description
 │                  │                │─ prompt ─────▶│
 │                  │                │◀─ description─│
 │                  │◀─ { description }               │
 │◀─ filled field ──│                │               │
```

**In words:** a signed-in seller asks for a description; `POST
/api/ai/generate-description` (`backend/routes/ai.ts`) builds a prompt and calls
the configured provider (`AI_PROVIDER`: Gemini in production, OpenAI or
Anthropic selectable), then returns `{ description }`.

---

## Return Request Flow

Nodbusiness does not hold or move money, so approving a return records the
agreed refund; the seller pays the buyer back directly.

```text
Buyer            Frontend         Backend                       Seller
 │                  │                │                             │
 │─ request return─▶│                │                             │
 │                  │─POST /api/returns                            │
 │                  │                │─INSERT return_requests(pending)
 │                  │                │─notify seller ─────────────▶│
 │                  │◀─ 201 ─────────│                             │
 │                  │                │      Seller reviews         │
 │                  │                │◀─PUT /api/returns/:id/approve {refund_amount?}
 │                  │                │   or PUT /api/returns/:id/reject
 │                  │                │─ transaction: return status,│
 │                  │                │  order → return_approved    │
 │                  │                │  (reject keeps order state) │
 │                  │                │─ notification + push to buyer
 │                  │                │◀─ { refund_processed: false }
 │◀─ "Agreed refund … the seller will arrange payment separately" │
 │◀════════ seller refunds the buyer directly, outside the app ═══│
```

**In words:** the buyer files a return; the seller approves (optionally with a
refund amount) or rejects it. Approval updates the return and the order in one
transaction and notifies the buyer, but `refund_processed` is always false: the
seller refunds the buyer directly.

Source: `backend/routes/returns.ts` (`resolveReturn`). There is no wallet
refund step; the wallet refund endpoint returns 410.

---

## Nearby Map Search

```text
User             Frontend         Backend (routes/maps.ts)   PostgreSQL
 │                  │                │                          │
 │─ open Nearby ───▶│                │                          │
 │                  │─GET /api/maps/nearby?lat=9&lon=38&radius=10&type=all
 │                  │                │─ SELECT products / businesses with coordinates
 │                  │                │─ haversine distance, keep ≤ radius km
 │                  │◀─ { products, businesses } with distance_km
 │◀─ pins on map ───│                │                          │
 │─ hover pin ─────▶│─GET /api/profiles/by-user/:userId          │
 │                  │◀─ profile data─│                          │
 │◀─ ProfilePeek ───│                │                          │
```

**In words:** the map sends the user's position (`lat`, `lon`), a radius in km
(default 10) and a `type`. The backend loads active products and businesses that
have coordinates, computes the distance in Node with the haversine formula,
keeps those within the radius and returns them with `distance_km`. Anonymous
visitors only see public items, and a business address appears only when the
owner made it public. Hovering a pin loads a profile preview.
