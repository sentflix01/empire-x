# 05 — Strengths and weaknesses

Second, independent pass, 2026-12-06, commit `cdcab33`. Evidence is a file:line or a register ID from `06-FINDINGS-REGISTER.md`.

## SWOT

### Strengths (internal, verified in code)

| # | Strength | Evidence |
|---|---|---|
| S1 | **No-funds-held order model.** Buyers pay sellers directly; every platform money-in route answers 410 before auth runs. This keeps the platform outside payment-system licensing (inference; confirm with counsel) and removes chargeback and payout risk. | `backend/middleware/platformCollectionRetired.ts:12-16`; `backend/routes/orders.ts:336,684`; `backend/routes/wallet.ts:117,144,157,172,296` |
| S2 | **Careful direct-order engine.** Guest links store only a SHA-256 of a 32-byte token; stock is reserved with a conditional update and a ledger; room bookings lock the room type; receipts are type-checked, size-capped, magic-byte sniffed and stored privately with 120-second signed URLs. | `backend/routes/directOrders.ts:64,354-359,453-470`; `backend/services/orderInventory.ts:23-37`; `backend/lib/privateReceipts.ts:28-29` |
| S3 | **Exemplary Chapa billing.** Every confirmation re-verifies with Chapa, locks rows, checks amount and currency, is idempotent; webhook HMAC is compared in constant time; abandoned checkouts get a last check. | `backend/lib/subscriptionPayments.ts:126-169,321-347`; `backend/lib/chapaClient.ts:145-153` |
| S4 | **Strong auth core.** Access token in memory only; HttpOnly refresh cookie scoped to `/api/auth` with trusted-Origin checks; salted, constant-time OTPs; MFA secrets AES-256-GCM with replay guard; account pre-hijack defence; revocation falls back to Postgres. | `backend/routes/auth.ts:104-125,146-157,274-285`; `backend/lib/mfa.ts:35-49`; `backend/middleware/auth.ts:141-165`; `backend/index.ts:244-246` |
| S5 | **Defence in depth on outbound fetches.** HTTPS only, every resolved address checked (incl. CGNAT), revalidated at fetch time, redirects refused; owner API credentials encrypted per showroom. | `backend/services/ssrfValidator.ts:109-125`; `backend/services/credentialEncryption.ts:18-57` |
| S6 | **Disciplined delivery pipeline.** Deploy only after green CI on `main`, of the exact tested SHA, migrations first; actions pinned by SHA; gitleaks; blocking `npm audit`; DB-backed tests in CI; private R2 backups with retention. | `.github/workflows/deploy.yml:26-55`; `.github/workflows/ci.yml:74,102-108,209-245`; `backend/scripts/backup-database.js:322-338` |
| S7 | **Broad automated tests.** 186 backend, 141 frontend unit and 25 Playwright files; DB tests for orders, bookings, expiry and ETB billing. In the live run 2,397 tests passed (1,005 backend unit, 444 database, 948 frontend unit). | `backend/test/`, `frontend-next/test/`, `frontend-next/e2e/` |
| S8 | **Docs exist for almost everything and links are clean.** only 2 broken links across 513 Markdown files; ERD matches all 97 tables; generated API reference matches the routes; honest "built vs planned" banners. | `03-DOCS-AUDIT.md` coverage section |

### Weaknesses (internal)

| # | Weakness | Evidence |
|---|---|---|
| W1 | **Privacy rules are applied per route, and some routes forget them.** Signed-out hashtag reads, post search, suggestions (which also show emails), trending, stories, bookmarks, saved messages and profiles skip the shared visibility and block filters; "My followers" protects nothing while following is instant. | F-001, F-002, F-003 (Critical); F-014–F-018, F-081, F-082 |
| W2 | **Trust & safety is mostly policy text.** The moderation queue cannot act and its status update always fails; auto-flags never land; bans don't hide content; no per-user write limits; no appeal route. | F-019, F-020, F-021, F-078, F-080, F-060 |
| W3 | **Stripe billing path is weaker than Chapa's.** Double subscriptions, shared webhook dedupe, unchecked session type, no cancel when a business is deleted, receipts cascade-deleted, and day-10 deletion of a business whose Stripe payment Stripe is still retrying. | F-024–F-027, F-232, F-233 |
| W4 | **Sold features that don't work.** Pro webhooks, API keys, custom domain, white-label, priority support (Critical); plan limits unenforced; variants and points can't be used. | F-004 (Critical), F-023, F-059, F-029, F-210, F-036 |
| W5 | **Admin power is under-protected.** 63 inline role checks skip admin MFA; a hard delete cascades into other people's orders; bans, deletes, role changes and moderation are not recorded. | F-009, F-010, F-011 |
| W6 | **Docs claim more than is true.** Unfiled patents presented to investors as protection, retired prices in the investor FAQ, impossible revenue targets (four Critical), "production-ready", built features that aren't, an unregistered company. | F-005–F-008 (Critical), F-057, F-040, F-042, F-046, F-045 |
| W7 | **Docs sprawl for a team of one.** 272 hand-written docs + 136 blueprint pages; 248 of 259 `docs/` files without an owner; same figures copied in 10+ files; three entry points and three decision logs. | F-123; `03-DOCS-AUDIT.md` scorecard rows 3 and 13 |
| W8 | **Onboarding stalls on the recommended path.** Docker frontend unreachable, Day-1 task impossible with the template env, seeds, `npm test` and the migration template fail. | F-034, F-051, F-052, F-109, F-056 |

### Opportunities (external)

| # | Opportunity | Evidence / source |
|---|---|---|
| O1 | **Trust as the moat, not price.** Taobao beat eBay China on trust infrastructure, not fees alone; verified sellers, honest reviews and dispute help are what 0% commission still needs. | https://d3.harvard.edu/platform-digit/submission/digital-winner-in-chinas-online-c2c-marketplace-taobao-com/ |
| O2 | **Local payments first.** Chapa is already live and well built; Ethiopian sellers can be billed in ETB without card rails. | `backend/routes/subscriptionsEtb.ts`; https://developer.chapa.co/integrations/verify-payments |
| O3 | **Amharic-first UI** is a real differentiator where most tools are English-only; CLDR plural rules and W3C Ethiopic layout give a clear spec. | `language/am.xlsx` (about 26% approved); https://www.w3.org/TR/elreq/ |
| O4 | **Embeddable surfaces** (Telegram bots, mini-app platforms) popular in the region can reuse the existing API once schemas exist. | https://core.telegram.org/bots/api ; F-061 |
| O5 | **Data-protection readiness** is a selling point to businesses while Ethiopia's regulator builds out PDPP 1321/2024 directives. | https://www.kiyalaw.com/insights/data-protection-proclamation-1321-2024-legal-update/ (NEEDS VERIFICATION of article text) |

### Threats (external)

| # | Threat | Evidence / source |
|---|---|---|
| T1 | **Regulatory exposure from privacy leaks** (PDPP 1321/2024; GDPR if EU users; Kenya DPA if expanding to Swahili markets). | F-001, F-022, F-136; https://www.edpb.europa.eu/sme/be-compliant/be-compliant_en |
| T2 | **Misstatement risk with investors** if patent, revenue or incorporation claims are relied on. | F-005, F-006, F-008, F-042, F-046 |
| T3 | **Payment licensing** if the retired wallet or any future "hold funds" feature returns without National Bank of Ethiopia authorization. | F-030; https://nbe.gov.et/proclamations/national-payment-system/ |
| T4 | **Review fraud and fake-review rules** (US FTC final rule as a reference point). | F-028; https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials |
| T5 | **Free-tier limits** (Render sleep, Supabase pauses and size, Vercel Hobby non-commercial terms) as soon as real businesses pay. | `render.yaml:41`; `docs/operations/VERCEL_SETUP.md` |
| T6 | **Incumbents** (WhatsApp Business, Facebook/Instagram shops, Telegram channels) where sellers already are. | `docs/strategy/COMPETITIVE_ANALYSIS.md` (claims there need correcting: F-050) |

## Per-domain view

Priority: **P0** fix before inviting real users; **P1** this quarter; **P2** at growth stage.

| Domain | Strengths | Weaknesses | Gap vs global platforms (public practice) | Priority |
|---|---|---|---|---|
| Identity & auth | In-memory access token, scoped HttpOnly refresh, MFA, pre-hijack defence, Origin checks | Refresh rotation races and fails open (F-012); lockout can be abused (F-069); socket revocation fail-open without Redis (F-074) | Refresh-token reuse detection and rotation families are standard in OWASP ASVS 5.0 session requirements | P1 |
| Profiles, social graph, privacy | Shared `lib/socialGraph.ts`; block/mute/restrict/hide | Visibility leaks (F-001, F-002, F-018, F-081, F-003, F-082); location pinpointing (F-022); EXIF kept (F-136) | Privacy by design and default (GDPR Art. 25); location fuzzing before filtering | **P0** |
| Feed, posts, stories | Indexes, fan-out-on-read is right-sized | Deep OFFSET ranking (F-139); comments all at once (F-138); story replies public (F-087) | LinkedIn FollowFeed / Twitter timeline patterns once traffic grows | P1 (privacy parts P0) |
| Messaging | Membership-checked rooms, `role="log"`, safe link rendering, good indexes | Saved-message BOLA (F-015); tracking images (F-083); hidden messages in search (F-084) | Explicit ADR on encryption (Signal/WhatsApp E2EE vs Telegram server-side) | P1 |
| Trust & safety | Report button, ID verification, block tools | Queue can't act (F-020); auto-flags fail (F-019); bans don't hide content (F-021); no appeals (F-060); no write limits (F-080) | DSA-style notice-and-action, statements of reasons, appeals | **P0** |
| Showrooms & external data | Showroom field allowlist, publish re-checks entitlement, SSRF-guarded proxy with encrypted credentials | No response-size cap, DNS re-resolve window (F-141); proxy serves unpublished showrooms (F-098); business update open to mass assignment (F-028) | — | P1 |
| Catalog, coupons, variants, points | Barcode lookup, bulk import | Coupons, variants and points unusable (F-210, F-210, F-036); plan limits unenforced (F-029) | Ship-or-hide: no dead features in the UI | P1 |
| Direct orders, returns, delivery | Hashed guest tokens, reservations, locking, private receipts | Non-atomic expiry (F-094); guest delivery 500 (F-097); returns blocked after shipping (F-209) | Dispute tooling replaces A-to-z style guarantees when the platform holds no funds | P1 |
| Plan billing (Chapa, Stripe) | Chapa path exemplary | Stripe race, dedupe, session checks, deletion of payers, no cancel on business delete, receipts deleted (F-024–F-027, F-232, F-233) | Stripe's documented webhook practice: verify, de-duplicate per endpoint, check session mode and payment status | **P0** |
| Business API & webhooks | Tables, UI, SSRF guard and delivery worker exist | Never enqueued; no API-key auth (F-023) | Stripe/Meta-style dated versions and changelog once real | **P0** (withdraw from plan copy) |
| Admin & DevOps console | requireAdmin + admin MFA; health, telemetry | No audit log (F-010); hard delete cascades into orders (F-009); admin MFA bypassed by inline role checks (F-011) | Audit logging (OWASP Top 10:2025 A09); privileged actions behind step-up MFA | **P0** |
| AI assistant | Provider fallback, chat capped | `/generate` accepts any `max_tokens` (F-099) | Per-user cost caps | P1 |
| Platform ops (jobs, deploy, backups) | SHA-pinned deploys, private backups, scheduled jobs | Job lock leaks via pooler (F-093); `render.yaml` incomplete (F-031); `JOBS_SECRET` undocumented (F-055) | Twelve-Factor config parity; DORA metrics | P1 |
| Documentation | Clean links, ERD/C4/ADR, generated API reference | False investor claims (F-005, F-006); sprawl (F-123); broken onboarding (F-051); no OpenAPI schemas (F-061) | Diátaxis structure, PR/FAQ, ADR/RFC templates, Keep a Changelog | **P0** for false claims, P1 for structure |
