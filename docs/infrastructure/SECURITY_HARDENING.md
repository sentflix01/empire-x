# Nodbusiness — Security Hardening

> Layered security at every level: network, application, database, and human.
> **Last updated:** 2026-12-21
> **Status:** Current controls plus a prioritised list of open work.
> **Stack:** Render (backend) · Vercel (frontend) · Supabase Postgres + Storage

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| OWASP | Open Web Application Security Project |
| XSS | Cross-Site Scripting |
| CSRF | Cross-Site Request Forgery |
| SSRF | Server-Side Request Forgery |
| SQL | Structured Query Language |
| IDOR | Insecure Direct Object Reference |
| CSP | Content Security Policy |
| CORS | Cross-Origin Resource Sharing |
| HSTS | HTTP Strict Transport Security |
| TLS | Transport Layer Security |
| WAF | Web Application Firewall |
| DDoS | Distributed Denial of Service |
| MFA | Multi-Factor Authentication |
| JWT | JSON Web Token |
| API | Application Programming Interface |
| PII | Personally Identifiable Information |
| SAST | Static Application Security Testing |
| CVE | Common Vulnerabilities and Exposures |
| VM | Virtual Machine |

---

## Security Layers (Defence in Depth)

```text
Layer 1: Network         — Render/Vercel edge TLS and isolation (no Cloudflare proxy or WAF yet)
Layer 2: Authentication  — JWT, ban enforcement, Redis-backed rate limiting
Layer 3: Authorization   — requireAuth, requireAdmin, ownership checks
Layer 4: Input           — ALLOWED_TABLES, parameterized SQL, MIME validation
Layer 5: Data            — TLS in transit everywhere; Supabase encrypts at rest
Layer 6: Monitoring      — Sentry, Pino structured logs, UptimeRobot
Layer 7: Process         — Code review, npm audit, CodeQL, SBOM and image scan in CI, post-mortems
```

---

## Current Security Posture

### ✅ Already Implemented

| Control | Where | What it does |
|---|---|---|
| JWT authentication | `middleware/auth.ts` | Verifies every request has valid token |
| Ban enforcement | `middleware/auth.ts` | Banned users get 403 immediately |
| Rate limiting | `index.ts`, `lib/rateLimitStore.ts` | 500 req/15min general (in memory per instance; resets on deploy); 20 req/15min on sign-in, sign-up and MFA, 10 on login-code and demo — shared in Redis when `REDIS_URL` is set, else per instance |
| ALLOWED_TABLES | `utils/crud.ts` | Prevents SQL injection via dynamic table names |
| Parameterized SQL | All routes | `$1`, `$2` params in all queries |
| Input validation | All routes | Required field checks, length limits before DB operations |
| Ownership checks | All mutation routes | Only owner or admin can modify resources |
| CORS allowlist | `index.ts` | Only configured `FRONTEND_URL` origins allowed |
| Helmet.js | `index.ts` | CSP, HSTS (1 year), noSniff, frameguard (DENY), referrerPolicy |
| Content Security Policy | `index.ts` + `next.config.ts` | Blocks unauthorized script sources |
| HTTPS everywhere | Render and Vercel edges | Both hosts serve HTTPS only on their default domains; HSTS via Helmet |
| File upload validation | `middleware/upload.ts` | MIME × extension allowlist (no SVG), magic-byte check (415), `MAX_FILE_SIZE_MB` limit |
| Admin role enforcement | `middleware/auth.ts` | `requireAdmin` on all admin routes |
| SSRF validator | `services/ssrfValidator.ts` | Blocks server-side request forgery |
| Subscription webhook verification | `routes/subscriptions.ts`, `routes/subscriptionsEtb.ts` | Stripe signature (`STRIPE_SUBSCRIPTION_WEBHOOK_SECRET`); Chapa HMAC-SHA256 (`CHAPA_WEBHOOK_SECRET`) |
| External API credential encryption | `routes/externalSources.ts` | AES-256-GCM, key from `EXTERNAL_API_ENCRYPTION_KEY` |
| Two-factor sign-in (TOTP) | `routes/mfa.ts`, `lib/adminMfa.ts` | Optional for users, enforceable for admins (`ADMIN_MFA_REQUIRED`), including admin overrides on owner routes in `routes/businesses.ts` (`isAdminWithMfa`, audit NB-574) |
| HttpOnly refresh cookie, in-memory access token | `routes/auth.ts`, `frontend-next/lib/api/client.ts` | Access token never stored in JS-readable storage (TD-014) |
| Audit log | `lib/auditLogger.ts`, `lib/adminOverride.ts`, `audit_logs` table | ~~Written from `routes/orders.ts`, `routes/wallet.ts` and `routes/businesses.ts` (admin business edits and deletes; every payment-account create, update and delete, with the account number masked to its last 4 characters, audit NB-574). Other admin, subscription and direct-order actions not yet covered (TD-012)~~ Since 2026-12-21 (audit NB-056) every admin, moderation, flag and money state change writes an entry: admin routes call `auditLog`, and routes that let an admin past an owner check call `recordAdminOverride` (`admin.override`), including admins acting on another person's direct order, business, product or website link, or opening a chat they are not in. `__tests__/adminAuditCoverage.test.ts` scans the routes and fails on an admin mutation without an entry. The table is still not append-only (TD-012) |

### ❌ Not Yet Implemented (Prioritized)

| Control | Priority | Effort | When |
|---|---|---|---|
| Confirm VAPID keys are set in Render (push is disabled without them) | 🟡 High | 15 min | Before launch |
| ~~Redis TLS certificate verification on by default (`lib/redis.ts`)~~ | ✅ Done 2026-12-05 | — | — |
| Malware scanning of uploads | 🟢 Medium | 1–2 days | Before public uploads at scale |
| DDoS protection / WAF in front of the API | 🟡 High | 1–2 days | Before marketing launch — today only Render's built-in edge protection; no Cloudflare proxy |
| Shared global rate limit | 🟢 Medium | 1 hour | Before running >1 instance (`RATE_LIMIT_STORE=all` + Redis) |
| OWASP dependency audit | 🟡 High | 1 hour | Monthly (CI already has `npm audit --audit-level=high`) |
| Penetration testing | 🟡 High | $5–20K | Before 50K users |
| ~~CSRF: Origin check on the cookie routes~~ | ✅ Already in place (`requireTrustedOrigin`, `backend/index.ts`) | — | — |

---

## Network Security (Render + Vercel)

Render manages network isolation automatically. No VM firewall configuration is required.

- **Real ingress today:** clients reach the API directly at its `*.onrender.com`
  host, and the frontend at `*.vercel.app`. There is **no Cloudflare proxy, WAF
  or custom domain** in front of either; protection is limited to what Render
  and Vercel provide at their edges.
- No SSH or admin port management needed
- A Cloudflare (or similar) proxy with "Under Attack Mode" is a future option
  that needs a custom domain first — see `NETWORKING.md` (proposed, not deployed)

---

## Authentication Security

### JWT Security
```javascript
// Current (TD-001, TD-014): access token in memory only; refresh token in an
// HttpOnly cookie; a non-secret "nb_auth=1" hint cookie for edge routing.
// ADR-004 (JWT in localStorage) is superseded.

// JWT revocation already built:
// Per-token (logout): redis SET revoked:{jti} 1 EX 604800
// Per-user (logout-all / breach): redis SET revoke_before:{userId} {timestamp}
// Platform-wide: rotate JWT_SECRET in Render → instant global invalidation
```

### Password Security

```javascript
// bcrypt with cost factor 12 — already implemented in routes/auth.ts
const hash = await bcrypt.hash(password, 12);

// Policy (backend/lib/passwordPolicy.ts), checked on the backend:
// - 8 to 128 characters
// - not one of ~18,000 common passwords (data/common-passwords.txt)
// - no uppercase/number composition rules (NIST SP 800-63B style)
```

---

## Database Security

### SQL Injection Prevention

```javascript
// ✅ Always parameterized:
const { rows } = await pool.query(
  'SELECT * FROM products WHERE id = $1 AND seller_id = $2',
  [productId, req.user.id]
);

// ✅ ALLOWED_TABLES prevents table injection:
validateTable(table); // throws if not in allowlist

// ❌ Never:
pool.query(`SELECT * FROM ${table} WHERE id = '${id}'`);
```

### Supabase Access Control

```sql
-- Supabase project → SQL Editor → Create separate roles:

-- 1. app_user — used by the backend application (current default)
--    Connected via DATABASE_URL in Render
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;

-- 2. readonly_user — for analytics queries only
GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly_user;

-- 3. migration_user — used only for migrations (direct connection, not pooler)
GRANT ALL PRIVILEGES ON DATABASE postgres TO migration_user;
```

### Sensitive Data Handling

```javascript
// Never return password hashes to clients
const user = await pool.query(
  'SELECT id, email, full_name, role FROM users WHERE id = $1'
  // No password_hash in SELECT
);

// Mask email in logs:
function maskEmail(email) {
  const [local, domain] = email.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}
```

---

## Network Security Configuration

### Cloudflare Free Plan Settings (future — only after a custom domain and Cloudflare proxy are added; not in place)

```text
Security:
  ✅ DDoS Protection — always on (cannot be disabled)
  ✅ Bot Fight Mode → ON
  ✅ Browser Integrity Check → ON
  ✅ Hotlink Protection → ON (prevents others embedding your images)

Performance:
  ✅ Auto Minify → JavaScript, CSS, HTML
  ✅ Brotli compression → ON
  ✅ Rocket Loader → OFF (can break Next.js hydration scripts)

SSL:
  ✅ SSL Mode → Full (Strict) — not Flexible
  ✅ Always HTTPS → ON
  ✅ HSTS → 12 months, Include subdomains
  ✅ Minimum TLS Version → 1.2
```

### Cloudflare WAF (future — requires the Cloudflare proxy above)

```text
Rule 1: Block SQL injection attempts
  Expression: http.request.uri contains "' OR" OR http.request.uri contains "UNION SELECT"
  Action: Block

Rule 2: Rate limit login endpoint (Cloudflare level — before Express)
  Expression: http.request.uri.path == "/api/auth/login" AND rate > 20/minute/ip
  Action: Challenge

Rule 3: Block empty User-Agent
  Expression: http.user_agent == ""
  Action: Block

Rule 4: Allow Stripe webhook IPs only for /api/orders/webhook
  Expression: http.request.uri.path == "/api/orders/webhook"
              AND NOT ip.src in {stripe_webhook_ips}
  Action: Block
```

---

## Render Security Settings

```text
# In Render → your service → Settings:
✅ Environment variables set (not committed to Git)
✅ Auto-deploy OFF (render.yaml autoDeployTrigger: 'off'); deploys only via GitHub Actions deploy.yml after CI
✅ Health check path: /health
✅ Custom domain with SSL (if configured)
```

---

## File Upload Security

```javascript
// Current validation in middleware/upload.ts:

// backend/middleware/upload.ts — extension + MIME allowlist:
// JPEG, PNG, GIF, WebP, AVIF, HEIC, PDF, MP4, WebM, MOV (no SVG)
// Content signature (magic bytes) must match, else 415 MAGIC_BYTE_MISMATCH
// MAX_FILE_SIZE_MB (default 10)
// Files go to Supabase Storage (R2, then local disk, only as fallbacks)
// No executable files can be uploaded (no .php, .js, .sh, etc.)
```

---

## OWASP Top 10 Compliance

| OWASP Risk | Status | Mitigation |
|---|---|---|
| A01 Broken Access Control | ✅ Mitigated | requireAuth + ownership checks on all mutations |
| A02 Cryptographic Failures | ✅ Mitigated | bcrypt passwords, HTTPS everywhere, secrets in Render env |
| A03 Injection | ✅ Mitigated | Parameterized SQL, ALLOWED_TABLES, input validation |
| A04 Insecure Design | ⚠️ Ongoing | Security reviews in code review checklist |
| A05 Security Misconfiguration | ⚠️ Partial | Helmet.js done; review Render env vars |
| A06 Vulnerable Components | ✅ Monitored | `npm audit --audit-level=high` blocks in CI for the backend, the frontend and the pinned Vercel CLI. Transitive fixes that a package's own version range does not allow are pinned with npm `overrides` (version-scoped, e.g. `"glob@>=9"`), each checked against that package's tests or build. The ignore-list filter fails closed on an empty or failed audit report (NB-345) |
| A07 Auth Failures | ✅ Mitigated | Rate limiting, optional TOTP MFA, HttpOnly refresh cookie, in-memory access token |
| A08 Software Integrity | ⚠️ Partial | Dependabot alerts enabled |
| A09 Logging/Monitoring | ⚠️ Partial | Pino logging done; Sentry; UptimeRobot on `/health` |
| A10 SSRF | ✅ Mitigated | SSRF validator middleware exists |

---

## Dependency Security

```bash
# CI already runs this on every push (blocking at high+):
cd backend && npm audit --audit-level=high
cd frontend-next && npm audit --audit-level=high
cd .github/tools/vercel-cli && npm audit --audit-level=high   # deploy-only CLI, also gated in CI

# Dependabot already configured at .github/dependabot.yml
# Weekly scans, patch updates auto-approved
```

---

## Security Headers (Current)

```javascript
// backend/index.ts (Helmet.js):
X-Content-Type-Options: nosniff             ✅
X-Frame-Options: DENY                       ✅
X-XSS-Protection: 1; mode=block            ✅
Strict-Transport-Security: max-age=31536000 ✅
Content-Security-Policy: [configured]       ✅
Referrer-Policy: strict-origin-when-cross-origin ✅
Permissions-Policy: camera=(), microphone=(), geolocation=(self) ✅

// frontend-next/next.config.ts — already set:
X-Content-Type-Options: nosniff            ✅
X-Frame-Options: DENY                      ✅
Referrer-Policy: strict-origin-when-cross-origin ✅
Permissions-Policy: camera=(self), geolocation=(self) ✅  (camera: barcode scanning, verification selfie)
Content-Security-Policy: per request in frontend-next/proxy.ts (lib/csp.ts) ✅
  script-src 'self' 'nonce-<fresh per request>' 'strict-dynamic' (no 'unsafe-inline'; 'unsafe-eval' in dev only)
X-Powered-By: not sent (poweredByHeader: false) ✅
```

Pages render per request so each response gets its own nonce (audit F-016, 6 Nov 2026). New inline scripts must use `next/script` (Next.js adds the nonce) or read `x-nonce` from `headers()`; an inline script without the nonce is blocked. Check with `frontend-next/e2e/csp.spec.ts`.

---

## Penetration Testing Plan

### Before 50,000 users — Internal Audit

```bash
# OWASP ZAP automated scan:
docker run -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py \
  -t https://api.yourdomain.com \
  -r zap-report.html
```

**Manual testing checklist:**
- [ ] Try accessing another user's orders: `GET /api/orders/{other-user-order-id}`
- [ ] Try SQL injection in search: `?q=' OR '1'='1`
- [ ] Try uploading malicious file: `.php` file with `.jpg` extension
- [ ] Try accessing admin routes without admin role
- [ ] Try JWT manipulation (change `sub` claim)
- [ ] Try IDOR on all resource IDs
- [ ] Verify Render service is behind Cloudflare proxy (if using custom domain)

### Before 200,000 users — External Audit

Hire a professional penetration testing firm:
- **HackerOne** (bug bounty — pay only for valid findings)
- **Cobalt** (vetted pen testers on demand, $3,000–10,000)

---

## Incident Response

### Critical (Active breach)
```text
1. Rotate JWT_SECRET in Render → all sessions invalidated (< 3 min)
2. Change Supabase database password → update DATABASE_URL in Render
3. Block abusive traffic at the hosts (Render/Vercel); there is no Cloudflare proxy today
4. Download Render service logs
5. Preserve evidence → investigate
6. Notify the data-protection authority within 72 hours and affected users without undue delay
   (Ethiopia: the 2024 personal data protection proclamation — number to be confirmed by counsel; GDPR Art. 33–34
   for EU users) — see compliance/ETHIOPIA_DATA_PROTECTION.md and compliance/DATA_GOVERNANCE.md
```

### Responsible Disclosure Policy

```text
# Add to https://nodbusiness.app/.well-known/security.txt

Contact: security@nodbusiness.app
Preferred-Languages: en, am
Policy: https://nodbusiness.app/security-policy
Acknowledgments: https://nodbusiness.app/security/hall-of-fame
Expires: 2027-09-01T00:00:00Z
```
