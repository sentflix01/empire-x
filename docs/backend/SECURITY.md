# Nodbusiness — Backend Security

> Last reviewed: 2027-01-01

> Security is built in from the start. This document explains every layer of protection.
> For known threats and their mitigations, see `docs/architecture/THREAT_MODEL.md`.
> Last verified against code: 2026-12-05 for rate limiting, middleware order, uploads, the retired wallet, direct orders and subscription webhooks; other sections were last verified 2026-08-23.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| JWT | JSON Web Token |
| XSS | Cross-Site Scripting |
| CSRF | Cross-Site Request Forgery |
| CORS | Cross-Origin Resource Sharing |
| CSP | Content Security Policy |
| TLS | Transport Layer Security |
| API | Application Programming Interface |
| OTP | One-Time Password |
| SQL | Structured Query Language |
| MIME | Multipurpose Internet Media Extensions |
| UUID | Universally Unique Identifier |

---

## Authentication Flow

```text
Request arrives
    │
    ▼
requireAuth middleware
    │
    ├── Extract Bearer token from Authorization header
    ├── verifyAccessToken(): jwt.verify + enforce payload.type === 'access'
    │       └── refresh tokens (type='refresh', 7d) are NEVER valid Bearer credentials
    ├── Revocation check: revoked:{jti} and revoke_before:{userId} in Redis, falling back to
    │   Postgres (auth_security_state) if Redis fails; allowed and logged only if both fail
    ├── getCachedUser(): SELECT id, email, role, is_banned (30s in-process + 60s Redis cache)
    │       └── 401 if deleted · 403 if banned · 503 AUTH_UNAVAILABLE if the lookup fails
    └── attach req.user = { id, email, role, is_banned } → next()
```

**In words:** `requireAuth` takes the Bearer token from the `Authorization`
header and verifies it; only tokens of type `access` are accepted, so a refresh
token can never be used as a Bearer credential. It then checks whether the token
or all of the user's tokens were revoked (Redis first, Postgres as fallback),
loads the user from a short cache (401 if deleted, 403 if banned) and attaches
`req.user` before calling the route.

401 is reserved for problems with the token or account (`UNAUTHORIZED`, `INVALID_TOKEN`,
`TOKEN_EXPIRED`, `TOKEN_REVOKED`, `USER_NOT_FOUND`). Any other error while authenticating
(database out of connections or unreachable) is logged and answered `503 AUTH_UNAVAILABLE`, so a
short outage does not look like an ended session and the web app does not sign people out.
`optionalAuth` continues as a guest for a missing, invalid, revoked or banned token, but answers
the same 503 on an infrastructure error rather than silently downgrading a signed-in person.

Token architecture (TD-001, TD-014; ADR-004 is superseded):
- **Access token:** 15 min, returned in the response body; the client keeps it in memory only.
  The edge proxy routes on a non-secret `nb_auth=1` hint cookie, not the token.
- **Refresh token:** 7 days, `HttpOnly; Secure; SameSite=None` cookie scoped to `path=/api/auth`;
  rotated on every refresh with the old jti revoked.
- **logout-all:** sets `revoke_before:{userId}` — any token issued before that instant is rejected. Push notifications stop on every device too (`push_subscriptions` rows deleted).

Account pre-hijacking (an attacker registering a victim's email first) is closed on both entry points:
- `POST /api/auth/register` on an existing **unverified** email replaces the stored password hash
  (and name) before re-sending the OTP, so the password that works after verification is the one
  chosen by whoever reads the inbox.
- `POST /api/auth/google` requires `email_verified === true` in the ID token. Linking an existing
  **unverified** local account clears its `password_hash` and OTP (and its age answer, which was the
  pre-registrant's); a verified account keeps its password.

Minimum age 18 (decision 2026-12-09 "App batch", part 1; NB-011, NB-201): both signup paths need a
date of birth checked on the server; a new Google account is not created until
`POST /api/auth/google/complete` passes the check. Only the birth year is stored, the date of birth
is in the logger's redact list, and a refusal holds for 24 hours per hashed email or Google account.
`requireAuth` answers `AGE_CONFIRMATION_REQUIRED` / `AGE_RESTRICTED` (see `docs/backend/API.md`).
This is a self-declaration, the weakest age-assurance method: the backstop is reporting and admin action.

Emailed codes (QA pass 3, 27 Dec 2026, T-1 and T-4):
- The **sign-up code** (`/verify-otp`, `/resend-otp`) works only for an account that is not verified yet. A
  verified or unknown email gets no code and the same answer as a wrong code, so the reply never shows whether an
  account exists. Resends are capped at 5 an hour per address, like sign-in codes.
- Signing in with an emailed code goes only through `/login-code`, with its per-code, per-address and lockout
  limits.
- Every try of a sign-in code or a two-factor code is **counted before the code is compared** (an atomic counter
  in `auth_security_state`), so guesses sent at the same moment cannot be compared more times than the limits
  allow. A right code clears the counters.

Two-factor changes (QA pass 3, 27 Dec 2026, T-24; owner: "Accept all four"):
- An account with no password (Google sign-in) confirms turning two-factor on or off with a 6-digit code emailed
  to it (`POST /api/auth/mfa/email-code`; 10 minutes, 5 tries, works once, 5 sent an hour, only a hash stored), so
  a stolen session alone cannot turn it on and lock the owner out.
- Turning it off and making new recovery codes count each try first: 5 in 15 minutes, then 429.

Phone sign-in (decision 2027-01-01; off by default; `backend/test/db/phoneAuth.db.test.js`):
- **Telegram:** authorization code with PKCE; state and verifier live in a signed HttpOnly cookie, so only the browser that
  started can finish. The ID token's signature, issuer, audience and expiry are checked; an unverified number is refused.
- **WhatsApp:** the sender's number comes from a delivery signed by Meta. Sending the message is not enough: the person must
  also tap the number shown in the waiting browser, because a scammer could get someone to send the scammer's own message. One
  wrong tap ends it, and one phone is asked at most 3 times an hour, 6 a day and 12 a month. The last 30% of the month's
  replies are kept for numbers that have an account, so strangers cannot lock people out by using them up. The browser's secret is stored only as a hash.
- **Left over:** a scammer who gets someone to send the message *and* tells them which number to tap (a call, a chat, a copied
  page) gets in, as does one whose victim taps blindly (1 in 3). The WhatsApp message warns about this, and two-factor sign-in
  still stops it. Telegram sign-in does not have this weakness.
- **Adding an email** needs a phone sign-in in the last 30 minutes and leaves a notification, so a stolen session cannot quietly
  add its own way in.
- **Numbers get new owners.** A number opens only an account made with the same app, and Telegram accounts are matched by
  Telegram's user ID. Someone who gets an old number and registers WhatsApp on it could still open that WhatsApp account.
- The sign-in number is in `user_phones`, never in `users` or `user_profiles`, and only its owner sees it.

Every protected route uses `requireAuth`. Every admin route uses `requireAuth` + `requireAdmin`.
Socket.IO handshakes run the same access-type check plus revocation and ban checks (fail-closed).
Removing someone from a chat also takes the chat's room out of their saved Socket.IO sessions (kept up to 2 minutes
for connection recovery), so a reconnect does not rejoin the chat or replay its messages (T-5).

---

## Middleware Stack (actual order in `index.ts`)

```text
1.  Sentry init (error capture)
2.  compression + etag/Vary caching headers
3.  realMode filter (dev seed-data hiding)
4.  requestId → httpLogger → apiVersion (API-Version response header)
5.  env check — hard-exits unless DATABASE_URL + JWT_SECRET are set
6.  helmet() — security headers incl. strict CSP in production
7.  removeHeader('Server')
8.  cors() — origin allowlist (wildcard-subdomain support), credentials enabled
9.  global rate limiter on /api/ + per-route limiters for auth, MFA and coupon checks (all SKIPPED in development; see Rate Limiting)
10. express.raw() on /api/orders/webhook and /api/subscriptions/webhook (signature checks need the raw body)
11. express.json() / express.urlencoded() (2mb), then text-length limits per field (422 TEXT_TOO_LONG; lib/textLimits.ts, audit F-058)
12. static /uploads
13. routes (57 route modules in backend/index.ts; re-count with `grep -c "require('./routes" backend/index.ts`) → admin-only /metrics
14. Sentry error handler → errorMiddleware → 404 catch-all
```

---

## Helmet Security Headers

Production additionally enforces a **strict CSP** (`default-src 'none'; script-src 'none'; …`)
because the API serves JSON only — pages are served by Vercel (Next.js) with their own CSP.

```yaml
x-powered-by: removed (no Express fingerprint)
X-Frame-Options: DENY
Strict-Transport-Security: 1 year (production only)
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Cross-Origin-Resource-Policy: cross-origin (for image serving)
Content-Security-Policy: default-src 'none' (production API)
```

---

## Input Validation

Validation is **manual per-route guards** (the `express-validator` dependency is installed but
not imported anywhere — do not assume it protects anything). Standard shape:

```js
const { email, password } = req.body;
if (!email || !password) {
  return apiError.validationError(res, 'Email and password are required'); // 422 VALIDATION_ERROR
}
if (password.length < 8) {
  return apiError.validationError(res, 'Password must be at least 8 characters');
}
```

**Rule:** every endpoint validates required fields, types, and lengths before use. Field
allowlists (`pickAllowed`) are mandatory wherever `req.body` could reach a create/update call.

---

## SQL Injection Protection

Four layers:

1. **Parameterized queries** — all values use `$1, $2` placeholders, never string concatenation
2. **ALLOWED_TABLES allowlist** — `utils/crud.ts` validates table names before any query
3. **Identifier sanitization** — all dynamic column names pass `sanitizeColumn()` (`[a-z0-9_]` only); sort keys go through SAFE_SORTS whitelists
4. **Route-level field allowlists** — client JSON bodies never become column lists wholesale (orders, devops enforced explicitly)

```js
// ✅ Safe — parameterized
pool.query('SELECT * FROM users WHERE email = $1', [email])

// ❌ Never do this
pool.query(`SELECT * FROM users WHERE email = '${email}'`)
```

---

## Rate Limiting

```js
// All limiters are skipped in development (NODE_ENV !== 'production')
// Global — all /api routes
windowMs: 15 minutes
max: 500 req        // in memory, per instance (shared only with RATE_LIMIT_STORE=all)

// Sensitive endpoints — stricter
windowMs: 15 minutes
// per IP, 15-minute window (backend/index.ts)
max: 60 req   /api/auth/refresh
max: 30 req   /api/coupons/validate
max: 20 req   /api/auth/login, /api/auth/register, /api/auth/google, /api/auth/mfa
max: 10 req   /api/auth/login-code, /api/auth/demo, /api/auth/verify-otp,
              /api/auth/reset-password, /api/auth/change-password
max:  5 req   /api/auth/resend-otp, /api/auth/forgot-password
// counts shared in Redis when REDIS_URL is set (lib/rateLimitStore.ts, TD-026);
// without Redis, or if Redis fails, they count in this instance's memory
```

Store selection (`RATE_LIMIT_STORE`): `auth` (default) shares only the
sensitive limiters; `all` also shares the global limiter; `memory` shares
nothing. **Consequence:** in-memory counts reset on every deploy and are not
shared between instances, so with more than one backend instance the
effective global limit is 500 × instances. See `backend/index.ts` (rate
limiting block) and `docs/architecture/THREAT_MODEL.md`.

Responses include standard `Ratelimit-*` headers. The public proxy endpoint applies its own
per-IP+showroom quota keyed on validated `req.ip`.

---

## File Upload Security

```text
Allowed types: jpg/jpeg/jfif/png/gif/webp/avif/heic/heif/pdf/mp4/webm/mov
               (MIME × extension cross-checked, backend/middleware/upload.ts); SVG is not accepted
Content check: file signature (magic bytes) must match the type → else 415 MAGIC_BYTE_MISMATCH
Max file size: MAX_FILE_SIZE_MB env var (default 10MB)
Filename: server-generated timestamp-random (no user-controlled names)
Storage priority: Supabase Storage → Cloudflare R2 → local disk (dev)
Known gaps: no malware/CSAM scanning — see THREAT_MODEL remaining work
```

---

## Ownership Checks

Every mutation route checks that the authenticated user owns the resource:

```js
// Products
if (existing.seller_id !== req.user.id && req.user.role !== 'admin') {
  return res.status(403).json({ error: 'Forbidden' });
}

// Orders — buyer OR seller can view/update (role-scoped status transitions)
if (order.buyer_id !== req.user.id && order.seller_id !== req.user.id && req.user.role !== 'admin') {
  return res.status(403).json({ error: 'Forbidden' });
}
```

Other ownership rules worth knowing:
- **Blocks hide profiles both ways** (QA pass 3, T-21): a blocked pair gets 404 for each other's profile, and
  profile lookups leave them out.
- **Pins in groups and channels** are for chat admins only; both people pin in a direct chat; 3 per chat, enforced
  on the server (T-23, T-14). **Removing a follower** is only for the person followed (T-22).
- **Messages deleted for yourself** stay out of search, pins, reactions and Saved, as in the message list; Saved also
  needs you to be in the chat (T-11, T-12). In a direct chat a **block** refuses reactions and pins too (T-13).
- **Polls** follow the post they belong to: whoever may not see the post cannot vote or read results (T-16). People
  lists and story replies leave out blocks either way (T-10, T-17).
- **Every upload form limits its text fields** (4 fields, 1 KB each) as well as its files, because they are read into
  memory (T-18). **Creating a website never answers with database text** (T-19).
- **Who sees a post** is the same everywhere posts are listed (QA pass 3, T-2, T-3, T-9): the feed, hashtag pages,
  search and trending all apply `feedFilterSql` (the author's "who sees my posts", blocks, mutes, hidden posts) or,
  for guests, `guestPostSql`. Trending is one cached list for all members, so it holds public authors only.
- **People lists** never show an email as a name and leave out blocked people and people who turned off "appear in
  search" (suggestions, trending, T-7, T-9). `GET /api/profiles` is a lookup by `user_id`/`user_ids`; only an admin
  may list without them (T-8).
- **Moderated comments** (`removed_at` set) cannot be edited or reacted to, as posts (T-6).
- **Product variants** (`PUT`/`DELETE /api/variants/:id`) resolve the variant's product and require
  `products.seller_id = req.user.id` or admin, like create. Missing variant → 404, someone else's → 403.
- **Message forward** (`POST /api/messages/messages/:id/forward`) requires the caller to be a participant
  of the *source* message's conversation (or admin) as well as the target. Outsiders get 404, so
  message IDs cannot be probed.
- **Business webhooks and API keys** (`PUT`/`DELETE /api/business-webhooks/:id`,
  `DELETE /api/business-api-keys/:id`) scope by `business_id IN (SELECT id FROM businesses WHERE owner_id = req.user.id)`.
  They deliberately do not use `checkTierLimit`, so an owner can disable a webhook or revoke a leaked key
  even after downgrading below the tier that created it.

Money endpoints: Nodbusiness no longer collects buyer money (platform model
of 2026-10-16). `POST /api/wallet/topup`, `/topup/chapa`, `/topup/stripe`,
`/debit` and `/refund` return **410 `PLATFORM_COLLECTION_RETIRED`**. Only
`GET /api/wallet/me` and `POST /api/wallet/withdraw` remain for legacy
balances; withdrawals still go through `atomicWalletOp` (row-level lock
inside a transaction).

Direct orders (`backend/routes/directOrders.ts`) — buyers pay the seller
outside the app:
- Guests act only through an unguessable order-link token
  (`/link/:token`, `/link/:token/report-payment`), rate-limited.
- Signed-in buyers can report a payment on their own order (`/:id/report-payment`).
- Only the **seller** (or admin) can `confirm-payment` → `paid`,
  `reject-payment` → back to `awaiting_payment`, `set-price` or
  `decline-request`; a buyer gets 404. Confirmation only moves an order
  from `awaiting_payment`/`payment_reported` (else 409).
- Payment receipts: max 5 MB, MIME allowlist (`RECEIPT_MIME_TYPES` in `lib/privateReceipts.ts`),
  stored privately and served only through short-lived signed URLs. They do **not** get the
  magic-byte check that `/api/upload` applies (gap).

---

## Payment Verification

Payment providers are used only for **business subscriptions**.

**Stripe (USD plans, `backend/routes/subscriptions.ts`):** webhook signature verified against
the raw body with `STRIPE_SUBSCRIPTION_WEBHOOK_SECRET` (`express.raw()` mounted before
`express.json()`); events deduplicated by an atomic claim on `webhook_events`, one record per event and endpoint (`orders`,
`subscriptions`; migrate141), so one endpoint's claim never makes the other skip the event.

**Chapa (ETB plans, `backend/routes/subscriptionsEtb.ts`):** `POST …/webhook/chapa` requires an
HMAC-SHA256 signature of the raw body with `CHAPA_WEBHOOK_SECRET` (`x-chapa-signature` or
`chapa-signature`, constant-time compare; 401 otherwise), and each `tx_ref` is also verified
server-to-server with Chapa before a plan is activated. The sandbox flow is disabled in production.
Details: `docs/backend/PAYMENT_INTEGRATION.md`.

---

## Secrets Management

| Secret | Location | Never in |
|---|---|---|
| `JWT_SECRET` | Render env vars | Git, logs, client bundle |
| `DATABASE_URL` | Render env vars | Git, logs, client bundle |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | Render env vars | Git, logs, client bundle |
| `CHAPA_SECRET_KEY` | Render env vars | Git, logs, client bundle |
| `GMAIL_*` / `RESEND_API_KEY` / SMTP creds | Render env vars | Git, logs, client bundle |
| `NEXT_PUBLIC_*` | Vercel env vars | Server-only code |

`.env` is gitignored; `.env.example` contains placeholders only.
`backend/db/dev-credentials.json` is no longer in Git (checked 2026-12-05 with `git ls-files`). Local seed passwords come from environment variables; never seed a hosted database.

---

## Security Roadmap

Live register: `docs/architecture/THREAT_MODEL.md § Remaining Security Work`
(highest item: audit-log coverage; DNS-rebinding protection was added on 2026-12-14, `backend/services/safeHttp.ts`).
