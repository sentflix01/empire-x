# Nodbusiness — Threat Model

> Security is part of the design, not an afterthought.
> This document identifies threats, current mitigations, and remaining work.
> **Statuses verified against code on 2026-12-05.**
> Last updated: 2026-12-05

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| XSS | Cross-Site Scripting — injecting malicious scripts |
| CSRF | Cross-Site Request Forgery |
| IDOR | Insecure Direct Object Reference |
| JWT | JSON Web Token |
| HMAC | Hash-based Message Authentication Code |
| CSP | Content Security Policy |
| CORS | Cross-Origin Resource Sharing |
| OTP | One-Time Password |
| DDoS | Distributed Denial of Service |
| ReDoS | Regular Expression Denial of Service |
| SQL | Structured Query Language |
| API | Application Programming Interface |
| UUID | Universally Unique Identifier |
| OWASP | Open Web Application Security Project |
| MFA | Multi-Factor Authentication |
| WAF | Web Application Firewall |
| PCI-DSS | Payment Card Industry Data Security Standard |

---

## Threat Categories

### 1. Authentication & Session Attacks

| Threat | Description | Mitigation | Status |
|---|---|---|---|
| Credential brute force | Attacker tries many passwords on `/api/auth/login` | Rate limiting (20 req/15min in production) via `express-rate-limit`; timing-equalized responses (dummy bcrypt compare for unknown emails) | ✅ Done |
| JWT token theft (XSS) | Malicious script reads the access token | Access token (15 min) is held in memory only (`frontend-next/lib/api/client.ts`); the edge middleware routes on a non-secret `nb_auth=1` hint cookie; refresh token is an HttpOnly cookie (TD-014) | ✅ Done |
| Refresh-token misuse as access token | Stolen 7-day refresh cookie used as Bearer credential | `verifyAccessToken()` rejects any token whose `type` ≠ `access` on every route + socket handshake | ✅ Done |
| Expired token reuse | Attacker replays an old JWT | Access tokens expire after **15 min** (`auth.ts signAccessToken`); refresh flow rotates and revokes old jti | ✅ Done |
| Account takeover via reset link | Attacker intercepts password reset email | Reset tokens expire in 1 hour; single-use; stored as SHA-256 hash (DB read does not reveal live links) | ✅ Done |
| OTP brute force / prediction | Attacker guesses or predicts 6-digit OTP | OTPs generated with `crypto.randomBytes`; hashed with salt at rest; constant-time compare; 15-min expiry; null-safe verification | ✅ Done |
| Revoked/banned user keeps access | Token stolen before ban/logout-all continues to work | Redis revocation: `revoked:{jti}` + `revoke_before:{userId}` checked per request AND on socket handshake (fail-closed there); banned users rejected via cached user lookup | ✅ Done |
| Google OAuth token replay | Attacker replays a stolen Google ID token | Token verified with Google servers on every login request | ✅ Done |
| Session fixation | Attacker sets a known session ID | JWT is stateless — no server-side session to fix | ✅ N/A |
| Password-only account takeover | Stolen password used to sign in | Optional TOTP MFA with recovery codes (`/api/auth/mfa/status`, `setup`, `enable`, `disable`, `recovery-codes`; sign-in completes at `POST /api/auth/mfa/verify`); admins can be required to use it (`ADMIN_MFA_REQUIRED`); MFA endpoints rate-limited | ✅ Done |
| MFA recovery-code abuse | Attacker guesses or reuses a recovery code | Codes stored as HMAC-SHA256 digests, each usable once (`backend/lib/mfa.ts` `checkSecondFactor`); the `mfa_token` challenge lasts 5 min; 5 wrong codes lock the challenge for 15 min | ✅ Done |
| Demo session reaching real data | A demo visitor reads or writes real accounts | Demo tokens carry `demo: true` and run against a separate schema (`DEMO_DB_SCHEMA`, `backend/db/pool.ts`); `POST /api/auth/demo` refuses while a real refresh cookie exists (409 `REAL_SESSION_MUST_LOG_OUT`) | ✅ Done |
| CSRF on cookie-authenticated routes | A third-party page posts to the API with the user's cookies | Only `/api/auth/*` parses cookies (`refresh_token`, path `/api/auth`); elsewhere only the Demo cookie is read, by name (`backend/lib/cookies.ts`), and writes that carry it from another site are refused (`refuseCrossSiteCookieWrites`). Every other state-changing route needs the `Authorization: Bearer` header, which a cross-site form cannot set, and CORS blocks reading the refresh response. The cookie is `SameSite=None` in production, so every write under `/api/auth` accepts only configured origins, sign-in included (a foreign page could otherwise sign a visitor in to the attacker's account): a write with a foreign `Origin` gets 403 `ORIGIN_NOT_ALLOWED` (`requireTrustedOrigin` in `backend/lib/corsOrigins.ts`, applied in `backend/index.ts`; guarded by `test/integration/cookieRouteOrigins.test.js`). Requests with no `Origin` header (non-browser clients) pass; there is no CSRF token | ✅ Done |

**Remaining work:**
- Encourage MFA for business owners (it is optional for non-admins)

---

### 2. Injection Attacks

| Threat | Description | Mitigation | Status |
|---|---|---|---|
| SQL injection via values | Attacker injects SQL through request parameters | Parameterized queries everywhere (`$1, $2`); `ALLOWED_TABLES` allowlist in crud.ts | ✅ Done |
| SQL injection via identifiers | Attacker controls a column/table name (JSON body keys, sort params) | Column names sanitized to `[a-z0-9_]` in crud helpers (`sanitizeColumn`); route-level field allowlists on orders/devops; SAFE_SORTS whitelists on feed/product sorts | ✅ Done |
| XSS via user content | Attacker injects `<script>` in posts or product descriptions | React escapes by default; only developer-supplied chart config uses `dangerouslySetInnerHTML` | ✅ Done |
| Path traversal in file uploads | Attacker uploads `../../etc/passwd` | Multer MIME + extension cross-check; filenames generated server-side (timestamp-random) | ✅ Done |
| Command injection | Attacker injects shell commands | No shell execution from user input; `child_process` not used in request handlers | ✅ N/A |
| Template injection | Attacker injects template expressions | No server-side templating; all rendering is in React | ✅ N/A |

---

### 3. Authorization Failures

| Threat | Description | Mitigation | Status |
|---|---|---|---|
| Accessing another user's data | User A reads User B's orders or messages | Every protected route checks `req.user.id` against resource owner | ✅ Done |
| Privilege escalation | Regular user accesses admin routes | `requireAdmin` middleware checks `req.user.role === 'admin'` | ✅ Done |
| IDOR (Insecure Direct Object Reference) | Attacker guesses a UUID and accesses a resource | UUID primary keys are unguessable; ownership checks on all mutations | ✅ Done |
| Accessing another user's wallet | User A debits User B's wallet | Wallet debit, top-up and refund are retired and return 410 `PLATFORM_COLLECTION_RETIRED` (`backend/routes/wallet.ts`); only `GET /api/wallet/me` and `POST /api/wallet/withdraw` remain, scoped to `req.user.id` | ✅ N/A (retired) |
| Business API key leakage | A stolen key is used against a business | Keys are shown once, stored only as SHA-256 hashes with an 8-character prefix, need an owner session and a plan that allows them, and can be revoked. **No route accepts an API key for authentication yet** (`backend/routes/businessApiKeys.ts` only issues, lists and revokes), so a key grants nothing today. Creating keys is off behind the `business_integrations` flag (default off) until key authentication is built | ✅ N/A (not used yet) |
| Business webhook SSRF / spoofing | An owner points a webhook at an internal host, or a receiver is sent forged events | Target URLs pass `validateUrl` (`backend/services/ssrfValidator.ts`); deliveries are HMAC-signed and checked with `timingSafeEqual` (`verifyWebhookSignature`). Deliveries go through `safeHttpsRequest` (`backend/services/safeHttp.ts`), which checks the address at connect time, so DNS rebinding is closed (TD-030, 2026-12-14). Nothing sends webhooks yet, and creating or updating them is off behind the `business_integrations` flag (default off) | ⚠️ Partial |
| Private file link guessing | Someone fetches another buyer's payment receipt | Receipts are stored privately and served only through short-lived signed links (`backend/lib/privateReceipts.ts`; `/api/private-files` checks `expires` + `signature` and is local-development only) | ✅ Done |

---

### 4. Payment & Financial Attacks

| Threat | Description | Mitigation | Status |
|---|---|---|---|
| Fake Stripe webhooks | Attacker sends fake `checkout.session.completed` events | Webhook signature verified with `stripe.webhooks.constructEvent()` + `STRIPE_WEBHOOK_SECRET` | ✅ Done |
| Duplicate webhook delivery | Stripe retries cause double fulfillment | Atomic claim on `webhook_events` (`INSERT … ON CONFLICT DO NOTHING`); claim released on processing failure so retries re-process | ✅ Done |
| Price manipulation (checkout) | Attacker modifies request to pay less than product price | Server recalculates totals from DB prices — never trusts client-sent price | ✅ Done |
| Price manipulation (COD orders) | Buyer sets their own `total_price` on cash-on-delivery orders | Field allowlist + server-forced `status='pending'`, `currency='ETB'`, `payment_provider='cod'`; price validated as positive/finite | ✅ Done |
| Order status forgery | Buyer/seller sets arbitrary columns or statuses via order update | Role-scoped transition allowlists (buyer vs seller vs admin); money/ownership fields stripped | ✅ Done |
| Wallet balance inflation / double top-up | Attacker credits a wallet | Wallet top-up is retired (410 `PLATFORM_COLLECTION_RETIRED`, decision 2026-10-16); the platform holds no customer funds | ✅ N/A (retired) |
| Commission bypass | Seller avoids paying commission | Commission is 0% and no longer collected (decision 2026-10-16) | ✅ N/A (retired) |
| Fake payment report (direct orders) | A buyer reports a payment they never made, or uploads a forged receipt | Only the seller can confirm payment (`POST /api/direct-orders/:id/confirm-payment`) after checking their own account, and can reject it (`/reject-payment`). Reports are rate limited (`reportLimiter`); receipts are limited to 5 MB and an image/PDF allowlist and stored privately | ✅ Done (the platform cannot verify the money by design) |
| Guest order link guessing | Someone reads or acts on a guest's order | Guest links use 32 random bytes (`crypto.randomBytes(32)`, base64url) | ✅ Done |
| Fake Chapa subscription webhook | Attacker activates a plan without paying | Signature checked (401 `invalid_signature`); refs without `nbsub-` ignored; transaction re-verified with Chapa's API before activation (`backend/lib/subscriptionPayments.ts`) | ✅ Done |
| Refund fraud | Buyer requests refund without returning goods | Return requests need seller approval; the seller refunds the buyer directly (`refund_processed: false`); no platform money moves | ✅ Done |

---

### 5. Denial of Service

| Threat | Description | Mitigation | Status |
|---|---|---|---|
| API flooding | Attacker sends thousands of requests | Global rate limiter (500 req/15min in production) counted **in memory per instance** unless `RATE_LIMIT_STORE=all`; it resets on each deploy. No WAF in front of the API | ⚠️ Partial |
| Auth endpoint flooding | Attacker floods login/register | Separate stricter limiters (20 req/15min prod; 10 for login-code and demo). Counts are shared in Redis when `REDIS_URL` is set (`lib/rateLimitStore.ts`, TD-026), otherwise per instance in memory | ✅ Done |
| Proxy quota bypass | Client rotates fake `X-Forwarded-For` values | Rate-limit key derived from validated `req.ip` (trust-proxy), never raw headers | ✅ Done |
| SSRF via outbound proxy fetch | Showroom external-source URLs reach internal networks | HTTPS-only; DNS resolution blocks loopback/private/link-local (IPv4 + IPv6 incl. ULA/multicast/NAT64); redirects rejected; the address is checked again at connect time (`safeHttpsRequest`, no DNS rebinding); response body capped at 2 MiB; fail-closed on unknown formats | ✅ Done |
| Large file upload DoS | Attacker uploads 1GB files repeatedly | `MAX_FILE_SIZE_MB` env var enforced by Multer; MIME type allowlist; content-signature (magic-byte) check returns 415 `MAGIC_BYTE_MISMATCH` | ✅ Done |
| DDoS | Volumetric attack on infrastructure | Only the providers' built-in edge protection: Render (backend, free plan per `render.yaml`) and Vercel (frontend). The planned Cloudflare + Oracle setup (ADR-015) was never built and is superseded. No dedicated DDoS service or WAF | ❌ Not done |
| ReDoS (regex DoS) | Crafted input causes catastrophic backtracking | No complex regex on user input | ✅ Done |

---

### 6. Data Exposure

| Threat | Description | Mitigation | Status |
|---|---|---|---|
| Password in logs | Password accidentally logged | `password_hash` never returned from any API; Pino redacts sensitive fields | ✅ Done |
| JWT in logs | Token accidentally logged | Authorization header redacted in structured logs | ✅ Done |
| `x-powered-by` fingerprinting | Attacker knows we use Express | `app.disable('x-powered-by')` + Helmet removes `Server` header | ✅ Done |
| Sensitive env vars in client bundle | API keys leak into Next.js bundle | Only `NEXT_PUBLIC_` vars are exposed to the browser; secret keys server-only | ✅ Done |
| Database connection string exposure | DB URL in client code | `DATABASE_URL` is server-only; never in frontend env | ✅ Done |

---

### 7. Infrastructure & Supply Chain

| Threat | Description | Mitigation | Status |
|---|---|---|---|
| Dependency vulnerabilities | `npm audit` finds known CVEs | CI job "Security audit" runs `npm audit --package-lock-only` for backend and frontend; `backend/scripts/audit-ignore-list.cjs` fails the build on any remaining high or critical advisory (hard gate). The `|| true` only keeps the JSON for that script | ✅ Done |
| Secrets in Git | `.env` committed | `.env` in `.gitignore`; `.env.example` has no real values | ✅ Done |
| Misconfigured CORS | Any origin can make credentialed requests | CORS locked to `FRONTEND_URL` allowlist; not `*` | ✅ Done |
| Malicious npm packages | Typosquatting or compromised package | Exact/pinned versions in `package.json`; `package-lock.json` committed | ✅ Done |

---

## Remaining Security Work (Prioritized — verified 2026-12-05)

### High
1. ~~**Access token still mirrored to localStorage + JS-readable cookie**~~ — **resolved by
   TD-014** (noted 2026-11-07, audit F-008): the access token lives in memory only and the edge
   proxy routes on a non-secret `nb_auth=1` hint cookie (`frontend-next/lib/api/client.ts`).
2. ~~**Redis TLS verification off by default**~~ — resolved 2026-12-05: the database
   (`db/pool.ts`), the main Redis client (`lib/redis.ts`) and the Socket.IO adapter (`socket.ts`)
   all verify certificates. Redis uses the shared `redisTlsOptions` helper and turns
   verification off only when `REDIS_TLS_REJECT_UNAUTHORIZED=false` (test: `test/redisTls.test.js`).
3. **Audit logging** — an `audit_logs` table exists (migrate36) and `lib/auditLogger.ts` writes to
   it from `routes/orders.ts` and `routes/wallet.ts` only; admin, subscription and direct-order
   actions are not covered and the table is not append-only. Tracked as TD-012.
4. ~~**Seed credentials tracked in git**~~ — resolved: `backend/db/dev-credentials.json` no longer
   exists; local accounts take passwords from environment variables.
4a. ~~**No Origin check on `/api/auth` cookie routes**~~ — wrong in the 2026-12-05 edit of this
   page: the check already existed (see the CSRF row).

### Medium
5. ~~**SVG uploads accepted**~~ — resolved: SVG is not in the upload allowlist (`backend/middleware/upload.ts`).
6. ~~**No magic-byte validation on uploads**~~ — resolved: content-signature check, 415 `MAGIC_BYTE_MISMATCH`.
7. **File upload scanning** — malware/CSAM scanning (Cloudflare CSAM scanning or ClamAV).
8. ~~**2FA**~~ — resolved: optional TOTP MFA with recovery codes (`backend/routes/mfa.ts`); admin enforcement via `ADMIN_MFA_REQUIRED`.
8a. **DDoS / WAF** — the API relies on Render's built-in protection only; decide on an edge proxy/WAF before scale (see row "DDoS").
8b. **Global rate limit per instance** — the 500/15 min limit is in memory per instance and resets on deploy; set `RATE_LIMIT_STORE=all` with a Redis plan sized for it when running more than one instance.
9. ~~**DNS-rebinding TOCTOU in SSRF validator**~~ — resolved 2026-12-14: outbound requests to owner-supplied URLs go through `safeHttpsRequest` (`backend/services/safeHttp.ts`), which checks the address inside the connection's own DNS lookup and caps the response size (TD-030).

### Low
10. **Secrets rotation policy** — define cadence for JWT_SECRET, Stripe/Chapa keys, VAPID keys.
11. **Backup verification automation** — monthly automated restore test to a separate instance.
12. **Rate limiting disabled entirely in development** — acceptable locally; ensure load/staging environments enable it.

---

## Security Testing Checklist (Before Each Release)

- [ ] `npm audit` passes with no high-severity issues
- [ ] All new endpoints have `requireAuth` or explicit public access justification
- [ ] All user-supplied strings are parameterized in SQL queries
- [ ] All file uploads validate MIME type and size
- [ ] New env vars: secrets are server-only, public vars use `NEXT_PUBLIC_` prefix
- [ ] No `console.log` of request bodies that might contain passwords or tokens
- [ ] Rate limiting applies to any new auth-adjacent endpoints
