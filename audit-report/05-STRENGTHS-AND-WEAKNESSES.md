# 05 — Strengths, weaknesses, opportunities and threats

> Audit date 2026-12-09 · commit `e8bb684`. Finding IDs (`NB-NNN`) point to `06-FINDINGS-REGISTER.md`. Every strength below is backed by a file and line that a reviewer read; where an area has no real strength, this file says so.

## 1. Strengths — keep, protect, and copy as the house standard

### 1.1 App

| # | Strength | Evidence | Why it matters at global scale |
|---|---|---|---|
| S1 | **Session design is done properly.** Access token lasts 15 minutes and lives in memory; refresh token is an HttpOnly, Secure, path-scoped cookie with rotation; revocation survives a Redis outage because it falls back to Postgres; refresh fails closed if revocation cannot be checked; password change/reset revokes every session. | `backend/routes/auth.ts:133-168, 224-234, 1194, 1254`; `backend/middleware/auth.ts:129-183, 195-215` | This is the pattern large platforms use to keep stolen tokens short-lived without hitting the database on every request. Copy it for any new client (mobile, partner API). |
| S2 | **MFA and password policy are real, not checkbox.** AES-256-GCM-encrypted TOTP secrets with HKDF, replay guard via atomic `last_used_step`, single-use 5-minute challenge, admins cannot turn MFA off and must use it in production; 17,950-entry password blocklist; the server refuses to start without `OTP_SALT`. | `backend/lib/mfa.ts:26-46, 105-108`; `backend/middleware/auth.ts:339-350`; `backend/lib/passwordPolicy.ts:35-50`; `backend/index.ts:149-158` | Admin account takeover is how most marketplaces lose data. This closes the common path. |
| S3 | **Object-level authorization holds.** 30+ sampled `:id` handlers (orders, businesses, products, messages, direct orders, verification, subscriptions) all check owner/admin on the server; direct-order prices come from the database, never the client. | Sample list in the security reviewer's notes; e.g. `backend/routes/directOrders.ts:419-440, 558-665`; `backend/__tests__/ownershipChecks.test.ts` | BOLA is OWASP API #1. Getting it right everywhere at 400 endpoints is unusual for a solo project. |
| S4 | **Money paths are race-safe.** Atomic conditional stock update (`UPDATE … WHERE stock >= $2 RETURNING`); subscription settlement under `SELECT … FOR UPDATE` on a unique provider reference; webhook event ledger with `ON CONFLICT DO NOTHING` and release on failure; Chapa HMAC checked in constant time with amount/currency matched to the quote. | `backend/services/orderInventory.ts:24-31`; `backend/lib/subscriptionPayments.ts:153-185`; `backend/routes/orders.ts:650-679`; `backend/routes/subscriptions.ts:302-330`; `backend/lib/chapaClient.ts:145-154` | These are the exact controls Stripe's integration guide asks for. They prevent overselling and double-crediting as volume grows. |
| S5 | **CI is a real merge gate.** Typecheck, migrations plus 61 real-Postgres suites, 1,007 Jest tests, lint, strict-mode ratchet, build, 972 Vitest tests, Playwright with a no-skip guard, gitleaks (checksum-verified), `npm audit`; every action pinned to a SHA; least-privilege tokens; deploy runs only for the exact green SHA, migrations first. | `.github/workflows/ci.yml:21-23, 96-103, 191-206, 222-226, 421-444`; `.github/workflows/deploy.yml:113-170` | This is the foundation for shipping safely with more people. It only needs branch protection to be enforced (NB-002). |
| S6 | **Real/Demo isolation per request.** AsyncLocalStorage-scoped pools and a boot-time isolation check that refuses to start if Demo can see Real data. | `backend/db/pool.ts:115,193`; `backend/index.ts:442` | Lets the public try the product without touching customer data — rare and valuable. Document it (NB-023). |
| S7 | **Self-service data rights.** Export and anonymising delete endpoints that also remove stored files and keep orders without buyer identifiers. | `backend/routes/auth.ts:1051,1086`; `backend/lib/accountData.ts:84-260` | GDPR Art. 15/17/20 and Ethiopia's proclamation expect this; most early products handle it by email. |
| S8 | **Security headers and logging hygiene.** Nonce-based CSP with `strict-dynamic`, `frame-ancestors 'none'`; backend deny-all CSP + HSTS; token/signature redaction in access logs, Pino and Sentry on both apps. | `frontend-next/lib/csp.ts:21-50`; `backend/index.ts:195-221`; `backend/lib/redact.ts:12-80`; `backend/lib/sentry.ts:27-32` | Stops whole classes of XSS and leaked-token incidents. |
| S9 | **Accessibility guarded in CI.** Axe WCAG 2.2 AA on 11 signed-in pages in both themes, landmark/skip-link spec, 320 px reflow + target-size + forced-colours spec, colour-token lint. | `frontend-next/e2e/signed-in-a11y.spec.ts`, `landmarks.spec.ts`, `reflow-targets.spec.ts`; `scripts/check-color-tokens.mjs` | Accessibility regressions are caught before users see them. Extend the page list (NB-235). |
| S10 | **Translation workflow that scales.** One workbook per language generated from `en.json`; only "Approved" rows ship; placeholders validated; a test enforces sync. | `language/README.md`; `frontend-next/test/i18n/languageWorkbooks.test.ts` | Adding a language becomes a translator task, not a developer task. |

### 1.2 Documentation

| # | Strength | Evidence | Why it matters |
|---|---|---|---|
| D1 | **Clear governance entry point.** `project-brain/README.md` defines source precedence (what wins when docs, code and production disagree) and a register of authoritative docs; `AGENTS.md` is short and correct. | `project-brain/README.md` | This is the hardest part of doc governance and is already done. |
| D2 | **Anti-drift API catalogue.** The reference and OpenAPI file are generated from the routes, and a test fails CI if they drift; an independent extraction matched 400 of 400 method+path pairs. | `backend/scripts/generate-api-docs.js`; `backend/__tests__/openapi.test.ts:21-24` | The right foundation; it now needs request/response schemas (NB-182) and a fixed auth detector (NB-032). |
| D3 | **Honest status banners and self-corrections.** Compliance docs replaced "completed DPIA / signed DPA" claims with "not evidenced"; T&S docs say plainly that CAPTCHA, ML and PhotoDNA are not built; superseded ADRs keep history with status. | `docs/compliance/ETHIOPIA_DATA_PROTECTION.md:134-188`; `docs/trust-safety/FRAUD_PREVENTION.md:5-14`; `docs/architecture/ADR.md:19-30` | Protects the company from misleading regulators and investors. Extend the same honesty to investor docs (NB-028). |
| D4 | **Docs-as-code with a freshness gate.** Every changed doc must carry a date from the last 31 days; 237 of 257 hand-written docs are dated; broken links dropped from 155 to 5. | `scripts/docs-freshness.mjs:62-77`; `.github/workflows/ci.yml:191-206` | Cheap control that scales. Add a link check next to it (NB-156). |
| D5 | **Accessible diagrams.** Every ASCII diagram has an "in words" paragraph. | `docs/architecture/C4.md:58,97,149`; `SEQUENCE_DIAGRAMS.md:31,59` | Screen-reader friendly and diff-friendly. |
| D6 | **Evidence-grade audit notes.** One JSON per finding, a schema, a validator and rules of engagement for production. | `note/2026-11-05-international-audit/README.md`, `findings.schema.json` | A ready template for future audits; needs a resolution state (NB-153). |

**No genuine strength found** in: product requirements coverage (PRDs for 6 features only), trust & safety operations docs (mostly aspirational), and release/version management (no tags, two changelogs).

## 2. Weaknesses — what holds the app and docs back

### 2.1 App

| # | Weakness | Evidence | Impact | Severity | Findings |
|---|---|---|---|---|---|
| W1 | Real-format production-style secrets in git history, rotation not recorded | commits `7763a2b7` → `620648ac` | Anyone with repo access may forge sessions if `JWT_SECRET` was never rotated | Critical | NB-001 |
| W2 | No enforced code review: `main` unprotected, plan cannot enable it | GitHub API `protected: false` | Unreviewed or force-pushed code; CONTRIBUTING rules are honour-system | High | NB-002 |
| W3 | Trust & safety loop is broken: auto-flags never land, resolving reports does nothing, admin removals destroy evidence, no appeals, no age gate | `backend/routes/posts.ts:183`, `moderation.ts:42-53`, `admin.ts:290-320` | Abuse stays up; no evidence for law enforcement; legal exposure on minors | High | NB-005, NB-008, NB-010, NB-011, NB-012, NB-026 |
| W4 | Production on free tiers including Vercel Hobby (non-commercial terms) | `render.yaml:41`; `docs/infrastructure/CLOUD_PROVIDERS.md:59` | Cold starts for buyers, no PITR, terms-of-service breach risk | High | NB-009 |
| W5 | Privacy leaks in edge features: exact-distance location oracle, ID docs public until an owner step, chat photos in public bucket, admin hard-delete cascades other users' orders | `maps.ts:124,166`; `render.yaml`; `ChatRoom.tsx:376`; `admin.ts:109-133` | Stalking risk, identity-document exposure, data loss | High / Medium | NB-004, NB-006, NB-007, NB-077 |
| W6 | Paid features that do nothing (business webhooks, API keys) | `businessWebhooks.ts:28`; `businessApiKeys.ts:131-136` | Consumer-protection exposure; refund requests | High / Medium | NB-003, NB-034 |
| W7 | Feed queries that do not scale | `posts.ts:82-93`; `feed.ts:34,68-71` | Full-table sort per request; nearby businesses disappear after 300 | High (Next) | NB-013, NB-014 |
| W8 | Single-instance assumptions everywhere (timers, cache invalidation, presence, limiters, circuit breaker) | `index.ts:446-452`; `middleware/cache.ts:27`; `messages.ts:34` | A second instance would run jobs twice and serve stale data | Medium (Next) | NB-081, NB-082, NB-085 |
| W9 | No service layer; two error envelopes; three pagination styles | 695 inline SQL calls; 301 vs 785 error call sites | Slower changes, inconsistent client handling | Medium | NB-050, NB-051, NB-226 |
| W10 | Operational blind spots: alerts only when an admin opens a page, no request ID in app logs, no restore drill | `devops.ts:249-270`; `middleware/requestId.ts:12` | Incidents found by users, not monitoring | Medium | NB-054, NB-055, NB-066 |

### 2.2 Documentation

| # | Weakness | Evidence | Impact | Severity | Findings |
|---|---|---|---|---|---|
| W11 | Incident and recovery docs fail exactly when needed | `RUNBOOKS.md:142`; `BACKUPS.md:148-187` | Kill switch, restore and storage-backup steps don't work in a real incident | High | NB-015, NB-017, NB-020 |
| W12 | User-facing legal text inconsistent with code and with itself | `ServiceAgreement.tsx:83-135, 199-202`; `PRIVACY_POLICY.md:174-184` | Misleading privacy notice; three retention schedules; payout language contradicts the business model | High | NB-024, NB-025, NB-027, NB-031 |
| W13 | Investor and strategy claims unsupported by code | `docs/investor/README.md:72-81`; `GO_TO_MARKET_STRATEGY.md:145-147` | Credibility and potential misrepresentation risk with investors | High | NB-028, NB-029 |
| W14 | Volume and duplication: 86% of `docs/` is generated; env vars in 4 files, deploy in 3, 3 audit artefacts, specs in 4 places | `docs/log-report/`, `docs/Production/` | Readers can't find the true source; copies drift | Medium | NB-144, NB-145, NB-149, NB-152, NB-159 |
| W15 | API docs are a skeleton | `openapi.json`: 0 request bodies, 0 response schemas | No client generation, no contract testing | Medium | NB-111, NB-182, NB-183 |
| W16 | No owners, no link check in CI, generated docs stalled for 15 days | no `CODEOWNERS`; `docs-sync.yml` | Docs decay silently | Medium | NB-143, NB-156, NB-274 |

## 3. Opportunities

| # | Opportunity | Seen at (public source in `02-BEST-PRACTICE-BENCHMARK.md`) | Stage | Why for Nodbusiness |
|---|---|---|---|---|
| O1 | **Trust layer as a differentiator**: verified-business badge (identity verification already exists), verified-customer reviews, visible safety tools | Match Group safety features; LinkedIn verification; Amazon seller verification | **Now** | Buyers paying sellers directly need trust signals more than buyers on escrow platforms. The code already has verification and reviews. |
| O2 | **Statement of reasons + simple appeals** for removals and bans | EU DSA Art. 16-17 as a model; Meta Transparency Center | **Now** | Cheap to build on the existing reports table; reduces support load and legal risk. |
| O3 | **Telebirr / mobile-money and Chapa link payments for buyer→seller** without holding funds | Chapa hosted checkout; Telebirr super-app positioning | **Next** | Keeps the "never hold funds" decision while removing the manual "report your payment" step, which is the main friction in direct orders. |
| O4 | **Make business webhooks and API keys real** (or remove them) as the first developer-platform surface | Stripe webhooks/API keys docs; Shopify webhooks | **Next** | Merchants with a POS or inventory system can sync; it justifies the Premium plan price. |
| O5 | **Amharic-first experience** (approved translations, Ethiopic typography, Ethiopian-calendar option, ETB formatting via `Intl`) | W3C Ethiopic layout requirements; CLDR `am` | **Now → Next** | Local language is the strongest moat against global marketplaces in Ethiopia. Workflow exists; approval is the bottleneck (NB-074). |
| O6 | **Offline-tolerant ordering** (idempotency keys, retry-safe order creation, PWA offline queue) | Stripe idempotency keys guidance | **Now** | Ethiopian mobile networks drop requests; a duplicate order is a lost seller relationship (NB-047). |
| O7 | **North Star instrumentation** ("Weekly Transacting Pairs") with a privacy-respecting analytics funnel | Amazon/Google metric-driven reviews (public talks) | **Next** | The metric is already well defined in `docs/product/NORTH_STAR.md:104`; nothing measures it (NB-187). |
| O8 | **Fan-out-on-write feed with a time window** when post volume grows | Twitter/LinkedIn public feed engineering posts | **Later** | Not needed until tens of thousands of active posters; a time window + index is the "Next" step (NB-013). |
| O9 | **Mini-app / partner surface (super-app)** | WeChat mini programs; Telebirr | **Later** | Only after webhooks/API keys work and a partner asks; premature today. |

## 4. Threats

| # | Threat | Type | Linked findings | Note |
|---|---|---|---|---|
| T1 | Session forgery if leaked signing keys were never rotated | Security | NB-001 | Highest-impact, lowest-effort fix in this audit. |
| T2 | Regulatory action under Ethiopia's data protection law (registration, cross-border transfer, breach notice) with hosting in the EU/US | Legal / compliance | NB-030, NB-031, NB-024 | All law details NEEDS VERIFICATION by counsel; the transfer rule vs offshore hosting needs an owner decision. |
| T3 | Child-safety or illegal-content incident with no report category, no alert, no evidence retention | Trust & safety / legal | NB-026, NB-005, NB-093, NB-011 | One incident can end a marketplace's reputation in a small market. |
| T4 | Free-tier platform limits: Vercel Hobby commercial-use terms, Render sleep, Supabase without PITR | Vendor / availability | NB-009, NB-017 | A provider could suspend the project; data loss window is up to a day. |
| T5 | Stalking via location features | Privacy / safety | NB-006, NB-207 | Particularly serious for women sellers working from home. |
| T6 | Consumer-protection complaints for paid features that don't work | Legal / commercial | NB-003, NB-034 | Simple to remove from plans while building. |
| T7 | Scale cliff: one instance, in-memory state, full-table feed sort | Scalability | NB-013, NB-081, NB-082, NB-085 | Not urgent at today's volume; must be fixed before adding a second instance. |
| T8 | Supply chain: unpinned Vercel CLI with production token; no SBOM/SAST | Security | NB-064, NB-097 | Low likelihood, high impact. |
| T9 | Competition from global marketplaces and social commerce (Facebook/Instagram/Telegram shops) already used informally by Ethiopian sellers | Market | — | NEEDS VERIFICATION with market data; the defence is local payments, Amharic and trust (O1, O3, O5). |
| T10 | Knowledge concentrated in one person plus 2,000 docs that disagree | Organisational | NB-159, NB-274 | Onboarding a second engineer will be slow until the doc set is cut down. |

## 5. Domain comparison

| Domain | Strengths | Weaknesses | Gap vs global platforms | Priority |
|---|---|---|---|---|
| Identity & auth | Short-lived tokens, rotation, revocation, MFA, lockout, anti-enumeration on login (S1, S2) | OTP brute force via re-issue (NB-042), registration enumeration (NB-078), no refresh reuse detection (NB-079), leaked secrets (NB-001) | Close to the bar; missing device/session management UI and reuse detection | **Now** (NB-001, NB-042) |
| Profiles & social graph | Two-way block that ends follows in one transaction; mute/restrict | Block/report not on profile page (NB-239) | Verification badges, privacy controls per field | Next |
| Feed, posts, stories | Keyset cursors, GIN full-text, report on posts/comments | Full-table smart-feed sort (NB-013), no per-user post rate limit (NB-092) | No ranking signals beyond likes/comments; no fan-out strategy | Next |
| Messaging | Socket.IO with DB-backed history, per-user limiters, read state, real-Postgres socket tests | In-memory presence (NB-085), no client message IDs, auto-flags lost (NB-008), photos public (NB-077) | No E2EE (not expected for a commerce chat), no delivery-guarantee doc | Now (NB-077, NB-008) |
| Businesses, showrooms, catalog | Showroom doctor, barcode lookup, rooms/bookings | Mass assignment of rating fields (NB-038), nearest-feed cap (NB-014), products/showrooms not reportable (NB-059) | Catalog search ranking, seller quality signals | Now (NB-038) |
| Orders (direct / COD) | Atomic stock, transactions, guest private links, 24/24 journey checks in prior audit (S4) | No idempotency key (NB-047), COD insert outside transaction (NB-048), no refund tab (NB-127) | No dispute flow; buyer-reported payment is manual | Now |
| Subscriptions & payments | Webhook ledger, HMAC, amount checks, race-safe settlement (S4) | Chapa calls without timeout (NB-046), kill switch doc wrong (NB-015), `invoice.paid` missing from docs (NB-021) | Dunning emails, receipts in Amharic | Now |
| Trust & safety | Report, block, mute, ban with socket kick, identity verification | Broken enforcement loop (W3), no media scanning (NB-093), no audit (NB-005) | Large gap: no queue tooling, appeals, transparency | **Now** |
| Notifications | Web push, Telegram, in-app | Telegram linking by raw chat ID (prior TD-027); no retention (NB-089) | Preference centre per channel | Next |
| Search & discovery | Full-text with ILIKE fallback, suggestions | Unindexed showroom/business search (NB-084) | Typo tolerance, Amharic tokenisation | Next |
| AI assistant | Provider fallback, timeouts, clean 503 when off, HTML-free rendering | Open `/api/ai/generate` proxy (NB-041), quota fails open (NB-040), Gemini key in URL (NB-043) | Cost caps and abuse monitoring | Now |
| Admin & operations | DevOps console, feature flags, error collector, SEV1 Telegram page | Pull-only alerts (NB-055), no audit trail for admin actions (NB-056) | Automated alerting and on-call | Now |
| Data & privacy | Export/delete, redaction, private ID bucket in code (S7, S8) | Location oracle (NB-006), retention undefined (NB-025, NB-089), export gaps (NB-037) | DSR log, RoPA, retention jobs | Now |
| Developer platform (API keys, webhooks) | HMAC-signed delivery function exists; SSRF validation | Nothing triggers webhooks; keys grant nothing (NB-003, NB-034) | Entire surface missing | Now (hide) → Next (build) |
