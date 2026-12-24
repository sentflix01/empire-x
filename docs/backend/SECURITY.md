# Nodbusiness — Backend Security

> Last reviewed: 2026-12-22 (signing keys per purpose); 2026-12-21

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
- **logout-all:** sets `revoke_before:{userId}` — any token issued before that instant is rejected.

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
is in the logger's redact list. ~~A refusal holds for 24 hours per hashed email or Google account.~~
(Outdated since 9 Dec 2026, NB-353.) There is no refusal hold by default, so a mistyped year can be
corrected at once (owner decision); it can be turned on with `AGE_REFUSAL_HOLD_SECONDS` (e.g. `86400`
for 24 hours, capped at 30 days), keyed to the hashed email or Google account. See
[ENVIRONMENT_VARIABLES.md](../operations/ENVIRONMENT_VARIABLES.md).
`requireAuth` answers `AGE_CONFIRMATION_REQUIRED` / `AGE_RESTRICTED` (see `docs/backend/API.md`).
This is a self-declaration, the weakest age-assurance method: the backstop is reporting and admin action.

Every protected route uses `requireAuth`. Every admin route uses `requireAuth` + `requireAdmin`.
Socket.IO handshakes run the same access-type check plus revocation and ban checks (fail-closed).

---

## Middleware Stack (actual order in `index.ts`)

~~The list here before 2026-12-21 put the realMode filter before the body parsers and left out the client-address,
origin and Demo steps (audit NB-113).~~ The list below is checked against `backend/index.ts` by
`backend/__tests__/middlewareOrder.test.ts`: each step names the code it matches, in order, so a reordering or a
removed step fails the test until this list is updated.

<!-- middleware-order:start -->
1. Trust one proxy hop, then the web app's signed client address becomes `req.ip`: `app.use(trustedClientIp())` (NB-039)
2. Sentry request handlers: `attachSentryToApp(app)`
3. Compression and strong ETags: `app.use(compression())`
4. `Response-Time` and `Vary: Accept-Encoding`: `app.use(responseTime)`
5. COOP relaxed for the Google sign-in popup on `/api/auth/google` and refresh: `same-origin-allow-popups`
6. Request id, access log, API version header: `app.use(requestId)` → `app.use(httpLogger)` → `app.use(apiVersion)`
7. Liveness and readiness probes, before CORS and body parsing so they stay cheap: `app.get('/livez'`
8. Environment check, exits unless `DATABASE_URL` and `JWT_SECRET` are set: `checkEnv();`
9. Security headers, strict CSP in production: `app.use(helmet(`
10. Server identification headers removed: `res.removeHeader('Server')`
11. CORS origin allowlist with credentials: `app.use(cors(`
12. Own-origin check on the cookie routes (refresh, logout, logout-all, Demo): `requireTrustedOrigin(isTrustedOrigin)`
13. Global limiter on `/api/`, then per-route limiters for sign-in, MFA, appeals and coupon checks (skipped in development): `rateLimit(rlOpts(500`
14. Raw bodies for the Stripe webhooks: `express.raw(`
15. JSON and form bodies (2 MB): `app.use(express.json(`, then `{}` when nothing parsed: `app.use(defaultBody)`, then per-field text limits: `app.use(textLimits)`
16. Cookies: `app.use(cookieParser())`
17. Demo session selects the isolated Demo database: `app.use(demoEnvironmentMiddleware)`, then the realMode filter: `app.use(realModeMiddleware)`
18. Uploaded files: `app.use('/uploads'`
19. Health with admin-only details: `'/api/health']`
20. Route modules (count with `grep -c "require('./routes" backend/index.ts`), first `require('./routes/auth')`
21. Admin-only metrics: `'/api/metrics']`
22. Errors: `app.use(sentryHandler)` → `app.use(errorMiddleware)` → 404 catch-all `app.all('/{*path}'`
<!-- middleware-order:end -->

<details><summary>Outdated list (before 2026-12-21, kept for the record)</summary>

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

</details>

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
`express.json()`); events deduplicated by an atomic claim on `webhook_events`.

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
| `OTP_SALT` | Render env vars | Git, logs, client bundle |
| `MFA_ENCRYPTION_KEY` (two-step sign-in; falls back to `JWT_SECRET`) | Render env vars | Git, logs, client bundle |
| `EXTERNAL_API_ENCRYPTION_KEY` | Render env vars | Git, logs, client bundle |
| `API_PROXY_SECRET` | Render and Vercel (Sensitive, server-only) | Git, logs, client bundle; never `NEXT_PUBLIC_` |
| `JOBS_SECRET` | Render env vars and GitHub Actions secrets | Git, logs, client bundle |
| `STRIPE_SECRET_KEY` / `STRIPE_SUBSCRIPTION_WEBHOOK_SECRET` (plan billing) | Render env vars | Git, logs, client bundle |
| ~~`STRIPE_WEBHOOK_SECRET`~~ (retired: the order-checkout webhook answers 410 since 2026-10-16) | — | Git, logs, client bundle |
| `CHAPA_SECRET_KEY` / `CHAPA_WEBHOOK_SECRET` (plan billing) | Render env vars | Git, logs, client bundle |
| `SUPABASE_STORAGE_KEY` (full access to storage) | Render env vars; GitHub Actions secret for the storage backup | Git, logs, client bundle |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `BACKUP_R2_ACCESS_KEY_ID`, `BACKUP_R2_SECRET_ACCESS_KEY` | Render env vars and GitHub Actions secrets | Git, logs, client bundle |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_WEBHOOK_SECRET` | Render env vars (the bot token also in GitHub Actions secrets) | Git, logs, client bundle |
| `VAPID_PRIVATE_KEY`, `REDIS_URL`, AI provider keys | Render env vars | Git, logs, client bundle |
| `RENDER_DEPLOY_HOOK_URL`, `VERCEL_TOKEN` | GitHub Actions secrets | Git, logs |
| `SENTRY_AUTH_TOKEN` | Vercel (build only) | Git, logs, client bundle |
| `DEMO_*` secrets | As their real counterparts, with different values | Git, logs, client bundle |
| `RESEND_API_KEY` / SMTP creds | Render env vars | Git, logs, client bundle |
| `NEXT_PUBLIC_*` (not secret: shipped to every browser) | Vercel env vars | Must never hold a secret |

The full list, with formats and who needs each one, is
[ENVIRONMENT_VARIABLES.md](../operations/ENVIRONMENT_VARIABLES.md). What to
rotate after a leak, and in which order:
[INCIDENT_RESPONSE.md](../operations/INCIDENT_RESPONSE.md#sev-1-response-security-breach).

`.env` is gitignored; `.env.example` contains placeholders only.
`backend/db/dev-credentials.json` is no longer in Git (checked 2026-12-05 with `git ls-files`). Local seed passwords come from environment variables; never seed a hosted database.

---

## Security Roadmap

Live register: `docs/architecture/THREAT_MODEL.md § Remaining Security Work`
(highest items: audit-log coverage, DNS-rebinding protection in the SSRF validator).

## Signing keys per purpose (NB-313)

`backend/lib/tokenKeys.ts` derives a separate key from `JWT_SECRET` (HKDF-SHA-256) for each kind of short-lived token:
two-step challenge, "confirm it's you", Google sign-up and appeal. One kind can never pass as another. Access and refresh
tokens still use `JWT_SECRET` itself, so nobody was signed out. Admin → System Health shows `jwt_secret` (ok or too
short) and `mfa_key` (set or not set), never a value.
