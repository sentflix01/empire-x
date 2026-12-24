# Documentation Audit Report: `docs/`

> **Historical work note (audit of 2026-12-05).** It is not updated. The living list of open documentation items is
> [`docs/DOCUMENTATION_AUDIT.md`](docs/DOCUMENTATION_AUDIT.md); later findings are the `NB-…` numbers in
> [`audit-report/`](audit-report/) and `project-brain/CHANGELOG.md` (audit NB-152, NB-177).

| | |
|---|---|
| Audit date | 2026-12-05 (round 2) |
| Audited revision | `main` @ d120409 (read-only worktree) |
| Scope | 1,902 files in `docs/` (259 hand-written incl. `docs/backend/openapi.json`; 781 generated `Production/` pages; 862 generated `log-report/` pages) |
| Method | Full read of hand-written docs, cross-checked against code, package.json, env templates, render.yaml, docker-compose.yml, CI workflows, migrations and the live `/health` endpoint; automated checks over 100% of files |
| Severity scale | Critical / High / Medium / Low, as defined in the audit brief |

## 1. Executive summary

> **Follow-up, 2026-12-05:** all 14 Critical findings (DOC-001 to DOC-014) were fixed on branch `claude/sweet-volta-a7tv90` in the commit after this report, by correcting the docs (and blanking the placeholder `RESEND_API_KEY` in `backend/.env.example`). The legal and compliance edits (DOC-005 to DOC-007 and DOC-009 to DOC-011) still need counsel review before publication; the Ethiopian emergency numbers (DOC-014) must be re-checked by T&S. The rest of this report is unchanged and describes `main` at d120409.
>
> **Follow-up 2, 2026-12-05:** the 108 High findings (DOC-015 to DOC-122) were addressed on the same branch. Each claim was re-checked against the code at the time of the fix, so some docs now describe newer code than the evidence column (for example, sensitive rate limiters now share counts through Redis, and there is a 5-attempt login lockout). Where a fix needs a decision only the owner or counsel can make, the doc now carries a banner or a "pending" marker instead of an invented value. **Left for the owner:** (1) counsel review of the legal, privacy and compliance docs, the DPO appointment and DPA records; (2) Upstash missing from the in-app sub-processor notice; (3) the "Everything in Pro" plan feature text; (4) the DOC-025 docs-sync branch; (5) this branch is behind `main` with conflicts; (6) confirming ADR-017; (7) receipt uploads lack the magic-byte check that other uploads have; (8) the unused Zustand auth slice (DOC-067); (9) missing retention jobs for messages and telemetry; (10) subscription refund terms; (11) rebuilding the financial model, forecasts and cap table (DOC-064 to DOC-066, DOC-081); (12) choosing one compensation policy and adopting an equity plan after incorporation (DOC-098, DOC-099); (13) trade secret TS-5, which ships in the client bundle (DOC-097); (14) deleting `strategy/GO_TO_MARKET_STRATEGY.md` (DOC-104); (15) no WAF; (16) the global rate limit is per instance; (17) the keploy scripts are untested; (18) the founder's name in `frontend-next/e2e/business-showroom-flow.spec.ts` (code, outside this docs fix). Medium and Low findings are still open.
>
> **Follow-up 3, 2026-12-05:** the 226 Medium findings (DOC-123 to DOC-348) were addressed on the same branch in six commits (b3a3713 to b1f6221), again re-checking each claim against the code. Most fixes correct the fact or path; where only the owner or counsel can decide, the doc now has a banner instead of a chosen value. Two changes go beyond Markdown: (a) the CGNAT check in `backend/services/ssrfValidator.ts` noted at the end of this report was fixed, with tests (b3a3713); (b) `render.yaml` gained commented hints for `VAPID_SUBJECT` and the Telegram alert settings. Partial secret fragments were removed from `infrastructure/DEPLOYMENT_GUIDE.md`; they remain in Git history, so rotate them if they were real. The route-module count was corrected from 73 to 57. **New owner actions:** (1) role contact addresses instead of `CONTACT_EMAIL` (DOC-123); (2) the moderation SLA and appeal conflict across the trust-and-safety docs; (3) which entity issues the ESOP (TAX_STRUCTURE vs EQUITY_PLAN); (4) confirm the GitHub `DATABASE_URL` secret is a port-5432 session connection (migrations take a session advisory lock); (5) GitHub Actions minutes vs `scheduled-jobs.yml` every 15 minutes on a private repo; (6) remove the env vars no code reads from Vercel and Render; (7) ~~make Redis TLS verification the default~~ done in Follow-up 4; (8) ~~add an Origin check on the cookie routes~~ not needed: it already existed, and this note was wrong; (9) rebuild one financial model and the investor milestones; (10) the cybercrime proclamation number and other "counsel to confirm" items in the legal, tax, equity, labour and patent docs; (11) the 18+ age gate is not built; (12) the people docs are now labelled as planning templates: replace them with real data or keep them out of investor material; (13) pick one remote-work allowance and core-hours policy; (14) patents: nothing is filed and the product is public, so ask counsel what can still be filed, and decide Patent 2 against the no-funds-held model; (15) merge the duplicate competitive-analysis docs. Low findings are still open.
>
> **Follow-up 4, 2026-12-05:** `main` (d120409) was merged into the branch; the only conflicts were `project-brain/DECISIONS.md` (both sides kept) and `frontend-next/package-lock.json` (rebuilt from `main`'s lockfile plus the branch's `@sentry/nextjs`). All 87 Low findings (DOC-349 to DOC-435) were then addressed: 763 code fences tagged, the product name normalised, duplicate section numbers and extra H1s fixed, dated external facts corrected or marked for verification, and two generated pages for deleted temp files removed. A personal workstation path was also removed from two `note/` files. Two code-level follow-ups: the main Redis client now verifies TLS certificates by default (`redisTlsOptions`, test `backend/test/redisTls.test.js`); the cookie-route Origin check needed no change because `requireTrustedOrigin` already guards `/refresh`, `/logout`, `/logout-all` and `/demo` (the THREAT_MODEL row added in Follow-up 3 was wrong and is corrected). **New owner items:** the L6 pay bands are below L5 in four tables; the two culture docs disagree on core hours, review cadence and offsites; 19 places in backend routes and frontend code still spell the name "NodBusiness"; the cookie policy needs an effective date and the privacy policy's DPO placeholders must be filled before publishing.

**Verdict: not release-ready.** Overall quality score **39/100**: the mean of the 12 criterion scores below (×10). The docs are extensive and the generated API spec is exact, but the most-used hand-written docs describe a system that no longer exists. Since the 2026-10-16 platform-model change (no funds held, 0% commission, direct orders), payment, legal, seller and architecture docs were not updated; the ops runbooks describe an Oracle/Coolify/Cloudflare stack that was never deployed.

**Top 5 risks**
1. **Investor and strategy docs state unfiled patents and an unregistered company as fact:** "3–4 provisional patents filed", "PLC registered", "trademark filed", while FILING_TRACKER lists every item NOT FILED and the app shows "Business registration pending" (DOC-008).
2. **Legal docs contradict the product and safety reality:** the ToS quotes prices that are not the ones in subscriptionPlans.ts; the seller agreement charges 3% and bans off-platform payment; the crisis protocol gives the US 988/911 numbers for Ethiopia (DOC-011, DOC-010, DOC-014).
3. **Compliance work is claimed but not evidenced:** completed DPIAs, signed DPAs, GDPR/PCI controls marked ✅, Ethiopian data localisation ("Neon Addis"), and a privacy notice that lists the wrong sub-processors (DOC-006, DOC-007, DOC-009, DOC-102, DOC-108).
4. **Incident response would fail:** RUNBOOKS, ON_CALL and OPERATIONAL_EXCELLENCE point on-call engineers to an undeployed stack, dashboards that do not exist, 15 missing runbooks and an auto-rollback that is not built (DOC-012, DOC-094, DOC-105).
5. **Payment and onboarding docs are wrong at first use:** retired Stripe/Chapa checkout and wallet flows are documented as live, and the template `.env` makes the first sign-up return 503 (DOC-004, DOC-003, DOC-001).

## 2. Scorecard

| Criterion | Score (1–10) | Reason |
|---|---|---|
| 1. Accuracy & correctness | 2 | 14 Critical and dozens of High contradictions: retired payment flows shown as live, runbooks for an undeployed stack, wrong JWT/storage/email facts. |
| 2. Completeness | 4 | openapi.json covers 100% of routes, but 54 env vars, 34 tables and about 119 paths have no hand-written description; no troubleshooting guide. |
| 3. Structure & IA | 5 | Clear entry points (docs/README.md, project-brain), but 155 broken links, duplicate GTM and competitive docs, and proposals mixed with current-state docs. |
| 4. Clarity & language | 6 | Prose is generally direct; 103 vague words; contradictory status lines (TD-024) and docs that contradict themselves (THREAT_MODEL, SUBSCRIPTIONS). |
| 5. Consistency | 4 | 5 product-name spellings, mixed date formats (ISO, "August 2026", "September 22, 2026"), 743 untagged code fences. |
| 6. Code samples | 4 | Samples cite .js files that are now .ts, reuse a taken migration number (migrate9), and break Next 16 async params. |
| 7. Security & compliance | 2 | No live secrets found, but production service IDs and hosts, personal Gmail contacts, a US crisis number given for Ethiopia, wrong sub-processor lists, DPAs and GDPR/PCI controls marked done with no evidence, and overstated CSAM scanning and CI security scanning. |
| 8. API documentation | 6 | Exemplary generated openapi.json (392 operations, identical to code); hand-written API.md documents a removed module, an incomplete error format and has broken anchors in the generated reference. |
| 9. Architecture & decisions | 3 | C4, sequence and data-flow diagrams show the pre-2026-10-16 system; ADR-009/013 not superseded; decision files lack status. |
| 10. Onboarding experience | 3 | Clone-to-running fails at first registration (template Resend key); the Docker path lacks .env and migrations; the recommended path migrates a shared Supabase DB. |
| 11. Accessibility | 5 | Few images, but every diagram is ASCII art with no text alternative; 5 files with multiple H1s. |
| 12. Maintainability | 3 | 235 of 258 hand-written Markdown files lack an ISO review date; most were last touched in Aug or Sept 2026; generated docs are 114 files behind on docs-sync. |
| **Overall** | **39/100** | Mean of the 12 scores × 10 |

Worth copying: `docs/backend/openapi.json` and `API_REFERENCE.md` are generated from the route code (`generate-api-docs.js`); a fresh regeneration from `main` produced an identical spec (392 operations, 319 paths, 52 modules). Applying the same "generate from code" approach to env vars, tables and the stack summary would remove most of the High findings.

## 3. File inventory

Status counts for the 259 hand-written files: Delete 2, Needs work 168, OK 17, Outdated 72. **Status rule:** *Outdated* = at least one Critical/High accuracy or compliance finding; *Needs work* = other findings; *Delete* = superseded or duplicate; *OK* = no finding. Last-modified dates come from `git log` on `main`.

### 3.1 Hand-written documents (259)

| File | Purpose | Audience | Last modified | Lines | Status | Findings |
|---|---|---|---|---|---|---|
| `ACRONYMS.md` | Nodbusiness — Master Acronym Glossary | developer + stakeholder | 2026-11-23 | 276 | Needs work | DOC-125, DOC-352, DOC-353 |
| `DOCS_FRESHNESS.md` | Docs freshness | developer + stakeholder | 2026-11-23 | 45 | Needs work | DOC-126 |
| `DOCUMENTATION_AUDIT.md` | Documentation Audit Register — 2026-08-23 | developer + stakeholder | 2026-11-23 | 93 | Outdated | DOC-015, DOC-127, DOC-128 |
| `ENGINEERING_STANDARDS.md` | Nodbusiness — Engineering Standards | developer + stakeholder | 2026-11-23 | 281 | Outdated | DOC-016, DOC-017, DOC-129, DOC-130, DOC-131, DOC-132 … |
| `ONBOARDING.md` | Nodbusiness — Developer Onboarding | developer + stakeholder | 2026-11-23 | 222 | Outdated | DOC-001, DOC-018, DOC-019, DOC-020, DOC-021, DOC-022 … |
| `PRODUCTION_READINESS_SCORECARD.md` | Production Readiness Scorecard — Nodbusiness | developer + stakeholder | 2026-11-23 | 62 | Outdated | DOC-024, DOC-141, DOC-142, DOC-357, DOC-358 |
| `README.md` | Nodbusiness — Engineering Handbook | developer + stakeholder | 2026-11-23 | 176 | Outdated | DOC-026, DOC-027, DOC-144, DOC-145, DOC-360, DOC-361 |
| `SOP.md` | Nodbusiness — Standard Operating Procedure (SOP) | developer + stakeholder | 2026-11-23 | 1001 | Needs work | DOC-146, DOC-147, DOC-148, DOC-149, DOC-150, DOC-151 … |
| `architecture/ADR.md` | Nodbusiness — Architecture Decision Records (ADRs) | developer | 2026-11-23 | 260 | Needs work | DOC-028, DOC-029, DOC-154, DOC-155, DOC-156, DOC-157 … |
| `architecture/API_VERSIONING.md` | Nodbusiness — API Versioning Strategy | developer | 2026-11-23 | 107 | Outdated | DOC-030, DOC-160, DOC-161, DOC-368 |
| `architecture/C4.md` | Nodbusiness — C4 Architecture Diagrams | developer | 2026-11-23 | 237 | Needs work | DOC-031, DOC-032, DOC-033, DOC-162, DOC-163, DOC-164 … |
| `architecture/CURRENCY_AND_COMMISSION.md` | Currency, Commission & Seller Payouts — Canonical Reference | developer | 2026-11-23 | 82 | Outdated | DOC-034, DOC-165 |
| `architecture/DATA_FLOW.md` | Nodbusiness — Data Flow Diagrams | developer | 2026-11-23 | 287 | Outdated | DOC-002, DOC-035, DOC-036, DOC-166, DOC-167 |
| `architecture/ERD.md` | Nodbusiness — Entity Relationship Diagram (ERD) | developer | 2026-11-23 | 143 | Needs work | DOC-037, DOC-038, DOC-168, DOC-169, DOC-170, DOC-370 |
| `architecture/MOBILE_STRATEGY.md` | Nodbusiness — Mobile Strategy | developer | 2026-11-23 | 246 | Needs work | DOC-171, DOC-371, DOC-372, DOC-373, DOC-374 |
| `architecture/PLATFORM_ENGINEERING.md` | Nodbusiness — Platform Engineering at Scale | developer | 2026-11-23 | 299 | Needs work | DOC-172, DOC-173, DOC-174, DOC-175, DOC-375, DOC-376 … |
| `architecture/SEQUENCE_DIAGRAMS.md` | Nodbusiness — Sequence Diagrams | developer | 2026-11-23 | 155 | Outdated | DOC-003, DOC-039, DOC-040, DOC-176, DOC-177, DOC-178 … |
| `architecture/THREAT_MODEL.md` | Nodbusiness — Threat Model | developer | 2026-11-23 | 169 | Needs work | DOC-041, DOC-042, DOC-043, DOC-180, DOC-181, DOC-182 … |
| `backend/API.md` | Nodbusiness — API Documentation | developer | 2026-11-23 | 1230 | Outdated | DOC-044, DOC-045, DOC-046, DOC-186, DOC-187, DOC-188 … |
| `backend/API_REFERENCE.md` | Nodbusiness — API Reference | developer | 2026-11-27 | 755 | Needs work | DOC-025, DOC-189 |
| `backend/DATABASE.md` | Nodbusiness — Database Reference | developer | 2026-11-23 | 178 | Needs work | DOC-190, DOC-191, DOC-192, DOC-193, DOC-194, DOC-379 |
| `backend/PAYMENT_INTEGRATION.md` | Nodbusiness — Payment Integration Guide | developer | 2026-11-23 | 340 | Outdated | DOC-004, DOC-195, DOC-196 |
| `backend/SECURITY.md` | Nodbusiness — Backend Security | developer | 2026-11-23 | 244 | Outdated | DOC-047, DOC-048, DOC-049, DOC-197, DOC-198, DOC-199 … |
| `backend/SUBSCRIPTIONS.md` | Backend — Subscription Tiers API Reference | developer | 2026-11-23 | 350 | Outdated | DOC-050, DOC-202, DOC-203, DOC-381 |
| `backend/openapi.json` | OpenAPI spec | developer | 2026-11-27 | 13755 | OK |  |
| `best-practice/README.md` | Best Practice Guides | developer | 2026-11-23 | 18 | OK |  |
| `best-practice/architecture.md` | Architecture Best Practices | developer | 2026-11-23 | 100 | Needs work | DOC-382 |
| `best-practice/observability.md` | Observability Best Practices | developer | 2026-11-23 | 46 | OK |  |
| `best-practice/performance.md` | Performance Best Practices | developer | 2026-11-23 | 64 | OK |  |
| `best-practice/quality.md` | Quality Best Practices | developer | 2026-11-23 | 81 | Needs work | DOC-382 |
| `best-practice/release-process.md` | Release Process Best Practices | developer | 2026-11-23 | 66 | OK |  |
| `best-practice/security.md` | Security Best Practices | developer | 2026-11-23 | 52 | OK |  |
| `brand/BRAND_BOOK.md` | Nodbusiness — Brand Book | stakeholder (design/marketing) | 2026-11-23 | 320 | Needs work | DOC-204, DOC-205 |
| `brand/BRAND_GUIDELINES.md` | Nodbusiness — Brand Guidelines | stakeholder (design/marketing) | 2026-11-23 | 327 | Needs work | DOC-204, DOC-205 |
| `brand/COLOR_SYSTEM.md` | Colour system | stakeholder (design/marketing) | 2026-11-23 | 72 | OK |  |
| `brand/PR_STRATEGY.md` | Nodbusiness — PR & Communications Strategy | stakeholder (design/marketing) | 2026-11-23 | 242 | Needs work | DOC-206, DOC-383 |
| `brand/VOICE_AND_TONE.md` | Nodbusiness — Voice & Tone Guide | stakeholder (design/marketing) | 2026-11-23 | 204 | Needs work | DOC-206 |
| `compliance/ACCESSIBILITY_STATEMENT.md` | Accessibility statement | stakeholder (legal/compliance) | 2026-11-23 | 21 | OK |  |
| `compliance/AML_KYC_POLICY.md` | Nodbusiness — AML/KYC Policy | stakeholder (legal/compliance) | 2026-11-23 | 249 | Outdated | DOC-051, DOC-052, DOC-207, DOC-384 |
| `compliance/DATA_GOVERNANCE.md` | Nodbusiness — Data Governance Framework | stakeholder (legal/compliance) | 2026-11-23 | 281 | Outdated | DOC-053, DOC-054, DOC-207, DOC-208, DOC-209, DOC-210 … |
| `compliance/ETHIOPIA_DATA_PROTECTION.md` | Nodbusiness — Ethiopia Data Protection Compliance | stakeholder (legal/compliance) | 2026-11-23 | 329 | Outdated | DOC-005, DOC-006, DOC-055, DOC-059, DOC-062, DOC-211 … |
| `compliance/GDPR_AUDIT.md` | Nodbusiness — GDPR Compliance Audit | stakeholder (legal/compliance) | 2026-11-23 | 260 | Outdated | DOC-007, DOC-056, DOC-057, DOC-058, DOC-059, DOC-213 … |
| `compliance/LEGAL_COMPLIANCE_CHECKLIST.md` | Nodbusiness — Regulatory Compliance Guide | stakeholder (legal/compliance) | 2026-11-23 | 120 | Needs work | DOC-059, DOC-214, DOC-215, DOC-387 |
| `compliance/PCI_SAQ_A_EVIDENCE.md` | Nodbusiness — PCI DSS SAQ-A Compliance Evidence | stakeholder (legal/compliance) | 2026-11-23 | 268 | Outdated | DOC-060, DOC-061 |
| `compliance/REGULATORY_MAP.md` | Nodbusiness — Regulatory Map | stakeholder (legal/compliance) | 2026-11-23 | 244 | Needs work | DOC-062, DOC-216 |
| `compliance/SOC2_ROADMAP.md` | Nodbusiness — SOC 2 Type II Readiness Roadmap | stakeholder (legal/compliance) | 2026-11-23 | 218 | Outdated | DOC-063, DOC-217, DOC-388 |
| `decisions/README.md` | Nodbusiness — Engineering Decisions Index | developer + stakeholder | 2026-11-23 | 90 | Needs work | DOC-218, DOC-219, DOC-389 |
| `decisions/account-deletion-decisions.md` | Account deletion and data export | developer + stakeholder | 2026-11-23 | 38 | Needs work | DOC-218 |
| `decisions/gap-fixes-decisions.md` | Application-Wide Gap Fixes — Spec Decisions | developer + stakeholder | 2026-11-23 | 478 | Needs work | DOC-218, DOC-220 |
| `decisions/platform-model-decisions.md` | Platform model: money, billing, guest access and Demo | developer + stakeholder | 2026-11-23 | 153 | Needs work | DOC-218, DOC-390 |
| `decisions/product-reviews-decisions.md` | Product Reviews Bugfix — Spec Decisions | developer + stakeholder | 2026-11-23 | 311 | Needs work | DOC-218, DOC-221, DOC-391 |
| `decisions/showroom-external-api-decisions.md` | Showroom External API Integration — Spec Decisions | developer + stakeholder | 2026-11-23 | 564 | Needs work | DOC-218, DOC-222, DOC-392, DOC-393 |
| `decisions/showroom-external-api-implementation.md` | Showroom External API Integration — Full Implementation Reference | developer + stakeholder | 2026-11-23 | 1262 | Needs work | DOC-218, DOC-223, DOC-224, DOC-394, DOC-395 |
| `decisions/subscription-tiers-decisions.md` | Subscription Tiers — Engineering Decisions | developer + stakeholder | 2026-11-23 | 121 | Needs work | DOC-218 |
| `finance/FINANCIAL_CONTROLS.md` | Nodbusiness — Financial Controls & Internal Audit Framework | stakeholder (founder/finance) | 2026-11-23 | 302 | Outdated | DOC-065, DOC-396 |
| `finance/FINANCIAL_MODEL.md` | Nodbusiness — Finance Strategy & Model | stakeholder (founder/finance) | 2026-11-23 | 263 | Outdated | DOC-064, DOC-065, DOC-066, DOC-396 |
| `finance/TAX_STRUCTURE.md` | Nodbusiness — Tax Structure & Corporate Entity Strategy | stakeholder (founder/finance) | 2026-11-23 | 256 | Needs work | DOC-225, DOC-226 |
| `frontend/COMPONENTS.md` | Nodbusiness — Frontend Component Conventions | developer | 2026-11-23 | 241 | Needs work | DOC-227, DOC-228, DOC-229, DOC-397 |
| `frontend/STATE_MANAGEMENT.md` | Nodbusiness — Frontend State Management | developer | 2026-11-23 | 192 | Outdated | DOC-067, DOC-230, DOC-397 |
| `growth/COMPETITIVE_ANALYSIS.md` | Nodbusiness — Competitive Analysis | stakeholder (growth) | 2026-11-23 | 202 | Needs work | DOC-398 |
| `growth/GROWTH_STRATEGY.md` | Nodbusiness — Growth Strategy | stakeholder (growth) | 2026-11-23 | 229 | Needs work | DOC-231 |
| `growth/INTERNATIONALISATION.md` | Nodbusiness — Internationalisation (i18n) & Globalisation Strategy | stakeholder (growth) | 2026-11-23 | 189 | Outdated | DOC-068, DOC-399 |
| `growth/MONETIZATION.md` | Nodbusiness — Monetization Strategy | stakeholder (growth) | 2026-11-23 | 217 | Outdated | DOC-069, DOC-070 |
| `growth/PARTNERSHIP_STRATEGY.md` | Nodbusiness — Partnership Strategy | stakeholder (growth) | 2026-11-23 | 191 | Needs work | DOC-400 |
| `infrastructure/CAPACITY_PLANNING.md` | Nodbusiness — Capacity Planning | ops | 2026-11-23 | 370 | Needs work | DOC-232, DOC-233, DOC-234 |
| `infrastructure/CDN_AND_STORAGE.md` | Nodbusiness — CDN & File Storage Strategy | ops | 2026-11-23 | 283 | Outdated | DOC-071, DOC-076, DOC-232, DOC-401 |
| `infrastructure/CI_CD_PIPELINE.md` | Nodbusiness — CI/CD Pipeline | ops | 2026-11-27 | 241 | Needs work | DOC-232, DOC-235 |
| `infrastructure/CLOUD_PROVIDERS.md` | Nodbusiness — Cloud Providers | ops | 2026-11-23 | 266 | Needs work | DOC-072, DOC-232, DOC-236 |
| `infrastructure/COST_BREAKDOWN.md` | Nodbusiness — Cost Breakdown | ops | 2026-11-23 | 116 | Needs work | DOC-232, DOC-237 |
| `infrastructure/CURRENT_STATE.md` | Nodbusiness — Current Infrastructure State | ops | 2026-11-23 | 224 | Outdated | DOC-073, DOC-232, DOC-238, DOC-239 |
| `infrastructure/DATABASE_STRATEGY.md` | Nodbusiness — Database Strategy | ops | 2026-11-23 | 253 | Needs work | DOC-232, DOC-240, DOC-244 |
| `infrastructure/DEPLOYMENT_GUIDE.md` | Nodbusiness — Complete Deployment Guide | ops | 2026-11-23 | 399 | Outdated | DOC-076, DOC-232, DOC-241 |
| `infrastructure/DISASTER_RECOVERY.md` | Nodbusiness — Disaster Recovery | ops | 2026-11-23 | 293 | Needs work | DOC-232, DOC-242, DOC-243, DOC-244 |
| `infrastructure/LAUNCH_CHECKLIST.md` | Nodbusiness — Production Launch Checklist | ops | 2026-11-23 | 249 | Outdated | DOC-074, DOC-232 |
| `infrastructure/MIGRATION_GUIDE.md` | Nodbusiness — Database Migration Guide | ops | 2026-11-23 | 258 | Needs work | DOC-232, DOC-245 |
| `infrastructure/MONITORING_STACK.md` | Nodbusiness — Monitoring Stack | ops | 2026-11-23 | 329 | Outdated | DOC-075, DOC-232 |
| `infrastructure/NETWORKING.md` | Nodbusiness — Networking, Domains & Security | ops | 2026-11-23 | 335 | Outdated | DOC-075, DOC-232 |
| `infrastructure/README.md` | Nodbusiness — Infrastructure Documentation | ops | 2026-11-23 | 168 | Outdated | DOC-076, DOC-232 |
| `infrastructure/SCALABILITY_PLAN_GROWTH.md` | Nodbusiness — Scalability Architecture | ops | 2026-11-23 | 247 | Needs work | DOC-232, DOC-246, DOC-247, DOC-402 |
| `infrastructure/SCALING_PLAN.md` | Nodbusiness — Infrastructure Scaling Plan | ops | 2026-11-23 | 339 | Outdated | DOC-077, DOC-232, DOC-246, DOC-247, DOC-402 |
| `infrastructure/SECURITY_HARDENING.md` | Nodbusiness — Security Hardening | ops | 2026-11-23 | 363 | Needs work | DOC-078, DOC-232, DOC-248, DOC-249 |
| `infrastructure/SLO.md` | Service Level Objectives & Error Budgets | ops | 2026-11-23 | 84 | Needs work | DOC-232, DOC-250, DOC-251 |
| `infrastructure/TIMELINE.md` | Nodbusiness — Infrastructure Timeline | ops | 2026-11-23 | 239 | Needs work | DOC-232, DOC-252 |
| `investor/EQUITY_AND_CAP_TABLE.md` | Nodbusiness — Equity Structure & Cap Table | stakeholder (investors) | 2026-11-23 | 308 | Needs work | DOC-253 |
| `investor/FUNDRAISING_STRATEGY.md` | Nodbusiness — Fundraising Strategy | stakeholder (investors) | 2026-11-23 | 271 | Needs work | DOC-404 |
| `investor/INVESTOR_TYPES.md` | Nodbusiness — Investor Types Guide | stakeholder (investors) | 2026-11-23 | 451 | Needs work | DOC-254 |
| `investor/README.md` | Nodbusiness — Investor Relations Folder | stakeholder (investors) | 2026-11-23 | 82 | OK |  |
| `investor/VALUATION_MODEL.md` | Nodbusiness — Valuation Model | stakeholder (investors) | 2026-11-23 | 253 | Outdated | DOC-008, DOC-253, DOC-255 |
| `investor/communications/INVESTOR_FAQ.md` | Nodbusiness — Investor FAQ | stakeholder (investors) | 2026-11-23 | 401 | Outdated | DOC-079 |
| `investor/communications/INVESTOR_UPDATE_TEMPLATE.md` | Nodbusiness — Monthly Investor Update Template | stakeholder (investors) | 2026-11-23 | 247 | Needs work | DOC-256 |
| `investor/legal/CONVERTIBLE_NOTE_GUIDE.md` | Nodbusiness — Convertible Note Guide | stakeholder (investors) | 2026-11-23 | 153 | Needs work | DOC-405 |
| `investor/legal/DUE_DILIGENCE_CHECKLIST.md` | Nodbusiness — Due Diligence Checklist | stakeholder (investors) | 2026-11-23 | 296 | Needs work | DOC-257, DOC-258 |
| `investor/legal/SAFE_AGREEMENT_GUIDE.md` | Nodbusiness — SAFE Agreement Guide | stakeholder (investors) | 2026-11-23 | 238 | Needs work | DOC-259 |
| `investor/legal/SHAREHOLDER_AGREEMENT.md` | Nodbusiness — Shareholder Agreement Guide | stakeholder (investors) | 2026-11-23 | 303 | Needs work | DOC-406 |
| `investor/legal/TERM_SHEET_GUIDE.md` | Nodbusiness — Term Sheet Guide | stakeholder (investors) | 2026-11-23 | 397 | Needs work | DOC-260 |
| `investor/pitch/DECK.md` | Nodbusiness — Seed Pitch Deck | stakeholder (investors) | 2026-11-23 | 245 | Outdated | DOC-080, DOC-081 |
| `investor/pitch/EXECUTIVE_SUMMARY.md` | Nodbusiness — Executive Summary (1-Page Investor Brief) | stakeholder (investors) | 2026-11-23 | 137 | Outdated | DOC-080, DOC-081 |
| `investor/pitch/FINANCIAL_PROJECTIONS.md` | Nodbusiness — Financial Projections (3-Year Model) | stakeholder (investors) | 2026-11-23 | 190 | Outdated | DOC-066, DOC-081, DOC-261 |
| `investor/pitch/PITCH_DECK_OUTLINE.md` | Nodbusiness — Pitch Deck Outline | stakeholder (investors) | 2026-11-23 | 381 | Needs work | DOC-262 |
| `legal/CONTENT_POLICY.md` | Nodbusiness — Content Policy | end-user + legal | 2026-11-23 | 125 | Needs work | DOC-263, DOC-264 |
| `legal/COOKIE_POLICY.md` | Nodbusiness — Cookie Policy | end-user + legal | 2026-11-23 | 188 | Outdated | DOC-082, DOC-263, DOC-407 |
| `legal/DPA_TEMPLATE.md` | Nodbusiness — Data Processing Agreement (DPA) Template | end-user + legal | 2026-11-23 | 253 | Outdated | DOC-009, DOC-083, DOC-263 |
| `legal/PRE_LAUNCH_PROTECTION.md` | Nodbusiness — Pre-Launch Legal & Technical Protection Document | end-user + legal | 2026-11-23 | 982 | Needs work | DOC-263, DOC-265, DOC-266, DOC-408 |
| `legal/PRIVACY_POLICY.md` | Nodbusiness — Privacy Policy | end-user + legal | 2026-11-23 | 262 | Outdated | DOC-009, DOC-263, DOC-267, DOC-268, DOC-409 |
| `legal/REFUND_POLICY.md` | Nodbusiness — Refund Policy | end-user + legal | 2026-11-23 | 239 | Outdated | DOC-084, DOC-263, DOC-269, DOC-410, DOC-411 |
| `legal/SELLER_AGREEMENT.md` | Nodbusiness — Seller Agreement (Draft) | end-user + legal | 2026-11-23 | 182 | Outdated | DOC-010, DOC-263, DOC-270, DOC-411 |
| `legal/TERMS_OF_SERVICE.md` | Nodbusiness — Terms of Service | end-user + legal | 2026-11-23 | 327 | Outdated | DOC-011, DOC-085, DOC-086, DOC-263, DOC-271 |
| `operations/BACKUPS.md` | Nodbusiness — Backup Strategy | ops | 2026-11-23 | 207 | Needs work | DOC-412 |
| `operations/CHANGE_LOG.md` | Nodbusiness — Platform Changelog | ops | 2026-11-23 | 207 | Delete (superseded by project-brain/CHANGELOG.md) | DOC-087 |
| `operations/DEMO_WORKSPACE_DEPLOYMENT.md` | Demo workspace deployment with a dedicated Supabase project | ops | 2026-11-23 | 149 | OK |  |
| `operations/DEPLOYMENT.md` | Nodbusiness — Deployment Guide | ops | 2026-11-23 | 249 | Needs work | DOC-088, DOC-273, DOC-274, DOC-275, DOC-276, DOC-413 |
| `operations/ENVIRONMENT_VARIABLES.md` | Nodbusiness — Environment Variables Reference | ops | 2026-11-24 | 270 | Outdated | DOC-089, DOC-090, DOC-091, DOC-092, DOC-277, DOC-278 … |
| `operations/INCIDENT_RESPONSE.md` | Nodbusiness — Incident Response Playbook | ops | 2026-11-23 | 207 | Needs work | DOC-282 |
| `operations/KEPLOY.md` | Keploy Testing Guide — Nodbusiness | ops | 2026-11-23 | 79 | Outdated | DOC-093, DOC-283 |
| `operations/MONITORING.md` | Nodbusiness — Monitoring | ops | 2026-11-23 | 246 | Needs work | DOC-284 |
| `operations/ON_CALL.md` | Nodbusiness — On-Call Guide | ops | 2026-11-23 | 201 | Outdated | DOC-094 |
| `operations/POSTMORTEM_TEMPLATE.md` | Postmortem Template | ops | 2026-11-23 | 71 | OK |  |
| `operations/RUNBOOKS.md` | Nodbusiness — Runbooks | ops | 2026-11-23 | 336 | Outdated | DOC-012, DOC-285 |
| `operations/SEVERITY_LEVELS.md` | Incident Severity Levels — Canonical Reference | ops | 2026-11-23 | 90 | OK |  |
| `operations/TECHNICAL_DEBT.md` | Nodbusiness — Technical Debt Register | ops | 2026-11-23 | 219 | Needs work | DOC-286, DOC-287, DOC-288, DOC-415 |
| `operations/VERCEL_SETUP.md` | Nodbusiness — Vercel Setup Guide | ops | 2026-11-23 | 125 | Needs work | DOC-289, DOC-290, DOC-291 |
| `patent/COMPETITIVE_PATENT_ANALYSIS.md` | Nodbusiness — Competitive Patent Analysis | stakeholder (legal/IP) | 2026-11-23 | 596 | Needs work | DOC-292, DOC-293, DOC-416 |
| `patent/FILING_PACKAGE.md` | Nodbusiness — Patent Filing Package (Attorney-Ready) | stakeholder (legal/IP) | 2026-11-23 | 157 | Outdated | DOC-095, DOC-096, DOC-294 |
| `patent/PATENT_STRATEGY.md` | Nodbusiness — Patent Strategy | stakeholder (legal/IP) | 2026-11-23 | 288 | Needs work | DOC-295 |
| `patent/README.md` | Nodbusiness — Patent & Intellectual Property Folder | stakeholder (legal/IP) | 2026-11-23 | 88 | OK |  |
| `patent/TRADE_SECRET_REGISTER.md` | Nodbusiness — Trade Secret Register | stakeholder (legal/IP) | 2026-11-25 | 236 | Outdated | DOC-097, DOC-296 |
| `patent/filings/FILING_TRACKER.md` | Nodbusiness — Patent & IP Filing Tracker | stakeholder (legal/IP) | 2026-11-23 | 328 | Needs work | DOC-297, DOC-417 |
| `patent/prior_art/PRIOR_ART_SEARCH.md` | Nodbusiness — Prior Art Search | stakeholder (legal/IP) | 2026-11-23 | 245 | Needs work | DOC-298, DOC-418 |
| `patent/provisional/PATENT_1_AI_PRICING.md` | Provisional Patent Application Draft | stakeholder (legal/IP) | 2026-11-23 | 256 | Needs work | DOC-419 |
| `patent/provisional/PATENT_2_REVENUE_SHARE.md` | Provisional Patent Application Draft | stakeholder (legal/IP) | 2026-11-23 | 236 | Needs work | DOC-299 |
| `patent/provisional/PATENT_3_DISCOVERY.md` | Provisional Patent Application Draft | stakeholder (legal/IP) | 2026-11-23 | 286 | Needs work | DOC-299 |
| `patent/provisional/PATENT_4_SECTION_DATA_BINDING.md` | Provisional Patent Application Draft — PATENT 4 | stakeholder (legal/IP) | 2026-11-23 | 166 | Needs work | DOC-300 |
| `people/COMPENSATION.md` | Nodbusiness — Compensation & Equity Policy | stakeholder (HR) | 2026-11-23 | 143 | Needs work | DOC-098 |
| `people/COMPENSATION_BANDS.md` | Nodbusiness — Compensation Bands | stakeholder (HR) | 2026-11-23 | 239 | Outdated | DOC-098, DOC-099, DOC-420 |
| `people/CULTURE.md` | Nodbusiness — Culture & Values | stakeholder (HR) | 2026-11-23 | 154 | Needs work | DOC-421 |
| `people/CULTURE_DECK.md` | Nodbusiness — Culture Deck | stakeholder (HR) | 2026-11-23 | 209 | Needs work | DOC-301, DOC-421 |
| `people/EQUITY_PLAN.md` | Nodbusiness — Equity Plan | stakeholder (HR) | 2026-11-23 | 305 | Outdated | DOC-098, DOC-099, DOC-302, DOC-420 |
| `people/HIRING_PLAN.md` | Nodbusiness — Hiring Plan | stakeholder (HR) | 2026-11-23 | 192 | Needs work | DOC-303, DOC-421 |
| `people/ORG_CHART.md` | Nodbusiness — Org Chart | stakeholder (HR) | 2026-11-23 | 242 | Needs work | DOC-304, DOC-305 |
| `people/PEOPLE_STRATEGY.md` | Nodbusiness — People Strategy (Org, Hiring, Compensation, Equity) | stakeholder (HR) | 2026-11-23 | 346 | Needs work | DOC-304 |
| `people/REMOTE_WORK.md` | Nodbusiness — Remote Work & Distributed Team Policy | stakeholder (HR) | 2026-11-23 | 252 | Needs work | DOC-306 |
| `product/ACCESSIBILITY.md` | Nodbusiness — Accessibility Standards | developer + product | 2026-11-23 | 280 | Needs work | DOC-307, DOC-422 |
| `product/AI_ASSISTANT.md` | Nodbusiness AI Guide | developer + product | 2026-11-23 | 44 | OK |  |
| `product/A_B_TESTING.md` | Nodbusiness — A/B Testing Framework | developer + product | 2026-11-23 | 203 | Needs work | DOC-308, DOC-309 |
| `product/DESIGN_SYSTEM.md` | Nodbusiness — Design System | developer + product | 2026-11-23 | 357 | Needs work | DOC-308, DOC-310, DOC-314 |
| `product/FEATURE_FLAGS.md` | Nodbusiness — Feature Flags & Rollout Strategy | developer + product | 2026-11-28 | 111 | Needs work | DOC-423 |
| `product/LOCALIZATION.md` | Nodbusiness — Localization & Internationalization Strategy | developer + product | 2026-11-23 | 191 | Needs work | DOC-308, DOC-311, DOC-312, DOC-313 |
| `product/NORTH_STAR.md` | Nodbusiness — North Star Vision & Metrics | developer + product | 2026-11-23 | 232 | Outdated | DOC-100, DOC-308 |
| `product/PAGE_GUIDED_TOURS.md` | Page Guided Tours | developer + product | 2026-11-23 | 23 | OK |  |
| `product/POST_LAUNCH_FEATURES.md` | Deferred product areas | developer + product | 2026-11-23 | 58 | OK |  |
| `product/PRD.md` | Nodbusiness — Product Requirement Documents (PRDs) | developer + product | 2026-11-23 | 224 | Needs work | DOC-314, DOC-424 |
| `product/PROFILE_OWNER_PARTNERSHIPS.md` | Profile-owner business partnerships | developer + product | 2026-11-23 | 26 | OK |  |
| `product/ROADMAP.md` | Nodbusiness — Product Roadmap | developer + product | 2026-11-23 | 136 | Needs work | DOC-315, DOC-316, DOC-424 |
| `product/SELLER_HANDBOOK.md` | Nodbusiness — Seller Handbook | developer + product | 2026-11-23 | 264 | Outdated | DOC-013, DOC-308, DOC-317 |
| `product/USER_RESEARCH.md` | Nodbusiness — User Research & Personas | developer + product | 2026-11-23 | 330 | Needs work | DOC-318 |
| `strategy/AI_ML_STRATEGY.md` | Nodbusiness — AI/ML Strategy (The Intelligence Layer) | developer + product | 2026-11-23 | 355 | Needs work | DOC-319, DOC-425 |
| `strategy/API_DESIGN_GUIDELINES.md` | Nodbusiness — API Design Guidelines | developer + product | 2026-11-23 | 532 | Needs work | DOC-320, DOC-321, DOC-425 |
| `strategy/COMPETITIVE_ANALYSIS.md` | Nodbusiness — Competitive Analysis & Positioning | developer + product | 2026-11-23 | 269 | Outdated | DOC-008, DOC-101, DOC-425 |
| `strategy/DATA_STRATEGY.md` | Nodbusiness — Data Strategy | developer + product | 2026-11-23 | 299 | Outdated | DOC-102, DOC-319, DOC-328, DOC-425 |
| `strategy/DEVELOPER_PLATFORM_STRATEGY.md` | Nodbusiness — Developer Platform Strategy | developer + product | 2026-11-23 | 384 | Needs work | DOC-322, DOC-425 |
| `strategy/GO_TO_MARKET.md` | Nodbusiness — Go-To-Market Strategy | developer + product | 2026-11-23 | 460 | Outdated | DOC-103, DOC-323, DOC-425 |
| `strategy/GO_TO_MARKET_STRATEGY.md` | Nodbusiness — Go-to-Market Strategy (Zero to 1M Businesses) | developer + product | 2026-11-23 | 395 | Delete (duplicate of strategy/GO_TO_MARKET.md (merge)) | DOC-104, DOC-323, DOC-425 |
| `strategy/IMPLEMENTATION_ORDER.md` | Implementation Order | developer + product | 2026-11-23 | 277 | Outdated | DOC-106, DOC-425 |
| `strategy/LAUNCH_PREPARATION_GUIDE.md` | Nodbusiness — Launch Preparation Guide | developer + product | 2026-11-23 | 1453 | Needs work | DOC-324, DOC-325, DOC-425, DOC-426 |
| `strategy/OPERATIONAL_EXCELLENCE.md` | Nodbusiness — Operational Excellence (Runbook) | developer + product | 2026-11-23 | 415 | Outdated | DOC-105, DOC-425 |
| `strategy/PLATFORM_VISION.md` | Nodbusiness — Platform Vision | developer + product | 2026-11-23 | 329 | Outdated | DOC-106, DOC-425 |
| `strategy/PRODUCT_MANIFESTO.md` | Nodbusiness — Product Manifesto | developer + product | 2026-11-23 | 303 | Needs work | DOC-326, DOC-425 |
| `strategy/README.md` | Nodbusiness — Development Strategy | developer + product | 2026-11-23 | 95 | Outdated | DOC-106, DOC-334, DOC-425 |
| `strategy/SCALING_STRATEGY.md` | Nodbusiness — Scaling Strategy (Zero to 1M+ Businesses) | developer + product | 2026-11-23 | 441 | Needs work | DOC-327, DOC-425 |
| `strategy/SECURITY_ARCHITECTURE.md` | Nodbusiness — Security Architecture (Zero-Trust, Defense-in-Depth) | developer + product | 2026-11-23 | 436 | Outdated | DOC-107, DOC-108, DOC-328, DOC-425 |
| `strategy/STANDARDS.md` | Global Standards Reference | developer + product | 2026-11-23 | 138 | Needs work | DOC-425, DOC-427 |
| `strategy/TECHNICAL_ARCHITECTURE.md` | Nodbusiness — Technical Architecture (Deep Dive) | developer + product | 2026-11-23 | 524 | Outdated | DOC-109, DOC-425 |
| `strategy/v1.0-foundation/README.md` | v1.0 — Foundation | developer + product | 2026-11-23 | 48 | Needs work | DOC-110, DOC-334, DOC-425 |
| `strategy/v1.0-foundation/empty-states/audit.md` | Empty States — Audit | developer + product | 2026-11-23 | 57 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.0-foundation/empty-states/tasks.md` | Empty States — Tasks | developer + product | 2026-11-23 | 126 | Needs work | DOC-330, DOC-425 |
| `strategy/v1.0-foundation/error-states/audit.md` | Error States — Audit | developer + product | 2026-11-23 | 61 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.0-foundation/error-states/tasks.md` | Error States — Tasks | developer + product | 2026-11-23 | 78 | Needs work | DOC-330, DOC-425 |
| `strategy/v1.0-foundation/loading-states/audit.md` | Loading States — Audit | developer + product | 2026-11-23 | 39 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.0-foundation/loading-states/tasks.md` | Loading States — Tasks | developer + product | 2026-11-23 | 65 | Needs work | DOC-330, DOC-425 |
| `strategy/v1.0-foundation/mobile-responsive/audit.md` | Mobile Responsiveness — Audit | developer + product | 2026-11-23 | 46 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.0-foundation/mobile-responsive/tasks.md` | Mobile Responsiveness — Tasks | developer + product | 2026-11-23 | 76 | Needs work | DOC-330, DOC-425 |
| `strategy/v1.0-foundation/typography-spacing/audit.md` | Typography & Spacing — Audit | developer + product | 2026-11-23 | 45 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.0-foundation/typography-spacing/tasks.md` | Typography & Spacing — Tasks | developer + product | 2026-11-23 | 59 | Needs work | DOC-330, DOC-425 |
| `strategy/v1.1-onboarding-auth/README.md` | v1.1 — Onboarding & Auth | developer + product | 2026-11-23 | 43 | Needs work | DOC-110, DOC-334, DOC-425 |
| `strategy/v1.1-onboarding-auth/registration/audit.md` | Registration Flow — Audit | developer + product | 2026-11-23 | 37 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.1-onboarding-auth/registration/tasks.md` | Registration Flow — Tasks | developer + product | 2026-11-23 | 85 | Needs work | DOC-330, DOC-425 |
| `strategy/v1.1-onboarding-auth/unified-workspaces/audit.md` | Unified identity and Demo/Real workspaces — audit | developer + product | 2026-11-23 | 63 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.1-onboarding-auth/unified-workspaces/tasks.md` | Unified identity and workspaces — implementation tasks | developer + product | 2026-11-23 | 60 | Needs work | DOC-425 |
| `strategy/v1.2-feed-social/README.md` | v1.2 — Feed & Social | developer + product | 2026-11-23 | 49 | Needs work | DOC-110, DOC-334, DOC-425 |
| `strategy/v1.2-feed-social/feed-layout/audit.md` | Feed Layout & Performance — Audit | developer + product | 2026-11-23 | 43 | Needs work | DOC-329, DOC-330, DOC-425 |
| `strategy/v1.2-feed-social/feed-layout/tasks.md` | Feed Layout & Performance — Tasks | developer + product | 2026-11-23 | 74 | Needs work | DOC-425 |
| `strategy/v1.3-marketplace/README.md` | v1.3 — Marketplace | developer + product | 2026-11-23 | 45 | Needs work | DOC-110, DOC-331, DOC-334, DOC-425 |
| `strategy/v1.3-marketplace/cart-checkout/audit.md` | Cart & Checkout — Audit | developer + product | 2026-11-23 | 56 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.3-marketplace/cart-checkout/tasks.md` | Cart & Checkout — Tasks | developer + product | 2026-11-23 | 85 | Needs work | DOC-425 |
| `strategy/v1.3-marketplace/order-management/audit.md` | Order Management — Audit | developer + product | 2026-11-23 | 44 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.3-marketplace/order-management/tasks.md` | Order Management — Tasks | developer + product | 2026-11-23 | 88 | Needs work | DOC-425 |
| `strategy/v1.3-marketplace/product-detail/audit.md` | Product Detail Page — Audit | developer + product | 2026-11-23 | 32 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.3-marketplace/product-detail/tasks.md` | Product Detail Page — Tasks | developer + product | 2026-11-23 | 102 | Needs work | DOC-425 |
| `strategy/v1.3-marketplace/product-listing/audit.md` | Product Listing Page — Audit | developer + product | 2026-11-23 | 45 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.3-marketplace/product-listing/tasks.md` | Product Listing Page — Tasks | developer + product | 2026-11-23 | 77 | Needs work | DOC-425 |
| `strategy/v1.4-showrooms/README.md` | v1.4 — Showrooms | developer + product | 2026-11-23 | 40 | Needs work | DOC-110, DOC-334, DOC-425 |
| `strategy/v1.4-showrooms/builder-ux/audit.md` | Showroom Builder UX — Audit | developer + product | 2026-11-23 | 49 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.4-showrooms/builder-ux/tasks.md` | Showroom Builder UX — Tasks | developer + product | 2026-11-23 | 92 | Needs work | DOC-425 |
| `strategy/v1.4-showrooms/public-page/audit.md` | Public Showroom Page — Audit | developer + product | 2026-11-23 | 48 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.4-showrooms/public-page/tasks.md` | Public Showroom Page — Tasks | developer + product | 2026-11-23 | 109 | Needs work | DOC-425 |
| `strategy/v1.4-showrooms/section-types/audit.md` | Showroom Section Types — Global Business Coverage Audit | developer + product | 2026-11-23 | 94 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.4-showrooms/section-types/tasks.md` | Showroom Section Types — Tasks | developer + product | 2026-11-23 | 289 | Needs work | DOC-330, DOC-425 |
| `strategy/v1.5-tasks-gigs/README.md` | v1.5 — Tasks & Gigs | developer + product | 2026-11-23 | 42 | Needs work | DOC-110, DOC-334, DOC-425 |
| `strategy/v1.5-tasks-gigs/bidding/audit.md` | Bidding System — Audit | developer + product | 2026-11-23 | 47 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.5-tasks-gigs/bidding/tasks.md` | Bidding System — Tasks | developer + product | 2026-11-23 | 87 | Needs work | DOC-425 |
| `strategy/v1.5-tasks-gigs/task-creation/audit.md` | Task Creation Flow — Audit | developer + product | 2026-11-23 | 41 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.5-tasks-gigs/task-creation/tasks.md` | Task Creation Flow — Tasks | developer + product | 2026-11-23 | 87 | Needs work | DOC-425 |
| `strategy/v1.6-messaging/README.md` | v1.6 — Messaging | developer + product | 2026-11-23 | 46 | Needs work | DOC-110, DOC-334, DOC-425 |
| `strategy/v1.6-messaging/chat-room/audit.md` | Chat Room UX — Audit | developer + product | 2026-11-23 | 50 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.6-messaging/chat-room/tasks.md` | Chat Room UX — Tasks | developer + product | 2026-11-23 | 99 | Needs work | DOC-425 |
| `strategy/v1.7-discover/README.md` | v1.7 — Discover | developer + product | 2026-11-23 | 43 | Needs work | DOC-110, DOC-334, DOC-425 |
| `strategy/v1.7-discover/global-search/audit.md` | Global Search — Audit | developer + product | 2026-11-23 | 56 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.7-discover/global-search/tasks.md` | Global Search — Tasks | developer + product | 2026-11-23 | 86 | Needs work | DOC-425 |
| `strategy/v1.8-jobs-events-courses/README.md` | v1.8 — Jobs, Events & Courses | developer + product | 2026-11-23 | 54 | Needs work | DOC-110, DOC-334, DOC-425 |
| `strategy/v1.8-jobs-events-courses/courses/audit.md` | Courses — Audit | developer + product | 2026-11-23 | 40 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.8-jobs-events-courses/courses/tasks.md` | Courses — Tasks | developer + product | 2026-11-23 | 100 | Needs work | DOC-425 |
| `strategy/v1.8-jobs-events-courses/job-board/audit.md` | Job Board — Audit | developer + product | 2026-11-23 | 44 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.8-jobs-events-courses/job-board/tasks.md` | Job Board — Tasks | developer + product | 2026-11-23 | 97 | Needs work | DOC-425 |
| `strategy/v1.9-wallet-payments/README.md` | v1.9 — Wallet & Payments | developer + product | 2026-11-23 | 46 | Outdated | DOC-110, DOC-111, DOC-334, DOC-425 |
| `strategy/v1.9-wallet-payments/wallet-dashboard/audit.md` | Wallet Dashboard — Audit | developer + product | 2026-11-23 | 50 | Needs work | DOC-329, DOC-425 |
| `strategy/v1.9-wallet-payments/wallet-dashboard/tasks.md` | Wallet Dashboard — Tasks | developer + product | 2026-11-23 | 81 | Needs work | DOC-425 |
| `strategy/v2.0-performance-pwa/README.md` | v2.0 — Performance & PWA | developer + product | 2026-11-23 | 62 | Needs work | DOC-334, DOC-425 |
| `strategy/v2.0-performance-pwa/core-web-vitals/audit.md` | Core Web Vitals — Audit | developer + product | 2026-11-23 | 48 | Needs work | DOC-329, DOC-425 |
| `strategy/v2.0-performance-pwa/core-web-vitals/tasks.md` | Core Web Vitals — Tasks | developer + product | 2026-11-23 | 85 | Needs work | DOC-332, DOC-425 |
| `strategy/v2.0-performance-pwa/pwa-manifest/audit.md` | PWA Manifest & Install — Audit | developer + product | 2026-11-23 | 51 | Needs work | DOC-329, DOC-425 |
| `strategy/v2.0-performance-pwa/pwa-manifest/tasks.md` | PWA Manifest & Install — Tasks | developer + product | 2026-11-23 | 106 | Needs work | DOC-425 |
| `strategy/v2.1-accessibility-i18n/README.md` | v2.1 — Accessibility & Internationalization | developer + product | 2026-11-23 | 56 | Needs work | DOC-334, DOC-425 |
| `strategy/v2.1-accessibility-i18n/amharic/audit.md` | Amharic Translation — Audit | developer + product | 2026-11-23 | 68 | Needs work | DOC-329, DOC-333, DOC-425 |
| `strategy/v2.1-accessibility-i18n/amharic/tasks.md` | Amharic Translation — Tasks | developer + product | 2026-11-23 | 94 | Needs work | DOC-425 |
| `strategy/v2.2-admin-analytics/README.md` | v2.2 — Admin & Analytics | developer + product | 2026-11-23 | 52 | Needs work | DOC-334, DOC-425 |
| `strategy/v2.2-admin-analytics/seller-analytics/audit.md` | Seller Analytics — Audit | developer + product | 2026-11-23 | 49 | Needs work | DOC-329, DOC-425 |
| `strategy/v2.2-admin-analytics/seller-analytics/tasks.md` | Seller Analytics — Tasks | developer + product | 2026-11-23 | 122 | Needs work | DOC-425 |
| `strategy/v2.3-ai-intelligence/README.md` | v2.3 — AI & Intelligence | developer + product | 2026-11-23 | 58 | Needs work | DOC-333, DOC-334, DOC-425 |
| `strategy/v2.4-developer-platform/README.md` | v2.4 — Developer Platform | developer + product | 2026-11-23 | 90 | Needs work | DOC-334, DOC-425 |
| `strategy/v2.4-developer-platform/api-docs/tasks.md` | API Documentation — Tasks | developer + product | 2026-11-23 | 197 | Needs work | DOC-425 |
| `strategy/v2.4-developer-platform/api-keys/tasks.md` | API Key System — Tasks | developer + product | 2026-11-23 | 129 | Needs work | DOC-334, DOC-425 |
| `strategy/v2.4-developer-platform/dev-dashboard/tasks.md` | Developer Dashboard — Tasks | developer + product | 2026-11-23 | 126 | Needs work | DOC-425 |
| `strategy/v2.4-developer-platform/embed-widget/tasks.md` | Showroom Embed Widget — Tasks | developer + product | 2026-11-23 | 110 | Needs work | DOC-425, DOC-428 |
| `strategy/v2.4-developer-platform/integration-marketplace/tasks.md` | Integration Marketplace — Tasks | developer + product | 2026-11-23 | 185 | Needs work | DOC-425 |
| `strategy/v2.4-developer-platform/oauth/tasks.md` | "OAuth 2.0 ""Login with Nodbusiness"" — Tasks" | developer + product | 2026-11-23 | 154 | Needs work | DOC-425 |
| `strategy/v2.4-developer-platform/webhooks/tasks.md` | Webhook System — Tasks | developer + product | 2026-11-23 | 148 | Needs work | DOC-425 |
| `strategy/v3.0-scale-growth/README.md` | v3.0 — Scale & Growth | developer + product | 2026-11-23 | 64 | Needs work | DOC-333, DOC-334, DOC-425 |
| `support/CRISIS_COMMUNICATION.md` | Nodbusiness — Crisis Communication Playbook | ops (support) | 2026-11-23 | 258 | Needs work | DOC-336, DOC-429 |
| `support/CUSTOMER_SUPPORT_FRAMEWORK.md` | Nodbusiness — Customer Support Framework | ops (support) | 2026-11-23 | 287 | Outdated | DOC-112, DOC-335, DOC-336, DOC-429 |
| `trust-safety/ABUSE_REPORTING.md` | Nodbusiness — Abuse Reporting & Response | ops (trust & safety) | 2026-11-23 | 386 | Outdated | DOC-014, DOC-113, DOC-114, DOC-337, DOC-338 |
| `trust-safety/COMMUNITY_STANDARDS.md` | Nodbusiness Community Standards | ops (trust & safety) | 2026-11-23 | 251 | Needs work | DOC-337, DOC-339, DOC-430 |
| `trust-safety/CONTENT_MODERATION_OPS.md` | Nodbusiness — Content Moderation Operations | ops (trust & safety) | 2026-11-23 | 269 | Outdated | DOC-115, DOC-121, DOC-337, DOC-340, DOC-343, DOC-431 |
| `trust-safety/CONTENT_POLICY.md` | Nodbusiness — Content Policy | ops (trust & safety) | 2026-11-23 | 293 | Outdated | DOC-116, DOC-121, DOC-337, DOC-340, DOC-341, DOC-343 |
| `trust-safety/FRAUD_PREVENTION.md` | Nodbusiness — Fraud Prevention Playbook | ops (trust & safety) | 2026-11-23 | 304 | Outdated | DOC-117, DOC-337, DOC-342 |
| `trust-safety/MODERATION_POLICY.md` | Nodbusiness — Moderation Policy | ops (trust & safety) | 2026-11-23 | 330 | Outdated | DOC-121, DOC-337, DOC-343, DOC-344, DOC-432 |
| `trust-safety/SAFETY_TRUST_PRODUCT.md` | Nodbusiness — Safety, Trust & Platform Integrity | ops (trust & safety) | 2026-11-23 | 218 | Needs work | DOC-118, DOC-119, DOC-337, DOC-345, DOC-346 |
| `trust-safety/SPAM_PREVENTION.md` | Nodbusiness — Spam Prevention Strategy | ops (trust & safety) | 2026-11-23 | 373 | Outdated | DOC-120, DOC-337, DOC-347, DOC-433 |
| `trust-safety/TRUST_SAFETY_FRAMEWORK.md` | Nodbusiness — Trust & Safety Framework | ops (trust & safety) | 2026-11-23 | 268 | Outdated | DOC-121, DOC-337, DOC-434 |
| `trust-safety/TRUST_SAFETY_STRATEGY.md` | Nodbusiness — Trust & Safety Strategy | ops (trust & safety) | 2026-11-23 | 306 | Outdated | DOC-122, DOC-337, DOC-348, DOC-435 |

### 3.2 Generated documents (1,643)

| Group | Files | Purpose | Audience | Newest change on main | Status |
|---|---|---|---|---|---|
| `Production` | 2 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/backend` | 8 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/backend/__tests__` | 65 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/backend/db` | 29 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/backend/lib` | 64 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/backend/middleware` | 14 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/backend/routes` | 61 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/backend/scripts` | 9 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/backend/services` | 5 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/backend/test` | 1 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/backend/utils` | 2 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/frontend-next` | 11 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/frontend-next/__mocks__` | 4 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/frontend-next/api` | 8 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/frontend-next/components` | 206 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/frontend-next/hooks` | 6 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/frontend-next/lib` | 97 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/frontend-next/store` | 6 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/frontend-next/test` | 119 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/frontend-next/types` | 2 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/frontend-next/utils` | 1 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `Production/frontend-next/views` | 61 | Codebase encyclopedia: one page per source file | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |
| `log-report` | 862 | Per-commit change reports | developer | 2026-11-23 | Outdated (docs-sync is 114 files ahead) |

The full per-file list of the 1,643 generated files is in Appendix A.

## 4. Findings

435 findings: **14 Critical**, **108 High**, 226 Medium, 87 Low. Rows that cover many files (e.g. untagged code fences) are aggregated, and give example locations. Every Critical and High finding was checked against the code a second time (round 1 on 2026-12-04, round 2 on 2026-12-05). Round 1 removed or downgraded two automated "missing endpoint" hits (`/api/referral/apply`, `/api/private-files/*`) and three file-path findings. Round 2 disproved no finding; it corrected the evidence in six rows (the commission, wallet and platformCollectionRetired paths; the E2E spec count of 25; the test-only "Mewacho" fixture; the roadmap-only WebAuthn and M-Pesa mentions in `views/DevOps.tsx`) and confirmed the onboarding Critical by tracing `auth.ts:312-317` (503 `OTP_DELIVERY_FAILED`).

| ID | Severity | File:Line | Criterion | Issue | Evidence | Recommended fix |
|---|---|---|---|---|---|---|
| DOC-001 | Critical | `docs/ONBOARDING.md:111` | Onboarding | Registration blocked: doc says OTP prints to terminal with no email provider, but the copied backend/.env.example sets RESEND_API_KEY=re_xxxx, so sendViaResend fails and throws before the DEV OTP log line | backend/.env.example:80 `RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxx`; backend/utils/mailer.ts:69-77 throws when Resend fails and SMTP unset; DEV OTP log is after `await sendEmail` (backend/utils/mailer.ts:116-119). Reproduced 2026-12-04: the mailer run with template values throws "Resend error: API key is invalid"; re-traced 2026-12-05 to backend/routes/auth.ts:312-317 (503 OTP_DELIVERY_FAILED) | Tell readers to blank RESEND_API_KEY for local dev (or make the template value empty); log the dev OTP before sending |
| DOC-002 | Critical | `docs/architecture/DATA_FLOW.md:58-94` | Accuracy | Stripe order payment flow (with collectCommission) presented as current; platform checkout is retired (410) — platform never holds funds | backend/routes/orders.ts:336 platformCheckoutRetired; middleware/platformCollectionRetired.ts | Replace with direct-order flow; mark Stripe flow retired |
| DOC-003 | Critical | `docs/architecture/SEQUENCE_DIAGRAMS.md:56-75` | Accuracy | "authoritative" Stripe order-checkout flow is shown as live; platform checkout returns 410 Gone since the 2026-10-16 owner decision (buyers pay sellers directly) | backend/routes/orders.ts:43-44,336,684 platformCheckoutRetired; backend/middleware/platformCollectionRetired.ts:4-6 (410, PLATFORM_COLLECTION_RETIRED); docs/decisions/platform-model-decisions.md §1 | Replace with the direct-order flow (/api/direct-orders/*: checkout-info, report-payment, confirm/reject-payment); keep the Stripe flow only as "retired" |
| DOC-004 | Critical | `docs/backend/PAYMENT_INTEGRATION.md:40-46, 50-340` | Accuracy | Under a short "Changed 2026-10-16" banner, the body still marks Stripe order checkout, Chapa order checkout and COD as "✅ Live" and gives step-by-step checkout, webhook, wallet top-up and local-testing instructions for flows that now return 410. An engineer following "Testing Payments Locally" (lines 328-340) tests dead routes; the Going Live checklist (161-168) would register a webhook for a retired flow | orders.ts:43-44, 336, 684 and wallet.ts:117 use platformCollectionRetired; platform-model-decisions.md §1 | Rewrite the file around subscriptions (the only remaining provider use) and direct orders; move the retired material to an archive note |
| DOC-005 | Critical | `docs/compliance/ETHIOPIA_DATA_PROTECTION.md:129-136` | Compliance | States that Ethiopian users' accounts are stored "in Ethiopia (Neon Addis)" with R2 backups "in Addis", to meet the localization rule quoted at line 117. The database is Supabase in an EU region (the documented pooler host is aws-0-eu-west-1), storage is Supabase, and no Ethiopian region, Neon, R2 or ClickHouse is used. A compliance document asserting data localization that does not exist is false information on a legal obligation | ENVIRONMENT_VARIABLES.md:25 (eu-west-1 pooler); live /health storage=supabase; no clickhouse/neon in code | Replace with the real locations; have counsel assess the transfer basis for Ethiopian users' data held in the EU |
| DOC-006 | Critical | `docs/compliance/ETHIOPIA_DATA_PROTECTION.md:150-159, 165-171, 212-219, 225-236, 271-285` | Compliance | The compliance dashboard asserts completed work with no evidence in the repo. It claims: 4 DPIAs completed (DPIA-001 to 004, dated August 2026) and a register at `docs/compliance/DPIA_REGISTER.md` (missing); a DPO appointed and "Certified (CIPP/E, CIPM)" while the name is `[Name]`; "10/10 DPAs signed" with Neon, Railway, Flutterwave, SendGrid and Firebase (not used); a ROPA at `docs/compliance/ROPA.md` (missing); "runbooks/" (missing); "Staff training 95%" (HRIS records). Presenting unverified status as complete misleads regulators and investors | `ls docs/compliance/DPIA_REGISTER.md docs/compliance/ROPA.md runbooks` all fail; line 167 `[Name]` | Change every unproven ✅ to "Not started / Unknown", link real evidence only, and have the owner confirm the DPO and DPA status |
| DOC-007 | Critical | `docs/compliance/GDPR_AUDIT.md:36, 107-119, 171-180, 213-226, 232-244` | Compliance | The GDPR "audit" reports measured operations and completed controls with no evidence in the repo. It gives DSR response averages and zero SLA breaches for Q2 2026 ("Access 8 days", "Erasure 12 days"), and DPIA coverage at 100%, citing `docs/compliance/DPIA_TEMPLATE.md` (missing). It shows DPAs signed and audited in 2026-06 with ten vendors, five of them unused. It says an Art. 27 EU representative is "Appointed" while the name is `[EU Rep Name]`, and rates "DPO Independence: Independent". A confidential compliance record with unverifiable metrics and placeholders would mislead regulators, auditors and investors | `ls docs/compliance/DPIA_TEMPLATE.md` fails; line 36 placeholder; no DSR register or tooling in code (data export is self-service GET /api/auth/me/export) | Replace the dashboard with verified facts only (Unknown where unknown); keep this as a gap assessment, not an audit result |
| DOC-008 | Critical | `docs/investor/VALUATION_MODEL.md:107-108; investor/pitch/EXECUTIVE_SUMMARY.md:65-67; investor/pitch/DECK.md:58, 62-65, 89-90; investor/communications/INVESTOR_FAQ.md:344-345; investor/legal/DUE_DILIGENCE_CHECKLIST.md:257, 275; strategy/GO_TO_MARKET_STRATEGY.md:137-141,371, docs/strategy/COMPETITIVE_ANALYSIS.md:151-154,181,206` | Compliance | Investor-facing materials state as fact that "3 provisional patents [are] filed" (DECK says 4), a "trademark [is] filed in Ethiopia; USA + EU pending", and the company is a "Registered company: Nodbusiness Technologies PLC". The repository's own records contradict every one of these. FILING_TRACKER marks every patent and trademark item "🔴 NOT FILED", including one flagged "URGENT: feature is publicly live", and the code says "Business registration pending". Sending these materials to investors would be a material misstatement in a securities offering, with legal exposure for the founder | docs/patent/filings/FILING_TRACKER.md:58-282 (all "NOT FILED"/"NOT REGISTERED"); frontend-next/lib/legalIdentity.ts:7-12 | Before any investor contact, change every claim to "planned" or delete it; make FILING_TRACKER the single source and link to it |
| DOC-009 | Critical | `docs/legal/PRIVACY_POLICY.md:60, 92-94; docs/legal/DPA_TEMPLATE.md:103-112` | Compliance | The privacy policy and DPA list sub-processors that are not used (Neon, Railway, SendGrid, Firebase FCM, Flutterwave, M-Pesa) and omit those that are (Supabase, Render, Resend/SMTP provider, Sentry, Gemini/OpenAI/Anthropic, Upstash). A privacy notice with the wrong processor list is a GDPR Art. 13/14 and Ethiopia PDPP transparency defect | Live /health (supabase, gemini, smtp); ENVIRONMENT_VARIABLES.md; views/ServiceAgreement.tsx lists the correct set | Regenerate the sub-processor table from the actual vendor list, and keep one canonical list referenced by both docs |
| DOC-010 | Critical | `docs/legal/SELLER_AGREEMENT.md:69-91, 111, 125` | Accuracy | The seller agreement charges a flat 3% commission deducted from the seller's wallet, settles net proceeds to the Nodbusiness wallet, and line 125 bans sellers from accepting "payment outside the platform to avoid commission". Under the 2026-10-16 model, payment outside the platform (direct orders) is the only flow and commission is 0, so the contract text forbids the product's core flow. The in-app agreement (views/ServiceAgreement.tsx) differs from this doc | backend/routes/commission.ts:26; /api/direct-orders; platform-model-decisions.md §1 | Have counsel rewrite it for the direct-payment model; mark the doc "superseded by the in-app agreement" until then |
| DOC-011 | Critical | `docs/legal/TERMS_OF_SERVICE.md:45, 75-81` | Accuracy | The ToS contradicts the code it names as the source of truth on prices. Line 75 says canonical prices are those in backend/lib/subscriptionPlans.ts. The table then lists Free $0, Pro $12 (650 ETB, 3 showrooms) and Enterprise $49 (2,700 ETB). The code charges Normal $1 (100 ETB), Premium $5 (500 ETB) and Pro $10 (1,000 ETB), and Enterprise is contact-sales with no price. Line 45 names a fourth set of plans (Starter, Pro, Business, Enterprise). Publishing this would state binding prices that differ from what customers are billed | backend/lib/subscriptionPlans.ts:139-149, 156-166, 177-186, 200-203 (last changed 2026-11-23) | Generate the plan table from subscriptionPlans.ts, or quote it exactly; remove the Starter/Business names |
| DOC-012 | Critical | `docs/operations/RUNBOOKS.md:7, 39-336` | Accuracy | The incident runbooks are written for a stack that is not deployed: Oracle Cloud and Coolify v4 for the backend, Cloudflare Pages for the frontend, R2 storage, Uptime Kuma, and a Hetzner fallback with `curl … get.coolify.io \| bash`. Production runs on Render, Vercel and Supabase storage. In a real incident, on-call would follow steps for dashboards that do not exist. The health URL `api.nodbusiness.app` (line 45) is also not the live host | RUNBOOKS.md:7 "Oracle Cloud Johannesburg + Coolify v4 · Cloudflare Pages"; MONITORING.md:4 and DEPLOYMENT.md:4 (Render + Vercel); live /health storage=supabase | Rewrite each runbook for Render, Vercel, Supabase and Upstash, using DEPLOYMENT.md's rollback steps; move the Oracle plan to infrastructure/ as a proposal |
| DOC-013 | Critical | `docs/product/SELLER_HANDBOOK.md:108-121, 136, 234-248` | Accuracy | The seller-facing handbook ("the basis for seller onboarding emails, help articles and workshop content") tells sellers that buyers pay by card or wallet, that money arrives in their Nodbusiness wallet within 24-48 h, and that a flat 3% commission is deducted. Since 2026-10-16 Nodbusiness holds no funds, buyers pay sellers directly, and commission is 0. Publishing this would misstate fees and money flow to real sellers | backend/routes/commission.ts:26 rate 0; orders.ts checkout 410; platform-model-decisions.md §1; SELLER_HANDBOOK.md:6 "Last updated: August 2026" | Rewrite the payments, payouts and commission sections for direct orders; block reuse in help content until that is done |
| DOC-014 | Critical | `docs/trust-safety/ABUSE_REPORTING.md:228` | Accuracy | The crisis protocol tells staff to post "Ethiopia: 988 (Suicide Prevention), 911 (Emergency)". 988 is the US crisis line, and Ethiopia's emergency numbers are 991 (police) and 907 (ambulance). A user at risk would be given numbers that do not work in their country (Needs verification of the local lines by T&S, but 988 is US-only) | 988 is the US Suicide & Crisis Lifeline; Ethiopian emergency numbers are from public sources | Replace with verified local lines and have T&S confirm them; link findahelpline.com as the fallback |
| DOC-015 | High | `docs/DOCUMENTATION_AUDIT.md:62` | Accuracy | Register marks O-11 "✅ addressed: API.md rewritten as conventions overview"; API.md is still a 1,230-line endpoint listing incl. removed Mewacho endpoints | docs/backend/API.md:1098-1220 (/api/mewacho/*) | Re-open O-11; actually reduce API.md to conventions |
| DOC-016 | High | `docs/ENGINEERING_STANDARDS.md:219` | Accuracy | "E2E tests ... Playwright (planned — TD-003)"; Playwright is in use | 25 *.spec.ts files in frontend-next/e2e/; frontend-next/playwright.config.ts; .github/workflows/e2e-messaging.yml | State current E2E setup and how to run it |
| DOC-017 | High | `docs/ENGINEERING_STANDARDS.md:57-59,223-227` | Completeness | PR checklist/test commands omit the frontend Vitest suite (945 tests), tsc, check:css and backend Jest (test:unit, test:db); `npm test` in backend only runs test/e2e.test.js | backend/package.json:26-27,46; frontend-next/package.json:21,29 | List the actual CI gates from .github/workflows/ci.yml |
| DOC-018 | High | `docs/ONBOARDING.md:114-121` | Completeness | The Docker Compose path cannot work as written: compose requires `backend/.env` (env_file), which is not created in that path, and no step runs migrations, so the backend starts against an empty schema | docker-compose.yml:66-67 env_file ./backend/.env; command `npm run dev` (no migrate); index.ts:457-458 migrations run only through migrate-all.js | Add `cp backend/.env.example backend/.env` and `docker compose exec backend npm run migrate` to the Compose steps |
| DOC-019 | High | `docs/ONBOARDING.md:129-136` | Accuracy | Key-files table lists .js files that no longer exist (index.js, utils/crud.js, lib/ai.js, lib/featureFlags.js, lib/queue.js, middleware/auth.js) and routes/mewacho.js | backend is TypeScript: backend/index.ts, utils/crud.ts, lib/ai.ts, lib/featureFlags.ts, lib/queue.ts, middleware/auth.ts | Update to .ts; drop mewacho rows |
| DOC-020 | High | `docs/ONBOARDING.md:14` | Accuracy | Day-1 task "create a Mewacho group" — feature removed from code | no backend/routes/mewacho*, no Mewacho view; 0 references in app/, components/, lib/ or backend/ (the name appears only as a fixture author name in frontend-next/test/feed/*.test.tsx) | Remove; pick a current flow (showroom, order) |
| DOC-021 | High | `docs/ONBOARDING.md:142,146-147` | Accuracy | Lists frontend-next/lib/api/mewacho.ts, views/Mewacho.tsx, views/MewachoGroup.tsx | files do not exist | Remove rows |
| DOC-022 | High | `docs/ONBOARDING.md:155-159` | Accuracy | "Add a new feature" recipe: routes/feature.js, register in backend/index.js, migrate9.js, ALLOWED_TABLES in utils/crud.js | backend/index.ts:356 registers routes; latest migration backend/db/migrate92.js; ALLOWED_TABLES at backend/utils/crud.ts:60 | Rewrite for TS paths; "next free migrateNN.js" |
| DOC-023 | High | `docs/ONBOARDING.md:41-60` | Security | The "recommended — matches production" path tells a new engineer to point DATABASE_URL at "the Supabase project" and run `node db/migrate-all.js` from their laptop; it never says to create a personal or dev project. Read literally, a day-one engineer runs migrations against the shared or production database | ONBOARDING.md:43-60; DEPLOYMENT.md:177 (DATABASE_URL secret is the production pooler URL) | Make local Postgres (docker compose) the default; require a separate Supabase dev project for the hosted path, and say so in bold |
| DOC-024 | High | `docs/PRODUCTION_READINESS_SCORECARD.md:6,30,38,59-62` | Accuracy | Headline "production-ready for launch" rests on a 2026-08-24 snapshot: "23 suites/293 backend, 17 files/103 frontend, 8 E2E", "36 migrations", "371 endpoints"; all superseded | today: 183 backend test files, 140 frontend test files/945 tests, 25 E2E specs, migrate92.js, 392 operations | Re-run and re-date, or mark the page historical |
| DOC-025 | High | `docs/Production/**, docs/log-report/**, docs/backend/API_REFERENCE.md` | Maintainability | The generated encyclopedia, API reference and log reports on main are stale: `docs-sync.yml` pushes regenerated docs to the `docs-sync` branch, which is 114 files ahead of main (+3,372 lines) because no sync PR has merged since 2026-11-23 (#281). Readers of main see last month's code | `git diff --stat main origin/docs-sync -- docs` = 114 files; latest log-report on main 2026-11-24 | Auto-open and auto-merge the docs-sync PR (docs-only paths), or generate the docs in the same PR as the code |
| DOC-026 | High | `docs/README.md:43` | Accuracy | "API.md — Every endpoint documented": API.md covers 124 of 319 code paths | openapi regenerated from main code: 319 paths/392 ops; 195 paths absent from API.md | Point to API_REFERENCE.md/openapi.json as the endpoint list |
| DOC-027 | High | `docs/README.md:6` | Accuracy | "Live stack: ... Resend ..." — production health reports email=smtp and storage=supabase | GET https://<backend>.onrender.com/health (2026-12-04T15:13Z): {"email":"smtp","storage":"supabase","ai":"gemini"} | State the live providers; link infrastructure/CURRENT_STATE.md |
| DOC-028 | High | `docs/architecture/ADR.md:139-149` | Architecture | ADR-013 Mewacho "Accepted"; module removed from code | no routes/views; API.md documents its endpoints as live | Mark Deprecated/Removed with date and link to removal commit |
| DOC-029 | High | `docs/architecture/ADR.md:99-105` | Architecture | ADR-009 "Cloudflare R2 for file storage — Accepted"; production storage is Supabase | live /health services.storage="supabase" (2026-12-04) | Record the Supabase storage decision (new ADR) and mark ADR-009 superseded or conditional |
| DOC-030 | High | `docs/architecture/API_VERSIONING.md:98-99` | Accuracy | Changelog says `POST /api/coupons/:id/toggle`; route is PATCH | openapi: PATCH /api/coupons/{id}/toggle | Fix method |
| DOC-031 | High | `docs/architecture/C4.md:116-121,162-185` | Architecture | Wallet module shown with topup/debit/refund as live; topup, debit and refund are retired (410). Debit is documented "[admin only] requireAuth + role==='admin'" but route uses requireAuth only | backend/routes/wallet.ts:117,144,157 walletRetired | Mark retired; describe withdraw-only |
| DOC-032 | High | `docs/architecture/C4.md:75,107-131` | Architecture | Backend shown with "46 routes" and modules tasks/bids, events/tickets, jobs/apply, courses/lessons; code has 52 API modules and none of those four | openapi module list (52): no tasks, events, jobs, courses | Regenerate component view from route list |
| DOC-033 | High | `docs/architecture/C4.md:80-84` | Architecture | Storage container shown as Cloudflare R2 pub-xxx.r2.dev; production storage is Supabase | live /health storage="supabase" | Show Supabase Storage (R2 optional) |
| DOC-034 | High | `docs/architecture/CURRENCY_AND_COMMISSION.md:42-49,55-58` | Accuracy | "Single source of truth" still states flat 3% commission via COMMISSION_RATE debited from seller wallet, and "Buyer pays → platform receives funds ✅ Live"; code reports commission rate 0 and no code reads COMMISSION_RATE; platform checkout retired. A banner (lines 9-14) says "superseded in part" but the body is unchanged | backend/routes/commission.ts:26 `rate: 0`; grep COMMISSION_RATE in backend = 0 hits; orders.ts:336 platformCheckoutRetired | Rewrite §2-§4 to the subscription-only model; drop COMMISSION_RATE from env docs |
| DOC-035 | High | `docs/architecture/DATA_FLOW.md:243-254` | Accuracy | Search queries Tasks, Jobs, Events; search types are all/users/products/showrooms/businesses/posts | backend/routes/search.ts:22 TYPES set | Update |
| DOC-036 | High | `docs/architecture/DATA_FLOW.md:38-48` | Security | Auth flow documents JWT "RS256, 7d expiry, payload {sub,email,role,jti}", refresh cookie "(planned)", and storing the access token in localStorage + a readable cookie. Code: HS256 (jsonwebtoken default, no algorithm option), 15-min access token, HttpOnly refresh cookie shipped, access token in memory only. Open since DOCUMENTATION_AUDIT.md O-13 (2026-08-23) | backend/routes/auth.ts:138 `{ expiresIn: '15m', jwtid }`, :146 refresh 7d; frontend-next/lib/api/client.ts:22 memory token | Rewrite §1 from code |
| DOC-037 | High | `docs/architecture/ERD.md:1-143` | Completeness | 49 of 97 tables created by migrations are absent (e.g. user_mfa, audit_logs, business_subscriptions, business_api_keys, business_webhooks, webhook_events, order_inventory_reservations, profile_owner_* payouts, subscription_payments, verification_requests, rooms) | CREATE TABLE scan of backend/db/migrate*.js vs ERD text | Generate the ERD from migrations |
| DOC-038 | High | `docs/architecture/ERD.md:52,109` | Architecture | Conversations membership described only as `participant_ids` JSON array; code also uses a conversation_participants table (read/delivered/accepted state) | backend/routes/messages.ts:118,126 conversation_participants | Add table and relationship |
| DOC-039 | High | `docs/architecture/SEQUENCE_DIAGRAMS.md:118-135` | Accuracy | Return flow: seller approves via `PUT /api/returns/:id {approved}` then backend calls `POST /api/wallet/refund`; real routes are PUT /api/returns/{id}/approve\|reject and wallet refund is retired (410) | openapi: PUT /api/returns/{id}/approve; backend/routes/wallet.ts:157 walletRetired | Redraw with current refund path |
| DOC-040 | High | `docs/architecture/SEQUENCE_DIAGRAMS.md:79-98` | Accuracy | Mewacho contribution flow for removed module | no /api/mewacho routes in code | Delete |
| DOC-041 | High | `docs/architecture/THREAT_MODEL.md:105` | Security | DDoS mitigation marked "✅ Done: Cloudflare always-on DDoS; Oracle VM IP hidden behind Cloudflare; Oracle security group restricts 443/80" — Oracle/Cloudflare stack was never built (ADR-015 superseded); backend runs on Render free tier | docs/architecture/ADR.md:184-186 (superseded); render.yaml:41 plan: free | Mark as Not done; record Render/Vercel built-in protection only |
| DOC-042 | High | `docs/architecture/THREAT_MODEL.md:41,51` | Security | §1 says the access token is "still mirrored to localStorage + JS-readable cookie — Partial"; §Remaining work line 136 says resolved by TD-014. Internal contradiction in a security document | THREAT_MODEL.md:41 vs :136; frontend-next/lib/api/client.ts:22 | Update row 41 to Done |
| DOC-043 | High | `docs/architecture/THREAT_MODEL.md:52,151` | Security | "2FA ... TOTP not implemented"; MFA is implemented (setup/enable/disable/verify/recovery-codes) | openapi: /api/auth/mfa/{setup,enable,disable,verify,status,recovery-codes}; backend/routes/auth.ts:41,173-174 | Update status; document MFA in API/security docs |
| DOC-044 | High | `docs/backend/API.md (whole file)` | Completeness | About 191 of the 319 code paths (script count) have no section in the hand-written API guide (it covers the main flows only); readers must use the generated API_REFERENCE.md, but API.md does not say so | $AUD/api_catalog_code.json vs headings in API.md | Add a top note: "This guide covers the main flows; the full list is API_REFERENCE.md / openapi.json" |
| DOC-045 | High | `docs/backend/API.md:1094-1230` | Accuracy | A full "Mewacho — Group Money Collections" API (9 endpoints plus a Stripe webhook) is documented, but no such route exists; it contradicts the 2026-10-16 no-funds-held platform model | No `mewacho` file in backend/routes/; index.ts mounts no /api/mewacho; platform-model-decisions.md §1 | Delete the section, or move it to a "Removed features" appendix with the removal date |
| DOC-046 | High | `docs/backend/API.md:5-6` | Accuracy | The production base URL `https://api.nodbusiness.app` and frontend `https://nodbusiness.app` are not the hosts in service; the live API answers on the onrender.com host used in DEPLOYMENT_GUIDE and render.yaml | render.yaml service name; live /health checked 2026-12-04 on the onrender host | State the real current hosts, and mark the custom domain as planned if it is not yet live |
| DOC-047 | High | `docs/backend/SECURITY.md:153` | Accuracy | The doc says the global limiter is "Redis-backed store via rate-limit-redis"; it is in-memory per instance, so limits reset on each deploy and do not hold across instances | backend/index.ts:250-256 | Say "in-memory per instance", and record the scaling consequence in THREAT_MODEL |
| DOC-048 | High | `docs/backend/SECURITY.md:173` | Accuracy | Lists "no magic-byte validation" and "SVG is a stored-XSS vector" as known gaps; both are fixed (content-signature check, 415 MAGIC_BYTE_MISMATCH; SVG not accepted). A security doc that misstates current controls misleads reviewers | backend/routes/upload.ts:79-82; no svg type in upload code | Update the allowed-types list (line 169) and the gap list |
| DOC-049 | High | `docs/backend/SECURITY.md:206-208, 214-219` | Accuracy | Describes wallet top-up (admin-only in production), debit and refund, and Stripe/Chapa top-up crediting as live controls; these routes return 410 since the 2026-10-16 platform-model change | orders.ts:43-44, wallet.ts:117,144,157 `platformCollectionRetired` | Replace with "retired (410)" and describe the direct-order payment checks instead |
| DOC-050 | High | `docs/backend/SUBSCRIPTIONS.md:239-242` | Accuracy | Live location is labelled "(Enterprise)" and "Enterprise tier required", but the code grants it to the pro tier only; the same file's mapping table (line 336) says pro, so the file contradicts itself | backend/lib/subscriptionPlans.ts:35 `live_location_tracking: ['pro']` | Change the heading and text to Pro |
| DOC-051 | High | `docs/compliance/AML_KYC_POLICY.md:128-145, 151-163, 229-234` | Accuracy | The policy says sanctions screening runs at signup and before large transactions "in real time", that the platform "automatically flags" eight transaction patterns, and that Stripe Identity and Chapa KYC are "Active". None of this exists in code: there is no sanctions, PEP or transaction-monitoring code and no Stripe Identity call; identity verification is a manual selfie/ID upload reviewed by an admin. An AML policy that asserts nonexistent controls is a regulatory and diligence risk | grep for sanction/OFAC/identity sessions/monitoring finds nothing in backend/; backend/routes/verification.ts:15-17,61 (manual private upload) | Reword as target controls with an implementation status column; record the current manual process |
| DOC-052 | High | `docs/compliance/AML_KYC_POLICY.md:37-41, 64` | Accuracy | The scope covers "all wallet top-ups" and "businesses accepting payments through Nodbusiness"; since 2026-10-16 the platform collects no payments, top-ups return 410, and only legacy withdrawals remain, so the obligations described largely do not apply. Needs verification by counsel: what AML duties remain for a non-custodial marketplace | backend/routes/wallet.ts:23 walletRetired; platform-model-decisions.md §1 | Re-scope the policy to the non-custodial model (legacy withdrawals, subscription payments) with counsel |
| DOC-053 | High | `docs/compliance/DATA_GOVERNANCE.md:92, 118-127` | Accuracy | KYC documents are said to be stored in an "S3 encrypted bucket" and checked by a "third-party KYC provider API (Stripe Identity / Onfido)". In reality they go to a private Supabase bucket with 5-minute signed links and are reviewed by admins; no KYC provider is called | backend/routes/verification.ts:15-17; backend/lib/privateFiles.ts; API.md:963-986 | Describe the real flow and storage |
| DOC-054 | High | `docs/compliance/DATA_GOVERNANCE.md:93, 143, 146` | Accuracy | Chat messages are said to be "encrypted at rest" (per message) and "retained for 2 years, then deleted". There is no application-level message encryption and no retention job; messages are deleted only by users or admins. A retention promise in a governance doc that the system does not implement is a GDPR storage-limitation defect | backend/routes/messages.ts:677 (only per-message delete); no retention job in backend/scripts or scheduled-jobs.yml | Either implement the retention job or state the real retention (until deleted); say encryption at rest is provider disk encryption |
| DOC-055 | High | `docs/compliance/ETHIOPIA_DATA_PROTECTION.md:103, 109, 248, 262` | Accuracy | Claims biometric liveness data is collected with auto-delete, AML criminal-record screening, wallet data with field-level AES-256-GCM, and field-level encryption of PII. The code has a selfie upload with no liveness and no auto-delete after review, no screening, and AES-256-GCM only for external API credentials (EXTERNAL_API_ENCRYPTION_KEY) and MFA secrets | backend/routes/verification.ts; ENVIRONMENT_VARIABLES.md:177-179 | List only the real controls |
| DOC-056 | High | `docs/compliance/GDPR_AUDIT.md:138` | Compliance | States "Transfer Impact Assessments (TIA): Completed for all high-risk transfers"; no TIA document exists in the repo, and the transfers listed are to vendors not in use | `grep -ril "transfer impact" docs` finds only this claim | Change it to "Not started", or link the TIAs |
| DOC-057 | High | `docs/compliance/GDPR_AUDIT.md:80-84` | Accuracy | Data-subject rights are mapped to `/api/v1/user/export`, `/api/v1/user/profile` and `/api/v1/user/account`; none exist. The real endpoints are `GET /api/auth/me/export` and `DELETE /api/auth/me` | endpoint_mismatch.json; backend/routes/auth.ts | Use the real routes |
| DOC-058 | High | `docs/compliance/GDPR_AUDIT.md:97, 127-136, 217` | Compliance | The transfer table and processor-DPA status rows cover Neon, Railway, SendGrid, Firebase and Flutterwave (Neon "✅ verified 2026-06"); the real processors have no rows | GDPR_AUDIT.md lines cited | Rebuild the tables from the real vendor list |
| DOC-059 | High | `docs/compliance/LEGAL_COMPLIANCE_CHECKLIST.md:42-48 vs GDPR_AUDIT.md:236-244 and ETHIOPIA_DATA_PROTECTION.md:165-171` | Consistency | The compliance docs contradict each other: this checklist says "DPO: ❌ Not appointed" and "Data breach notification: ❌ No process defined", while GDPR_AUDIT and ETHIOPIA_DATA_PROTECTION say the DPO is appointed and independent and the breach process is complete. Readers cannot tell the true compliance state | Lines cited | Keep one compliance status register, and make the others link to it |
| DOC-060 | High | `docs/compliance/PCI_SAQ_A_EVIDENCE.md:226-239` | Compliance | The evidence index cites 10+ documents as existing evidence (docs/security/*.md, NETWORK_DIAGRAM.md, BACKGROUND_CHECK_POLICY.md); there is no docs/security/ folder and those files do not exist. With card checkout retired, the SAQ-A scope itself needs re-assessment (subscriptions only) | `ls docs/security` fails | List only existing evidence; mark the rest "to be written"; re-scope to the subscription checkout |
| DOC-061 | High | `docs/compliance/PCI_SAQ_A_EVIDENCE.md:70-73, 106-108, 133-137, 149-159, 184-185, 206` | Accuracy | The evidence matrix names controls that do not exist: AWS/Railway security groups and VPC subnets, Trivy container scans, "TOTP + WebAuthn, enforced", Loki, pgAudit (Neon), Grafana and PagerDuty alerts, a status page, KnowBe4 phishing simulation, and canary deploys. Line 206 marks the AOC "✅ COMPLIANT" while the assessment dates, assessor and signatures are blank. Only TOTP MFA, the audit_logs table and Dependabot exist | No webauthn, trivy, loki or pgaudit in backend/, frontend-next/ or .github/ (grep); backend/routes/mfa.ts is TOTP only; WebAuthn and M-Pesa appear only as planned items in the roadmap list at frontend-next/views/DevOps.tsx:182-184 | Mark the AOC "Not assessed"; build the matrix from real controls; re-scope to the subscription checkout only |
| DOC-062 | High | `docs/compliance/REGULATORY_MAP.md:109 vs ETHIOPIA_DATA_PROTECTION.md:34` | Consistency | Says Ethiopia has "No comprehensive data protection law yet" (🟢 low risk), while ETHIOPIA_DATA_PROTECTION cites a 2024 personal data protection proclamation as the primary law. Ethiopia is the home market | Lines cited | Update the Ethiopia row to the enacted law and its risk level (Needs verification by counsel) |
| DOC-063 | High | `docs/compliance/SOC2_ROADMAP.md:49, 52, 57, 61-62, 64, 67, 70, 153, 158` | Accuracy | Controls marked "✅ Done" that do not exist: a status page, Grafana and PagerDuty, SSO, field-level encryption, VPC/SG/WAF, SAST/DAST and a pen test, PagerDuty runbooks, canary and staging deploys, Trivy, and Loki. The control counts at lines 79-91 ("70 implemented, 48 evidence ready") cannot be traced to any evidence | .github/workflows has no SAST/DAST job (no codeql, semgrep, zap or snyk); render.yaml has a single free-plan service and no staging; no saml, trivy or loki in the code. Only feature flags (backend/middleware/featureFlag.ts), Dependabot and TOTP MFA are real | Reset statuses to evidence-backed values and link each ✅ to its proof |
| DOC-064 | High | `docs/finance/FINANCIAL_MODEL.md:43, 68-85, 152, 162, 194-202` | Accuracy | The investor-facing financial model contains wrong figures and arithmetic errors. Subscriptions are "Free / $12 Pro / $49 Enterprise (canonical since 2026-10-15)", but the live tiers are $1/$5/$10. ARPU is "$588 + $120 + $80 = $788" while the fee row two lines up says $200. The LTV formula as written gives $6,856, not $2,127. Blended CAC is $9.75, not $12. Every cap-table column says "Total 100%" but sums to 92%, 92%, 96.5% and 94%. A $500K seed with Year-1 free cash flow of −$650K can't end the year with $350K cash. The model would mislead any investor or board member | backend/lib/subscriptionPlans.ts:139-203; recomputed with python3 | Rebuild the model in a spreadsheet with formulas; regenerate the tables from it |
| DOC-065 | High | `docs/finance/FINANCIAL_MODEL.md:44-47, 211, 215, 242; FINANCIAL_CONTROLS.md:55-57, 94-100, 282` | Accuracy | Most of the projected revenue comes from streams that aren't built or are retired. There is no template-marketplace or Vickrey featured-placement code. "Transaction fees 1–3% (…Wallet)" and "Wallet Reserves – customer balances (segregated)" contradict the 2026-10-16 decision: no funds held, 0% commission, wallet retired. FINANCIAL_CONTROLS has marketplace orders flowing into a "Revenue Collection Account" and holds 30% "in escrow" | backend/routes/commission.ts:26; backend/routes/wallet.ts:23; backend/middleware/platformCollectionRetired.ts:14; grep -ri template.?marketplace (no routes) | Remove the retired streams; model subscriptions-only revenue, and label future streams as hypotheses |
| DOC-066 | High | `docs/finance/FINANCIAL_MODEL.md:46, 96; docs/investor/pitch/FINANCIAL_PROJECTIONS.md:111` | Accuracy | Investor-facing numbers disagree. Transaction fees of 1-3% are projected as revenue (there are none under the current model). Year-1 infrastructure cost is $24K in FINANCIAL_MODEL but about $400/month in FINANCIAL_PROJECTIONS, and the commission rate across docs ranges over 0%, 3%, 5% and 6%. Inconsistent figures in investor material are a diligence risk | Lines cited; SELLER_HANDBOOK 3%; MONETIZATION 5-6%; commission.ts 0 | Keep one financial model as the source of truth, have the other docs reference it, and remove transaction-fee revenue |
| DOC-067 | High | `docs/frontend/STATE_MANAGEMENT.md:24-42, 190-191` | Accuracy | The doc says global client state is React Context only (AuthContext, CartContext). The app also has a Zustand store with auth, cart, feed, notifications and bookmarks slices, and it persists the auth user to sessionStorage. That gives two sources of auth truth, and neither doc mentions it | frontend-next/store/index.ts (zustand `persist`, name `nodbusiness-auth`, sessionStorage); package.json has zustand | Document the store and when to use it, or record a decision to remove it; state where auth truth lives |
| DOC-068 | High | `docs/growth/INTERNATIONALISATION.md:30-39` | Accuracy | The language-status table marks Amharic "✅ Complete, 100% of UI strings" and French and Swahili "❌ Missing, 0%". The locale files say otherwise: am.json has 610 of en.json's 2,377 keys (about 26%), and fr.json and sw.json exist with 279 keys each, described in i18n.ts as stubs. Amharic-speaking users, the primary market, see mostly English UI, while the doc tells product and investors it is complete | frontend-next/locales/*.json (key counts via python3); frontend-next/lib/i18n.ts:10 | Generate the coverage table from the locale files in CI |
| DOC-069 | High | `docs/growth/MONETIZATION.md:34, 45-67, 77-90, 119-131, 208-217` | Accuracy | The monetization strategy calls commission "LIVE", "collected from the seller's wallet automatically", recommends 5–8%, and treats off-platform trading as leakage to be banned. Since 2026-10-16 commission is 0%, the wallet is retired and direct seller payment is the model. It prices tiers at Pro 650 ETB ($12) / Enterprise 2,700 ETB ($49) and claims these "match backend/lib/subscriptionPlans.ts", but the code says Normal 100 / Premium 500 / Pro 1,000 ETB. It plans "Wallet Float Income" (investing users' balances), the opposite of the no-funds-held decision | backend/routes/commission.ts:26; backend/routes/wallet.ts:23; backend/lib/subscriptionPlans.ts:139-203; project-brain/DECISIONS.md 2026-10-16 | Rewrite around subscriptions; mark commission, wallet and float as retired |
| DOC-070 | High | `docs/growth/MONETIZATION.md:50-51, 67, 121-131, 192, 208` | Accuracy | The revenue model rests on commission collected from seller wallets (5%, later 7-8%; 6% in the worked example), plus interest earned by investing the "platform wallet pool" in NBE instruments (ETB 5M/year). Both contradict the 2026-10-16 decision that the platform holds no funds and charges 0% commission. Float investment of customer funds would also require a payment-institution licence | backend/routes/commission.ts:26; platform-model-decisions.md §1 | Rewrite around subscriptions; delete the float-income section or mark it rejected |
| DOC-071 | High | `docs/infrastructure/CDN_AND_STORAGE.md:25-33, 95-104, 199-203` | Accuracy | The page heads with "CRITICAL: upload middleware falls back to local disk… Must set all R2_* env vars before any upload". The middleware actually tries Supabase Storage first and R2 second, and production uses Supabase. Following the doc would migrate storage needlessly. Its claim that uploads get "immutable" cache headers is also wrong: the code sets 'public, max-age=31536000' without immutable | backend/middleware/upload.ts:5-6,147,294-296,336; live /health storage: supabase | Rewrite around the Supabase-first order; present R2 as optional |
| DOC-072 | High | `docs/infrastructure/CLOUD_PROVIDERS.md:16, 18-20, 108, 160-162` | Security | The provider inventory publishes the operator's account email address, the Render service ID, the Upstash endpoint, the Google Cloud project ID and a partial OAuth client ID, in a repository that may be shared with contractors. Together these are a targeting map for account takeover and phishing. Values are redacted in this report | Lines cited | Keep the account register in a private vault; replace with role names |
| DOC-073 | High | `docs/infrastructure/CURRENT_STATE.md:30, 53, 88, 108, 117-119, 128, 170, 192-213` | Accuracy | The "Current Infrastructure State" page is wrong on most facts it states. It gives Node 20, but the Dockerfile uses node:22-alpine. It names AI model gemini-1.5-flash, which the code notes "was shut down by Google"; the default is now gemini-flash-latest. It says "38 migrations applied", but there are 91 migrate*.js files. It says Redis is used for rate limiting, but rate limiting is always in-memory. It gives email as Resend from onboarding@resend.dev, but the live /health reports email: smtp. It counts "308 tests". It lists tiers at $12/$49, which were superseded by Normal/Premium/Pro at $1/$5/$10. It shows flags "chapa ON / stripe OFF", but render.yaml:91-98 sets both FF_CHAPA_PAYMENTS and FF_STRIPE_PAYMENTS to "true". The ops team would act on a false picture of production | backend/Dockerfile:2,13; backend/lib/ai.ts:21-24; ls backend/db (91 migrations); backend/index.ts:250-256; live /health; backend/lib/subscriptionPlans.ts; backend/lib/featureFlags.ts | Regenerate this page from render.yaml, the Dockerfile, the flag registry and the /health output (e.g. a docs-sync script) |
| DOC-074 | High | `docs/infrastructure/LAUNCH_CHECKLIST.md:6 vs 36-40, 127-160` | Accuracy | The header says the stack is Render, Vercel and Supabase Storage, but the checklist body has Oracle Cloud and Coolify tasks (24 Coolify mentions), including `curl … get.coolify.io \| bash`. A launch run from this checklist would provision a second, unused stack | LAUNCH_CHECKLIST.md:6 vs 36-40 | Rewrite the infrastructure section for Render and Vercel; move the Oracle items to the proposal docs |
| DOC-075 | High | `docs/infrastructure/MONITORING_STACK.md:4, docs/infrastructure/NETWORKING.md:4` | Accuracy | Both state the current stack as "Oracle Cloud Johannesburg + Coolify v4 · Cloudflare Pages", which contradicts DEPLOYMENT.md, MONITORING.md and the live system (Render, Vercel). NETWORKING's DNS, SSL and DDoS guidance is therefore for hosts that do not exist | MONITORING_STACK.md:4; NETWORKING.md:4; operations/MONITORING.md:4 | Mark both as "Proposed target architecture (not deployed)" in the title and header, or rewrite them for the current stack |
| DOC-076 | High | `docs/infrastructure/README.md:4, DEPLOYMENT_GUIDE.md:3, CDN_AND_STORAGE.md:25` | Accuracy | The infrastructure index and the "complete deployment guide" list Cloudflare R2 as the storage provider (DEPLOYMENT_GUIDE: 17 R2 steps), and CDN_AND_STORAGE says "Must activate R2 before first user". Production storage is Supabase, and R2 is "not currently configured" | Live /health storage=supabase; ENVIRONMENT_VARIABLES.md:99 | Replace the R2 steps with Supabase Storage; keep R2 as an option |
| DOC-077 | High | `docs/infrastructure/SCALING_PLAN.md:46-55, 102-107, 327-328` | Accuracy | The "must do before first real user" list tells the operator to activate R2 (production already uses Supabase Storage first) and to register a Chapa webhook at /api/mewacho/webhook. That route does not exist; the Chapa webhook is POST /api/subscriptions/webhook/chapa. The list also frames Stripe live keys and a 2.9% order checkout under a model where orders are paid directly to sellers. A launch checklist followed as written would leave the Chapa webhook unregistered | backend/routes/subscriptionsEtb.ts:9,82; backend/index.ts:406; backend/middleware/upload.ts:5-6; project-brain/DECISIONS.md 2026-10-16 | Rewrite the stage-0 checklist from render.yaml and the current webhook routes |
| DOC-078 | High | `docs/infrastructure/SECURITY_HARDENING.md:57, 65, 71-72, 95, 267` | Security | The "Already implemented" table marks controls that don't exist as done. It claims Redis-backed rate limiting "shared across restarts", which is in-memory. It also claims Cloudflare in front of the backend hides Render's IP and is "the only external ingress", provides DDoS and WAF, and enforces HTTPS. In reality the backend is served directly at *.onrender.com with no custom domain or Cloudflare proxy. Security reviewers relying on this page would assume network-layer protection that is absent | backend/index.ts:250-256; live backend host is onrender.com; CLOUD_PROVIDERS.md:246 (custom domain not configured) | Move these to "not implemented"; describe the real ingress (Render edge) |
| DOC-079 | High | `docs/investor/communications/INVESTOR_FAQ.md:66-67, 72-73, 76, 145, 167-168, 216-218, 234, 295, 312` | Accuracy | The prepared answers to investors assert facts that are false today. They say "Local payment integration: Telebirr, CBE Birr, M-Pesa… We did it", but there is no M-Pesa code and Telebirr/CBE Birr are only reachable through Chapa, used for subscriptions. They claim "500 showrooms" as a current network, pricing of "$19/month" and "$29–$99/month" (live tiers are $1–$10), template-developer revenue (not built), 3 patents (none filed), "28 migrations" (there are 91), and a $1M seed (the Ask is $500K). The founder is told to "know these cold", so the errors would be repeated verbatim | grep mpesa (0 hits); backend/lib/chapaClient.ts; subscriptionPlans.ts; FILING_TRACKER.md; WebAuthn and M-Pesa appear only as planned items in the roadmap list at frontend-next/views/DevOps.tsx:182-184 | Re-derive every answer from verified sources; mark aspirations as goals |
| DOC-080 | High | `docs/investor/pitch/DECK.md:48-50, 54, 62-65, 99-102, 216, 225, 229; EXECUTIVE_SUMMARY.md:56-58, 64` | Accuracy | The seed deck presents unbuilt or retired capabilities as product. It shows M-Pesa checkout ("All African payments"), but there is no M-Pesa code. It lists a wallet in commerce (retired) and "Transaction fees 1–3%" (0% commission). It describes a template marketplace with AI pricing and Vickrey auctions as the moat (no code). Pricing is $19/$49/$99, while the live tiers are $1/$5/$10. The tech appendix says PostgreSQL 17 (production and compose use 16). Test counts are given as 297 and 252 in two pitch documents. Inaccurate product claims in a fundraising deck carry the same misrepresentation risk as the patent claims | grep mpesa/daraja (0 hits in backend); backend/routes/wallet.ts:23; backend/routes/commission.ts:26; subscriptionPlans.ts:139-203; docker-compose.yml:13; WebAuthn and M-Pesa appear only as planned items in the roadmap list at frontend-next/views/DevOps.tsx:182-184 | Rebuild the deck from the current product and decision log; label roadmap items clearly |
| DOC-081 | High | `docs/investor/pitch/EXECUTIVE_SUMMARY.md:99-103; FINANCIAL_PROJECTIONS.md:59-88, 138; DECK.md:99-103, 189-193; finance/FINANCIAL_MODEL.md:48` | Consistency | The investor documents give four different revenue forecasts. Year-1 ARR is $300K (Exec Summary and Deck slide 11), $90K (FINANCIAL_PROJECTIONS) and $230K (FINANCIAL_MODEL). Year-3 ARR is $6M, $3.66M, $4.3M (Deck slide 7, the same deck as slide 11's $6M) and $7.7M. The deck therefore contradicts itself. Investors comparing documents during due diligence would find the inconsistency | Lines cited | Keep one model and derive every summary table from it |
| DOC-082 | High | `docs/legal/COOKIE_POLICY.md:38-92, 113-134` | Compliance | The cookie list does not match the app. The code sets only three cookies: `refresh_token` (backend), and `access_token` and `nb_auth` (frontend). None of the three is listed. The policy instead lists about 25 cookies the code never sets, among them session_id, csrf_token, wallet_nonce, GA4 _ga/_gid, Meta _fbp, Google Ads _gcl_au, and FCM, Flutterwave and Cloudflare cookies. It also describes a consent banner, a consent-record table and Settings → Privacy → Cookies, and none of these exists. Under GDPR and ePrivacy this is a transparency defect | grep res.cookie in backend (refresh_token only); document.cookie in frontend-next (access_token, nb_auth); no gtag, fbq or consent component | Regenerate the table from the code; remove the consent-banner claims, or build the banner before using any non-essential cookies |
| DOC-083 | High | `docs/legal/DPA_TEMPLATE.md:57-62, 213-230; legal/PRIVACY_POLICY.md:153-158` | Compliance | The contractual security measures (Art. 28/32) promise multi-AZ auto-failover, chaos engineering, mTLS, private subnets and security groups, a WAF, SAST/DAST, annual pen tests, a bug bounty, Trivy, Grafana/Loki/Jaeger/PagerDuty, weekly restore tests, PITR, 7-year immutable logs, an appointed DPO and staff background checks. The real stack is one free-plan Render container with no such tooling. AES-256-GCM exists for API credentials and MFA secrets only, not for "PII/financial". A signed DPA with these measures would misrepresent them to customers | render.yaml:18-41; backend/services/credentialEncryption.ts:8; backend/lib/mfa.ts:4; no trivy, loki, jaeger or WAF config | Annex B lists only the measures that are implemented, each tied to evidence; mark the rest as planned |
| DOC-084 | High | `docs/legal/REFUND_POLICY.md:33-50, 54-77, 90-91, 101-120` | Accuracy | The public refund policy names subscription plans "Starter, Pro, Business, Enterprise", while the code tiers are freemium, normal, premium and pro. It refunds into a Wallet ("instant Wallet credit", "withdrawable per withdrawal policy"), which is retired. It refunds commission on refunds, while commission is 0%. It covers a "Marketplace" of templates and widgets with a "Request Refund" flow that does not exist. Customers would be promised remedies the product cannot deliver | backend/lib/subscriptionPlans.ts:60-65; wallet.ts:23; backend/routes/commission.ts:26 (rate 0) | Rewrite for real tiers, original-method refunds only, direct orders between buyer and seller; drop the marketplace section |
| DOC-085 | High | `docs/legal/TERMS_OF_SERVICE.md:212-224` | Accuracy | Promises uptime SLAs with service credits: Pro 99.9%, Business 99.95% with phone and Slack support in 4h, and Enterprise 99.99% with a dedicated CSM. Production is one free-plan Render container, which sleeps when idle and has no redundancy. These are contractual commitments the platform cannot meet | render.yaml:18-41 (plan: free); ROADMAP and infra docs list no HA setup | Replace with "best effort" until there is a paid, redundant deployment and on-call |
| DOC-086 | High | `docs/legal/TERMS_OF_SERVICE.md:46, 121-136` | Accuracy | Defines a Wallet for "receiving, holding, withdrawing funds", COD as "platform-facilitated, 3% commission", and Stripe/Chapa/M-Pesa as order payment methods; all contradict the no-funds-held model | platform-model-decisions.md §1; backend/routes/commission.ts:26 | Revise with counsel |
| DOC-087 | High | `docs/operations/CHANGE_LOG.md:6, 44-207` | Maintainability | The platform changelog's last entry is v1.0.0 (August 2026). Nothing is recorded for the platform-model change (2026-10-16), the subscriptions launch, MFA, direct orders or rooms, so the changelog that "investors and support" use is three months stale | CHANGE_LOG.md:48; project-brain/CHANGELOG.md has later entries | Either retire this file in favour of project-brain/CHANGELOG.md, or backfill it and add it to the release checklist |
| DOC-088 | High | `docs/operations/DEPLOYMENT.md:61` | Security | Publishes the production Render service ID in a deploy-hook URL; with the key it triggers production deploys, and it reveals the target | `srv-<redacted>` | Replace with `srv-<service-id>`; keep the real hook only in the GitHub secret |
| DOC-089 | High | `docs/operations/ENVIRONMENT_VARIABLES.md (whole file)` | Completeness | 54 environment variables read by the code are not documented here (docscheck.py list), including JOBS_SECRET, REDIS_TLS_REJECT_UNAUTHORIZED semantics and Sentry tuning | $AUD/docscheck.out env_used_not_documented | Add them, or generate this table from the code and .env.example files |
| DOC-090 | High | `docs/operations/ENVIRONMENT_VARIABLES.md:39` | Accuracy | `JWT_EXPIRES_IN` is documented as the refresh-token lifetime; the code reads `JWT_REFRESH_EXPIRES_IN`. Setting the documented name has no effect | backend/routes/auth.ts:146 `JWT_REFRESH_EXPIRES_IN` | Rename it in the doc (and in render.yaml if it is set there) |
| DOC-091 | High | `docs/operations/ENVIRONMENT_VARIABLES.md:56-71` | Accuracy | Resend is presented as the active email provider and SMTP as "backup, not currently used", but production reports `email: smtp`. Line 60 also says that without RESEND_API_KEY "OTP emails print to console only", but mailer.ts sends through SMTP or throws | Live /health 2026-12-04 `"email":"smtp"`; backend/utils/mailer.ts:69-77 | Describe the provider order exactly as mailer.ts implements it, and which provider is live |
| DOC-092 | High | `docs/operations/ENVIRONMENT_VARIABLES.md:77` | Accuracy | The doc says "Without Redis: no rate limiting, no JWT revocation". In the code, rate limiting always uses the in-memory store, and token revocation falls back to Postgres (`auth_security_state`, migrate60). Ops would draw the wrong conclusion during a Redis outage | backend/index.ts:250-256 `buildRateLimitStore` returns undefined ("Always use in-memory store"); SECURITY.md:38-39; DATABASE.md:64 | Rewrite the note: what actually degrades without Redis (feature-flag overrides, user cache, Socket.IO adapter, queues) |
| DOC-093 | High | `docs/operations/KEPLOY.md:26, 39` | Accuracy | `npm run test:keploy:record` and `test:keploy:test` exist, but they launch `node index.js`, which does not exist (the backend entry is index.ts run through tsx), so both commands fail | backend/package.json keploy scripts; no backend/index.js | Fix the scripts (e.g. `tsx index.ts`) or remove the guide |
| DOC-094 | High | `docs/operations/ON_CALL.md:62, 126, 143, 157` | Accuracy | The on-call guide ("the first document you read when your phone alerts at 3AM") points to Uptime Kuma on an Oracle VM, `api.nodbusiness.app/health`, a Cloudflare Pages rollback and a Hetzner fallback, none of which exist; line 34 says rotation runs through "PagerDuty or similar", which is not configured | ON_CALL.md:62,126,143,157; MONITORING.md:4 (cron-job.org + UptimeRobot + Sentry + Render) | Align with MONITORING.md and DEPLOYMENT.md; name the real alert channel and rollback steps |
| DOC-095 | High | `docs/patent/FILING_PACKAGE.md:111-116` | Accuracy | The filing package maps patents 1-3 to implementation files and tests that do not exist (backend/services/aiPricing.ts, qualityScore.ts, discoveryRanking.ts; routes/templates.ts, routes/marketplace.ts; test/aiPricing.test.js, qualityScore.test.js, discoveryRanking.test.js), and line 116 asserts "All tests passing: 297 backend + 103 frontend + 9 E2E". TRADE_SECRET_REGISTER.md:43 says the pricing module is "NOT YET IMPLEMENTED". Only patent 4 maps to real code. Claiming code evidence that does not exist in a patent package is a legal risk | File checks run in the main checkout; TRADE_SECRET_REGISTER.md:43,51 | Mark patents 1-3 "concept only (no implementation)"; remove the test-count claim; have counsel review |
| DOC-096 | High | `docs/patent/FILING_PACKAGE.md:6, 33-44, 64-65, 109-116` | Compliance | The "Attorney-Ready" filing package marks ten package documents "Ready" (COVER_LETTER, INVENTION_DISCLOSURE_1–4, CLAIMS_STRATEGY, DRAWINGS_INDEX, FILING_CHECKLIST, MICRO_ENTITY_CERT); none exists in the repo. Its "Reduction to Practice Evidence" table cites aiPricing.ts, templates.ts, qualityScore.ts, marketplace.ts and discoveryRanking.ts, none of which exists, while the patent README says Patents 1–2 are "not yet built". It names an unregistered assignee "Nodbusiness Technologies PLC" and asserts that "IP assignment clauses [are] executed". An attorney relying on this package could file inaccurate statements with the USPTO | ls docs/patent (10 files missing); ls backend/services, backend/routes (5 missing); docs/patent/README.md:57-58; frontend-next/lib/legalIdentity.ts:12 | Set the status to draft; list the actual evidence files; verify the assignment documents before engaging counsel |
| DOC-097 | High | `docs/patent/TRADE_SECRET_REGISTER.md:174-199, 231-233` | Compliance | Trade Secret #5 ("Business Templates Design System": showroomTemplates.ts, builderSections.ts, businessTaxonomy.ts, businessLayouts.ts) is "Not exposed via any public API endpoint", but these files are imported by "use client" components (BusinessTypePicker, SubcategoryChips, BuilderForm, PageGuide), so Next.js ships them in the public JavaScript bundle any visitor can download. Information published to every browser can't meet the secrecy requirement for trade-secret protection. The register says it "constitutes evidence" for litigation, and listing a public item would undermine the credibility of the other entries | grep -l "use client" components/business/BusinessTypePicker.tsx, SubcategoryChips.tsx, components/showroom/BuilderForm.tsx (all import the listed modules) | Remove TS-5 or move the logic to the server; get counsel review of the register |
| DOC-098 | High | `docs/people/COMPENSATION.md:37-49, 57-59, 112-116 vs COMPENSATION_BANDS.md:36-46, 171-177; EQUITY_PLAN.md:35-47` | Consistency | Two compensation sources disagree on every number. L1 pay is $400–700/month (about $4.8–8.4K a year) vs $18,000–24,000 a year; the option pool is 10→15→18% vs fixed at 15%; the learning budget is $500 vs $2,000; parental leave is 3 months for all genders vs 12 weeks primary / 4 weeks secondary. A hiring manager can't tell which band is policy, which exposes the pay-equity principle both documents claim | Lines cited | Keep one compensation policy; archive the other |
| DOC-099 | High | `docs/people/EQUITY_PLAN.md:30-31, 73, 79; COMPENSATION_BANDS.md:158, 239` | Compliance | The equity plan is written as an adopted legal instrument ("Nodbusiness Technologies PLC 2024 Equity Incentive Plan", entity Ethiopia PLC). No such entity is registered: the code says "Business registration pending" and the legal name is plain "Nodbusiness". The plan also offers ISOs "for Ethiopia". ISOs are a US Internal Revenue Code instrument that only a US-taxed issuer can grant, so an Ethiopian PLC can't issue them (Needs verification by counsel). Showing this to a hire or investor would misstate the cap-table position | frontend-next/lib/legalIdentity.ts:10-12 | Mark it as a draft template pending incorporation; remove ISO for Ethiopia; have counsel review |
| DOC-100 | High | `docs/product/NORTH_STAR.md:171` | Accuracy | The take-rate metric is "Current: 3% (flat commission)"; current commission is 0% and revenue is subscriptions | backend/routes/commission.ts:26; SUBSCRIPTIONS.md | Redefine take rate as subscription revenue / GMV, or drop it |
| DOC-101 | High | `docs/strategy/COMPETITIVE_ANALYSIS.md:72-74, 91, 107, 157, 192, 217-218, 234` | Accuracy | The sales battlecards and comparison tables quote prices of "$19–$99/mo + 1-3% transaction" and "Nodbusiness Pro = $49/mo ALL-IN". They also claim native M-Pesa, "COD + Wallet Escrow" and wallet payments. The live plans are $1, $5 and $10 (100, 500 and 1,000 ETB) with 0% commission, the wallet and escrow are retired, and there is no M-Pesa code. Sales staff who use these cards would misquote prices and features to customers | backend/lib/subscriptionPlans.ts:139-203; backend/routes/commission.ts:26; backend/routes/wallet.ts:23; grep -ri mpesa backend returns 0 hits; WebAuthn and M-Pesa appear only as planned items in the roadmap list at frontend-next/views/DevOps.tsx:182-184 | Rebuild the battlecards from subscriptionPlans.ts; remove M-Pesa, wallet and escrow |
| DOC-102 | High | `docs/strategy/DATA_STRATEGY.md:146-152, 156-166, 170-174` | Compliance | The DPA table marks nine processors "✅ Signed", including SendGrid, Firebase FCM and Flutterwave. None of the three is a dependency (email goes over SMTP, push uses web-push, and there is no Flutterwave code), and the company is not yet registered to sign anything (Needs verification for the Supabase, Vercel and Render DPAs). The data-residency table claims EU (Frankfurt), US (Virginia) and Cape Town regions, but there is one Supabase database. The data-subject-rights API lists /api/v1/user/export and DELETE /api/v1/user/account, but the real routes are GET /api/auth/me/export and DELETE /api/auth/me. A regulator or an investor doing due diligence would rely on these claims | backend/package.json (no sendgrid/firebase/flutterwave; web-push present); backend/lib/webPush.ts; backend/routes/auth.ts:1049,1062; frontend-next/lib/legalIdentity.ts (registration pending) | Replace with the real processor list (from PRIVACY_POLICY once fixed), mark DPA status honestly, and correct the regions and endpoints |
| DOC-103 | High | `docs/strategy/GO_TO_MARKET.md:44-45, 72, 149-191, 209, 267-269, 350-358, 427-433` | Accuracy | The strategy README points to this file as the canonical GTM, but it still sets "AI-adjusted" Starter ~$19, Pro ~$49 and Business ~$99 plans, a free-tier "Wallet (send/receive money)", a 70/30 template marketplace paid out by the platform, and featured placement at $29/$99. The live product has fixed Normal $1, Premium $5 and Pro $10 plans (100, 500 and 1,000 ETB), no wallet, 0% commission and no platform-held funds. Neither GTM file mentions the 2026-10-16 model change | backend/lib/subscriptionPlans.ts:139-203; backend/routes/wallet.ts:23; backend/middleware/platformCollectionRetired.ts:14 | Rewrite the phase pricing from subscriptionPlans.ts and drop the wallet and platform-collected marketplace revenue |
| DOC-104 | High | `docs/strategy/GO_TO_MARKET_STRATEGY.md:75, 95, 158, 241-265, 370` | Accuracy | The pricing section publishes Free/$19/$49/$99 tiers, a "3% platform commission" on COD and a 1% wallet fee, and lists M-Pesa as a payment rail and "wallet escrow" as a mitigation. None of this matches the live model: Normal $1, Premium $5 and Pro $10 (100, 500 and 1,000 ETB), 0% commission, no wallet and no M-Pesa. The file is also a near-duplicate of GO_TO_MARKET.md, so readers get two conflicting GTM sources | backend/lib/subscriptionPlans.ts:139-203; backend/routes/commission.ts:26; backend/routes/wallet.ts:23 | Delete this file after merging anything unique into GO_TO_MARKET.md; take prices from subscriptionPlans.ts |
| DOC-105 | High | `docs/strategy/OPERATIONAL_EXCELLENCE.md:43-44, 65, 180, 188, 232-244, 246-256, 266-268, 300-302, 312, 389-407` | Accuracy | The doc calls itself "the operational bible", but its incident path doesn't exist. Alerts are said to page through PagerDuty and Grafana; neither is configured. All 15 runbooks in its index (runbooks/api-down.md and the rest) are missing from the repo. "Health check fails → Auto-rollback" isn't true: deploy.yml only sends a Telegram message saying "consider immediate rollback". Email/push SLOs cite SendGrid and Firebase (the real stack is SMTP and web-push). The doc claims TruffleHog and Trivy run daily, backups go to "R2 (multi-region)", and a Render secondary region gives a 5-minute RPO. On-call engineers following it during an incident would find nothing | find . -name api-down.md returns nothing; .github/workflows/deploy.yml:351; backend/lib/webPush.ts; render.yaml (single service) | Rewrite from the deployed stack (Render, Vercel, Supabase, Telegram alerts), point to docs/operations/RUNBOOKS.md, and remove the runbooks that don't exist |
| DOC-106 | High | `docs/strategy/README.md:3, 52-69; docs/strategy/PLATFORM_VISION.md:64, 81, 95, 104-106, 189-206, 296; docs/strategy/IMPLEMENTATION_ORDER.md:93, 144-152, 258-275` | Accuracy | The folder calls itself the "single source of truth", yet its roadmap marks all 16 versions "🔴 Not Started", while PLATFORM_VISION marks Layer 1, including "Wallet + payments", "✅ Built". Both are wrong. The wallet is retired. API keys and webhooks already exist as /api/business-api-keys and /api/business-webhooks, not the /api/developer/keys design shown. The doc still proposes a wallet-based "Payments API" and says to document "all 42 existing routes", but openapi.json has 392 operations | backend/index.ts:409-410; backend/routes/businessApiKeys.ts:5-7; backend/routes/wallet.ts:23; docs/backend/openapi.json (392 operations) | Generate the status column from the code or remove it. Remove the "single source of truth" claim. Update Layer 1, the developer-API design and the wallet-based Payments API section |
| DOC-107 | High | `docs/strategy/SECURITY_ARCHITECTURE.md:56` | Accuracy | Lists "JWT (RS256) … mTLS service-to-service" as current controls; JWTs are HS256 by default and there is no mTLS | backend auth signing (HS256 default); single service | Correct the controls column |
| DOC-108 | High | `docs/strategy/SECURITY_ARCHITECTURE.md:72-75, 151-154, 309-334, 383-390, 398-401, 413-415` | Compliance | The compliance roadmap marks GDPR and CCPA "✅ Implemented", PCI SAQ-A "✅ Compliant" and Ethiopia data protection "✅ Local counsel". Other docs contradict this: the privacy notice lists the wrong sub-processors (see the PRIVACY_POLICY finding), there is no record of a TIA, and the company is unregistered. The security controls claimed as current are also absent. Neither backend/ nor frontend-next/ depends on Zod (react-hook-form is used, but without Zod). CI has no CodeQL, Trivy, TruffleHog, CycloneDX SBOM or license-checker step. There is no Cloudflare in front of the app. The Dockerfile runs as USER expressjs, not "node", and nothing sets a read-only filesystem. Auditors and investors would rely on these claims | .github/workflows/ (ci, deploy, docs-sync, e2e-messaging, scheduled-jobs, supabase-keepalive, db-migrate only); backend/package.json and frontend-next/package.json (no zod); backend/Dockerfile:52 | Split into "Implemented (with evidence link)" and "Planned"; change every unproven ✅ to "Not assessed" |
| DOC-109 | High | `docs/strategy/TECHNICAL_ARCHITECTURE.md:46-47, 60, 80, 104, 108, 113, 137, 187, 190, 208, 238, 280-289, 366-368, 401, 440, 500-501` | Accuracy | Dated 2026-11-13, yet the "technical architecture" still shows wallet top-up via Stripe/Chapa, commission collection, atomic wallet ops, and Firebase plus SendGrid as providers; it was not updated for the 2026-10-16 model or the real email and push stack. It also says PostgreSQL 17 (docker-compose uses postgres:16-alpine), 36 migrations (there are 91), and "24 suites / 299 tests". It names Redux Toolkit, Zod, Prometheus /metrics, Loki and OpenTelemetry, none of which is a dependency. It claims M-Pesa as an external system, Redis fixed-window rate limiting (it is in-memory), and automatic rollback when the health check fails (deploy.yml only alerts) | platformCollectionRetired; push.ts uses web-push (VAPID), not FCM; mailer.ts uses Resend/SMTP; docker-compose.yml (postgres:16-alpine); ls backend/db/migrate*.js = 91; frontend-next/package.json (no @reduxjs/toolkit, no zod); backend/index.ts:250-256; .github/workflows/deploy.yml:351 | Update it, or replace it with a pointer to architecture/C4.md once C4 is fixed |
| DOC-110 | High | `docs/strategy/v1.*-*/README.md, v2.*-*/README.md, v3.0-scale-growth/README.md (15 files)` | Structure | 155 broken relative links: each version README links to per-feature `audit.md` / `tasks.md` files, most of which were never written (e.g. v1.5 links six features and only two have files) | auto.jsonl broken_link: 155 hits in 15 strategy READMEs | Remove the dead links, or generate the scope table from the folders that exist |
| DOC-111 | High | `docs/strategy/v1.9-wallet-payments/README.md:1-46; wallet-dashboard/audit.md:5-9; wallet-dashboard/tasks.md:3-41` | Accuracy | Unlike v1.5 and v1.8, the v1.9 folder has no DEFERRED or RETIRED banner. It is presented as current, "Not Started" work: wallet top-up via Stripe/Chapa, withdrawals to bank accounts, a "3% platform fee" deducted automatically, and a wallet balance in the nav. It says these backend routes "all exist". All of this was retired on 2026-10-16 because holding customer funds needs a payment licence. An engineer following the roadmap would rebuild a retired, regulated money-holding flow. Points are valued at 1 point = 0.1 ETB here but $0.01 in GO_TO_MARKET.md:425 | backend/routes/wallet.ts:23; backend/routes/commission.ts:26; backend/middleware/platformCollectionRetired.ts:14; backend/routes/orders.ts:336,684 | Add a RETIRED banner linking the 2026-10-16 decision, or move the folder to an archive; define one point value |
| DOC-112 | High | `docs/support/CUSTOMER_SUPPORT_FRAMEWORK.md:83, 110-137, 149-157` | Accuracy | The support scripts assume the platform takes payment and pays sellers out. They cover "Payment charged but order not confirmed" (check Stripe/Chapa, create the order by hand), "Initiate refund in Stripe/Chapa", and "Seller payout not received (payouts batch weekly)". Since 2026-10-16, order payments go directly from buyer to seller, platform order collection returns 410, and there are no payouts. Agents following these scripts would promise refunds the platform cannot make | backend/middleware/platformCollectionRetired.ts:14; orders.ts:43-44; wallet.ts:23 | Rewrite the scripts: order disputes go between buyer and seller, platform refunds apply to subscriptions only, and payout scripts are removed |
| DOC-113 | High | `docs/trust-safety/ABUSE_REPORTING.md:33-36, 51-54` | Accuracy | The abuse, law-enforcement and NCMEC channels are `abuse@`, `legal@` and `trust@nodbusiness.app` plus `safety.nodbusiness.app`. The code says the project does not own nodbusiness.app, so CSAM reports and legal requests would go nowhere. The emergency phone is "+251-XXX-XXXX", and an "NCMEC Cybertipline API, Automated" integration does not exist | frontend-next/lib/legalIdentity.ts:5-6 ("nodbusiness.app, a domain the project doesn't own, so no mail arrived"); grep finds no ncmec or photodna code | Use the real contact (lib/legalIdentity.ts CONTACT_EMAIL) until the domain exists; mark NCMEC reporting as manual |
| DOC-114 | High | `docs/trust-safety/ABUSE_REPORTING.md:84-87, 112, 127, 130, 136, 157, 264` | Accuracy | The described workflow relies on systems that do not exist: ML auto-classification with >80% auto-action, PhotoDNA/PDQ hashing, CAPTCHA, HIBP checks, a SIEM, "Wallet credit" refunds (retired), and "E2E" message encryption. The real flow is POST /api/moderation/report, then an admin reviews GET/PUT /reports | backend/routes/moderation.ts:8, 26, 42; no captcha, hibp, photodna or e2e code; wallet.ts:23 refund retired | Describe the real report-to-admin flow; move the rest to a "planned" section |
| DOC-115 | High | `docs/trust-safety/CONTENT_MODERATION_OPS.md:50-76, 145, 256-259` | Accuracy | Describes "Layer 1 pre-upload filtering" as running before content is stored: PhotoDNA/Azure CSAM detection, an ML nudity classifier, a malware scan, a keyword blocklist, NLP spam and hate classifiers, and Safe Browsing URL checks. None of it exists. Uploads are only checked for MIME type and size, so line 145's "Automated Layer 1 handles most volume" is false today | backend/middleware/upload.ts:25, 398 (type and size only); grep finds no photodna, safebrowsing, clamav, rekognition or keyword-blocklist code | Mark Layer 1 as planned; say Phase 1 relies on user reports and admin review |
| DOC-116 | High | `docs/trust-safety/CONTENT_POLICY.md:111, 119, 122, 64, 68` | Accuracy | The policy promises CSAM scanning with PhotoDNA/PDQ, "Private DMs E2E encrypted", 50 MB file sharing with a malware scan, and 18+/21+ age gates. Messages are not end-to-end encrypted, uploads default to 10 MB with no malware scan, and there is no age gate. A public summary is published from this doc, so the claims reach users | backend/middleware/upload.ts:25 (MAX_FILE_SIZE_MB default 10); no encryption in backend/routes/messages.ts; no age check in Register.tsx | Correct the claims before publishing any summary |
| DOC-117 | High | `docs/trust-safety/FRAUD_PREVENTION.md:99-116, 132-135, 175` | Accuracy | The seller controls rest on the platform holding funds: probationary payouts held 7 days, then 3-day and 1-day holds, "funds released to seller" after delivery confirmation, funds that "auto-release" after 7 days, and pending payouts held after an account takeover. Since 2026-10-16 the platform holds no funds and buyers pay sellers directly, so none of these controls can be applied | backend/middleware/platformCollectionRetired.ts:14; orders.ts:43-44; platform-model-decisions.md | Rewrite for the non-custodial model: seller verification, review signals, and suspensions |
| DOC-118 | High | `docs/trust-safety/SAFETY_TRUST_PRODUCT.md:61-81, 155-156` | Consistency | Makes "Escrow / payment hold" the Priority 1 roadmap item, with a "Money held in platform escrow → released to seller wallet" flow. This directly contradicts the 2026-10-16 decision that the platform holds no funds, so a reader would build against a retired model | platform-model-decisions.md §1; backend/middleware/platformCollectionRetired.ts:14 | Mark escrow as rejected by decision, link the decision, and reorder the roadmap |
| DOC-119 | High | `docs/trust-safety/SAFETY_TRUST_PRODUCT.md:90-100` | Code samples | The CSAM sample runs `DELETE FROM posts` as its first step, destroying the evidence that MODERATION_POLICY.md:252 says must be preserved for at least 90 days for NCMEC and law enforcement. It also uses an undefined `userId`, and posts to a made-up NCMEC endpoint | MODERATION_POLICY.md:252; `userId` is not a parameter of reportCSAM | Change the sample to hide, preserve and report (no delete); mark the endpoint as illustrative |
| DOC-120 | High | `docs/trust-safety/SPAM_PREVENTION.md:104-109` | Accuracy | The rate-limit table contradicts the code. It says Auth is 5 per 15 min with a 30-min lock, Password reset 3 per hour, and API 100/min. The code has login 20 and register 20 per 15 min, forgot-password 5 per 15 min, global 500 per 15 min, and no lockout. Post, message, review and search limits do not exist | backend/index.ts:259-272 | Generate the table from index.ts, or quote it |
| DOC-121 | High | `docs/trust-safety/TRUST_SAFETY_FRAMEWORK.md:98; CONTENT_POLICY.md:111; MODERATION_POLICY.md:124, 155, 248; CONTENT_MODERATION_OPS.md:55` | Accuracy | The docs say in the present tense that "all uploaded images [are] scanned by PhotoDNA … for CSAM" and that hash matching detects CSAM immediately. No CSAM or hash-matching integration exists in the code. Overstating a child-safety control is dangerous for users and creates legal exposure | No PhotoDNA, PDQ or Azure Content Moderator reference in backend/ or frontend-next/ (grep) | State it as planned, not implemented; record the gap and the owner in THREAT_MODEL / TECHNICAL_DEBT |
| DOC-122 | High | `docs/trust-safety/TRUST_SAFETY_STRATEGY.md:294-302` | Compliance | The Regulatory Compliance table marks Ethiopia DP, Kenya DPA, Nigeria NDPR, GDPR, PCI SAQ-A, AML/KYC and Consumer Protection as "Compliant", with a "DPO" as owner. LEGAL_COMPLIANCE_CHECKLIST says no DPO is appointed and no breach process exists. No consent banner, age gate or sanctions screening exists. These are unbacked compliance assertions in an investor-facing pack | LEGAL_COMPLIANCE_CHECKLIST.md:42-48; no consent or age-gate code (round-2 grep) | Replace with "Not assessed / in progress" and link the single compliance register |
| DOC-123 | Medium | `docs/** (9 files, 28 uses)` | Security | A personal Gmail address (`<personal Gmail>`) is the official legal, privacy and abuse contact, and `<personal Gmail>` is published as the infrastructure account email (CLOUD_PROVIDERS.md:16). Consumer mailboxes for a DPO or abuse contact undermine trust, and publishing the account-recovery email of the infrastructure account helps targeted phishing | `grep -r <personal Gmail> docs` = 28; CLOUD_PROVIDERS.md:16 | Use role addresses on the company domain; remove the infrastructure account email from docs |
| DOC-124 | Medium | `docs/** (all diagrams)` | Accessibility | Every architecture diagram is ASCII art inside a fenced block with no text alternative (C4.md, DATA_FLOW.md, SEQUENCE_DIAGRAMS.md, SECURITY.md:29-43, STATE_MANAGEMENT.md:26-42); screen readers read box-drawing characters | Files cited | Add a short prose or list description after each diagram, or use Mermaid with an accTitle and accDescr |
| DOC-125 | Medium | `docs/ACRONYMS.md:75-76` | Accuracy | ETB defined twice; DDos miscased (DDoS); GPS expanded as "Geographic Positioning System" (Global Positioning System); VAPID expanded as "Voluntary Application Server Identification" (correct, OK) | lines 60,75,76,94 | Dedupe and correct |
| DOC-126 | Medium | `docs/DOCS_FRESHNESS.md:3-5` | Maintainability | Generated report last run 2026-11-08; counts stale (256 vs 259 hand-written; 112 dated vs 24 detected by ISO "Last reviewed/updated") | scripts/docs-freshness.mjs not run in CI | Run in docs-sync workflow |
| DOC-127 | Medium | `docs/DOCUMENTATION_AUDIT.md:1-93` | Maintainability | Register dated 2026-08-23 and not updated since; open items O-1…O-24 have no owner, due date or status column; several are now resolved or worse (O-12 ERD now missing 49 tables, not 11) | ERD check: 49 of 97 code tables absent | Add owner/status/date columns; re-baseline |
| DOC-128 | Medium | `docs/DOCUMENTATION_AUDIT.md:70` | Accuracy | O-19 remaining steps cite "the Railway image"; backend runs on Render | render.yaml; ENVIRONMENT_VARIABLES.md uses onrender.com | Say Render |
| DOC-129 | Medium | `docs/ENGINEERING_STANDARDS.md:101` | Consistency | Hook files "use- prefix, e.g. use-debounce.ts"; most hooks are camelCase useX.ts | frontend-next/hooks: useCollapse.ts, useDragResize.ts, useStudioLayout.ts vs use-debounce.ts, use-mobile.tsx | Pick one convention |
| DOC-130 | Medium | `docs/ENGINEERING_STANDARDS.md:122` | Accuracy | Points to scripts/cssUtilityCheck.mjs | actual: frontend-next/scripts/check-css-utilities.mjs (package.json:21) | Fix path |
| DOC-131 | Medium | `docs/ENGINEERING_STANDARDS.md:133,160-163` | Accuracy | Error format documented as `{ error: "message" }` and example uses console.error + ad-hoc res.status; code standard is apiError helper returning {error, code} | backend/lib/apiError.ts:43 `{ error: message, code }` | Document apiError and the code field; fix sample |
| DOC-132 | Medium | `docs/ENGINEERING_STANDARDS.md:173` | Accuracy | "UUID primary keys — all tables"; several tables use BIGSERIAL | backend/db/migrate36.js:6, migrate70.js:17, migrate72.js:12 | Say "UUID by default; BIGSERIAL for append-only logs" |
| DOC-133 | Medium | `docs/ENGINEERING_STANDARDS.md:206` | Accuracy | "requireAdmin on ... wallet debit"; wallet debit route is retired and uses requireAuth | backend/routes/wallet.ts:23,144 walletRetired + requireAuth | Remove wallet reference |
| DOC-134 | Medium | `docs/ENGINEERING_STANDARDS.md:89,176,258,266` | Accuracy | Refers to featureFlags.js, crud.js, require('../lib/featureFlags'); backend is TypeScript | backend/lib/featureFlags.ts, backend/utils/crud.ts | Update paths/import style |
| DOC-135 | Medium | `docs/ENGINEERING_STANDARDS.md:94` | Accuracy | Example route `/api/read-all` does not exist | not in regenerated openapi (319 paths) | Use a real route |
| DOC-136 | Medium | `docs/ONBOARDING.md:172-180` | Code samples | Feature-flag sample tagged js and points to backend/lib/featureFlags.js | DEFAULT_FLAGS at backend/lib/featureFlags.ts:35; isEnabled(flagName,userId) at :117 | Update path; tag ts |
| DOC-137 | Medium | `docs/ONBOARDING.md:202` | Accuracy | "npm run dev # Start with nodemon" | backend/package.json:23 "dev": "tsx watch index.ts" | Say tsx watch |
| DOC-138 | Medium | `docs/ONBOARDING.md:205` | Accuracy | `npm test  # Run backend tests` runs `node test/e2e.test.js`, which calls a live server on localhost:3001; it fails unless the backend is already running. Unit tests are `npm run test:unit`, DB tests `npm run test:db` | backend/package.json; backend/test/e2e.test.js `BASE = 'http://localhost:3001'` | List all three, with prerequisites |
| DOC-139 | Medium | `docs/ONBOARDING.md:41-60` | Completeness | Prerequisites omit Redis (optional), Docker version, psql client; no troubleshooting section; no time estimate per step | — | Add prerequisites table and troubleshooting |
| DOC-140 | Medium | `docs/ONBOARDING.md:96-112` | Structure | Duplicated, misnumbered second setup block ("# 4.", "# 6.", "# 7.") placed under "Live URLs" heading; repeats steps 5-6 with different npm install flags (with/without --legacy-peer-deps) | lines 65-75 vs 96-107 | Merge into one ordered block; frontend-next/.npmrc already sets legacy-peer-deps=true so the flag is redundant |
| DOC-141 | Medium | `docs/PRODUCTION_READINESS_SCORECARD.md:38` | Accuracy | Documentation graded A ("234-doc self-syncing encyclopedia"); generated docs have not reached main since 2026-11-23 and 155 internal links are broken | docs-sync branch 111 files ahead; autocheck broken_link=155 | Regrade after this audit |
| DOC-142 | Medium | `docs/PRODUCTION_READINESS_SCORECARD.md:52` | Accuracy | Operator item "Neon plan/upgrade"; database is Supabase | docs/README.md:6 "Supabase"; ADR.md:191 "Neon was not actually in use" | Remove |
| DOC-143 | Medium | `docs/Production/README.md:2-3, 20` | Accuracy | Claims "every source file … explained" and "all claims verified against source during the August 2026 audit passes"; 133 of 634 non-test source files have no page of their own (some are covered by grouped pages, e.g. config files), e.g. components/business/BusinessTypePicker.tsx. Needs verification: grouped or neighbouring pages mention some of them (trustedClientIp.ts is described in routes/proxy.md) | Coverage script over backend/ and frontend-next/ vs docs/Production paths | Generate a coverage report in docs-sync and drop the "every file" claim until it reaches 100% |
| DOC-144 | Medium | `docs/README.md:29-62` | Structure | Folder tree lists 20 pages; docs/ has 259 hand-written pages in 20 sections (compliance, legal, investor, patent, people, trust-safety, strategy, decisions, ... absent) | find docs -maxdepth 1 -type d | Regenerate the tree or link a generated index |
| DOC-145 | Medium | `docs/README.md:5-6` | Maintainability | "Last updated: September 22, 2026" (non-ISO date; other docs use YYYY-MM-DD); "Live stack ... Gemini AI" omits OpenAI/Anthropic fallback | backend/lib/ai.ts supports openai/gemini/anthropic; AI_FALLBACK_PROVIDER in ENVIRONMENT_VARIABLES.md:123 | ISO date; list providers |
| DOC-146 | Medium | `docs/SOP.md:1-1001` | Structure | SOP duplicates ENGINEERING_STANDARDS.md (git, naming, API, DB, security, testing, logging) with conflicting details; no statement of which wins | compare ENGINEERING_STANDARDS.md vs SOP.md §3-10 | Merge; keep one canonical standards page |
| DOC-147 | Medium | `docs/SOP.md:338-370,404-411` | Code samples | Route template is CommonJS JS (`require('../db/pool')`, `module.exports`) while 5.3 says TS modules must be ESM and .js must not require ../db/pool; backend routes are .ts | backend/routes/*.ts; SOP.md:403-406 | Give one TS route template |
| DOC-148 | Medium | `docs/SOP.md:487` | Accuracy | "never integer IDs"; BIGSERIAL ids exist | backend/db/migrate36.js:6 etc. | Align with reality |
| DOC-149 | Medium | `docs/SOP.md:643,646` | Accuracy | Test counts "49 suites / 404 tests", "Playwright 49 tests" are stale and conflict with other docs | PRODUCTION_READINESS_SCORECARD.md:59 says 23/293; repo has 183 backend test files, 25 E2E specs | Drop hard-coded counts |
| DOC-150 | Medium | `docs/SOP.md:663-670` | Consistency | Commit format "type: description" with types incl. "style"; ENGINEERING_STANDARDS.md:34,41 requires "type(scope): summary" with "ci" and no "style" | ENGINEERING_STANDARDS.md:31-41 | One commit standard, referenced from both |
| DOC-151 | Medium | `docs/SOP.md:724,752` | Consistency | Workflow uses `feature/[name]` branches; branch rules (SOP.md:655, ENGINEERING_STANDARDS.md:23, CONTRIBUTING.md) use `feat/` | — | Use feat/ |
| DOC-152 | Medium | `docs/SOP.md:78,128-129,143,286` | Code samples | Golden rule "NEVER use any" but the SOP's own ✅ samples use `(error as any)` and `(old: any)` | lines 143, 286 | Fix samples |
| DOC-153 | Medium | `docs/SOP.md:888-890` | Consistency | Broken fence in Rollback section: fence closes at 888, step 4 is outside, a new fence opens at 890 and is never closed, so the rest of the file (sections 15-16) renders as code | SOP.md:888 ``` ; 889 "4. Investigate…"; 890 ``` ; autocheck unclosed_fence at 1001 | Move step 4 inside the block; remove stray fence |
| DOC-154 | Medium | `docs/architecture/ADR.md:153-161` | Architecture | ADR-014 decision relies on a localStorage token; TD-014/ADR-004 note says access token is memory-only now — ADR-014 not marked superseded | frontend-next/lib/api/client.ts:22 `let _accessToken` (memory) | Add status note |
| DOC-155 | Medium | `docs/architecture/ADR.md:163-178` | Structure | ADR template is embedded between ADR-014 and ADR-015; no index; ADRs after September 2026 live elsewhere (docs/decisions/, project-brain/DECISIONS.md) — three decision logs without precedence | ADR.md:163; docs/decisions/*.md; project-brain/DECISIONS.md | Move template to end; add index; state which log is canonical |
| DOC-156 | Medium | `docs/architecture/ADR.md:35-41` | Architecture | ADR-003 "revisit at TypeScript migration… Adopt Prisma when backend migrates to TypeScript"; backend is TS, no ORM adopted, ADR not revisited | backend/package.json has no prisma/drizzle; ALLOWED_TABLES now in utils/crud.ts | Close the revisit: record decision to stay on raw SQL |
| DOC-157 | Medium | `docs/architecture/ADR.md:39,73,85,129-135` | Accuracy | Cites crud.js, ai.js, featureFlags.js | .ts files | Update paths |
| DOC-158 | Medium | `docs/architecture/ADR.md:61` | Accuracy | ADR-005 "single active Next.js frontend on port 3000"; dev port is 3002 | frontend-next/package.json:19 "next dev --port 3002" | Fix port |
| DOC-159 | Medium | `docs/architecture/ADR.md:75` | Architecture | ADR-006 "Future: add fallback chain" — a fallback provider is implemented | backend/lib/ai.ts:385-387 AI_FALLBACK_PROVIDER | Update consequences |
| DOC-160 | Medium | `docs/architecture/API_VERSIONING.md:56-65` | Code samples | Sample tagged javascript mixes a .ts file comment with require('./routes/v2') of non-existent modules | — | Label as illustrative; tag ts |
| DOC-161 | Medium | `docs/architecture/API_VERSIONING.md:79-107` | Maintainability | API changelog stops at v1.2.0 (August 2026); 40+ API changes since (MFA, direct orders, retirement of checkout/wallet with 410, business API keys) | openapi vs changelog | Maintain changelog or generate from OpenAPI diffs |
| DOC-162 | Medium | `docs/architecture/C4.md:150-159` | Accuracy | Login code view: `jwt.sign({ sub: user.id }, JWT_SECRET)` → `{ access_token }`; omits refresh cookie, MFA step, demo/real mode, is_demo in response | backend/routes/auth.ts:138-146,418 `{ access_token, is_demo }` | Update |
| DOC-163 | Medium | `docs/architecture/C4.md:30-237` | Accessibility | All diagrams are ASCII art in untagged fences with no text alternative | — | Add text descriptions |
| DOC-164 | Medium | `docs/architecture/C4.md:51-52` | Architecture | Context diagram lists Firebase FCM; no Firebase in backend; push uses web-push/VAPID | no firebase/fcm in backend/*.ts; backend/routes/push.ts | Replace with Web Push |
| DOC-165 | Medium | `docs/architecture/CURRENCY_AND_COMMISSION.md:7` | Maintainability | Canonical money page last updated 2026-08-23 though the model changed 2026-10-16 | — | Re-date after rewrite |
| DOC-166 | Medium | `docs/architecture/DATA_FLOW.md:138-167` | Accuracy | Feed flow (CTE 50/30/20 mix, GET /api/posts?feed=true, offset pagination) — feed has its own module and keyset pagination per scorecard | openapi has /api/feed/*; PRODUCTION_READINESS_SCORECARD.md:33 "Keyset pagination on hot paths" | Needs verification against backend/routes/feed.ts; rewrite |
| DOC-167 | Medium | `docs/architecture/DATA_FLOW.md:216-222` | Accuracy | Upload flow: R2 if configured else local disk; production uses Supabase storage (third branch undocumented) | live /health storage="supabase" | Document Supabase branch and selection order |
| DOC-168 | Medium | `docs/architecture/ERD.md:143` | Accuracy | "No soft deletes — records are hard-deleted"; account deletion anonymizes | backend/routes/auth.ts:1060-1086 anonymizeAccount | Correct |
| DOC-169 | Medium | `docs/architecture/ERD.md:37,56-58,106,110` | Accuracy | Commission (3%) per order and wallet credit/debit shown as live money relationships; platform collection retired 2026-10-16 | platform-model-decisions.md §1; wallet.ts walletRetired | Annotate as legacy/retired |
| DOC-170 | Medium | `docs/architecture/ERD.md:85-115` | Accuracy | Mewacho tables shown as part of the active model; feature removed (tables remain in migrate26.js) | backend/db/migrate26.js | Mark as legacy schema |
| DOC-171 | Medium | `docs/architecture/MOBILE_STRATEGY.md:183-189` | Accuracy | Mobile bottom-bar tab list (More, Explore, Messages, Friends, Home) predates navigation v2 (new phone bottom bar behind navigation_v2 flag) | openapi /api/flags/navigation-v2; log-report "tabs-a-shorter-sidebar-and-a-new-phone-bott…" | Needs verification against AppLayout.tsx; update |
| DOC-172 | Medium | `docs/architecture/PLATFORM_ENGINEERING.md:198,220` | Accuracy | "Sentry traces" / "Error tracking (Sentry) ✅ Already done" — on main the frontend Sentry SDK is not installed (TD-011 open), so frontend errors are not tracked | frontend-next/package.json on main has no @sentry/nextjs; TECHNICAL_DEBT.md TD-011 "Not started" | Qualify: backend only |
| DOC-173 | Medium | `docs/architecture/PLATFORM_ENGINEERING.md:199` | Consistency | Alerts "Uptime Kuma + Telegram"; Uptime Kuma belonged to the never-built Oracle plan; MONITORING.md:4 says cron-job.org + UptimeRobot | docs/operations/MONITORING.md:4; ADR.md:214 | Align |
| DOC-174 | Medium | `docs/architecture/PLATFORM_ENGINEERING.md:249` | Accuracy | "Multiple Hetzner VM regions (Johannesburg …)": Hetzner has no Johannesburg region (Needs verification: provider region list) | — | Correct or remove |
| DOC-175 | Medium | `docs/architecture/PLATFORM_ENGINEERING.md:263,266` | Consistency | Nodbusiness stack table: "PostgreSQL (Neon)", "Cloudflare R2"; live stack is Supabase Postgres + Supabase storage | docs/README.md:6; live /health storage="supabase" | Fix |
| DOC-176 | Medium | `docs/architecture/SEQUENCE_DIAGRAMS.md:1-155` | Completeness | Missing flows that exist in code: direct order payment, business subscription checkout, demo mode, Google OAuth popup, MFA login, login-code (passwordless), Socket.IO chat | openapi: /api/direct-orders/*, /api/subscriptions/checkout, /api/auth/login-code, /api/auth/demo | Add |
| DOC-177 | Medium | `docs/architecture/SEQUENCE_DIAGRAMS.md:37-38` | Accuracy | Silent-refresh flow starts by reading a localStorage token; access token is memory-only | frontend-next/lib/api/client.ts:22 | Redraw: refresh cookie → POST /api/auth/refresh on load |
| DOC-178 | Medium | `docs/architecture/SEQUENCE_DIAGRAMS.md:62` | Accuracy | `POST /checkout/session` path incomplete | real: POST /api/orders/checkout/session (retired) | Fix |
| DOC-179 | Medium | `docs/architecture/SEQUENCE_DIAGRAMS.md:9-150` | Accessibility | ASCII diagrams in untagged code fences with no text description; unreadable to screen readers | all diagrams | Add a numbered text description per diagram (or Mermaid + description) |
| DOC-180 | Medium | `docs/architecture/THREAT_MODEL.md:1-169` | Completeness | No threats for features added since August: direct-order payment reports, business API keys/webhooks, demo mode isolation, MFA recovery codes, private files signed links, CSRF guard on cookie auth | openapi /api/business-api-keys, /api/business-webhooks, /api/direct-orders, /api/private-files | Add rows |
| DOC-181 | Medium | `docs/architecture/THREAT_MODEL.md:126` | Accuracy | "npm audit runs in CI … auto \|\| true non-blocking"; ci.yml describes a hard gate at --audit-level=high | .github/workflows/ci.yml:186-189,444-450 | Needs verification of the gate step; align text |
| DOC-182 | Medium | `docs/architecture/THREAT_MODEL.md:139-141` | Security | "TLS verification disabled on Neon and Upstash connections (db/pool.ts, lib/redis.ts)". DB now verifies (rejectUnauthorized: true); Redis still skips verification unless REDIS_TLS_REJECT_UNAUTHORIZED=true. Doc names Neon (not used) | backend/db/pool.ts:87; backend/lib/redis.ts:114 | Split: DB fixed; Redis open (default off) — recommend default on |
| DOC-183 | Medium | `docs/architecture/THREAT_MODEL.md:144-145` | Accuracy | Cites backend/db/dev-credentials.json as tracked in git; file no longer exists | path missing on main | Update status |
| DOC-184 | Medium | `docs/architecture/THREAT_MODEL.md:5-6` | Maintainability | "Statuses verified against code on 2026-08-23" yet "Last updated 2026-11-13"; several statuses stale (above) | — | Re-verify all rows; one date |
| DOC-185 | Medium | `docs/architecture/THREAT_MODEL.md:76,89-92` | Security | Wallet debit/top-up "admin-only"/commission controls listed as active mitigations; these routes are retired (410) and commission collection stopped | backend/routes/wallet.ts:117,144,157 | Mark N/A (retired) and add direct-order fraud threats (fake payment reports) |
| DOC-186 | Medium | `docs/backend/API.md:1036` | Accuracy | The upload response example shows a Cloudflare R2 URL (`pub-xxx.r2.dev`); production storage is Supabase | live /health `"storage":"supabase"`; ADR-009 still says R2 | Use a provider-neutral example URL and say the host depends on the storage provider |
| DOC-187 | Medium | `docs/backend/API.md:1060-1067` | Accuracy | The /health example shows `ai: openai`, `email: resend`, `storage: r2` and omits the `503 {status:"degraded"}` answer when the database is down | backend/index.ts:323-345; live /health reports gemini/smtp/supabase | Show the real field values as examples of each possible value, and document the 503 case |
| DOC-188 | Medium | `docs/backend/API.md:8, 1076-1078` | Accuracy | The error format is given as `{ "error" }`, but the shared helper always adds a machine-readable `code`, and many sections of the same file rely on it (e.g. ROOMS_UNAVAILABLE) | backend/lib/apiError.ts:43 `{ error: message, code }` | Document `{ error, code, message? , field? }` once, and list the stable codes |
| DOC-189 | Medium | `docs/backend/API_REFERENCE.md:21-76` | Structure | 56 table-of-contents links are broken: they point to `#admin`, `#ai` …, but the headings are `## admin — admin`, whose GitHub anchor is `#admin--admin`. The generated reference cannot be navigated from its index | autocheck broken_anchor (56 in this file); API_REFERENCE.md:79 | Fix the generator (generate-api-docs.js) to emit matching anchors, or use plain `## admin` headings |
| DOC-190 | Medium | `docs/backend/DATABASE.md:117` | Accuracy | "UUID primary keys" is stated as a universal rule, but several tables use BIGSERIAL | migrate36/70/72 `BIGSERIAL PRIMARY KEY` | Say UUID is the default, and list the exceptions and why |
| DOC-191 | Medium | `docs/backend/DATABASE.md:123` | Accuracy | "No soft deletes" is wrong: users are soft-deleted and anonymized (`deleted_at`) | backend/db/migrate54.js adds deleted_at; backend/routes/auth.ts:1081 `deleted_at IS NULL` | Document the users soft-delete and anonymization rule |
| DOC-192 | Medium | `docs/backend/DATABASE.md:27-71` | Completeness | The migration table skips migrate27-43, 48-54, 65-88 and 92 (about 50 migrations), and lists migrate26 (Mewacho tables) without saying it is retired | Table rows vs `backend/db/` | Generate the table from the migration files' header comments, or state that it lists selected migrations only |
| DOC-193 | Medium | `docs/backend/DATABASE.md:5` | Accuracy | Says the migration count is 90 (migrate.js to migrate91.js); the repo has 93 migration files, up to migrate92.js | `ls backend/db/migrate*.js` = 93; migrate92.js exists | Update the count, or remove it and point to `npm run migrate:status` |
| DOC-194 | Medium | `docs/backend/DATABASE.md:81, 94-98` | Accuracy | Step 1 says to create `backend/db/migrate9.js` and the sample logs "Migration 9"; that number is taken, and following the step literally overwrites an existing migration | backend/db/migrate9.js exists | Say "the next free number (currently migrate93.js)", and use N in the sample |
| DOC-195 | Medium | `docs/backend/PAYMENT_INTEGRATION.md:5` | Maintainability | "Last updated: August 2026" although the 2026-10-16 banner was added later; the date format also differs from the ISO dates used elsewhere | Line 7 banner dated 2026-10-16 | Use an ISO last-reviewed date and update it when content changes |
| DOC-196 | Medium | `docs/backend/PAYMENT_INTEGRATION.md:69` | Accuracy | Key file `backend/routes/orders.js`; the file is orders.ts | backend/routes/orders.ts | Fix the path |
| DOC-197 | Medium | `docs/backend/SECURITY.md:155-159` | Accuracy | The auth limiter is said to apply to login and register only; ten auth routes have their own limits (login-code 10, verify-otp 10, resend-otp 5, forgot-password 5, reset 10, change 10, demo 10, google 20) | backend/index.ts:262-271 | Replace the snippet with a table generated from index.ts |
| DOC-198 | Medium | `docs/backend/SECURITY.md:236-237` | Accuracy | Says `backend/db/dev-credentials.json` is tracked; it is not in Git | `git ls-files \| grep dev-credentials` returns nothing | Remove the warning, or say when it was untracked |
| DOC-199 | Medium | `docs/backend/SECURITY.md:5` | Maintainability | "Verified against code on 2026-08-23" while later sections were edited without re-verification, so the claim is no longer true | This file's own stale items above | Replace with the date of a real re-verification, and re-verify |
| DOC-200 | Medium | `docs/backend/SECURITY.md:86` | Accuracy | "routes (44 modules)"; index.ts mounts 57 route modules (52 API modules in the OpenAPI catalog) | `grep -c "require('./routes" backend/index.ts` = 57 | Drop the count or generate it |
| DOC-201 | Medium | `docs/backend/SECURITY.md:95` | Accuracy | "pages live on Cloudflare Pages"; the web app is hosted on Vercel (also wrong in ADR.md, C4.md, NETWORKING.md, SCALING_PLAN.md, LAUNCH_CHECKLIST.md, MONITORING_STACK.md, DATA_GOVERNANCE.md, RUNBOOKS.md) | vercel.json / Vercel project; DEPLOYMENT_GUIDE.md | Replace "Cloudflare Pages" with Vercel across the listed files |
| DOC-202 | Medium | `docs/backend/SUBSCRIPTIONS.md:111-122` | Clarity | `POST /api/subscriptions/create` says an omitted currency is treated as ETB and creates a Stripe session, while lines 27 and 139-146 say ETB is paid through Chapa via `/checkout`; a reader cannot tell which endpoint handles ETB | SUBSCRIPTIONS.md:27 vs 118 | State that /create is the USD (Stripe) path and /checkout the ETB (Chapa) path, and document what /create does with ETB today |
| DOC-203 | Medium | `docs/backend/SUBSCRIPTIONS.md:187` | Security | Publishes the production backend host (`<backend>.onrender.com`) as an env example value; the same host appears in about 15 docs | SUBSCRIPTIONS.md:187 | Use `https://<your-backend-host>` in examples; keep real hosts in one ops-only place |
| DOC-204 | Medium | `docs/brand/BRAND_BOOK.md:131-142, 203 vs BRAND_GUIDELINES.md:95-99, 160 vs frontend-next/app/globals.css:189-190` | Consistency | The three typography sources disagree. BRAND_BOOK gives Display as Inter with Fira Code mono; BRAND_GUIDELINES gives Plus Jakarta Sans with JetBrains Mono; the code uses Georgia for --font-display and Inter for body. Small radius is 2px in one and 4px in the other. Both were "reviewed 2026-11-09", yet the colour section was reconciled and typography was not | frontend-next/app/globals.css:189-190; app/layout.tsx:3 | Create TYPOGRAPHY in the same way as COLOR_SYSTEM.md, generated from the globals.css tokens |
| DOC-205 | Medium | `docs/brand/BRAND_GUIDELINES.md:133, 175, 213, 271, 301-309; BRAND_BOOK.md:69` | Accuracy | The guidelines list assets that don't exist. The custom icons NodbusinessMark, AmberPulse, WalletCoin and ShowroomGrid aren't in the codebase. The asset library paths /brand/logos, /brand/fonts and /brand/templates don't exist (public/brand has only 8 files), and BRAND_BOOK's primary file nodbusiness-logo.svg is now nodbusiness-logo-v3.svg. shadow-glow uses amber, and Instagram templates use a "brand gradient", contradicting "no gradients; gold is no longer a brand colour". "Join 5,000+ Ethiopian businesses" is an unsubstantiated marketing claim | ls frontend-next/public/brand; grep for the icon names (0 hits) | Remove or build the assets; mark example copy as an example |
| DOC-206 | Medium | `docs/brand/VOICE_AND_TONE.md:184; PR_STRATEGY.md:98, 110-114, 203` | Compliance | The style guides tell writers to use "Nodbusiness Technologies PLC (full legal name in formal contexts)" and direct press to nodbusiness.app. The registered legal name is "Nodbusiness", with registration pending, and the project does not own nodbusiness.app. Press releases or legal text written to this guide would misstate the company's legal identity and send readers to a domain the project doesn't control | frontend-next/lib/legalIdentity.ts:5-12 | Reference legalIdentity.ts as the single source for name, address and contact |
| DOC-207 | Medium | `docs/compliance/AML_KYC_POLICY.md:248; DATA_GOVERNANCE.md:190, 281` | Consistency | Contact addresses `compliance@nodbusiness.com` and `privacy@nodbusiness.com` differ from the in-app legal contact (a Gmail inbox in lib/legalIdentity.ts) and from the `.app` domain used elsewhere. Needs verification: whether the nodbusiness.com mailboxes exist | frontend-next/lib/legalIdentity.ts:14 CONTACT_EMAIL | Use the single contact source in lib/legalIdentity.ts across all docs |
| DOC-208 | Medium | `docs/compliance/DATA_GOVERNANCE.md:129-137, 240, 242` | Accuracy | The payment flow is Stripe intent plus webhook updating the order (retired for orders); Cloudflare Pages is listed as a processor (it is Vercel); Stripe is said to receive "identity for KYC" (no Stripe Identity) | platformCollectionRetired; Vercel hosting | Update the flow and processor table |
| DOC-209 | Medium | `docs/compliance/DATA_GOVERNANCE.md:178` | Accuracy | "Ethiopia: pending data protection legislation". Ethiopia enacted a personal data protection proclamation in 2024, as the repo's own ETHIOPIA_DATA_PROTECTION.md:34 states | ETHIOPIA_DATA_PROTECTION.md:34 | Reference the enacted proclamation (number to be confirmed by counsel) |
| DOC-210 | Medium | `docs/compliance/DATA_GOVERNANCE.md:96, 114` | Accuracy | "Session token created in Redis (TTL 24h)". Sessions are a 15-minute JWT plus a 7-day refresh cookie; Redis holds revocation entries only | SECURITY.md:52-57; backend/routes/auth.ts:135-146 | Correct the session description |
| DOC-211 | Medium | `docs/compliance/ETHIOPIA_DATA_PROTECTION.md:60, 73, 134` | Accuracy | Sub-processors (Neon, Cloudflare) and wallet and Flutterwave payment processing are listed as current | platform-model-decisions.md §1 | Update after the sub-processor list is rebuilt |
| DOC-212 | Medium | `docs/compliance/ETHIOPIA_DATA_PROTECTION.md:95` | Accuracy | The DSR portal `https://nodbusiness.app/privacy/requests` does not exist; the app has `/privacy` (security settings), and data rights are `GET /api/auth/me/export` and `DELETE /api/auth/me` | frontend-next/app/(app)/privacy/page.tsx only | Point to the real export and deletion flow |
| DOC-213 | Medium | `docs/compliance/GDPR_AUDIT.md:47, 65, 72, 98, 190, 194-195` | Accuracy | Liveness biometrics, AML screening, wallet field-level encryption, PagerDuty and "daily pg_dump to R2, weekly test" are listed as implemented security measures; none matches the code (no liveness, no screening, no PagerDuty; R2 not configured; no weekly restore test job) | BACKUPS.md; verification.ts; ENVIRONMENT_VARIABLES.md:99 | List the implemented measures only |
| DOC-214 | Medium | `docs/compliance/LEGAL_COMPLIANCE_CHECKLIST.md:14-24, 109` | Accuracy | Cites the Computer Crime Proclamation 958/2016, while ETHIOPIA_DATA_PROTECTION.md:36 cites Cybercrime Proclamation 1247/2021 for the same area; "Escrow or trust account for held funds" and wallet licence items no longer apply under the non-custodial model | ETHIOPIA_DATA_PROTECTION.md:36; platform-model-decisions.md §1 | Have counsel reconcile the citations; remove the escrow and wallet items |
| DOC-215 | Medium | `docs/compliance/LEGAL_COMPLIANCE_CHECKLIST.md:44, 47, 57` | Accuracy | "Build data export endpoint": the export exists (GET /api/auth/me/export). The cookie-consent banner and age gate are listed as required and not built; no consent banner or age check is present in frontend-next (Needs verification: PRIVACY_POLICY.md:201 says maps load only with "preferences consent", but no consent component was found) | backend/routes/auth.ts export route; grep "consent" in frontend-next/components, lib and app finds nothing | Update the status, and record the consent and age-gate decision |
| DOC-216 | Medium | `docs/compliance/REGULATORY_MAP.md:65, 84` | Accuracy | Needs verification: the UK VAT threshold is given as £85,000 (it was raised to £90,000 in April 2024), and "Stripe is not UAE-licensed" (Stripe has offered accounts in the UAE since 2023). The file has no date or version, so readers cannot judge how current it is | Public sources; the file has no date line | Have counsel re-check the thresholds; add a "Last reviewed" date |
| DOC-217 | Medium | `docs/compliance/SOC2_ROADMAP.md:34` | Accuracy | The audit scope includes "Wallet", which the 2026-10-16 platform model retired (top-up, debit and refund return 410) | backend/middleware/platformCollectionRetired.ts:14; wallet.ts:23 | Remove Wallet from scope |
| DOC-218 | Medium | `docs/decisions/*.md (7 of 8 files)` | Maintainability | Decision files have no status, owner or date header, so readers cannot tell whether a decision is current or superseded (e.g. subscription-tiers-decisions vs the 2026-10-17 pricing decisions) | Header scan: only showroom-external-api-implementation has a date ("2025") | Add Status / Date / Supersedes lines, like the ADR template |
| DOC-219 | Medium | `docs/decisions/README.md:70` | Accuracy | Says the "Rate limiter falls back to in-memory counters when Redis is unavailable". The code always uses in-memory stores and never Redis, because of the Upstash command budget. A reader who assumes limits are shared across instances will mis-size any scale-out | backend/index.ts:250-256 | Say "rate limits are per-instance, in-memory (single-instance deployment)" |
| DOC-220 | Medium | `docs/decisions/gap-fixes-decisions.md:359-385, 448-449, 477` | Consistency | Decision W.1 adds `POST /api/wallet/debit` and `/refund`, and the preservation list requires `/topup` and `/withdraw` to stay unchanged. The 2026-10-16 platform-model decision retired these (they return 410), but this record is not marked superseded. The record also cites pre-TypeScript files (profiles.js, products.js, reviews.js, returns.js) and a Vite frontend on port 5173 | backend/routes/wallet.ts:23; platform-model-decisions.md §1 | Add "Superseded in part by platform-model-decisions.md §1" and a historical status line |
| DOC-221 | Medium | `docs/decisions/product-reviews-decisions.md:105, 121` | Accuracy | Names `GET /api/reviews/my-review/:productId` (does not exist) and `PATCH /api/reviews/:id` (the method differs in code) | endpoint_mismatch.json | Match the routes in backend/routes/reviews.ts |
| DOC-222 | Medium | `docs/decisions/showroom-external-api-decisions.md:155-175, 553` | Security | Decision 2.3 limits SSRF checks to "the listed ranges" and says they "cover all standard SSRF attack vectors". The code blocks more ranges (0/8, CGNAT, fc00::/7, fe80::/10, mapped IPv6), but its CGNAT check is broken: isBlockedIp('100.64.0.1') and ('100.100.100.200') return false, although line 86 is commented "CGNAT 100.64/10". Neither the doc nor the code says how DNS rebinding between validation and fetch is handled (Needs verification). The PBT files are named `*.pbt.test.js` | Ran isBlockedIp with tsx: 100.64.0.1→false, 169.254.169.254→true; backend/services/ssrfValidator.ts:86 | Update the decision to the real blocklist; fix the CGNAT bit test (`(num>>>22) === (100<<2\|1)`) and add a test; document the rebinding defence |
| DOC-223 | Medium | `docs/decisions/showroom-external-api-implementation.md:4-5, 87, 148-150, 1152-1202` | Accuracy | Section "Known Gap: Database Migration" says the three tables "are not yet in the database", and the file map marks migrate10.js, the migrate-all registration and the .env.example key as "⚠️ Needs to be created". All three were done: migrate10.js creates external_data_sources, and backend/.env.example has EXTERNAL_API_ENCRYPTION_KEY. The header says "Last updated: 2025", while the repo started in 2026. A reader would redo finished work | backend/db/migrate10.js; backend/.env.example (EXTERNAL_API_ENCRYPTION_KEY present) | Close the Known Gap section and fix the date and the .js→.ts paths |
| DOC-224 | Medium | `docs/decisions/showroom-external-api-implementation.md:550-556` | Security | The proxy-route sample takes the rate-limit key from the first `X-Forwarded-For` value ("Respects X-Forwarded-For"), which anyone can spoof to bypass the 1-request-per-minute limit. The code was fixed and now uses `req.ip` with `trust proxy` set to 1, with a comment explaining why, but the reference still shows the vulnerable pattern for others to copy | backend/routes/proxy.ts:27-30; backend/index.ts:66 | Replace the snippet with the req.ip version and its rationale |
| DOC-225 | Medium | `docs/finance/TAX_STRUCTURE.md:37-48, 188 vs people/EQUITY_PLAN.md:30-32` | Consistency | Tax structure says the Phase-1 entity is unincorporated ("[Country of Incorporation]") and that the ESOP should be set up through a Delaware Inc. EQUITY_PLAN says the plan is administered by "Nodbusiness Technologies PLC (Ethiopia)". These are two incompatible statements of which entity issues equity | frontend-next/lib/legalIdentity.ts:12 (registration pending) | Record the entity decision in DECISIONS.md; align both docs |
| DOC-226 | Medium | `docs/finance/TAX_STRUCTURE.md:94, 96, 112-113, 168-169, 184, 204-205, 236` | Compliance | Several tax facts are out of date (each Needs verification against current law). The UK VAT threshold has been £90,000 since April 2024, and overseas sellers of digital services to UK consumers have no threshold at all. EU "VAT MOSS" was replaced by OSS in July 2021. The UK SME R&D scheme was merged in April 2024, so "33%" no longer applies. The Irish R&D credit is now 30% and the Knowledge Development Box rate is 10%. NSO exercise in the US is taxed as ordinary income, not "capital gains rate". It also recommends opening an account with "SVB" | HMRC VAT notice; EU OSS (2021); Irish Finance Act 2023 | Date-stamp every rate and link the source; have an adviser review yearly |
| DOC-227 | Medium | `docs/frontend/COMPONENTS.md:121` | Consistency | The rule says hook files use `use-` kebab case, but most hooks are camelCase (useCollapse.ts, useDragResize.ts, useStudioLayout.ts, useViewerLocation.ts) | `ls frontend-next/hooks` | Pick one convention and record it; rename or relax the rule |
| DOC-228 | Medium | `docs/frontend/COMPONENTS.md:44-61` | Accuracy | The tree lists `components/tasks/`, which does not exist, and omits 20+ existing folders (ai, auth, brand, business, devops, friends, i18n, landing, marketplace, orders, products, pwa, rooms, seo, subscription, suggestions…) | `ls frontend-next/components` | Regenerate the tree, or describe the grouping rule instead of listing folders |
| DOC-229 | Medium | `docs/frontend/COMPONENTS.md:95-99` | Code samples | The Server Component sample passes the unawaited fetch Response (no `.json()`, no error check) and reads `params.id` synchronously, which Next 16 makes a Promise; copied as is, it does not work | COMPONENTS.md:96-98; Next 16 async params | Use `const { id } = await params; const res = await fetch(...); if (!res.ok) notFound(); const product = await res.json()` |
| DOC-230 | Medium | `docs/frontend/STATE_MANAGEMENT.md:4` | Maintainability | "Last updated: August 2026"; the content predates the Zustand store and the TD-001 in-memory token change | store/; client.ts:22 | Re-verify and add an ISO last-reviewed date |
| DOC-231 | Medium | `docs/growth/GROWTH_STRATEGY.md:77 vs 202, 116 vs 202, 86, 179` | Consistency | The growth targets contradict themselves: Phase 1 is "10,000 MAU" in the narrative but 50,000 in the metrics table, and Phase 2 is 100,000 vs 500,000. The seller tactic "first 3 months free — no commission" is meaningless at 0% commission. The referral source is cited as routes/referral.js; it is now referral.ts (the 50/20 point values are correct) | backend/routes/referral.ts:10-11; backend/routes/commission.ts:26 | Use one target table; drop the commission tactic; fix the path |
| DOC-232 | Medium | `docs/infrastructure/*.md (16 of 19 files)` | Maintainability | 16 of the 19 infrastructure docs were last updated in August or September 2026, before the platform-model change and the Supabase storage move; the folder mixes current-state docs and Oracle/Hetzner proposals without labelling which is which | inventory.tsv dates; stack counts per file (CAPACITY_PLANNING, SCALING_PLAN, SCALABILITY_PLAN_GROWTH and TIMELINE mix Render with Oracle/Hetzner) | Add a status line to each doc: Current / Proposal / Historical |
| DOC-233 | Medium | `docs/infrastructure/CAPACITY_PLANNING.md:352-362` | Code samples | The load-testing schedule runs scripts/load-test-feed.js, load-test-checkout.js and load-test-messages.js with k6. None of these exists; the only load test is note/2026-11-05-international-audit/scripts/load-test.mjs | find . -name 'load-test*' | Point to the real script, or add the k6 scripts |
| DOC-234 | Medium | `docs/infrastructure/CAPACITY_PLANNING.md:5, 93-101, 109, 221, 325` | Accuracy | The capacity model assumes Cloudflare R2 storage (production reports storage: supabase, with a 1 GB free tier rather than 10 GB) and Redis-backed rate-limit commands (rate limiting is in-memory). It also budgets "Commission collection" jobs and revenue at "3% commission + ETB 299 subs", both retired by the 0% model and the $1/$5/$10 tiers. The capacity and cost conclusions do not follow | live /health; backend/index.ts:250-256; backend/routes/commission.ts:26; subscriptionPlans.ts | Rebase the model on the current stack and revenue model |
| DOC-235 | Medium | `docs/infrastructure/CI_CD_PIPELINE.md:51-52` | Security | Publishes the production backend and frontend hosts as secret example values | Lines 51-52 | Use placeholders |
| DOC-236 | Medium | `docs/infrastructure/CLOUD_PROVIDERS.md:75, 77, 83, 117, 136, 195, 210, 263` | Accuracy | The provider register gives PostgreSQL 15 (DATABASE_STRATEGY says 16; docker-compose uses 16), "38 migrations" (there are 91), CI migrations on the pooler port (DATABASE_STRATEGY says DDL needs direct 5432), "Rate limiting (Redis-backed in production)" (always in-memory), Resend onboarding@resend.dev (live: smtp), Gemini gemini-1.5-flash (shut down; default gemini-flash-latest) and "GitHub Actions free (public repo)" (the repo is private) | docker-compose.yml:13; backend/index.ts:250-256; backend/lib/ai.ts:21-24; gh api private:true | Correct the register and link a single source for each fact |
| DOC-237 | Medium | `docs/infrastructure/COST_BREAKDOWN.md:20, 102` | Accuracy | Prices GitHub Actions as "$0 — Public repository = unlimited", but the repository is private, so the 2,000 free minutes per month apply and every CI, docs-sync and scheduled-jobs run counts against them. The "$0" total ignores that limit | gh api repos/…/empire-x → private: true; .github/workflows (7 workflows incl. scheduled-jobs, supabase-keepalive) | Model the CI minutes per month; drop "public repository" |
| DOC-238 | Medium | `docs/infrastructure/CURRENT_STATE.md:14-15, 44, 103-104, 137-139` | Security | The page publishes the production Render service ID, the backend hostname, the Upstash Redis endpoint and port, and part of the Google OAuth client ID. None of these is a secret, but together they map the attack surface: the Redis endpoint plus a leaked password would give direct data access, and the service ID targets Render API calls. Redacted in this report | Lines cited | Move the identifiers to the private ops vault; keep only role names in the docs |
| DOC-239 | Medium | `docs/infrastructure/CURRENT_STATE.md:219 vs 145-151` | Security | Line 219 says "admin@nodbusiness.app default password must be changed before real users", which implies a known default admin password exists. Lines 145-151 say credentials are never recorded and bootstrap requires unique passwords. The address is also on a domain the project does not own (Needs verification of the production admin account) | frontend-next/lib/legalIdentity.ts:5-6 | Remove the line, or replace it with "rotate the admin credential via the provider procedure" |
| DOC-240 | Medium | `docs/infrastructure/DATABASE_STRATEGY.md:37, 72-88` | Accuracy | The page says "28+ migrations applied" and its migration history stops at migrate28.js, listing subscription tiers and webhooks as "Future". There are 91 migration files, and subscription tiers have shipped | ls backend/db/migrate*.js (91); backend/lib/subscriptionPlans.ts | Generate the migration table from backend/db, or link to it instead of copying it |
| DOC-241 | Medium | `docs/infrastructure/DEPLOYMENT_GUIDE.md:212-215` | Accuracy | The guide configures Render as a native Node runtime (`npm ci && npm run build`, `node dist/index.js`), but the production service is defined in render.yaml as a Docker service. The commands themselves are valid (build = tsc, and the Dockerfile CMD is the same), but a reader would create a different kind of service from the one that runs today | render.yaml:20 `runtime: docker`; backend/package.json `build: tsc`; backend/Dockerfile:60 CMD node dist/index.js | Say the service is created from render.yaml (Blueprint), and drop the manual runtime table |
| DOC-242 | Medium | `docs/infrastructure/DISASTER_RECOVERY.md:241, 266` | Accuracy | The full-stack rebuild says migrations "create all 38 tables" (there are 91 migration files) and ends with "Log in as admin@nodbusiness.app". That address is on a domain the project does not own, so the step can't serve as the verification it claims to be | ls backend/db; frontend-next/lib/legalIdentity.ts:5-6 | Verify with /health plus a role-checked admin login; drop the table count |
| DOC-243 | Medium | `docs/infrastructure/DISASTER_RECOVERY.md:5, 145-164` | Accuracy | The DR plan treats Resend as the email provider (Scenario 5 says to remove RESEND_API_KEY to fall back to SMTP). The live /health reports email: smtp, so the scenario describes the fallback as if it were the primary. Its "RPO < 24h" also depends on R2 backups being configured, which isn't verified (Needs verification) | live /health; backend/scripts/backup-database.js:6,122-124 (local fallback when R2 unset) | State which provider production uses and how backup upload is confirmed |
| DOC-244 | Medium | `docs/infrastructure/DISASTER_RECOVERY.md:90 vs DATABASE_STRATEGY.md:43` | Accuracy | DR says supabase-keepalive.yml runs "every 6 hours". The workflow cron is '0 8 */5 * *' (every 5 days), which DATABASE_STRATEGY states correctly. A responder would underestimate the risk of a pause | .github/workflows/supabase-keepalive.yml:16 | Correct to every 5 days, or derive it from the workflow |
| DOC-245 | Medium | `docs/infrastructure/MIGRATION_GUIDE.md:127, 160, 248-249` | Accuracy | Production migration and restore steps say to update env vars in Coolify and trigger a Coolify redeploy; production runs on Render | DEPLOYMENT.md:106-117 | Replace with the Render steps |
| DOC-246 | Medium | `docs/infrastructure/SCALING_PLAN.md:193-201; SCALABILITY_PLAN_GROWTH.md:97-108, 186` | Code samples | Both plans tell readers to add the Socket.IO Redis adapter ("already has the commented pattern"). It is already live code in socket.ts:232-247 using the redis-adapter package. SCALABILITY also says the Meilisearch sync is "already wired in lib/queue.ts"; Meilisearch is not a dependency | backend/socket.ts:232-247; backend/package.json:84 (no meilisearch) | Mark the adapter as done; remove the Meilisearch claim |
| DOC-247 | Medium | `docs/infrastructure/SCALING_PLAN.md:60, 70-72, 142-208, 267; SCALABILITY_PLAN_GROWTH.md:17-48, 90, 111-142, 216-217, 243-244` | Accuracy | Both scaling plans admit they were written for Oracle Cloud + Coolify, yet still use Oracle VM triggers ("Oracle VM CPU > 60%"), an Oracle Johannesburg primary, Cloudflare Pages ("Set in CF Pages") and Coolify restarts as current. The two plans duplicate each other with different numbers (Upstash 500K per day in CLOUD_PROVIDERS vs per month here) | Render + Vercel per render.yaml and ADR-016 | Merge into one scaling plan written for the Render/Vercel stack |
| DOC-248 | Medium | `docs/infrastructure/SECURITY_HARDENING.md:319, 350, 356-362` | Security | The ZAP sample uses the deprecated owasp/zap2docker-stable image (now ghcr.io/zaproxy/zaproxy). The breach steps say to "notify INSA within 72 hours (GDPR/local requirement)"; Ethiopia's Proclamation 1321/2024 notification goes to the data-protection authority (Needs verification). The security.txt contact is on nodbusiness.app, a domain the project does not own, so vulnerability reports would be lost | frontend-next/lib/legalIdentity.ts:5-6 | Fix the image and regulator; publish security.txt on an owned domain |
| DOC-249 | Medium | `docs/infrastructure/SECURITY_HARDENING.md:68, 78-86, 121-125, 250, 293` | Accuracy | The "Not yet implemented" list includes items that are built: TOTP 2FA (lib/mfa.ts), the HttpOnly refresh cookie, audit logging and Sentry. The SSRF validator path is wrong (services/ssrfValidator.ts, not middleware/ssrfValidator.js). The password rule "uppercase + number" contradicts the NIST policy in code (8–128 characters plus a blocklist, no composition rules). Helmet 8 sends X-XSS-Protection: 0, not "1; mode=block". The claim that sharp strips EXIF is unverified (Needs verification) | backend/lib/mfa.ts; backend/lib/passwordPolicy.ts:4-12; backend/services/ssrfValidator.ts; backend/package.json helmet 8.3.0 | Regenerate the control table from code, with links |
| DOC-250 | Medium | `docs/infrastructure/SLO.md:30` | Accuracy | The durability SLO is measured on a "Neon PITR window"; the database is Supabase | DATABASE.md:162; BACKUPS.md:4 | Use Supabase backups/PITR (and note that the free tier has no PITR) |
| DOC-251 | Medium | `docs/infrastructure/SLO.md:5-6` | Maintainability | Targets defined on 2026-08-23; "measurement wiring is Phase-2 work" with no date or owner; last updated in August | SLO.md:5-6 | Add an owner and date, or mark it as a draft |
| DOC-252 | Medium | `docs/infrastructure/TIMELINE.md:42-43, 47-48, 70-78, 100, 127, 157` | Accuracy | The "Month 0" end state lists R2, Stripe live and Chapa live, a custom domain and Telegram alerts as ✅ done; the dated status on 2026-12-04 shows Supabase storage, no custom domain and no live keys verified. It also plans PostHog analytics (not in package.json) and a status page on status.nodbusiness.app (an unowned domain) | live /health; CLOUD_PROVIDERS.md:239-247 | Split the plan from the status; mark achieved items with dates |
| DOC-253 | Medium | `docs/investor/EQUITY_AND_CAP_TABLE.md:140-155, 159-176, 269-283 vs VALUATION_MODEL.md:210-229` | Accuracy | The worked cap-table examples are internally wrong. Pre-seed is "$100K at $1M pre" (9.1% post) but issues 1,000,000 new shares (10.1%), with an unexplained 111,100 F&F tranche. The seed round "sells 20%" but the table gives seed investors 22.1%. The 2× participating example takes the investor's $200K from the remaining $1M and still gives the founder 65% of the full $1M. VALUATION_MODEL's dilution path uses a $500K pre-money for the same pre-seed round. Founders using these examples to negotiate would get the numbers wrong | Recomputed from the tables | Replace with a formula-driven cap-table sheet; keep one scenario |
| DOC-254 | Medium | `docs/investor/INVESTOR_TYPES.md:165, 352-354, 382-387, 412-415, 442` | Accuracy | The impact pitch claims "financial inclusion through integrated wallet + payments" (wallet retired) and "jobs for template developers" (no template marketplace). It tells founders to apply for USAID DIV and the Google Black Founders Fund Africa, and gives YC as "$500,000 for ~7%" (each Needs verification of current availability and terms) | backend/routes/wallet.ts:23; no template-marketplace routes | Remove the retired claims; date the programme list |
| DOC-255 | Medium | `docs/investor/VALUATION_MODEL.md:81-84, 184-195; investor/README.md:61-77` | Accuracy | The valuation comps (Flutterwave Series A $10M at $60M, Paystack seed at ~$6M, Andela, Jumia Series A $35M at ~$150M) are unsourced and undated (Needs verification). Unit economics assume a $29/month average plan; live tiers are $1–$10. Hosting is costed on "Neon, Railway, Vercel"; the stack is Supabase and Render. Seed milestones are "1,000 MAU" in the README but "10,000 registered users" here | backend/lib/subscriptionPlans.ts; render.yaml | Source the comps; recompute with live prices |
| DOC-256 | Medium | `docs/investor/communications/INVESTOR_UPDATE_TEMPLATE.md:127-177` | Accuracy | The "Real Example (Month 3 Post-Launch)" is dated October 2026, which has now passed. It reports 4,200 MAU, Disrupt Africa coverage and "Filed provisional patent… at USPTO", and is signed with the founder's real first name. Out of context it reads as a genuine historical update containing false claims (FILING_TRACKER says not filed) | docs/patent/filings/FILING_TRACKER.md | Label it clearly as fictional, use placeholder names, and avoid real-looking dates |
| DOC-257 | Medium | `docs/investor/legal/DUE_DILIGENCE_CHECKLIST.md:160-161, 183, 215, 222, 226` | Accuracy | The scripted diligence answers state unsupported facts. They cite a "patented method" template marketplace (not built; nothing filed) and "50+ developers will be invested". They tick "cookie consent" as proof of compliance, but no consent banner exists. They say all data is on external services "(Supabase, R2, Upstash)", but R2 isn't used. Investors verify these first | COOKIE_POLICY findings (no consent component); live /health storage: supabase | Rewrite the answers from verified facts only |
| DOC-258 | Medium | `docs/investor/legal/DUE_DILIGENCE_CHECKLIST.md:285-289` | Security | The data-room tips recommend Google Drive "Anyone with link can view", which contradicts tips 4–6 on the same list: an anyone-with-link share can be forwarded beyond NDA signatories, and per-person view tracking and revocation need named-user sharing. A forwarded link would expose the cap table, contracts, bank statements and IP filings | Lines cited | Use named-user access (or a data-room tool) with expiry and download controls |
| DOC-259 | Medium | `docs/investor/legal/SAFE_AGREEMENT_GUIDE.md:59-70, 159-186, 206-216, 229` | Compliance | The SAFE guide explains pre-money conversion (cap ÷ pre-money shares), but the current YC templates it tells founders to use "with no modification" have been post-money SAFEs since 2018, where ownership = investment ÷ post-money cap. Its worked example also misadds (founder = 74.3%, not 73.3%). YC SAFEs are drafted for a Delaware corporation and don't fit the Ethiopian PLC or unincorporated entity the other docs describe. Step 7 says to record investments in FILING_TRACKER.md, which is the patent tracker. A founder following this could mis-model dilution on a binding instrument (Needs verification by counsel) | YC post-money SAFE (2018); frontend-next/lib/legalIdentity.ts:12; docs/patent/filings/FILING_TRACKER.md | Rewrite the examples for the post-money SAFE; add a jurisdiction caveat; point to the cap table |
| DOC-260 | Medium | `docs/investor/legal/TERM_SHEET_GUIDE.md:99-101, 117, 214, 331-332` | Accuracy | The term-sheet guide defines 1× non-participating as the investor taking $1M "then remaining proceeds split pro-rata… (including investor)", which is the participating definition. Its 2× participating row gives the investor $2.4M; the correct figure is $2.0M + 20% of $1.0M = $2.2M, and the founder gets $0.8M, not $0.6M. It tells founders to "push for DOUBLE trigger", the investor-favoured term (SHAREHOLDER_AGREEMENT.md says the opposite). It also advises claiming another interested investor, "real or not, it helps", and then contradicts itself in the next line | Recomputed; SHAREHOLDER_AGREEMENT.md:223 | Correct the definitions and arithmetic; remove the bluffing advice |
| DOC-261 | Medium | `docs/investor/pitch/FINANCIAL_PROJECTIONS.md:34, 54, 62, 111, 120-129` | Accuracy | The projection assumes a $35/month blended ARPU from Starter/Pro/Business plans (live tiers are $1–$10). M7 has 50 paying customers at $1,450 MRR, which is $29 each and contradicts its own $35 assumption. Monetization "begins Month 7 after the 10,000 MAU milestone", but M7 shows 5,000 MAU. Infrastructure is "Railway + Neon + Vercel" (the stack is Render and Supabase). The runway uses a $1M raise while the Ask is $500K | backend/lib/subscriptionPlans.ts; render.yaml | Recompute from live prices and one raise amount |
| DOC-262 | Medium | `docs/investor/pitch/PITCH_DECK_OUTLINE.md:42, 49, 150-161, 179-182, 217, 272` | Accuracy | The pitch outline specifies a "crown icon" logo; the brand mark is a globe with briefcase nodes (BRAND_BOOK). Its tiers are $19/$49/$99 and it lists the "AI-priced template marketplace (patented method)" as a differentiator. Its suggested traction lines read "28 migrations, 252 tests" (there are 91 migrations) and "3 provisional patents filed" (none filed) | docs/brand/BRAND_BOOK.md:67; FILING_TRACKER.md; ls backend/db | Update the outline; replace claims with placeholders that must be verified before use |
| DOC-263 | Medium | `docs/legal/*.md, trust-safety/*.md, compliance/*.md` | Maintainability | 12 of the 27 legal, trust-safety and compliance docs were last updated in August 2026 and 9 have no date; legal docs carry no version history except CONTENT_POLICY's empty one | Header scan above | Add version, effective date and owner to each legal doc |
| DOC-264 | Medium | `docs/legal/CONTENT_POLICY.md vs trust-safety/CONTENT_POLICY.md` | Consistency | Two documents named CONTENT_POLICY.md give different enforcement ladders and appeal routes: the legal one uses a 7-day suspension and Gmail appeals answered in 7 business days, the T&S one a 24h–30d suspension and an appeals portal. They also cite different laws (legal: 958/2016 and 652/2009; ETHIOPIA_DATA_PROTECTION: 1247/2021). Anti-Terrorism Proclamation 652/2009 was replaced by 1176/2020 (Needs verification by counsel) | legal/CONTENT_POLICY.md:20, 99-106, 120-122; trust-safety/CONTENT_POLICY.md:216-238 | Keep one public content policy and make the internal one link to it; have counsel update the citations |
| DOC-265 | Medium | `docs/legal/PRE_LAUNCH_PROTECTION.md:508, 512-520, 574, 673` | Accuracy | The "✅ already done" checklist is partly wrong. "Proprietary license in every file" is false: 0 route or page files carry the header, though the LICENSE file and "UNLICENSED" package.json are correct. "Source maps disabled" is not set in next.config. Line 574 says "nodbusiness.app ← Already referenced in code", but the code says the project does not own it. Line 673 requires "Age restriction (13+ minimum)", which conflicts with the 18+ policy | grep finds 0 headers in backend/routes and frontend-next/app; no productionBrowserSourceMaps in frontend-next/next.config; lib/legalIdentity.ts:5-6; TRUST_SAFETY_FRAMEWORK.md:235 | Correct the checklist; change the age rule to 18+; note the domain status |
| DOC-266 | Medium | `docs/legal/PRE_LAUNCH_PROTECTION.md:78, 135-137, 157-158, 345-372, 540-547, 656` | Accuracy | Treats an "AI template pricing algorithm", a developer template marketplace with quality-adjusted revenue share, and an "integrated wallet" as existing protectable assets and trade secrets, and plans provisional patents on them. None of these exists in the code, and the wallet was retired on 2026-10-16. Patent counsel would be briefed on features that are not built | No template-pricing or revenue-share code in backend/; wallet.ts:23 | Rebase the IP plan on built features (showroom builder, external API data source, discovery) |
| DOC-267 | Medium | `docs/legal/PRIVACY_POLICY.md:224; compliance/ETHIOPIA_DATA_PROTECTION.md:320, 325; trust-safety/ABUSE_REPORTING.md:36; trust-safety/CONTENT_POLICY.md:5, 279, 286; compliance/GDPR_AUDIT.md:36; compliance/PCI_SAQ_A_EVIDENCE.md:204` | Completeness | Published legal and safety documents contain unfilled placeholders: phone `+251-XXX-XXXX` (including the emergency CSAM line), `[Date]`, `[Address]`, `[EU Rep Name]` | Lines cited | Fill them in before any public use, or mark the documents as drafts |
| DOC-268 | Medium | `docs/legal/PRIVACY_POLICY.md:61, 62, 73-74, 170, 210-213` | Accuracy | Lists Apple as a login provider (only Google exists), telecom/KYC verification vendors, "Payments & Wallet" and "payouts" purposes (retired), and automated "Template Pricing" and "Quality Score revenue share" decisions with no code behind them | No Apple sign-in code in backend or frontend; wallet.ts:23; verification.ts is a manual upload | Bring the purpose and automated-decision tables in line with the real features |
| DOC-269 | Medium | `docs/legal/REFUND_POLICY.md:87-88, 132` | Accuracy | Describes refunds and chargebacks through Stripe, Chapa and Flutterwave for orders; under direct orders, refunds are settled between buyer and seller | API.md:799-800 (wallet refund retired) | Rewrite the refund mechanics for direct orders |
| DOC-270 | Medium | `docs/legal/SELLER_AGREEMENT.md:20 vs trust-safety/TRUST_SAFETY_FRAMEWORK.md:235-243` | Consistency | Allows sellers aged 16–17 with guardian consent, while the canonical age policy is 18+ with no minor tier, and any relaxation needs an ADR and a consent workflow | Lines cited | Change to "18 or older" |
| DOC-271 | Medium | `docs/legal/TERMS_OF_SERVICE.md:88, 96-114, 137-139` | Accuracy | Line 88 sends refunds to "Section 13 (Refund Policy)", but §13 is Term & Termination. §5 describes a template, widget and integration marketplace with a 70–84% revenue share, a quality score, auction-based featured placement and 15% install fees; none of this exists in code | ToS §13; no marketplace routes in backend/routes | Fix the cross-reference; move the marketplace terms to a future addendum |
| DOC-272 | Medium | `docs/log-report/** (48 files)` | Security | Generated log reports embed claude.ai session URLs (3 unique) and the contact Gmail address; session links are private-account artifacts and should not be committed to project docs | `grep -rl claude.ai/code/session docs/log-report` = 48 files | Strip the session links in the generator |
| DOC-273 | Medium | `docs/operations/DEPLOYMENT.md:16-28` | Accuracy | The pipeline diagram omits e2e-messaging.yml, scheduled-jobs.yml, supabase-keepalive.yml and docs-sync.yml; it cites "308 unit + integration tests", a stale fixed number | ls .github/workflows (7 files) | List every workflow with its trigger; drop the test count |
| DOC-274 | Medium | `docs/operations/DEPLOYMENT.md:189-192` | Accuracy | The keep-alive step tells operators to set up cron-job.org pings every minute and UptimeRobot, but the backend already self-pings, and scheduled-jobs.yml runs every 15 minutes; it is not clear which is required | backend/index.ts:488-516; .github/workflows/scheduled-jobs.yml | State the one supported keep-alive mechanism |
| DOC-275 | Medium | `docs/operations/DEPLOYMENT.md:226, 242` | Accuracy | The expected health output shows `email: resend` (live: smtp). The checklist runs `npx jest` only and misses the frontend gates and `npm test` (e2e) | Live /health; CONTRIBUTING.md gates | Update the sample, and link the checklist to the CONTRIBUTING gates |
| DOC-276 | Medium | `docs/operations/DEPLOYMENT.md:37-41` | Security | Recommends `git add .` and a direct push to main as the normal flow; that can commit an untracked .env, and it bypasses the PR review that CONTRIBUTING requires | DEPLOYMENT.md:38-40; CONTRIBUTING.md | Show `git add <files>` and the PR flow; say that pushes to main come only from merged PRs |
| DOC-277 | Medium | `docs/operations/ENVIRONMENT_VARIABLES.md:128-140, 165-166` | Accuracy | Payment rows describe order-checkout variables (STRIPE_WEBHOOK_SECRET, STRIPE_CURRENCY, STRIPE_ETB_TO_USD_RATE, FF flags "add key when ready") as if order checkout were live; it is retired | platformCollectionRetired in orders.ts and wallet.ts | Mark these as subscription-only or retired |
| DOC-278 | Medium | `docs/operations/ENVIRONMENT_VARIABLES.md:153` | Accuracy | `VAPID_EMAIL` is documented, but the code reads `VAPID_SUBJECT`. The example also uses an `empirex.app` address, an old brand domain | backend/routes/push.ts:13 `VAPID_SUBJECT` | Rename to VAPID_SUBJECT and use the current contact domain |
| DOC-279 | Medium | `docs/operations/ENVIRONMENT_VARIABLES.md:28,46,79-80,88,140,206,208-210` | Accuracy | 11 variables are documented that no code reads: DB_POOL_MIN, GOOGLE_CLIENT_SECRET, UPSTASH_REDIS_REST_URL/TOKEN, STORAGE_SUPABASE_URL, COMMISSION_RATE, NEXT_PUBLIC_VAPID_PUBLIC_KEY, NEXT_PUBLIC_APP_VERSION, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, NEXT_PUBLIC_CHAPA_PUBLIC_KEY | docscheck.py env_documented_not_used (grep of process.env in backend/ and frontend-next/) | Delete them, or mark them "not read by code"; COMMISSION_RATE in particular contradicts the 0% commission (backend/routes/commission.ts:26) |
| DOC-280 | Medium | `docs/operations/ENVIRONMENT_VARIABLES.md:77,79` | Security | Publishes the real Upstash host name (`<redacted>.upstash.io`); also in CURRENT_STATE.md and CLOUD_PROVIDERS.md | Line 77, 79 | Replace with `<your-db>.upstash.io` |
| DOC-281 | Medium | `docs/operations/ENVIRONMENT_VARIABLES.md:78` | Security | Says the default is `false` for the Redis lib and that "both work", which presents unverified TLS as harmless; Redis TLS certificates are not verified unless the variable is set to true | backend/lib/redis.ts:114 | Recommend `true` explicitly for production; note the risk |
| DOC-282 | Medium | `docs/operations/INCIDENT_RESPONSE.md:88` | Accuracy | Says all data is in Supabase, R2 and Upstash; R2 is not configured (storage is Supabase) | ENVIRONMENT_VARIABLES.md:99 "R2 … not currently configured" | Remove R2 |
| DOC-283 | Medium | `docs/operations/KEPLOY.md:62, 69-79` | Accuracy | Lists `POST /api/orders` as the "Payment flow" (payments are now direct orders), and proposes a CI step with the production `DATABASE_URL` secret, which would replay recorded traffic against production | KEPLOY.md:77 `secrets.DATABASE_URL`; ENVIRONMENT_VARIABLES.md:220 (that secret is the production pooler URL) | Use a dedicated test database secret; update the endpoint list |
| DOC-284 | Medium | `docs/operations/MONITORING.md:246` | Accuracy | Says the app "falls back to in-memory" when the Upstash quota is hit, and TD-023 says the quota degrades rate limiting; both are wrong, because rate limiting never uses Redis | backend/index.ts:250-256 | Align with the actual Redis dependencies |
| DOC-285 | Medium | `docs/operations/RUNBOOKS.md:75-76` | Security | The worst-case runbook says to `ssh root@<ip>` and pipe a remote install script into bash as root | RUNBOOKS.md:75-76 | If it is kept, use a non-root user and a pinned, checksum-verified installer |
| DOC-286 | Medium | `docs/operations/TECHNICAL_DEBT.md:26-29` | Accuracy | TD-002 says user top-ups flow through Chapa; all top-ups now return 410 | wallet.ts:117 platformCollectionRetired | Add "Superseded 2026-10-16: top-ups retired" |
| DOC-287 | Medium | `docs/operations/TECHNICAL_DEBT.md:49-53` | Accuracy | TD-023 says the Upstash free tier is "500K commands/day"; the code comment and MONITORING.md use different limits (500K/month in index.ts:253). Line 53 also says Redis loss disables JWT revocation, but revocation falls back to Postgres | backend/index.ts:253 "Upstash free tier (500K/month)"; SECURITY.md:38-39 | Confirm the current Upstash limit, state it once, and fix the impact text |
| DOC-288 | Medium | `docs/operations/TECHNICAL_DEBT.md:57-59` | Clarity | TD-024 has two contradictory "Status" lines ("Not done — must fix" and a description of the work already done) | Lines 58-59 | Keep one status, with the remaining production action |
| DOC-289 | Medium | `docs/operations/VERCEL_SETUP.md:14, 44, 62-63` | Security | Names the personal Vercel/GitHub account and the team slug in preview URLs; low risk on its own, but it adds to the identifying data spread across docs | Lines 14, 44 | Keep account identity in a restricted ops vault |
| DOC-290 | Medium | `docs/operations/VERCEL_SETUP.md:21` | Accuracy | Node.js version is given as 20.x; the 2026-11-13 decision (TD resolved) moved everything to Node 22 | TECHNICAL_DEBT.md:146; package.json engines | Update to 22.x, and confirm in Vercel settings |
| DOC-291 | Medium | `docs/operations/VERCEL_SETUP.md:32-36` | Accuracy | The "currently set" list includes four public variables that no code reads (VAPID public key, APP_VERSION, CHAPA public key, STRIPE publishable key) | docscheck env_documented_not_used | Remove them from Vercel and the doc |
| DOC-292 | Medium | `docs/patent/COMPETITIVE_PATENT_ANALYSIS.md:270-273, 289-295, 466-487, 541-546, 553-568` | Accuracy | The doc still plans a wallet, commission deduction, Stripe escrow holds and a "Phase 2" template marketplace, and asks for Patents 1-3 to be filed "Week 1/2 before launch". The wallet and commission were retired on 2026-10-16, the platform holds no funds (so no escrow), Patent 4 is not mentioned, and FILING_TRACKER shows nothing filed although the product is already live | backend/routes/wallet.ts:23; backend/routes/commission.ts:26; docs/patent/filings/FILING_TRACKER.md (all NOT FILED) | Update to the no-funds-held model, add Patent 4 and replace the week plan with the tracker's dates |
| DOC-293 | Medium | `docs/patent/COMPETITIVE_PATENT_ANALYSIS.md:4, 50, 104-105, 512-533, 582-590` | Compliance | The header labels the file "Attorney-Client Privileged", but the disclaimer says it is the founder's own research and no attorney has reviewed it, so the label is probably wrong and gives false comfort. The doc treats "prior art" as meaning "SAFE" to use. Prior art can invalidate a patent but is not freedom-to-operate clearance against patents still in force. About 30 competitor patent numbers are cited without titles or links (Needs verification) | COMPETITIVE_PATENT_ANALYSIS.md:4 vs :582-586 | Remove the privilege label until counsel is engaged; rename "SAFE" to "likely low risk – FTO not performed"; link every patent number |
| DOC-294 | Medium | `docs/patent/FILING_PACKAGE.md:97, 137; patent/README.md:29-48, 73 vs 80` | Accuracy | The package budgets USPTO fees at "4 × $320" (the micro-entity provisional fee is much lower; Needs verification of the current fee schedule) and says to file "via EFS-Web" (retired in 2023 and replaced by Patent Center). The README index omits FILING_PACKAGE.md, COMPETITIVE_PATENT_ANALYSIS.md and PATENT_4. It gives the provisional deadline as "within 12 months of public launch" but its Key Rule says "BEFORE public launch" | USPTO fee schedule; USPTO Patent Center | Update the fees and tool; fix the index; give one deadline rule |
| DOC-295 | Medium | `docs/patent/PATENT_STRATEGY.md:139, 157, 245-254 vs 118-131` | Consistency | The timeline says "File… Patent 1 (AI Pricing) — MOST CRITICAL" and describes only three provisionals, while §2.5 of the same document says to file Patents 4 and 3 immediately and keep 1–2 (unbuilt) undisclosed. §4 says to file "BEFORE any… investor pitch", but the investor deck already pitches these inventions as filed | docs/investor/pitch/DECK.md:58-65 | Reorder the timeline to match §2.5; hold the pitches until filing |
| DOC-296 | Medium | `docs/patent/TRADE_SECRET_REGISTER.md:88-90, 117-119, 223-225` | Accuracy | TS-2 is "created August 2026" with its location "(to be built)", the same integrity problem the document itself corrected for TS-1. TS-3 cites weights "determined through platform data" in trending.ts and suggestions.ts with no evidence that tuned weights exist (Needs verification). The NDA register points to /docs/legal/ndas/, which doesn't exist, and every protection checkbox is unticked | ls docs/legal (no ndas/); TRADE_SECRET_REGISTER.md:42-49 | Mark TS-2 as planned; record the actual protective measures |
| DOC-297 | Medium | `docs/patent/filings/FILING_TRACKER.md:40 vs 89-97, 69-78, 109, 124-127` | Compliance | The tracker, the "single source of truth" for irreversible deadlines, has errors (each Needs verification by counsel). Line 40 gives "+12 months" for Paris-priority trademark filings, while lines 89 and 97 correctly give 6 months. TM-002 would register the "crown logo", but the brand mark is now a globe (BRAND_BOOK, 2026-11-08). EUIPO fees are given as "€850 × 5 classes = €4,250", but extra classes cost far less than the first. It says Madrid filing "cannot file until Ethiopian base mark is registered (not just filed)", but the Madrid Protocol allows a basic application | docs/brand/BRAND_BOOK.md:67-68 | Correct the deadline and the mark; have IP counsel confirm the fees and Madrid basis |
| DOC-298 | Medium | `docs/patent/prior_art/PRIOR_ART_SEARCH.md:63-65, 85, 104-105, 125` | Accuracy | Patents 1 and 2 are rated "Risk level: LOW — Proceed with provisional filing", but their patent search tables are still "[Search and fill in]" placeholders. The rating rests only on a list of known products. Lines 4-5 and 219 say "three" applications while the file covers four | PRIOR_ART_SEARCH.md:63-65,104-105 (placeholders); :174 (Patent 4 section) | Rate risk as "Unknown" until the patent search is done; update the count to four |
| DOC-299 | Medium | `docs/patent/provisional/PATENT_2_REVENUE_SHARE.md:7-9, 139-155; docs/patent/provisional/PATENT_3_DISCOVERY.md:7-9, 168-178` | Accuracy | Patent 2 describes a template marketplace with quality-adjusted developer payouts, and Patent 3 a four-signal discovery score with learned weights. Neither exists: there is no template marketplace, quality score, developer payout or discovery-ranking service in backend/. Patent 2 also contradicts the 2026-10-16 no-funds-held model, because the platform would collect revenue and pay developers. Both drafts give an unregistered PLC as assignee | ls backend/services (no discoveryRanking/qualityScore); only Haversine distance exists (routes/feed.ts:36, routes/maps.ts:10), with no combined score; grep revenue.?share and developer.?payout in backend returns 0 hits; platformCollectionRetired.ts:14 | Mark both drafts "concept – not reduced to practice" and re-check Patent 2 against the no-funds-held model before spending on a filing |
| DOC-300 | Medium | `docs/patent/provisional/PATENT_4_SECTION_DATA_BINDING.md:67, 112-113, 118-119, 147` | Accuracy | The implementation map is mostly accurate: HKDF key derivation, stale-cache fallback, circuit breaker, health records and proxyResilience.test.js all exist. But Claim 1 recites "a request quota associated with the tenant and the section", while rateLimiter.ts keys on the visitor's IP plus showroom plus section (`ratelimit:${ip}:${showroomId}:${sectionKey}`), which is a per-visitor limit, not a tenant quota. Claim 2's private-range rejection doesn't cover CGNAT 100.64/10, because the CGNAT check in ssrfValidator.ts:86 never matches (verified: isBlockedIp('100.64.0.1') returns false). Claims that differ from the reduction-to-practice evidence weaken the filing | backend/services/rateLimiter.ts:2,37; backend/services/ssrfValidator.ts:86 | Align the claim language with the code (or the code with the claims); fix the CGNAT check before citing it |
| DOC-301 | Medium | `docs/people/CULTURE_DECK.md:37-41, 155, 180` | Accuracy | The values table promises users a "3% flat commission" (retired; now 0%) and "Amharic + English + RTL" (no RTL locale; the locales are am, en, fr, sw, and layout.tsx hardcodes lang="en"). It also says "Core platform components open-sourced annually", which contradicts the proprietary LICENSE | backend/routes/commission.ts:26; frontend-next/locales/; frontend-next/app/layout.tsx:72; LICENSE | Align with the current model and licence |
| DOC-302 | Medium | `docs/people/EQUITY_PLAN.md:240, 257, 274, 128-135` | Compliance | Several tax and securities statements are wrong or doubtful. Rule 701's "$10M limit" is the enhanced-disclosure threshold, not the cap (the cap is the greater of $1M, 15% of assets, or 15% of a class). The 83(b) deadline is 30 days from the transfer/exercise, not "from grant". Ethiopian employee equity income falls under Schedule A (employment, progressive to 35%), not "Schedule C 30%" (Needs verification). The acceleration table marks change of control as both single- and double-trigger | Income Tax Proclamation 979/2016 schedules; 17 CFR 230.701(d) | Correct the rows, with counsel sign-off |
| DOC-303 | Medium | `docs/people/HIRING_PLAN.md:33-55, 85-94, 183-188` | Accuracy | The hiring plan's arithmetic contradicts itself. Phase 1 is "+12 → 33" in the summary but 21 hires ending at 42 in the monthly table; Phase 2 is "+19 → 52" vs a cumulative 62; Phase 1 costs $1.5M vs $1.02M in the budget; "Total Year 1-2" of $2.24M doesn't equal $1.02M + $1.25M ($2.27M). The "Seed (Current) 21 headcount, $982K" baseline is not backed by any record in the repo (git history shows 4 committers) (Needs verification) | Lines cited; git shortlog -sn | Recompute from a single headcount model; date the baseline |
| DOC-304 | Medium | `docs/people/ORG_CHART.md:27, 49-74, 110-134; PEOPLE_STRATEGY.md:36-58, 193-200` | Accuracy | The "Current org (Seed — 21 people)" roster lists 22 rows, all with [Name] placeholders and 2024 start dates. The Phase 2 table lists 24 hires as "net +12", with priority 15 used twice. PEOPLE_STRATEGY's cap tables don't sum to 100% (pre-seed and seed 92%, Series A 95%, Series B 86%) and set the seed ESOP at 10%, against EQUITY_PLAN's 15%. Presented as current fact to investors, this is a headcount misstatement (Needs verification of the actual team) | Lines cited | Label as target-state planning; fix the arithmetic; keep one cap table |
| DOC-305 | Medium | `docs/people/ORG_CHART.md:53-54 and 7 other people/ docs` | Completeness | Org chart rows are templates (`[Name]`, start dates 2024-01) with no indication that they are placeholders; the people docs were last updated in August 2026 or are undated | Lines cited | Label the folder "templates" or fill it in |
| DOC-306 | Medium | `docs/people/REMOTE_WORK.md:50, 72, 160, 164, 168, 172, 252` | Consistency | The remote policy contradicts the other people docs. Core hours are 10:00–14:00 UTC (13–17 EAT) vs 10:00–16:00 EAT; the setup allowance is $500 vs $1,000; co-working is $200 vs $150; internet is $50 vs $150. It also says 90 days abroad has "no tax implications" and allows "damage deducted from final paycheck", which Ethiopia's Labour Proclamation 1156/2019 restricts (Needs verification). The contact address people@nodbusiness.com is on an unowned domain | CULTURE.md:58; COMPENSATION.md:116; COMPENSATION_BANDS.md:176; frontend-next/lib/legalIdentity.ts | Keep one people-policy source; have counsel check the deduction and residency rules |
| DOC-307 | Medium | `docs/product/ACCESSIBILITY.md:95-100, 253-256` | Code samples | The keyboard sample adds `onKeyDown` for Enter/Space plus `tabIndex={0}` to a native `<button>`. A button already fires click on those keys, so following it makes the action run twice. The audit step says to install @axe-core/react and "add to _app.tsx", a Pages Router file that does not exist in this App Router project (no frontend-next/pages) | Native button semantics (HTML spec); ls frontend-next/pages fails | Show the pattern on a `div role="button"` or drop it; point to the existing axe script (note/2026-11-05-international-audit/scripts/browser/a11y-elements.cjs) instead of @axe-core/react |
| DOC-308 | Medium | `docs/product/A_B_TESTING.md, DESIGN_SYSTEM.md, LOCALIZATION.md, NORTH_STAR.md, SELLER_HANDBOOK.md` | Maintainability | Five product docs were last updated in August 2026, before the platform-model change | Header dates | Re-review them against platform-model-decisions.md |
| DOC-309 | Medium | `docs/product/A_B_TESTING.md:53, 76, 97, 103, 193 vs product/FEATURE_FLAGS.md:35` | Consistency | The A/B guide cites `backend/lib/experiments.ts` (missing), a `useExperiment` hook (missing) and a "feature_flags table", and says Phase 1 "(current)" uses PostHog or Mixpanel (neither is installed). FEATURE_FLAGS.md correctly says flags live in code and Redis with "no PostgreSQL table and no frontend flag SDK". No experiment can be run as described | ls backend/lib/experiments.ts fails; no useExperiment in frontend-next; FEATURE_FLAGS.md:35 | Mark experimentation as not yet built; build experiments on isEnabled() and Redis rollout |
| DOC-310 | Medium | `docs/product/DESIGN_SYSTEM.md:50-75, 110` | Accuracy | The "Brand Tokens (CSS Variables in globals.css)" block lists --ex-gold, --ex-blue and --ex-purple, none of which exist in globals.css. It gives shadcn default HSL values that differ from the real tokens: dark --background is 222 47% 9%, and dark --primary was changed for contrast (F-041). The display font is Playfair Display, but the code uses Georgia | frontend-next/app/globals.css:138, 189, 195-203; no ex-gold in the frontend | Generate the token table from globals.css, or link to it rather than copying values |
| DOC-311 | Medium | `docs/product/LOCALIZATION.md:178` | Accuracy | `npm run i18n:check` is "a script to add to package.json"; it does not exist, so the documented check cannot run | frontend-next/package.json scripts | Add the script or remove the step |
| DOC-312 | Medium | `docs/product/LOCALIZATION.md:58-62 vs 127, 133` | Consistency | The doc contradicts itself on stored currency. Lines 58-62 say prices are stored and settled in ETB only. Line 133 says "All prices stored in USD (base currency)", and the sample converts `product.price_usd * exchangeRate`. No `price_usd` column exists in the migrations, so a developer following §4 would write wrong conversions | grep price_usd in backend/migrations finds nothing; architecture/CURRENCY_AND_COMMISSION.md | Delete line 133 and fix the sample to use the stored ETB amount |
| DOC-313 | Medium | `docs/product/LOCALIZATION.md:69-87` | Accuracy | Describes `frontend-next/locales/<lang>/<namespace>.json` files (including typos `auth.tson`, `wallet.tson`) and `useTranslation('marketplace')` namespaces; the repo has flat per-language files (en.json, am.json, fr.json, sw.json) | `ls frontend-next/locales` | Replace the tree, and show the real key lookup |
| DOC-314 | Medium | `docs/product/PRD.md (backend/routes/orders.js ref), DESIGN_SYSTEM.md (public/brand/nodbusiness-logo.png)` | Accuracy | Cited paths do not exist (orders.js is orders.ts; the logo file is missing) | docscheck.py missing_paths | Fix the paths |
| DOC-315 | Medium | `docs/product/ROADMAP.md:22, 27` | Accuracy | Marks "Stripe payments (orders + wallet topup)" and "Wallet (balance, topup, withdraw)" as shipped, without noting their retirement | platformCollectionRetired | Add "retired 2026-10-16" |
| DOC-316 | Medium | `docs/product/ROADMAP.md:64-71, 74, 90, 95, 106-107` | Accuracy | Lists as not done several items that are built: product variants (backend/routes/variants.ts), return requests and delivery tracking (flags on 100%), coupons, referral, 2FA (backend/routes/mfa.ts), "Redis activated" (production /health reports redis connected), the TypeScript migration (TD-004, backend builds with tsc), a public API with API keys, and webhooks (businessApiKeys.ts, businessWebhooks.ts). The "Last updated: September 2026" roadmap misstates delivery status to stakeholders | backend/routes/*.ts listing; backend/lib/featureFlags.ts; live /health | Update the checkboxes; tie the roadmap to the changelog |
| DOC-317 | Medium | `docs/product/SELLER_HANDBOOK.md:37, 257-258` | Accuracy | Sellers are told to register at nodbusiness.app, email sellers@nodbusiness.app, and use nodbusiness.app/help. The code says the project does not own nodbusiness.app | frontend-next/lib/legalIdentity.ts:5-6 | Use the deployed frontend URL and CONTACT_EMAIL |
| DOC-318 | Medium | `docs/product/USER_RESEARCH.md:152-155, 282, 298-300, 319` | Accuracy | The personas and journeys still use retired flows: "Wallet → send funds to family", "Commission deducted automatically", and the buyer paying "card / mobile money / wallet" in the PurchaseModal. Direct orders now go buyer to seller with 0% commission. The research methods name PostHog/Mixpanel, which are not installed, and the market statistics (e.g. "Telegram ~60%", "~35% penetration") have no sources (Needs verification) | commission.ts:26; wallet.ts:23; no posthog or mixpanel in frontend-next/package.json | Update the journeys to the direct-order flow; cite sources for market data |
| DOC-319 | Medium | `docs/strategy/AI_ML_STRATEGY.md:72-86, 76, 234-238; docs/strategy/DATA_STRATEGY.md:237-243` | Consistency | The Patent 2 quality score here uses weights 30/25/25/20 and a continuous share of 56–84%. PATENT_2_REVENUE_SHARE.md:133-146 uses 40/25/20/15 and fixed tiers of 60–80%, so the two can't both describe the invention. "Current" compute of 50 GPU-hours/month is listed although no ML models exist (only LLM API calls). The doc uses FID, which INP replaced as a Core Web Vital in March 2024 | docs/patent/provisional/PATENT_2_REVENUE_SHARE.md:133-146; no ML or training code in backend/ | Make the patent draft the single source; mark the infrastructure "target"; replace FID with INP |
| DOC-320 | Medium | `docs/strategy/API_DESIGN_GUIDELINES.md:102-118, 138-145, 265-271, 288-294, 474` | Consistency | The "mandatory" guidelines conflict with the code and with STANDARDS.md. The error envelope is a nested {error:{code,message,details}}, while STANDARDS.md:61 and the code use a flat {error:"message"} (index.ts rlOpts message). The guidelines require snake_case fields, UPPER_SNAKE enums and integer minor-unit currency, and none of these is followed consistently. The spec path docs/api/openapi.yaml doesn't exist (the spec is docs/backend/openapi.json). The tier rate limits name Free, Starter, Business and Enterprise plans that don't exist. The RBAC section lists X-User-Role and X-User-ID request headers as the authorization context, which would let a client choose its own role if implemented. The code correctly derives the role from the verified JWT | backend/index.ts:259 (flat error); STANDARDS.md:61; docs/backend/openapi.json; backend/lib/subscriptionPlans.ts:139-203; X-User-Role is read only by a test mock (backend/__tests__/returnsRoute.test.ts:10), never by middleware or routes | State that authorization comes only from verified tokens and remove the role headers; align the envelope with the code; fix the spec path and tiers |
| DOC-321 | Medium | `docs/strategy/API_DESIGN_GUIDELINES.md:48-50, 512` | Accuracy | The guidelines use `/api/v1/...` paths as if live (versioning is header-based, with unversioned paths) and reference `npm run test:contract`, which does not exist | backend/index.ts apiVersion header; package.json scripts | Show the real unversioned paths and the API-Version header; remove the script |
| DOC-322 | Medium | `docs/strategy/DEVELOPER_PLATFORM_STRATEGY.md:201-230, 258, 264-283, 291-295` | Accuracy | The developer economics assume the platform collects template, widget and integration revenue and pays developers 56–84%, plus $500 to $25K cash incentives. That conflicts with the 2026-10-16 no-funds-held model, and the doc doesn't say it would need payout licensing. It sets FID<50ms as a gate, but FID is no longer a Core Web Vital (INP replaced it). The @nodbusiness/sdk packages and the Go and Dart SDKs it lists don't exist and aren't marked as planned | backend/middleware/platformCollectionRetired.ts:14; no sdk packages in repo | Mark as "pre-2026-10-16 concept"; re-plan payouts as direct developer billing or remove; replace FID with INP |
| DOC-323 | Medium | `docs/strategy/GO_TO_MARKET.md vs GO_TO_MARKET_STRATEGY.md; strategy/COMPETITIVE_ANALYSIS.md vs growth/COMPETITIVE_ANALYSIS.md` | Structure | Duplicate documents on the same topic (460 + 394 lines; 268 + 202 lines) with no canonical marker | File list | Merge into one canonical doc and turn the other into a pointer |
| DOC-324 | Medium | `docs/strategy/LAUNCH_PREPARATION_GUIDE.md (1,453 lines, 6 H1 headings)` | Structure | Six top-level headings in one file (several documents concatenated), and the "Last updated" line is a template bullet ("- Last updated date") | autocheck multiple_h1; header | Split it into separate docs or demote the headings; add a real date |
| DOC-325 | Medium | `docs/strategy/LAUNCH_PREPARATION_GUIDE.md:748-750, 869, 1091, 1128, 1150-1151, 1158-1161, 1203, 1219, 1271-1272` | Accuracy | This founder action guide has stale or wrong legal and fee facts. (1) USPTO replaced TEAS Plus with a single base application at $350 per class in January 2025, so "$250 × 5 = $1,250" is out of date. (2) The provisional patent fee is given as "$320 small / $160 micro"; the 2025 schedule is $325 large, $130 small and $65 micro (Needs verification). (3) "Patent Pending means competitors cannot copy your method" is wrong: pending status gives no right to stop copying. (4) It says an Ethiopian PLC needs at least two shareholders, but the 2021 Commercial Code allows one-member PLCs (Needs verification). (5) It lists three inventions while the patent folder has four. (6) It recommends Nice class 36 (payment processing) and a 70/30 developer payout, both of which conflict with the no-funds-held model | USPTO fee schedule (Jan 2025); docs/patent/provisional/PATENT_4_SECTION_DATA_BINDING.md; backend/middleware/platformCollectionRetired.ts:14 | Replace fees with links to the official fee schedules; remove the patent-pending claim; ask counsel to confirm the PLC minimum; update to four inventions and the current model |
| DOC-326 | Medium | `docs/strategy/PRODUCT_MANIFESTO.md:74, 101, 126, 160, 203, 286` | Accuracy | The manifesto's core platform and principles still include "Wallet (… escrow)", "Orders → Wallet → Withdrawal", "Chapa/Telebirr/M-Pesa … + wallet escrow", and "wallet is our layer" (line 286). The wallet and escrow were retired on 2026-10-16, and there is no M-Pesa integration. Layer 1 lists Kafka/EventBridge and multi-region Postgres, but neither is in the code or render.yaml, and the doc does not say they are aspirational | backend/routes/wallet.ts:23; backend/middleware/platformCollectionRetired.ts:14; grep -ri mpesa backend returns 0 hits; render.yaml; WebAuthn and M-Pesa appear only as planned items in the roadmap list at frontend-next/views/DevOps.tsx:182-184 | Update to direct payment to seller (Chapa/Stripe/COD) and mark Layer 1 items "target" |
| DOC-327 | Medium | `docs/strategy/SCALING_STRATEGY.md:49-57, 127-151, 218, 297, 329-334` | Accuracy | Phase 0 is marked "COMPLETE" with a "Built-in DevOps console", and the doc calls the schema "Sharding Ready", showing orders.showroom_id as the shard key. The orders table has no showroom_id column. The sharding and cache-key tables include wallets, wallet_transactions and commissions (retired). The cost levers say R2, Upstash and AVIF are "Done" (storage is Supabase-first) and cite Oracle reserved instances. The doc uses FID as a target | backend/db (orders CREATE TABLE has no showroom_id); backend/middleware/upload.ts:5-6 (Supabase-first) | Replace the "current schema" example with the real DDL; mark proposals as such; replace FID with INP |
| DOC-328 | Medium | `docs/strategy/SECURITY_ARCHITECTURE.md:270-272; DATA_STRATEGY.md:146-147` | Accuracy | Data-rights endpoints `/api/user/export` and `/api/user/delete` do not exist (the real ones are /api/auth/me/export and DELETE /api/auth/me) | endpoint_mismatch.json | Fix them |
| DOC-329 | Medium | `docs/strategy/v*/**/audit.md (deferred folders)` | Accuracy | "Current Architecture" sections present routes that were never built (e.g. `POST /api/tasks/:id/bids`, `/api/courses`, `/api/jobs`, `/api/developer/keys`) as current; the DEFERRED banner helps, but the body still reads as fact (66 endpoint mismatches across 20 strategy files) | endpoint_mismatch.json; no tasks/jobs/courses routes in backend/routes | Rename the section "Planned architecture", or delete the audit files of deferred features |
| DOC-330 | Medium | `docs/strategy/v1.0-foundation/*/tasks.md:3; docs/strategy/v1.1-onboarding-auth/registration/tasks.md:3, 14, 50; docs/strategy/v1.2-feed-social/feed-layout/audit.md:5; feed-layout/tasks.md:3-17; docs/strategy/v1.4-showrooms/section-types/tasks.md:3, 16, 58` | Accuracy | The version task files all say "Status: 🔴 Not Started" and describe the "current" code as it was in August, so they now mislead planning. Examples: v1.2 says GET /api/posts uses offset pagination, but posts.ts already uses a keyset/snapshot cursor. v1.0 plans an ErrorMessage component and skeletons, but ui/ErrorState.tsx, ui/skeleton.tsx and route loading.tsx already exist. v1.1 plans an /onboarding wizard that already exists at app/(auth)/onboarding. v1.1 asks for a strength meter requiring uppercase, numbers and special characters, which contradicts lib/passwordPolicy.ts (length plus blocklist, no composition rules, per NIST 800-63B). Only unified-workspaces/tasks.md keeps real [x] status. v1.4 asks for frontend-next/lib/showroomTaxonomy.ts and showroomTemplates.ts to be created, but lib/businessTaxonomy.ts and lib/showroomTemplates.ts already exist | backend/routes/posts.ts:28-40; frontend-next/components/ui/ErrorState.tsx, skeleton.tsx; frontend-next/app/(auth)/onboarding; backend/lib/passwordPolicy.ts; frontend-next/lib/businessTaxonomy.ts, showroomTemplates.ts | Re-baseline every tasks.md against the code (tick what is done) or archive the v1.x folders; remove the composition rule |
| DOC-331 | Medium | `docs/strategy/v1.3-marketplace/README.md:32, 44; cart-checkout/audit.md:7-9, 39-40; cart-checkout/tasks.md:10, 44-53; order-management/tasks.md:57-60` | Accuracy | The marketplace plan builds checkout on POST /api/orders/checkout/session (Stripe) and /checkout/chapa, with "Pay with Card / Wallet". Both routes now sit behind platformCheckoutRetired, because payment goes directly to the seller since 2026-10-16, so following these tasks would rebuild a retired flow. The plan also says "Zustand cartSlice", while TECHNICAL_ARCHITECTURE.md:60 says Redux Toolkit (zustand is the real dependency) | backend/routes/orders.ts:336,684 (platformCheckoutRetired); frontend-next/package.json (zustand) | Rewrite the checkout tasks around the direct-to-seller flow; fix the state-library reference in TECHNICAL_ARCHITECTURE |
| DOC-332 | Medium | `docs/strategy/v2.0-performance-pwa/core-web-vitals/tasks.md:25; pwa-manifest/tasks.md:3, 23-43, 51-63, 102` | Code samples | The PWA tasks are marked "Not Started", but public/manifest.json, public/sw.js, public/icons/ and the offline route already exist. The samples use outdated APIs. @next/font was removed in Next 14 (it is now next/font). next-pwa is unmaintained and incompatible with Next 16's App Router build. Putting themeColor in metadata was deprecated in Next 14 (it now goes in the viewport export). The Lighthouse PWA audit was removed in Lighthouse 12. Copying these samples into Next 16 fails or produces warnings | frontend-next/public/manifest.json, sw.js; frontend-next/app/offline; frontend-next/package.json (Next 16, no next-pwa) | Update the status and samples: next/font, viewport.themeColor, the existing sw.js (or Serwist); remove the Lighthouse PWA gate |
| DOC-333 | Medium | `docs/strategy/v2.1-accessibility-i18n/amharic/audit.md:5-8, 47-61; amharic/tasks.md:3, 21-39; docs/strategy/v2.3-ai-intelligence/README.md:56; docs/strategy/v3.0-scale-growth/README.md:32-35, 43` | Accuracy | The Amharic plan describes per-namespace folders (locales/en/common.json …) and calls Amharic coverage "unknown". The real layout is single files (frontend-next/locales/{en,am,fr,sw}.json), and am.json has about 610 of 2,377 keys (about 26%). Three file names are misspelt as "auth.tson" and "wallet.tson". v2.3 cites "ai.js", but the backend is TypeScript. v3.0 still plans a multi-currency wallet, M-Pesa and a 70/30 course revenue share without noting the 2026-10-16 no-funds-held model | frontend-next/locales/am.json (≈26% of en.json keys); backend/lib (TypeScript); backend/routes/wallet.ts:23 | Rewrite the i18n plan around the real files and a coverage number; fix the typos; add a model-change note to v3.0 |
| DOC-334 | Medium | `docs/strategy/v2.4-developer-platform/api-keys/tasks.md:3,9,61-67; webhooks/tasks.md:3,22,120-127; oauth/tasks.md:19,89,104; integration-marketplace/tasks.md:74,173-175; dev-dashboard/tasks.md:89,104-107; api-docs/tasks.md:20,44,103,130; README.md:24-30,37` | Accuracy | v2.4 says every section is "Not Started" and plans new /api/developer/keys and /api/developer/webhooks routes, while business API keys and webhooks already ship under /api/business-api-keys and /api/business-webhooks (tier-gated). It names migrate30–33 as new files, but those numbers are already used for other tables. It plans a wallet OAuth scope and wallet payouts after the wallet was retired, and a $29 Pro API tier and Stripe billing that are not in subscriptionPlans. The key prefix is inconsistent (nodb_live_ vs hale_live_). The README links 7 audit.md files that do not exist. | backend/index.ts:409-410 mounts businessApiKeys and businessWebhooks; businessApiKeys.ts:80-86 stores a SHA-256 key_hash and key_prefix in business_api_keys (migrate37.js); migrate30.js=error_events, migrate31.js=conversation_participants, migrate32.js=ALTER posts; wallet.ts:23 retired; the only files in v2.4/*/ are tasks.md | Mark API keys and webhooks as partly done and point to the /api/business-* routes. Remove the wallet scope and payouts. Use the next free migration number at build time instead of fixed numbers. Use one key prefix. Fix or drop the audit.md links. |
| DOC-335 | Medium | `docs/support/CUSTOMER_SUPPORT_FRAMEWORK.md:131-134` | Accuracy | The refund rules (7 days, 3-day seller review, 14-day subscription withdrawal) differ from legal/REFUND_POLICY.md and leave out the direct-order model (Needs verification against REFUND_POLICY) | legal/REFUND_POLICY.md | Link to REFUND_POLICY instead of restating it |
| DOC-336 | Medium | `docs/support/CUSTOMER_SUPPORT_FRAMEWORK.md:49, 96, 287; CRISIS_COMMUNICATION.md:152, 171, 194, 258` | Consistency | The status page is given as both uptime.nodbusiness.com and status.nodbusiness.com, and neither is deployed. Support, security, press and CEO addresses are on nodbusiness.com, which is not confirmed to be owned. The only working contact in the app is a Gmail address (Needs verification) | frontend-next/lib/legalIdentity.ts:14; no status page in render.yaml | Use one status URL once it exists; reference CONTACT_EMAIL until the domain is live |
| DOC-337 | Medium | `docs/trust-safety/*.md (8 of 10)` | Maintainability | August 2026 dates or no date; ABUSE_REPORTING.md:261 still lists wallet transaction data | Header scan | Review them after the platform-model change |
| DOC-338 | Medium | `docs/trust-safety/ABUSE_REPORTING.md:120, 147, 172, 197, 214` | Structure | Five sections are numbered "3" (ATO, Fraud, IP, Breach, Self-harm) after §3 Report Handling, so cross-references are ambiguous | Lines cited | Renumber 3–8 |
| DOC-339 | Medium | `docs/trust-safety/COMMUNITY_STANDARDS.md:242-243, 251` | Accuracy | The user-facing reporting address is safety@nodbusiness.com, while the trust-safety docs use @nodbusiness.app and the app uses a Gmail address. The .com mailbox is not confirmed to exist (Needs verification) | frontend-next/lib/legalIdentity.ts:14; ABUSE_REPORTING.md:34 | Use one verified contact across all docs and the app |
| DOC-340 | Medium | `docs/trust-safety/CONTENT_MODERATION_OPS.md:188, 199; CONTENT_POLICY.md:230-238` | Completeness | Appeals have a 30-day in-app form, a separate queue and a second appeal, and the two docs give different SLAs (24h/72h vs 48h/5 days). No appeal route or table exists in the backend | grep "appeal" in backend/routes and migrations finds nothing | Decide one SLA; document that appeals are manual (email) until built |
| DOC-341 | Medium | `docs/trust-safety/CONTENT_POLICY.md:5, 259-263, 271, 279, 286-289` | Accuracy | "Effective Date: [Date]" and "[Address …]" placeholders; public URLs (nodbusiness.app/guidelines, /report, and the transparency, safety and appeals subdomains) and contact emails on nodbusiness.app, which the project does not own; there is no /guidelines or /report page in frontend-next/app | frontend-next/lib/legalIdentity.ts:5-6; ls frontend-next/app | Fill the placeholders; point to real pages and contacts |
| DOC-342 | Medium | `docs/trust-safety/FRAUD_PREVENTION.md:59-63, 163, 166-167, 184-189` | Accuracy | The prevention controls are written as checklists but are not built: CAPTCHA, device fingerprinting, HIBP checks, phone verification before selling, honeypot fields, and progressive lockout. The login limit is given as "10 per hour per IP", but the code allows 20 per 15 minutes | backend/index.ts:259-263 (login 20 per 15-minute window); no captcha or hibp code | Split the list into "implemented" and "planned"; quote the real limits |
| DOC-343 | Medium | `docs/trust-safety/MODERATION_POLICY.md vs CONTENT_POLICY.md vs CONTENT_MODERATION_OPS.md` | Consistency | Three overlapping moderation documents give different SLAs (CSAM 15 min vs a 2h SEV-1 queue; appeals 24h/48h/72h/5 days) and different severity tiers (self-harm is Zero tolerance in one and Medium in another) | MODERATION_POLICY.md:61, 85, 170, 211; CONTENT_POLICY.md:236; CONTENT_MODERATION_OPS.md:90, 192 | Merge into one policy plus one ops runbook |
| DOC-344 | Medium | `docs/trust-safety/MODERATION_POLICY.md:124, 132, 135, 154-155, 166-168, 248` | Accuracy | Repeats the unbuilt automation found in CONTENT_POLICY: "AI/ML classifiers 95%+ of content", PhotoDNA/PDQ and Content ID hashing, auto-remove at >95% confidence, encrypted DMs, and 50 MB files with a malware scan | backend/middleware/upload.ts:25; backend/routes/moderation.ts (manual reports only) | Make one policy authoritative; mark automation as planned |
| DOC-345 | Medium | `docs/trust-safety/SAFETY_TRUST_PRODUCT.md:186, 201-202` | Accuracy | The suggested UI copy, "Buyer Protected · Secure Payment · 30-day Returns" and "Your payment is secured by Chapa / Stripe", is wrong for direct orders where buyers pay sellers off-platform. Shipping it would be a misleading consumer claim | platform-model-decisions.md; orders.ts:43-44 | Remove these claims or limit them to the subscription checkout |
| DOC-346 | Medium | `docs/trust-safety/SAFETY_TRUST_PRODUCT.md:62-80` | Accuracy | The priority-1 proposal is platform escrow ("Money held in platform escrow … released to seller wallet"), which the 2026-10-16 decision rules out (the platform never holds funds); its premise, "direct Stripe/Chapa payments", is also outdated | platform-model-decisions.md §1 | Mark it rejected by that decision, and propose a dispute flow that fits direct payment |
| DOC-347 | Medium | `docs/trust-safety/SPAM_PREVENTION.md:93-98, 122-123, 136-141, 267-297` | Accuracy | Describes hCaptcha, proof-of-work, FingerprintJS, wallet KYC and withdrawal gates (retired), DistilBERT/EfficientNet/XGBoost/GNN models, and MLflow + Triton on a GPU cluster as the strategy, with no "planned" marker. None exists, and the wallet gates no longer apply | No captcha, fingerprint or ML code in the repo; wallet.ts:23 | Label the doc as a target state with a current-state section |
| DOC-348 | Medium | `docs/trust-safety/TRUST_SAFETY_STRATEGY.md:97, 106-110, 138, 178-190` | Accuracy | Lists ID + selfie + liveness verification, wallet-withdrawal KYC (retired), real-time ComplyAdvantage/Refinitiv sanctions and PEP screening, and "Suspend payouts" for non-delivery (the platform holds no payouts). Real verification is a manual private document upload | backend/routes/verification.ts:15-17, 61; wallet.ts:23; platformCollectionRetired.ts:14 | Describe the manual verification; move screening to the roadmap |
| DOC-349 | Low | `docs/** (133 hand-written files, 743 blocks)` | Consistency | 743 fenced code blocks have no language tag (e.g. ENGINEERING_STANDARDS.md:12, 33, 44; README.md:29), so syntax highlighting and copy-paste detection are lost; diagrams and shell snippets share untagged fences | autocheck fence_no_lang | Tag blocks (`bash`, `json`, `ts`, `text` for diagrams), and add a markdownlint MD040 rule in CI |
| DOC-350 | Low | `docs/** (67 files, 103 uses)` | Clarity | Vague words ("simply", "just", "easily", "etc.") in instructions (e.g. ONBOARDING.md:158, README.md:68, architecture/PLATFORM_ENGINEERING.md:227, backend/API.md:517) | autocheck vague_word | Replace with the concrete step or list |
| DOC-351 | Low | `docs/** (brand naming)` | Consistency | Five spellings of the product name: "Nodbusiness" (752), "nodbusiness" (16), "NodBusiness" (14, also in code messages, e.g. backend/routes/orders.ts:44), "NODBUSINESS" (8), "Empire X" (5) | autocheck brand counts | Choose one spelling in brand/BRAND_GUIDELINES.md and enforce it with a docs lint |
| DOC-352 | Low | `docs/ACRONYMS.md:266` | Consistency | Rule "List all acronyms at the top of each document" is followed by a minority of docs | most docs lack an "Acronyms" section | Drop rule or enforce in CI |
| DOC-353 | Low | `docs/ACRONYMS.md:276` | Maintainability | "Last updated: August 2026" non-ISO, stale; missing acronyms used across docs (SLO, RBAC ok, DSAR, PCI, SAQ, KYC, CSAM, DPIA, ROPA, SCC, TIA, PITR, MFA, OAuth, SSR) | grep docs for these | Add |
| DOC-354 | Low | `docs/ENGINEERING_STANDARDS.md:1` | Maintainability | No owner or Last-reviewed date (flagged by DOCS_FRESHNESS.md:12 too) | — | Add owner + date |
| DOC-355 | Low | `docs/ENGINEERING_STANDARDS.md:47` | Accuracy | Example "chore(deps): update next.js to 15.2.1"; Next is 16.4.6 | frontend-next/package.json next 16.4.6 | Neutral example |
| DOC-356 | Low | `docs/ONBOARDING.md:5` | Maintainability | Last reviewed 2026-11-13 yet content predates TS migration and Mewacho removal | — | Re-review |
| DOC-357 | Low | `docs/PRODUCTION_READINESS_SCORECARD.md:47` | Accessibility | Inline `<img>` in prose is fine (code mention) — no issue; flagged by checker only | — | None (false positive, kept for traceability) |
| DOC-358 | Low | `docs/PRODUCTION_READINESS_SCORECARD.md:47; operations/TECHNICAL_DEBT.md:205; product/ACCESSIBILITY.md:73; strategy/STANDARDS.md:85` | Accessibility | Image or `<img>` references without alt text (mostly in prose about images; none of the 259 hand-written docs embeds an actual image file) | autocheck img_no_alt | Add alt text where an image is embedded; the rest need no change |
| DOC-359 | Low | `docs/Production/backend/tmp_schema_check.md` | Structure | The encyclopedia documents a temporary file (`tmp_schema_check`), a sign that scratch files are committed and auto-documented | File path | Delete the temp file and its page |
| DOC-360 | Low | `docs/README.md:66` | Consistency | Heading "The Five Operating Systems of Empire X" uses old product name; page title uses Nodbusiness | README.md:1 vs :66 | One product name |
| DOC-361 | Low | `docs/README.md:72-98` | Code samples | Five fenced blocks without language tag (plain text flows) | ``` | Tag as text |
| DOC-362 | Low | `docs/SOP.md:3` | Consistency | Date "October 3, 2026" (non-ISO); version 1.1 without changelog | — | ISO date; changelog |
| DOC-363 | Low | `docs/SOP.md:392,414` | Structure | Two sections numbered 5.3 | — | Renumber |
| DOC-364 | Low | `docs/SOP.md:869` | Accuracy | Health check documented as returning `{ status: "ok" }` only; returns status, timestamp, version, services{database,redis,ai,email,storage}; 503 "degraded" when DB down | backend/index.ts:323-345 | Document full shape and 503 |
| DOC-365 | Low | `docs/SOP.md:913-914` | Code samples | `import { debounce } from 'lodash/debounce'` is wrong (default export) and lodash is not a frontend dependency | frontend-next/package.json has no lodash | Remove or correct |
| DOC-366 | Low | `docs/architecture/ADR.md:1` | Maintainability | No owner/last-reviewed | — | Add |
| DOC-367 | Low | `docs/architecture/ADR.md:9 etc.` | Consistency | Dates as "July 2026" (month only); other docs ISO | — | ISO dates |
| DOC-368 | Low | `docs/architecture/API_VERSIONING.md:26-27` | Accuracy | OK: API-Version: 1 header is set | backend/middleware/apiVersion.ts:7 | — |
| DOC-369 | Low | `docs/architecture/C4.md:4,88` | Consistency | Two different "Last updated" lines (August 2026 / September 2026) | lines 4 and 88 | One ISO date |
| DOC-370 | Low | `docs/architecture/ERD.md:10-92` | Accessibility | ASCII-art diagram without text alternative | — | Mermaid erDiagram + table |
| DOC-371 | Low | `docs/architecture/MOBILE_STRATEGY.md:145-173` | Code samples | Sample references backend/routes/push.js (now .ts) and a push_subscriptions.token/platform schema that does not exist (endpoint/p256dh/auth) | ERD.md:80; backend/routes/push.ts | Mark as illustrative; align schema |
| DOC-372 | Low | `docs/architecture/MOBILE_STRATEGY.md:219` | Accuracy | Play Store screenshot "Wallet with Chapa/Stripe"; wallet top-up retired | wallet.ts:117 walletRetired | Remove |
| DOC-373 | Low | `docs/architecture/MOBILE_STRATEGY.md:25` | Accuracy | FID listed as a Core Web Vital (replaced by INP in March 2024); SOP.md:899 uses INP | — | Replace with INP |
| DOC-374 | Low | `docs/architecture/MOBILE_STRATEGY.md:68` | Accuracy | bubblewrap init uses https://nodbusiness.app/manifest.json; production domain undecided (app is served at nodbusiness.vercel.app) | — | Use the decided domain |
| DOC-375 | Low | `docs/architecture/PLATFORM_ENGINEERING.md:1-299` | Structure | Largely general industry essay; overlaps strategy/SCALING_STRATEGY.md and infrastructure/SCALING_PLAN.md | — | Move to strategy/ or trim |
| DOC-376 | Low | `docs/architecture/PLATFORM_ENGINEERING.md:177` | Accuracy | "Render provides … zero-downtime rolling deploys" on the free plan the backend uses — Needs verification | render.yaml:41 plan: free | Verify plan features |
| DOC-377 | Low | `docs/architecture/PLATFORM_ENGINEERING.md:45,95,121` | Accuracy | Unsourced, dated external figures ("deploy every 11.7 seconds" is a 2011 statistic; "250,000+ engineers" at Alibaba); Needs verification | — | Cite sources with dates or remove |
| DOC-378 | Low | `docs/backend/API.md:1083-1092` | Accuracy | The 503 row says "Stripe/AI not configured"; Stripe checkout is retired (410), so the example is stale | orders.ts:43-44 platformCollectionRetired | Drop "Stripe" from the 503 row |
| DOC-379 | Low | `docs/backend/DATABASE.md:125` | Accuracy | Names `crud.js`; the file is `backend/utils/crud.ts` | backend/utils/crud.ts | Fix the path |
| DOC-380 | Low | `docs/backend/SECURITY.md:244` | Accuracy | The roadmap lists "in-memory-only access token" as a top remaining item, while line 53 of the same file says it is done | SECURITY.md:53; frontend-next client.ts:22 | Remove the item from the roadmap |
| DOC-381 | Low | `docs/backend/SUBSCRIPTIONS.md:1-4` | Maintainability | No last-reviewed date or owner | File header | Add owner and last-reviewed date |
| DOC-382 | Low | `docs/best-practice/architecture.md:87-93; quality.md:54-61` | Accuracy | The checklists still mark completed work as to-do: "Add docs/best-practice/README.md" (it exists), "Add backend service layer under backend/services/" (it exists), and "Add a GitHub Actions workflow" (ci.yml runs lint, typecheck, tests and build). The guides are generic and never reference this repo's real gates (CONTRIBUTING, ENGINEERING_STANDARDS) | ls docs/best-practice, backend/services, .github/workflows/ci.yml | Tick the finished items; link the guides to CONTRIBUTING.md and ENGINEERING_STANDARDS.md, or fold them in |
| DOC-383 | Low | `docs/brand/PR_STRATEGY.md:179` | Compliance | The crisis framework requires regulatory notification only "if GDPR applies". It omits Ethiopia's Personal Data Protection Proclamation 1321/2024, which applies in the primary market (Needs verification of the notification timeline) | docs/compliance/ETHIOPIA* (round-1 findings) | Point to the breach-notification runbook |
| DOC-384 | Low | `docs/compliance/DATA_GOVERNANCE.md:1-5; AML_KYC_POLICY.md:1-5` | Maintainability | No last-reviewed date or version; "reviewed annually" with no record of a review | Headers | Add owner, version and review date |
| DOC-385 | Low | `docs/compliance/ETHIOPIA_DATA_PROTECTION.md:210-212, 269-271, 287-303` | Structure | Section numbers repeat (two §9, two §12, two §13) | Headings | Renumber |
| DOC-386 | Low | `docs/compliance/GDPR_AUDIT.md:184-200, 213-232` | Structure | Duplicate section numbers (two §9, two §10) | Headings | Renumber |
| DOC-387 | Low | `docs/compliance/LEGAL_COMPLIANCE_CHECKLIST.md:1` | Clarity | The file name says "checklist", the title says "Regulatory Compliance Guide", and it overlaps REGULATORY_MAP.md | Line 1; compliance/REGULATORY_MAP.md | Merge with REGULATORY_MAP or rename |
| DOC-388 | Low | `docs/compliance/SOC2_ROADMAP.md:167, 179, 192, 205` | Structure | Duplicate section numbers: two sections numbered 6 and two numbered 7 | Lines cited | Renumber |
| DOC-389 | Low | `docs/decisions/README.md:30-37` | Completeness | The index lists 6 decision files but leaves out subscription-tiers-decisions.md, which is in the folder | ls docs/decisions | Add the missing row |
| DOC-390 | Low | `docs/decisions/platform-model-decisions.md:4` | Maintainability | Still says "Status: Accepted. Implementation pending", but §1 is implemented: platform collection returns 410 and commission is 0. Readers cannot tell which sections have shipped | backend/middleware/platformCollectionRetired.ts:14; commission.ts:26 | Add a per-section implementation status |
| DOC-391 | Low | `docs/decisions/product-reviews-decisions.md:207, 216-217, 255-259` | Accuracy | The decision record is from the Vite era. It says "the frontend has no test runner" and "the project uses Vite … existing vite.config.js", and the tests assert `to="/profile/:seller_id"` (a React Router prop). Today the frontend is Next.js with vitest.config.mts. Useful as history, but with no "historical" marker it misleads | ls frontend-next (vitest.config.mts, no vite.config.js) | Add a status line: "Historical (pre-Next.js migration)" |
| DOC-392 | Low | `docs/decisions/showroom-external-api-decisions.md` | Accuracy | Refers to Node 18; the runtime is Node 22 | docscheck version_mismatch | Update |
| DOC-393 | Low | `docs/decisions/showroom-external-api-decisions.md:530-534` | Accuracy | Leaves the HTTP client open ("node-fetch or built-in fetch … axios acceptable") with no record of which was chosen | backend/services/proxyGateway.ts | Record the client actually used |
| DOC-394 | Low | `docs/decisions/showroom-external-api-implementation.md (file refs)` | Accuracy | The 1,262-line implementation record (dated "2025") cites seven files with a .js extension (backend/services/credentialEncryption.js, ssrfValidator.js, rateLimiter.js, proxyGateway.js; routes/externalSources.js, proxy.js); the files exist as .ts, so links and searches fail | backend/services/*.ts and routes/externalSources.ts, proxy.ts exist; the .js names do not | Update the extensions and the date |
| DOC-395 | Low | `docs/decisions/showroom-external-api-implementation.md:210-222, 441` | Accuracy | The SSRF range table lists 9 entries and leaves out ranges the code blocks (0/8, CGNAT, fc00::/7, fe80::/10). Step 11 falls back to TTL 300 when ttl_seconds < 1, while Decision 6.2 says "use whatever is stored" | backend/services/ssrfValidator.ts:80-97; decisions.md:367-387 | Sync the table with the code; reconcile the TTL fallback with Decision 6.2 |
| DOC-396 | Low | `docs/finance/FINANCIAL_CONTROLS.md:116, 302; FINANCIAL_MODEL.md:156-192` | Structure | The finance@nodbusiness.com address is on an unowned domain. The "supersedes FINANCIAL_MODEL §6" note is ambiguous because FINANCIAL_MODEL has two sections numbered 6 (Funding and Cap Table) | Lines cited | Renumber; use the real contact |
| DOC-397 | Low | `docs/frontend/COMPONENTS.md:83, STATE_MANAGEMENT.md:93` | Accuracy | Both name `entities.*` helpers without saying where they live; new engineers cannot find them | No path given | Add the import path |
| DOC-398 | Low | `docs/growth/COMPETITIVE_ANALYSIS.md:5, 45, 58, 95, 124, 148-151` | Accuracy | Competitor figures are undated and unsourced (WeChat 1.3B, Gojek 190M+, Telebirr 30M+; Telebirr reported over 50M users in 2025, Needs verification). "Platform commission model" is listed as our opportunity, though commission is retired. "Ama Platform (Ethiopia)" is asserted to be weaker with no evidence (Needs verification it exists) | backend/routes/commission.ts:26 | Date and source every figure; remove the commission line |
| DOC-399 | Low | `docs/growth/INTERNATIONALISATION.md:53, 108-110, 137` | Code samples | The how-to path AppLayout.tsx is under components/layout/. "All prices stored in ETB" with Stripe at "~0.008" isn't reflected in a currency column (products.price NUMERIC with no currency) (Needs verification). The calendar sample imports an uninstalled package | frontend-next/components/layout/AppLayout.tsx; backend/db/migrate.js:144 | Fix the path; state the currency model |
| DOC-400 | Low | `docs/growth/PARTNERSHIP_STRATEGY.md:32, 42, 106, 111-120, 155` | Accuracy | The partnership plan proposes USAID grants and a "Supported by USAID" badge (USAID was dismantled in 2025; Needs verification). It offers Telebirr "exclusive primary payment" (conflicts with the Chapa/Stripe integration) and affiliate commission to influencers, uses the undated "30M+ users" figure, and offers a "Free Pro subscription" for a tier whose features differ from the docs | backend/lib/subscriptionPlans.ts | Date the figures; remove the USAID dependency; align tier names |
| DOC-401 | Low | `docs/infrastructure/CDN_AND_STORAGE.md:4, 239, 270-274` | Maintainability | Dated August 2026. It references a "Railway worker" (Railway isn't in the stack), and lists ClamAV and EXIF stripping as security measures with no status or link to their implementation | grep Railway (no config) | Mark these as future work with status; date the page |
| DOC-402 | Low | `docs/infrastructure/SCALING_PLAN.md:85-89, 162; SCALABILITY_PLAN_GROWTH.md:80` | Accuracy | Both plans state that REDIS_URL activates a "rate-limit store"/"Redis-backed rate limiting"; rate limiting always uses memory | backend/index.ts:250-256 | Remove |
| DOC-403 | Low | `docs/investor/, finance/, growth/, people/, patent/ (34 files)` | Maintainability | 27 of these 34 business docs are dated August 2026 or undated, and none has an owner | Header scan | Add owner and review date; review after any business-model decision |
| DOC-404 | Low | `docs/investor/FUNDRAISING_STRATEGY.md:95-96, 136, 151, 201-202, 228` | Accuracy | The fundraising guide uses outdated investor facts (each Needs verification): YC "$500K for ~7%" (the YC deal is $125K for 7% plus a $375K uncapped SAFE), "500 Startups Africa", "USAID DIV", "Sequoia Capital India" (spun out as Peak XV in 2023), and AngelList at angel.co. The guide is undated | Lines cited | Date it and refresh the investor list |
| DOC-405 | Low | `docs/investor/legal/CONVERTIBLE_NOTE_GUIDE.md:143-149` | Accuracy | The guide says YC provides a convertible-note template alongside the SAFE at ycombinator.com/documents (Needs verification; YC publishes SAFEs only). The NVCA, Cooley GO and WSGR links are undated | Lines cited | Verify the links; date the guide |
| DOC-406 | Low | `docs/investor/legal/SHAREHOLDER_AGREEMENT.md:222-224 vs 262` | Consistency | The guide calls single-trigger acceleration "PREFERRED for founders", then lists "Double trigger acceleration" under "FIGHT HARD FOR". A founder negotiating from it would argue against their own interest | Lines cited | Fix the priority matrix |
| DOC-407 | Low | `docs/legal/COOKIE_POLICY.md:3, 188` | Clarity | A public policy is marked "Confidential — Internal Use Only", and its effective date (October 2026) is later than its "Last Updated" date (August 2026) | Lines 3-6, 188 | Drop the internal classification; fix the dates |
| DOC-408 | Low | `docs/legal/PRE_LAUNCH_PROTECTION.md:713` | Accuracy | Needs verification: says Ethiopian data protection registration is "with EIPA" (the intellectual property authority); ETHIOPIA_DATA_PROTECTION names a different regulator | ETHIOPIA_DATA_PROTECTION.md | Have counsel confirm the regulator |
| DOC-409 | Low | `docs/legal/PRIVACY_POLICY.md:124, 141` | Structure | Two sections are numbered 6 (Your Rights, Children's Privacy), which shifts every later number; the DPO is "[Name]" with phone "+251-XXX-XXXX" (lines 222-224) | Lines cited | Renumber; fill or remove the placeholders before publishing |
| DOC-410 | Low | `docs/legal/REFUND_POLICY.md:200, 213` | Structure | Two sections are numbered 10 | Lines cited | Renumber |
| DOC-411 | Low | `docs/legal/SELLER_AGREEMENT.md:144; REFUND_POLICY.md:188` | Accuracy | Needs verification by counsel: cites ERCA (reorganised as the Ministry of Revenues in 2018) and "Consumer Protection Proclamation No. 677/2010" (replaced by Trade Competition and Consumer Protection Proclamation 813/2013) | Public sources | Have counsel confirm current authorities and citations |
| DOC-412 | Low | `docs/operations/BACKUPS.md:13` | Accuracy | "Supabase R2" is not a product; the script uploads to Cloudflare R2 when configured, otherwise to local disk | backend/scripts/backup-database.js:6,122-124 | Write "Cloudflare R2 (if configured) or local disk" |
| DOC-413 | Low | `docs/operations/DEPLOYMENT.md:3` | Consistency | "September 22, 2026" date style | Line 3 | Use ISO 8601 |
| DOC-414 | Low | `docs/operations/ENVIRONMENT_VARIABLES.md:3` | Consistency | Date written as "November 24, 2026", while other docs use ISO dates | Line 3 | Use ISO 8601 |
| DOC-415 | Low | `docs/operations/TECHNICAL_DEBT.md:14, 28, 92` | Accuracy | Resolved items cite `.js` files that are now `.ts` (auth.js, wallet.js, index.js) | backend/routes/*.ts | Note "(now .ts)", or update the paths |
| DOC-416 | Low | `docs/patent/COMPETITIVE_PATENT_ANALYSIS.md:1; patent/provisional/PATENT_1..3*.md:1; strategy/LAUNCH_PREPARATION_GUIDE.md` | Accessibility | Several H1 headings per file break the heading hierarchy that screen-reader navigation relies on | autocheck multiple_h1 | One H1 per file |
| DOC-417 | Low | `docs/patent/filings/FILING_TRACKER.md:145, 215, 250, 267, 291-292, 304-307` | Accuracy | The patent IDs are mixed up in the cost summary: "Full utility (PAT-002, 004, 006)" though PAT-006 is the PCT; "PCT (PAT-007)" though PAT-007 is a provisional. The copyright fee is the $65 standard fee mislabelled "single-author" (company work-for-hire isn't eligible for single application). NDA PDFs are listed at /docs/legal/ndas/, which doesn't exist (and signed NDAs shouldn't go in Git). "Ethiopian Revenue Authority" is now the Ministry of Revenues | Lines cited | Fix the IDs; store NDAs outside the repo |
| DOC-418 | Low | `docs/patent/prior_art/PRIOR_ART_SEARCH.md:42, 110, 144-145, 194` | Accuracy | patft.uspto.gov was retired in 2022 and replaced by USPTO Patent Public Search. Apple's 85% rate applies to developers earning under $1M (Small Business Program) and to subscriptions after year one, not "(>$1M)". The cited patent numbers US10,867,119, US9,483,557 and US12596558B2 are given without links or titles (Needs verification) | USPTO retirement notice (Needs verification for the patent numbers) | Replace the URL; correct the Apple tier; link each cited patent |
| DOC-419 | Low | `docs/patent/provisional/PATENT_1_AI_PRICING.md:4-9, 187-214` | Compliance | The Patent 1 draft claims a pricing method built from generic weighted signals with no technical improvement recited. That is a high §101 (Alice) eligibility risk the draft doesn't mention (Needs verification by counsel). It names the unregistered "Nodbusiness Technologies PLC" as assignee and dates conception to August 2026 for a feature that isn't built | frontend-next/lib/legalIdentity.ts:12; docs/patent/README.md:57 | Add an eligibility analysis section; leave the assignee as TBD until incorporation |
| DOC-420 | Low | `docs/people/COMPENSATION_BANDS.md:38-235; EQUITY_PLAN.md:83-305` | Structure | Section numbering is broken (## 2 contains ### 4.1; "## 2. Location", "## 3" twice, "## 4" three times, "## 5" and "## 6" repeated). The L6 bands are lower than L5 in product, growth and security | Lines cited | Renumber; fix the band inversion |
| DOC-421 | Low | `docs/people/CULTURE.md:58 vs CULTURE_DECK.md:136; CULTURE.md:84 vs CULTURE_DECK.md:126; HIRING_PLAN.md:120-181` | Consistency | The two culture docs disagree: core hours are 10:00–16:00 vs 10am–3pm EAT, 360 reviews are annual vs bi-annual, offsites are annual vs quarterly. Section numbering repeats (## 4 ×2, ## 5 ×6, ## 6 ×4 in CULTURE_DECK; HIRING_PLAN jumps from 3 to 6 ×4) | Lines cited | Merge into one culture doc; renumber |
| DOC-422 | Low | `docs/product/ACCESSIBILITY.md:4, 142-146, 223` | Accuracy | Targets WCAG 2.1 AA, while the repo's a11y-audit skill uses WCAG 2.2 AA. Says `<html lang>` switches to "am" dynamically, but app/layout.tsx:72 hardcodes lang="en" (Needs verification for Amharic pages). `npx @next/bundle-analyzer` is a config plugin, not a CLI | .claude skill a11y-audit; frontend-next/app/layout.tsx:72 | Align on WCAG 2.2; document how lang is set; use ANALYZE=true with the plugin |
| DOC-423 | Low | `docs/product/FEATURE_FLAGS.md` | Completeness | The `stories` flag (FF_STORIES, default on) exists in code but is not in the flag catalogue | backend/lib/featureFlags.ts `stories`; ENVIRONMENT_VARIABLES.md:171 | Add it |
| DOC-424 | Low | `docs/product/ROADMAP.md:76; PRD.md:165, 199` | Structure | Two list items are merged onto one line ("…no JS perf impact)- [ ] Playwright…"). PRD-006 comes before PRD-005 | Lines cited | Fix the line break; order the PRDs |
| DOC-425 | Low | `docs/strategy/*.md (12 of 17 top-level)` | Maintainability | Dated August 2026 or undated | Header scan | Add status (current / historical) and a review date |
| DOC-426 | Low | `docs/strategy/LAUNCH_PREPARATION_GUIDE.md:355, 374, 533` | Security | The guide exposes a personal workstation path (<local path>) and refers to docs/SOP.md and "PRE_LAUNCH_PROTECTION.md" without links (the latter is at docs/legal/PRE_LAUNCH_PROTECTION.md). It also advises emailing a ZIP of the whole source code to family members, which conflicts with the NDA and trade-secret guidance in the same guide | LAUNCH_PREPARATION_GUIDE.md:355,377-381,1210-1215 | Use a repo-relative path; link the docs; advise an encrypted, access-controlled archive instead of email |
| DOC-427 | Low | `docs/strategy/STANDARDS.md:119` | Maintainability | The rule "Max 300 lines per file" is not enforced: 41 source files under backend/ and frontend-next/{app,components} exceed 300 lines. The rule doesn't say whether it applies to existing files | wc -l over backend/ and frontend-next/app,components .ts/.tsx (41 files over 300 lines) | State that it applies to new code only, or add a lint rule (max-lines) |
| DOC-428 | Low | `docs/strategy/v2.4-developer-platform/embed-widget/tasks.md:95-96` | Security | It suggests the non-standard "X-Frame-Options: ALLOWALL" (browsers ignore it). The current config sets DENY globally, so the embed route needs a scoped CSP frame-ancestors override instead. | frontend-next/next.config.ts:84 sets X-Frame-Options DENY; there is no app/embed or public/embed.js | Specify only a per-route Content-Security-Policy frame-ancestors setting and drop ALLOWALL. |
| DOC-429 | Low | `docs/support/CRISIS_COMMUNICATION.md:1-5; CUSTOMER_SUPPORT_FRAMEWORK.md:1-5` | Maintainability | No date or version header | Lines 1-5 | Add Last-reviewed dates |
| DOC-430 | Low | `docs/trust-safety/COMMUNITY_STANDARDS.md:227` | Clarity | "See our full appeals process in the Trust & Safety Framework document" is plain text, not a link | Line 227 | Link TRUST_SAFETY_FRAMEWORK.md#appeals |
| DOC-431 | Low | `docs/trust-safety/CONTENT_MODERATION_OPS.md:1-5` | Maintainability | No date, version or owner header (other T&S files have them) | Lines 1-5 | Add a Last-reviewed date |
| DOC-432 | Low | `docs/trust-safety/MODERATION_POLICY.md:128, 137, 196, 228, 242, 266, 317` | Structure | Duplicate section numbers: 3.4 twice, 4 twice, 5 three times, 6 twice | Lines cited | Renumber |
| DOC-433 | Low | `docs/trust-safety/SPAM_PREVENTION.md:176, 222, 267, 301, 333, 359` | Structure | Duplicate section numbers: 5, 6 and 7 each appear twice | Lines cited | Renumber |
| DOC-434 | Low | `docs/trust-safety/TRUST_SAFETY_FRAMEWORK.md:113, 166` | Accuracy | Points to "fraud_prevention.md" (the file is FRAUD_PREVENTION.md, and it is plain text, not a link). Says permanent bans block email and IP from re-registering; no IP or email block list exists in code (Needs verification) | ls docs/trust-safety; grep finds no banned_ip or blocked_email | Link FRAUD_PREVENTION.md; state the actual ban behaviour |
| DOC-435 | Low | `docs/trust-safety/TRUST_SAFETY_STRATEGY.md:195, 217, 263, 276` | Structure | Duplicate section numbers: two sections numbered 8 and two numbered 10 | Lines cited | Renumber |
## 5. Docs vs code mismatches

Each row is a contradiction between a doc and the code (or the live system). The "Finding" column links back to section 4.

| # | Doc says | Doc location | Code / system says | Code location | Finding |
|---|---|---|---|---|---|
| M01 | Order checkout through Stripe/Chapa is live | `architecture/SEQUENCE_DIAGRAMS.md:56-75; architecture/DATA_FLOW.md:58-94; backend/PAYMENT_INTEGRATION.md:40-340` | `POST /api/orders/checkout/session` and `/checkout/chapa` return `410 PLATFORM_COLLECTION_RETIRED` | `backend/routes/orders.ts:43-44; backend/middleware/platformCollectionRetired.ts:14` | DOC-004 |
| M02 | Wallet top-up, debit and refund are live controls | `backend/SECURITY.md:206-219; strategy/TECHNICAL_ARCHITECTURE.md:108` | Wallet top-up/debit/refund return 410; only withdraw is open | `backend/routes/wallet.ts:23, 117, 144, 157` | DOC-049 |
| M03 | Platform commission is 3% (or 5–6%) | `product/SELLER_HANDBOOK.md:240; legal/SELLER_AGREEMENT.md:69; architecture/CURRENCY_AND_COMMISSION.md; growth/MONETIZATION.md:67; product/NORTH_STAR.md:171` | Commission rate is 0 | `backend/routes/commission.ts:26 (`rate: 0`)` | DOC-013 |
| M04 | `COMMISSION_RATE` env var sets the rate | `operations/ENVIRONMENT_VARIABLES.md:140` | No code reads `COMMISSION_RATE` | `grep `process.env` in backend/` | DOC-279 |
| M05 | Mewacho group-collection API (9 endpoints + webhook) | `backend/API.md:1094-1230; architecture/SEQUENCE_DIAGRAMS.md:85, 92; ONBOARDING.md:14, 135, 142, 146-147` | No Mewacho route, client or view exists | `backend/index.ts (no `/api/mewacho` mount); backend/routes/` | DOC-045 |
| M06 | JWT RS256, 7-day access token, token in localStorage | `architecture/DATA_FLOW.md:38-48; strategy/SECURITY_ARCHITECTURE.md:56` | HS256 default (`jwt.sign` without algorithm), 15-min access token in memory, 7-day refresh cookie | `backend/routes/auth.ts:135-146; frontend-next/lib/api/client.ts:22` | DOC-036 |
| M07 | `JWT_EXPIRES_IN` sets the refresh lifetime | `operations/ENVIRONMENT_VARIABLES.md:39` | Code reads `JWT_REFRESH_EXPIRES_IN` | `backend/routes/auth.ts:146` | DOC-090 |
| M08 | `VAPID_EMAIL` sets the push contact | `operations/ENVIRONMENT_VARIABLES.md:153` | Code reads `VAPID_SUBJECT` | `backend/routes/push.ts:13` | DOC-278 |
| M09 | Rate limiting is Redis-backed; no Redis means no rate limiting | `backend/SECURITY.md:153; operations/ENVIRONMENT_VARIABLES.md:77; operations/MONITORING.md:246` | Always an in-memory store per instance | `backend/index.ts:250-256` | DOC-047 |
| M10 | No Redis means no JWT revocation | `operations/ENVIRONMENT_VARIABLES.md:77; operations/TECHNICAL_DEBT.md:53` | Revocation falls back to Postgres `auth_security_state` | `backend/middleware/auth.ts:145; migrate60.js` | DOC-092 |
| M11 | Email is sent by Resend; SMTP "not currently used" | `README.md:6; operations/ENVIRONMENT_VARIABLES.md:56-71; operations/DEPLOYMENT.md:226` | Live `/health` reports `email: smtp`; mailer sends Resend → SMTP fallback → dev console | `backend/utils/mailer.ts:69-96; live /health 2026-12-04` | DOC-091 |
| M12 | Without an email provider, the OTP prints to the terminal | `ONBOARDING.md:111` | The template key `re_xxxx…` makes Resend fail and `sendEmail` throws before the dev OTP log; registration answers 503 | `backend/.env.example:80; backend/utils/mailer.ts:69-77, 116-119; backend/routes/auth.ts:310-316` | DOC-001 |
| M13 | Storage is Cloudflare R2 | `infrastructure/README.md:4; infrastructure/DEPLOYMENT_GUIDE.md:3; infrastructure/CDN_AND_STORAGE.md:25; architecture/ADR.md (ADR-009); backend/API.md:1036` | Live storage is Supabase; R2 is not configured | `live /health `storage: supabase`; operations/ENVIRONMENT_VARIABLES.md:99` | DOC-071 |
| M14 | Production runs on Oracle Cloud + Coolify + Cloudflare Pages | `operations/RUNBOOKS.md:7; operations/ON_CALL.md; infrastructure/MONITORING_STACK.md:4; infrastructure/NETWORKING.md:4; infrastructure/LAUNCH_CHECKLIST.md:36-40` | Render (Docker, free plan) + Vercel | `render.yaml:18-41; .github/workflows/deploy.yml` | DOC-012 |
| M15 | Frontend hosted on Cloudflare Pages | `backend/SECURITY.md:95 (+8 other docs)` | Vercel | `operations/VERCEL_SETUP.md; deploy.yml` | DOC-201 |
| M16 | Production API at `api.nodbusiness.app` | `backend/API.md:5; operations/RUNBOOKS.md:45; operations/ON_CALL.md:126` | Live API is on the onrender.com host | `render.yaml; live /health` | DOC-046 |
| M17 | Errors are `{ "error" }` | `backend/API.md:8, 1076-1078` | Helper returns `{ error, code }` | `backend/lib/apiError.ts:43` | DOC-188 |
| M18 | Upload gaps: no magic-byte check; SVG accepted | `backend/SECURITY.md:169-173` | Content-signature check (415 `MAGIC_BYTE_MISMATCH`); no SVG type | `backend/routes/upload.ts:79-82` | DOC-048 |
| M19 | Auth limiter covers login and register only | `backend/SECURITY.md:155-159` | 11 auth routes have their own limits | `backend/index.ts:262-273` | DOC-197 |
| M20 | `dev-credentials.json` is tracked in Git | `backend/SECURITY.md:236` | Not tracked | ``git ls-files`` | DOC-198 |
| M21 | 2FA (TOTP) not implemented | `architecture/THREAT_MODEL.md:52` | TOTP MFA routes exist | `backend/routes/mfa.ts; backend/index.ts:353` | DOC-043 |
| M22 | Live location is an Enterprise feature | `backend/SUBSCRIPTIONS.md:239-242` | Pro tier only | `backend/lib/subscriptionPlans.ts:35` | DOC-050 |
| M23 | Migration count 90; create `migrate9.js` next | `backend/DATABASE.md:5, 81` | 93 files up to migrate92.js; migrate9.js exists | `backend/db/` | DOC-194 |
| M24 | UUID primary keys everywhere; no soft deletes | `backend/DATABASE.md:117, 123` | BIGSERIAL in migrate36/70/72; users soft-deleted via `deleted_at` | `backend/db/migrate54.js; backend/routes/auth.ts:1081` | DOC-191 |
| M25 | Global state is React Context only | `frontend/STATE_MANAGEMENT.md:24-42` | A Zustand store with five slices persists auth to sessionStorage | `frontend-next/store/index.ts` | DOC-067 |
| M26 | `components/tasks/` exists; hooks named `use-*` | `frontend/COMPONENTS.md:55, 121` | No tasks folder; hooks mostly camelCase | `frontend-next/components/; frontend-next/hooks/` | DOC-228 |
| M27 | Locales in `locales/<lang>/<ns>.json`; `npm run i18n:check` | `product/LOCALIZATION.md:69-87, 178` | Flat `locales/{en,am,fr,sw}.json`; no such script | `frontend-next/locales/; frontend-next/package.json` | DOC-313 |
| M28 | Keploy record/replay works | `operations/KEPLOY.md:26, 39` | Scripts run `node index.js`, which does not exist | `backend/package.json `test:keploy:*`` | DOC-093 |
| M29 | Data-rights endpoints `/api/v1/user/*`, `/api/user/export` | `compliance/GDPR_AUDIT.md:80-84; strategy/SECURITY_ARCHITECTURE.md:270-272; strategy/DATA_STRATEGY.md:146-147` | `GET /api/auth/me/export`, `DELETE /api/auth/me` | `backend/routes/auth.ts` | DOC-057 |
| M30 | Coupon toggle is `POST` | `architecture/API_VERSIONING.md:99` | Method differs in code | `backend/routes/coupons.ts` | DOC-030 |
| M31 | Patents 1–3 have implementation files and passing tests | `patent/FILING_PACKAGE.md:111-116` | Files and tests do not exist | `backend/services/ (only 5 files, none of them)` | DOC-095 |
| M32 | CSAM scanning by PhotoDNA on all uploads | `trust-safety/TRUST_SAFETY_FRAMEWORK.md:98 (+4 docs)` | No CSAM or hash-matching integration | `backend/, frontend-next/ (grep)` | DOC-121 |
| M33 | Sub-processors: Neon, Railway, SendGrid, Firebase, Flutterwave | `legal/PRIVACY_POLICY.md:60, 92-94; legal/DPA_TEMPLATE.md:103-112; compliance/GDPR_AUDIT.md:127-136` | Supabase, Render, Vercel, Upstash, Resend/SMTP, Sentry, Gemini/OpenAI/Anthropic | `live /health; ENVIRONMENT_VARIABLES.md; views/ServiceAgreement.tsx` | DOC-009 |
| M34 | Seller agreement bans off-platform payment | `legal/SELLER_AGREEMENT.md:125` | Direct orders are paid to the seller off-platform by design | `backend/routes/directOrders*; decisions/platform-model-decisions.md §1` | DOC-010 |
| M35 | Docker Compose quick start works as written | `ONBOARDING.md:114-121` | Compose needs `backend/.env` and never runs migrations | `docker-compose.yml:66-74` | DOC-018 |
| M36 | Amharic is 100% complete; French and Swahili missing | `growth/INTERNATIONALISATION.md:30-39` | am.json has about 26% of en.json keys; fr.json and sw.json exist | `frontend-next/locales/*.json; frontend-next/lib/i18n.ts:10` | DOC-068 |
| M37 | Register the Chapa webhook at `/api/mewacho/webhook` | `infrastructure/SCALING_PLAN.md:46-55` | Chapa webhook is `POST /api/subscriptions/webhook/chapa` | `backend/routes/subscriptionsEtb.ts:9,82; backend/index.ts:406` | DOC-077 |
| M38 | Trade Secret #5 (templates, taxonomy) is not exposed publicly | `patent/TRADE_SECRET_REGISTER.md:174-199` | The modules are imported by "use client" components, so they ship in the public JS bundle | `frontend-next/components/business/BusinessTypePicker.tsx; components/showroom/BuilderForm.tsx` | DOC-097 |
| M39 | v1.3 cart checkout plans platform checkout through Stripe/Chapa | `strategy/v1.3-marketplace/README.md:32, 44` | Both checkout endpoints are wrapped in `platformCheckoutRetired` | `backend/routes/orders.ts:336, 684` | DOC-331 |
| M40 | Orders are sharding-ready on `orders.showroom_id` | `strategy/SCALING_STRATEGY.md:49-57` | The orders table has no `showroom_id` column | `backend/db/migrate*.js (orders CREATE/ALTER)` | DOC-327 |
| M41 | Validation with Zod; state with Redux Toolkit | `strategy/TECHNICAL_ARCHITECTURE.md; strategy/SECURITY_ARCHITECTURE.md` | No zod in either package; Zustand + React Query in the frontend | `backend/package.json; frontend-next/package.json` | DOC-109 |
| M42 | CI runs CodeQL, Trivy, TruffleHog and SBOM generation | `strategy/SECURITY_ARCHITECTURE.md:309-334; strategy/OPERATIONAL_EXCELLENCE.md` | Workflows: ci, deploy, docs-sync, e2e-messaging, scheduled-jobs, supabase-keepalive, db-migrate-to-supabase; none runs those scanners | `.github/workflows/` | DOC-108 |
| M43 | Failed deploys auto-roll back; 15 named runbooks exist | `strategy/OPERATIONAL_EXCELLENCE.md:232-256` | Health failure only sends a Telegram alert; no `runbooks/*.md` files exist | `.github/workflows/deploy.yml:351` | DOC-105 |
| M44 | Business API keys and webhooks are "Not Started" and will live at `/api/developer/*` | `strategy/v2.4-developer-platform/api-keys/tasks.md:3, 61-67; webhooks/tasks.md:3, 120-127` | Shipped at `/api/business-api-keys` and `/api/business-webhooks` | `backend/index.ts:409-410; backend/routes/businessApiKeys.ts` | DOC-334 |

**Mechanical cross-checks (all hand-written docs):** 124 endpoint references in 33 files do not match a route (66 are in deferred `strategy/` plans; after re-check, 2 hits were false positives); 134 backticked repo paths do not exist; 21 documented env vars are not read by any code; 8 version statements disagree with package.json (e.g. Tailwind v3 in growth/INTERNATIONALISATION.md, while 4.3.2 is installed).

## 6. Missing documentation

### 6.1 Environment variables read by code but absent from `operations/ENVIRONMENT_VARIABLES.md` (54)

Some appear in other docs (e.g. `JOBS_SECRET` in backend/API.md:721), but none is in the canonical env reference.

`ADMIN_EMAIL` (backend), `ADMIN_NEW_PASSWORD` (backend), `ADMIN_ONLY_MODE` (backend), `AI_CHAT_LIMIT_PER_HOUR` (backend), `AI_GENERATE_LIMIT_PER_HOUR` (backend), `ALLOW_DEMO_CLEANUP` (backend), `ALLOW_DEMO_MIGRATIONS` (backend), `ALLOW_DEMO_SEED` (backend), `ALLOW_DEV_ACCOUNT_BOOTSTRAP` (backend), `ALLOW_E2E_SEED` (frontend-next), `ALLOW_LOCAL_ADMIN_RESET` (backend), `API_PROXY_SECRET` (backend,frontend-next), `BACKUP_FILE` (backend), `BACKUP_VERIFY_DATABASE_URL` (backend), `BUSINESS_SUBSCRIPTION_SCHEDULE_ENABLED` (backend), `CHAPA_WEBHOOK_SECRET` (backend), `CLOUDFLARE_ACCOUNT_ID` (backend), `CLOUDFLARE_AI_TOKEN` (backend), `DATABASE_SCHEMA` (backend), `DATABASE_URL_REQUIRE_TLS` (backend), `DEMO_DATABASE_URL` (backend), `DEMO_DATABASE_URL_REQUIRE_TLS` (backend), `DEMO_DB_SCHEMA` (backend), `DEMO_DB_SSL_CA_FILE` (backend), `DEMO_ENABLED` (backend), `DEMO_SESSION_SECRET` (backend), `DIGEST_SCHEDULE_ENABLED` (backend), `DIRECT_ORDER_EXPIRY_ENABLED` (backend), `DOTENV_CONFIG_QUIET` (backend), `E2E_ADMIN_EMAIL` (frontend-next), `E2E_ADMIN_PASSWORD` (frontend-next), `E2E_ALLOW_API_MOCKS` (frontend-next), `E2E_BACKEND_URL` (frontend-next), `E2E_CHROME_PATH` (frontend-next), `E2E_FRONTEND_URL` (frontend-next), `E2E_MESSAGING_PASSWORD` (frontend-next), `E2E_SKIP_BACKEND` (frontend-next), `E2E_SKIP_FRONTEND` (frontend-next), `E2E_TEST_EMAIL` (frontend-next), `E2E_TEST_PASSWORD` (frontend-next), `ENABLE_QUEUE_PRODUCERS` (backend), `ENABLE_QUEUE_WORKERS` (backend), `ENABLE_SOCKET_REDIS_ADAPTER` (backend), `ENABLE_STARTUP_CACHE_WARM` (backend), `GEMINI_RETRY_DELAY_MS` (backend), `JOBS_SECRET` (backend), `JWT_REFRESH_EXPIRES_IN` (backend), `NEXT_PUBLIC_SUPABASE_URL` (backend), `PROMO_CHROMIUM` (frontend-next), `STRIPE_TEST_SECRET_KEY` (backend), `STRIPE_TEST_SUBSCRIPTION_WEBHOOK_SECRET` (backend), `STRIPE_TEST_WEBHOOK_SECRET` (backend), `TEST_ACCOUNT_PASSWORD` (backend), `VAPID_SUBJECT` (backend)

### 6.2 Database tables created by migrations but named in neither `backend/DATABASE.md` nor `architecture/ERD.md` (34 of 97)

`app_settings`, `audit_logs`, `barcode_lookups`, `business_api_keys`, `business_creation_blocks`, `business_quick_replies`, `business_subscription_notices`, `business_webhooks`, `comment_reactions`, `conversation_participants`, `demo_session_ai_usage`, `demo_sessions`, `error_events`, `live_locations`, `message_hidden`, `message_reactions`, `order_inventory_reservations`, `pinned_messages`, `post_hidden`, `profile_owner_commission_adjustments`, `profile_owner_commissions`, `profile_owner_payout_items`, `profile_owner_payouts`, `profile_partnership_products`, `profile_partnerships`, `saved_messages`, `showroom_draft_notices`, `showroom_newsletter_signups`, `story_comments`, `story_reactions`, `telemetry_events`, `user_mfa`, `user_mutes`, `user_restricts`

### 6.3 API paths with no hand-written description (119 of 319)

These appear only in the generated `API_REFERENCE.md` / `openapi.json`. This is an upper bound: backend/API.md sometimes writes paths relative to their module (e.g. `/conversations/:id/mute`), so some `messages` paths are covered under a different spelling (Needs verification).

| Module | Count | Paths |
|---|---|---|
| `messages` | 16 | `/api/messages/conversations/:convId/pins`, `/api/messages/conversations/:id/accept`, `/api/messages/conversations/:id/archive`, `/api/messages/conversations/:id/for-me`, `/api/messages/conversations/:id/history`, `/api/messages/conversations/:id/leave`, `/api/messages/conversations/:id/members`, `/api/messages/conversations/:id/members/:userId`, `/api/messages/conversations/:id/mute`, `/api/messages/messages/:id/for-me`, `/api/messages/presence`, `/api/messages/presence/:userId`, `/api/messages/presence/settings`, `/api/messages/saved`, `/api/messages/saved/:id`, `/api/messages/search` |
| `admin` | 12 | `/api/admin/audit-logs`, `/api/admin/orders`, `/api/admin/posts`, `/api/admin/posts/:id`, `/api/admin/products`, `/api/admin/products/:id`, `/api/admin/reports`, `/api/admin/reports/:id`, `/api/admin/users/:id/role`, `/api/admin/users/:id/verify`, `/api/admin/verifications`, `/api/admin/verifications/:userId` |
| `devops` | 8 | `/api/devops/errors`, `/api/devops/errors/:id/resolve`, `/api/devops/errors/:id/to-ticket`, `/api/devops/errors/report`, `/api/devops/errors/resolve-all`, `/api/devops/errors/stats`, `/api/devops/versions`, `/api/devops/versions/:version` |
| `profile-partnerships` | 8 | `/api/profile-partnerships/:id/accept`, `/api/profile-partnerships/:id/decline`, `/api/profile-partnerships/:id/payouts`, `/api/profile-partnerships/:id/terminate`, `/api/profile-partnerships/business/:businessId/products`, `/api/profile-partnerships/mine`, `/api/profile-partnerships/my-commissions`, `/api/profile-partnerships/payouts` |
| `auth` | 7 | `/api/auth/demo`, `/api/auth/demo/exit`, `/api/auth/demo/reset`, `/api/auth/onboarding-mode`, `/api/auth/resend-otp`, `/api/auth/update-name`, `/api/auth/workspace` |
| `social` | 6 | `/api/social/block/:userId`, `/api/social/mute/:userId`, `/api/social/people`, `/api/social/privacy`, `/api/social/relationship/:userId`, `/api/social/restrict/:userId` |
| `stories` | 6 | `/api/stories/`, `/api/stories/:id`, `/api/stories/:id/comments`, `/api/stories/:id/reactions`, `/api/stories/:id/view`, `/api/stories/user/:userId` |
| `price-alerts` | 4 | `/api/price-alerts/:productId`, `/api/price-alerts/check/:productId`, `/api/price-alerts/price-alerts`, `/api/price-alerts/price-alerts/:productId` |
| `showrooms` | 4 | `/api/showrooms/:id/doctor`, `/api/showrooms/:id/newsletter`, `/api/showrooms/:id/recheck/:sectionKey`, `/api/showrooms/sitemap-data` |
| `hashtags` | 3 | `/api/hashtags/:name`, `/api/hashtags/:name/posts`, `/api/hashtags/trending` |
| `push` | 3 | `/api/push/subscribe`, `/api/push/unsubscribe`, `/api/push/vapid-public-key` |
| `returns` | 3 | `/api/returns/:id/approve`, `/api/returns/:id/reject`, `/api/returns/seller` |
| `saves` | 3 | `/api/saves/check/:targetId`, `/api/saves/my-products`, `/api/saves/toggle` |
| `telegram` | 3 | `/api/telegram/disconnect`, `/api/telegram/notifications`, `/api/telegram/test` |
| `verification` | 3 | `/api/verification/:id/approve`, `/api/verification/:id/reject`, `/api/verification/my-request` |
| `wishlists` | 3 | `/api/wishlists/check/:productId`, `/api/wishlists/price-alerts`, `/api/wishlists/price-alerts/:productId` |
| `ai` | 2 | `/api/ai/generate-description`, `/api/ai/status` |
| `commission` | 2 | `/api/commission/admin/summary`, `/api/commission/my-commissions` |
| `coupons` | 2 | `/api/coupons/mine`, `/api/coupons/use` |
| `moderation` | 2 | `/api/moderation/reports`, `/api/moderation/reports/:id` |
| `notifications` | 2 | `/api/notifications/mark-read`, `/api/notifications/unread-count` |
| `polls` | 2 | `/api/polls/:postId/results`, `/api/polls/:postId/vote` |
| `posts` | 2 | `/api/posts/:id/hide`, `/api/posts/:id/settings` |
| `profiles` | 2 | `/api/profiles/follows`, `/api/profiles/me/follows` |
| `subscriptions` | 2 | `/api/subscriptions/chapa/sandbox`, `/api/subscriptions/chapa/sandbox/pay` |
| `cart` | 1 | `/api/cart/add` |
| `delivery` | 1 | `/api/delivery/order/:orderId` |
| `flags` | 1 | `/api/flags/stories` |
| `friends` | 1 | `/api/friends/mutual` |
| `private-files` | 1 | `/api/private-files/*key` |
| `products` | 1 | `/api/products/mine` |
| `suggestions` | 1 | `/api/suggestions/dismiss/:targetUserId` |
| `trending` | 1 | `/api/trending/warm` |
| `variants` | 1 | `/api/variants/product/:productId` |

### 6.4 Features and workflows found in code without adequate docs

| Item | Code evidence | Where it should be documented |
|---|---|---|
| Zustand app store (auth, cart, feed, notifications, bookmarks; auth persisted to sessionStorage) | `frontend-next/store/index.ts` | frontend/STATE_MANAGEMENT.md |
| Direct-payment model: no funds held, 410 retirement of platform collection | `backend/middleware/platformCollectionRetired.ts; /api/direct-orders` | architecture/C4, DATA_FLOW, SEQUENCE_DIAGRAMS; product/SELLER_HANDBOOK; legal/* |
| Profile-owner partnerships API (8 paths) | `backend/routes/profilePartnerships*` | backend/API.md (product/PROFILE_OWNER_PARTNERSHIPS.md describes rules only) |
| Admin and DevOps APIs (20 paths) | `/api/admin/*, /api/devops/*` | backend/API.md or an admin runbook |
| Scheduled jobs and keep-alive workflows | `.github/workflows/scheduled-jobs.yml, supabase-keepalive.yml; backend/index.ts:488-516` | operations/DEPLOYMENT.md pipeline section; operations/MONITORING.md |
| Demo workspace variables (DEMO_*, ALLOW_DEMO_*) | `backend/ (9 env vars)` | operations/ENVIRONMENT_VARIABLES.md (DEMO_WORKSPACE_DEPLOYMENT.md covers part) |
| E2E test configuration (E2E_* vars, two-person messaging suite) | `frontend-next/playwright.config.ts; e2e-messaging.yml` | ENGINEERING_STANDARDS.md testing section |
| Troubleshooting for local setup (OTP email, migrations, CORS, port 3002) | `n/a: no troubleshooting section exists` | ONBOARDING.md |
| Rollback of database migrations | `migrate-all.js has no down migrations` | infrastructure/MIGRATION_GUIDE.md (states the policy, but has no tested procedure for Render) |

## 7. Onboarding walkthrough result

Path followed: `docs/ONBOARDING.md` → "Quick start" as a new full-stack engineer on a clean machine. Steps were run where safe (no hosted services touched); the email step was reproduced by running `backend/utils/mailer.ts` with the template `.env` values and a stubbed Resend 401 response, so no data left the container.

| Step | Doc instruction | Result | Blocker | Finding |
|---|---|---|---|---|
| 1 | Clone the repo (ONBOARDING.md:47) | Works only for invited accounts: the repository is private and the doc does not say so | Minor | — |
| 2 | Prerequisites: Node 22, Git, Supabase or Postgres 15+ (39-41) | Incomplete: Docker (for compose), psql and an optional Redis are not listed | Minor | DOC-023 |
| 3 | `cp backend/.env.example backend/.env`; set DATABASE_URL to "the Supabase project" (51-55) | Ambiguous: it is not said to create a personal project; read literally, it points at the shared database | **High**: risk to shared data | DOC-023 |
| 4 | `npm install`, `node db/migrate-all.js` (59-60) | Works against a local Postgres (93 migrations, ledger-tracked) | — | — |
| 5 | `npm run dev` → :3001 (66) | Works (`tsx watch index.ts`); "nodemon" in Helpful Commands is wrong | Minor | DOC-137 |
| 6 | Frontend `cp .env.local.example .env.local`, `npm install --legacy-peer-deps`, `npm run dev` → :3002 (70-74) | Works; the duplicate block at 96-112 repeats the step without `--legacy-peer-deps`, which can fail on peer conflicts (.npmrc sets it, so it passes) | Minor | DOC-140 |
| 7 | Register at /register; "OTP prints to the backend terminal" (109-111) | **Fails.** The template sets `RESEND_API_KEY=re_xxxx…`; Resend rejects it, no SMTP is set, `sendEmail` throws, `POST /api/auth/register` answers `503 OTP_DELIVERY_FAILED`, and the dev OTP line (printed after the send) never appears. Reproduced: `RESULT: threw -> Resend error: API key is invalid` | **Critical**: the engineer cannot sign in. Workaround: blank `RESEND_API_KEY` in backend/.env | DOC-001 |
| 8 | Docker Compose alternative (117) | **Fails:** `env_file: ./backend/.env` must exist (not created in this path), and no step runs migrations, so the API starts on an empty schema | **High** | DOC-018 |
| 9 | Read Key Files (127-147) and "Add a new feature" (151-181) | Of the backend key files listed, 6 of 8 paths do not exist (.js → .ts; mewacho removed), plus 3 Mewacho frontend files; the recipe tells you to create `migrate9.js` (exists) and edit `backend/index.js` (missing) | High: wrong mental model on day one | DOC-019 |
| 10 | `npm test` (205) | Fails unless the backend is running (it is an e2e client of :3001); unit tests are `npm run test:unit` | Medium | DOC-138 |

**Time estimate.** With the docs only: about 45–60 minutes to a running app, then **blocked at registration** until the engineer finds the email cause in `backend/utils/mailer.ts` (typically 30–90 more minutes). With the fixes in section 8 (quick wins 1–3): about 30 minutes from clone to a signed-in local account.

## 8. Prioritized action plan

Effort assumes one engineer familiar with the codebase; legal items also need counsel time, which is not included.

### Quick wins (< 1 hour each)

| # | Action | Fixes | Effort |
|---|---|---|---|
| Q1 | Replace the US 988/911 numbers in the crisis protocol with verified Ethiopian emergency and crisis contacts (Needs verification with local authorities before publishing) | DOC-014 | 30 min |
| Q2 | Change every "patents filed", "PLC registered" and "trademark filed" statement in investor and strategy docs to match FILING_TRACKER ("not filed") and legalIdentity.ts ("registration pending") | DOC-008 | 1 h |
| Q3 | Make the ToS price table quote the subscriptionPlans.ts tiers ($1/$5/$10; 100/500/1,000 ETB) or link to the pricing page instead of restating prices | DOC-011 | 20 min |
| Q4 | Add "Draft, not evidenced" banners to ETHIOPIA_DATA_PROTECTION and GDPR_AUDIT; remove the "Neon Addis" localisation claim, the completed-DPIA claims and the measured DSR metrics until evidence exists | DOC-005, DOC-006, DOC-007 | 45 min |
| Q5 | Blank `RESEND_API_KEY` in backend/.env.example (or comment it out) and add a "Troubleshooting: no OTP" note to ONBOARDING | DOC-001 | 15 min |
| Q6 | Add "Proposal, not deployed" banners to RUNBOOKS, ON_CALL, MONITORING_STACK, NETWORKING and LAUNCH_CHECKLIST, linking to DEPLOYMENT.md for the real rollback | DOC-012 | 30 min |
| Q7 | Add "Superseded 2026-10-16" banners to SELLER_HANDBOOK, SELLER_AGREEMENT, TERMS_OF_SERVICE, MONETIZATION, SEQUENCE_DIAGRAMS and DATA_FLOW payment sections, and PAYMENT_INTEGRATION | DOC-013, DOC-003, DOC-002, DOC-004 | 45 min |
| Q8 | Replace the Render service ID, Upstash host, backend hosts and the personal Gmail contacts with placeholders | DOC-088 | 30 min |
| Q9 | Fix env names: `JWT_EXPIRES_IN` → `JWT_REFRESH_EXPIRES_IN`, `VAPID_EMAIL` → `VAPID_SUBJECT`; delete the 11 unused vars | DOC-090 | 30 min |
| Q10 | Correct SECURITY.md: rate-limit store, upload gaps, auth limiter table, route count, dev-credentials note | DOC-047 | 45 min |
| Q11 | Change the TIA claim to "not started"; mark the CSAM scanning text as planned | DOC-056 | 20 min |
| Q12 | Delete the Mewacho section from API.md and the Mewacho entries in ONBOARDING; fix ONBOARDING key-file paths to .ts | DOC-045 | 45 min |
| Q13 | Fix the Keploy scripts (`tsx index.ts`) or delete KEPLOY.md | DOC-093 | 15 min |
| Q14 | Merge the pending docs-sync PR (114 files) | DOC-025 | 15 min |

### Short term (this sprint)

| # | Action | Fixes | Effort |
|---|---|---|---|
| S1 | Rewrite PAYMENT_INTEGRATION.md around subscriptions + direct orders; update SEQUENCE_DIAGRAMS, DATA_FLOW and C4 to the 2026-10-16 model | DOC-004 | 1 day |
| S2 | Rewrite RUNBOOKS.md and ON_CALL.md for Render, Vercel, Supabase and Upstash; dry-run one runbook | DOC-094 | 1 day |
| S3 | Rebuild the sub-processor list once and reference it from PRIVACY_POLICY, DPA_TEMPLATE, GDPR_AUDIT and ETHIOPIA_DATA_PROTECTION (counsel review) | DOC-009 | 0.5 day + counsel |
| S4 | Rewrite SELLER_HANDBOOK, SELLER_AGREEMENT, TERMS_OF_SERVICE and REFUND_POLICY for direct payment and 0% commission (counsel review) | DOC-010 | 1 day + counsel |
| S5 | Fix ONBOARDING end to end (local Postgres default, compose .env + migrate, test commands, troubleshooting) and have a new engineer time it | DOC-018 | 0.5 day |
| S6 | Generate the env-var reference from code and .env.example, and fail CI when a `process.env.X` is undocumented | DOC-089 | 0.5 day |
| S7 | Document the Zustand store, fix COMPONENTS.md tree and samples | DOC-067 | 2 h |
| S8 | Update DATABASE.md (count, next-number rule, soft delete, BIGSERIAL) and add the 34 missing tables to ERD | DOC-194 | 0.5 day |
| S9 | Fix the API_REFERENCE anchor generator and the API.md error format and base URLs | DOC-189 | 2 h |
| S10 | Correct the patent filing package to match the code; counsel review | DOC-095 | 2 h + counsel |

### Long term (structural)

| # | Action | Why | Effort |
|---|---|---|---|
| L1 | Add a status header to every doc: `Status: Current | Proposal | Historical`, `Owner`, `Last reviewed: YYYY-MM-DD`; enforce it in CI | 235 of 258 hand-written Markdown files have no ISO review date; proposals read as current | 1 day + CI rule |
| L2 | Split `docs/` into `current/` (system as built) and `proposals/` and `archive/` (Oracle plan, deferred strategy versions, Mewacho) | Most High findings come from proposals or history read as fact | 2 days |
| L3 | Docs CI: markdownlint (MD040 fence language, MD025 single H1), lychee link check, and the endpoint, path and env checks used in this audit | 743 untagged fences, 155 broken links, 124 endpoint mismatches | 1 day |
| L4 | Auto-merge docs-sync PRs (docs-only paths) or generate docs in the code PR | Generated docs are 114 files behind | 0.5 day |
| L5 | Single source of truth for business numbers (commission, prices, infra cost) referenced by product, investor, finance and legal docs | Commission 0/3/5/6%; infra cost $400/mo vs $24K/yr | 1 day |
| L6 | Quarterly docs review owned per folder (ops, legal, product, investor); after every DECISIONS.md entry, list the affected docs in the same PR | The 2026-10-16 decision was never propagated | ongoing |
| L7 | Text alternatives for diagrams (Mermaid with accTitle/accDescr, or prose summaries) | Accessibility | 1 day |

## Appendix A: generated files covered (1,643)

<details><summary>Full list of generated files with last-modified date</summary>

```text
2026-11-23  Production/INDEX.md
2026-11-23  Production/README.md
2026-11-23  Production/backend/__tests__/accountFileDeletion.test.md
2026-11-23  Production/backend/__tests__/adminAccountMigration.test.md
2026-11-23  Production/backend/__tests__/aiChatStream.test.md
2026-11-23  Production/backend/__tests__/aiGeminiBusyFallback.test.md
2026-11-23  Production/backend/__tests__/aiGeminiThinking.test.md
2026-11-23  Production/backend/__tests__/aiGenerateDescription.test.md
2026-11-23  Production/backend/__tests__/aiGuideFocus.test.md
2026-11-23  Production/backend/__tests__/aiProviderErrors.test.md
2026-11-23  Production/backend/__tests__/aiProviderFallback.test.md
2026-11-23  Production/backend/__tests__/aiStreamParts.test.md
2026-11-23  Production/backend/__tests__/aiTimeLimit.test.md
2026-11-23  Production/backend/__tests__/aiWorkspaceAssistant.test.md
2026-11-23  Production/backend/__tests__/aiWorkspaceContext.test.md
2026-11-23  Production/backend/__tests__/auditLogger.test.md
2026-11-23  Production/backend/__tests__/authErrorShape.test.md
2026-11-23  Production/backend/__tests__/authPreHijack.test.md
2026-11-23  Production/backend/__tests__/authUnavailable.test.md
2026-11-23  Production/backend/__tests__/barcode.test.md
2026-11-23  Production/backend/__tests__/batchedLookups.test.md
2026-11-23  Production/backend/__tests__/billingCurrencyMigration.test.md
2026-11-23  Production/backend/__tests__/businessSubscriptionLifecycle.test.md
2026-11-23  Production/backend/__tests__/businessSubscriptionPolicy.test.md
2026-11-23  Production/backend/__tests__/cachePersonalization.test.md
2026-11-23  Production/backend/__tests__/chapaClient.test.md
2026-11-23  Production/backend/__tests__/chapaSandboxProduction.test.md
2026-11-23  Production/backend/__tests__/corsOrigins.test.md
2026-11-23  Production/backend/__tests__/createAdminSafety.test.md
2026-11-23  Production/backend/__tests__/crudRealMode.test.md
2026-11-23  Production/backend/__tests__/demoPaymentGate.test.md
2026-11-23  Production/backend/__tests__/demoWorkspaceProvisioning.test.md
2026-11-23  Production/backend/__tests__/dotenvQuiet.test.md
2026-11-23  Production/backend/__tests__/emoji.test.md
2026-11-23  Production/backend/__tests__/featureFlagGate.test.md
2026-11-23  Production/backend/__tests__/googleIdTokenVerify.test.md
2026-11-23  Production/backend/__tests__/locationPrivacy.test.md
2026-11-23  Production/backend/__tests__/mailer.test.md
2026-11-23  Production/backend/__tests__/malformedInput.test.md
2026-11-23  Production/backend/__tests__/mewachoWebhook.test.md
2026-11-23  Production/backend/__tests__/openapi.test.md
2026-11-23  Production/backend/__tests__/orderInventory.test.md
2026-11-23  Production/backend/__tests__/orderStatusMigration.test.md
2026-11-23  Production/backend/__tests__/ownershipChecks.test.md
2026-11-23  Production/backend/__tests__/passwordPolicy.test.md
2026-11-23  Production/backend/__tests__/poolContextProxy.test.md
2026-11-23  Production/backend/__tests__/productListPaidPlan.test.md
2026-11-23  Production/backend/__tests__/redaction.test.md
2026-11-23  Production/backend/__tests__/redisExports.test.md
2026-11-23  Production/backend/__tests__/resetAdminSafety.test.md
2026-11-23  Production/backend/__tests__/returnsRoute.test.md
2026-11-23  Production/backend/__tests__/reviewsPurchaseAndCartStock.test.md
2026-11-23  Production/backend/__tests__/seedBusinessFlow.test.md
2026-11-23  Production/backend/__tests__/seedCleanupSafety.test.md
2026-11-23  Production/backend/__tests__/seedEnvironmentSafety.test.md
2026-11-23  Production/backend/__tests__/seedShowroomFlow.test.md
2026-11-23  Production/backend/__tests__/showroomAnnouncement.test.md
2026-11-23  Production/backend/__tests__/showroomInput.test.md
2026-11-23  Production/backend/__tests__/stripeEnvironment.test.md
2026-11-23  Production/backend/__tests__/subscriptionBilling.test.md
2026-11-23  Production/backend/__tests__/subscriptionWebhook.test.md
2026-11-23  Production/backend/__tests__/textLimits.test.md
2026-11-23  Production/backend/__tests__/totp.test.md
2026-11-23  Production/backend/__tests__/uploadMultipleRoute.test.md
2026-11-23  Production/backend/__tests__/uploadValidation.test.md
2026-11-23  Production/backend/__tests__/verificationDocuments.test.md
2026-11-23  Production/backend/__tests__/webPush.test.md
2026-11-23  Production/backend/check-db.md
2026-11-23  Production/backend/check_schema.md
2026-11-23  Production/backend/db/check-neon.md
2026-11-23  Production/backend/db/check-showrooms.md
2026-11-23  Production/backend/db/check-supabase.md
2026-11-23  Production/backend/db/clean-seed-data.md
2026-11-23  Production/backend/db/cleanup-demo.md
2026-11-23  Production/backend/db/cleanup-seed-data.md
2026-11-23  Production/backend/db/cleanupStories.md
2026-11-23  Production/backend/db/create-admin.md
2026-11-23  Production/backend/db/fix-dev-accounts.md
2026-11-23  Production/backend/db/migrate-all.md
2026-11-23  Production/backend/db/migrate-demo.md
2026-11-23  Production/backend/db/migrate46.md
2026-11-23  Production/backend/db/migrations.md
2026-11-23  Production/backend/db/operationSafety.md
2026-11-23  Production/backend/db/orderStatuses.md
2026-11-23  Production/backend/db/pool.md
2026-11-23  Production/backend/db/remove-faker-data.md
2026-11-23  Production/backend/db/seed-clean-images.md
2026-11-23  Production/backend/db/seed-demo.md
2026-11-23  Production/backend/db/seed-e2e-messaging.md
2026-11-23  Production/backend/db/seed-e2e.md
2026-11-23  Production/backend/db/seed-mewacho.md
2026-11-23  Production/backend/db/seed-patch-business-feed.md
2026-11-23  Production/backend/db/seed-patch-fix.md
2026-11-23  Production/backend/db/seed-patch-media.md
2026-11-23  Production/backend/db/seed-restore-images.md
2026-11-23  Production/backend/db/seed-showrooms.md
2026-11-23  Production/backend/db/seed.md
2026-11-23  Production/backend/db/templateData.md
2026-11-23  Production/backend/e2e_comprehensive.md
2026-11-23  Production/backend/index.md
2026-11-23  Production/backend/jest.db.config.md
2026-11-23  Production/backend/lib/accountData.md
2026-11-23  Production/backend/lib/adminMfa.md
2026-11-23  Production/backend/lib/ai.md
2026-11-23  Production/backend/lib/aiChatFormat.md
2026-11-23  Production/backend/lib/aiGuideFocus.md
2026-11-23  Production/backend/lib/aiGuidePrompt.md
2026-11-23  Production/backend/lib/aiWorkspaceContext.md
2026-11-23  Production/backend/lib/alerts.md
2026-11-23  Production/backend/lib/apiError.md
2026-11-23  Production/backend/lib/auditLogger.md
2026-11-23  Production/backend/lib/authSecurityStore.md
2026-11-23  Production/backend/lib/barcode.md
2026-11-23  Production/backend/lib/builderSectionRequirements.md
2026-11-23  Production/backend/lib/businessSubscriptionPolicy.md
2026-11-23  Production/backend/lib/chapaClient.md
2026-11-23  Production/backend/lib/clef.md
2026-11-23  Production/backend/lib/contactPrivacy.md
2026-11-23  Production/backend/lib/copilot.md
2026-11-23  Production/backend/lib/corsOrigins.md
2026-11-23  Production/backend/lib/directOrderExpiry.md
2026-11-23  Production/backend/lib/emoji.md
2026-11-23  Production/backend/lib/errorCollector.md
2026-11-23  Production/backend/lib/featureFlags.md
2026-11-23  Production/backend/lib/frontendUrl.md
2026-11-23  Production/backend/lib/locationPrivacy.md
2026-11-23  Production/backend/lib/logger.md
2026-11-23  Production/backend/lib/messaging.md
2026-11-23  Production/backend/lib/mfa.md
2026-11-23  Production/backend/lib/newsletterSignups.md
2026-11-23  Production/backend/lib/passwordPolicy.md
2026-11-23  Production/backend/lib/personProfile.md
2026-11-23  Production/backend/lib/privateFiles.md
2026-11-23  Production/backend/lib/privateReceipts.md
2026-11-23  Production/backend/lib/productBusiness.md
2026-11-23  Production/backend/lib/productLimits.md
2026-11-23  Production/backend/lib/productLookup.md
2026-11-23  Production/backend/lib/queue.md
2026-11-23  Production/backend/lib/redact.md
2026-11-23  Production/backend/lib/redis.md
2026-11-23  Production/backend/lib/response.md
2026-11-23  Production/backend/lib/roomAvailability.md
2026-11-23  Production/backend/lib/roomTypes.md
2026-11-23  Production/backend/lib/sandboxPage.md
2026-11-23  Production/backend/lib/scorecard.md
2026-11-23  Production/backend/lib/sentry.md
2026-11-23  Production/backend/lib/showroomAnnouncement.md
2026-11-23  Production/backend/lib/showroomDoctor.md
2026-11-23  Production/backend/lib/showroomInput.md
2026-11-23  Production/backend/lib/siteVisibility.md
2026-11-23  Production/backend/lib/socialGraph.md
2026-11-23  Production/backend/lib/storedFiles.md
2026-11-23  Production/backend/lib/stripeClient.md
2026-11-23  Production/backend/lib/stripeSubscriptionPeriod.md
2026-11-23  Production/backend/lib/subscriptionBilling.md
2026-11-23  Production/backend/lib/subscriptionPayments.md
2026-11-23  Production/backend/lib/subscriptionPlans.md
2026-11-23  Production/backend/lib/suggestionScore.md
2026-11-23  Production/backend/lib/telemetry.md
2026-11-23  Production/backend/lib/textLimits.md
2026-11-23  Production/backend/lib/totp.md
2026-11-23  Production/backend/lib/types.md
2026-11-23  Production/backend/lib/uuidList.md
2026-11-23  Production/backend/lib/uuidParams.md
2026-11-23  Production/backend/lib/webPush.md
2026-11-23  Production/backend/middleware/apiVersion.md
2026-11-23  Production/backend/middleware/auth.md
2026-11-23  Production/backend/middleware/cache.md
2026-11-23  Production/backend/middleware/defaultBody.md
2026-11-23  Production/backend/middleware/demoEnvironment.md
2026-11-23  Production/backend/middleware/featureFlag.md
2026-11-23  Production/backend/middleware/httpLogger.md
2026-11-23  Production/backend/middleware/platformCollectionRetired.md
2026-11-23  Production/backend/middleware/realMode.md
2026-11-23  Production/backend/middleware/requestId.md
2026-11-23  Production/backend/middleware/responseTime.md
2026-11-23  Production/backend/middleware/textLimits.md
2026-11-23  Production/backend/middleware/tierLimit.md
2026-11-23  Production/backend/middleware/upload.md
2026-11-23  Production/backend/routes/admin.md
2026-11-23  Production/backend/routes/ai.md
2026-11-23  Production/backend/routes/auth.md
2026-11-23  Production/backend/routes/businessApiKeys.md
2026-11-23  Production/backend/routes/businessReviews.md
2026-11-23  Production/backend/routes/businessRooms.md
2026-11-23  Production/backend/routes/businessWebhooks.md
2026-11-23  Production/backend/routes/businesses.md
2026-11-23  Production/backend/routes/cart.md
2026-11-23  Production/backend/routes/commission.md
2026-11-23  Production/backend/routes/coupons.md
2026-11-23  Production/backend/routes/courses.md
2026-11-23  Production/backend/routes/delivery.md
2026-11-23  Production/backend/routes/devops.md
2026-11-23  Production/backend/routes/directOrders.md
2026-11-23  Production/backend/routes/docs.md
2026-11-23  Production/backend/routes/events.md
2026-11-23  Production/backend/routes/externalSources.md
2026-11-23  Production/backend/routes/feed.md
2026-11-23  Production/backend/routes/flags.md
2026-11-23  Production/backend/routes/friends.md
2026-11-23  Production/backend/routes/hashtags.md
2026-11-23  Production/backend/routes/internalJobs.md
2026-11-23  Production/backend/routes/jobs.md
2026-11-23  Production/backend/routes/locations.md
2026-11-23  Production/backend/routes/maps.md
2026-11-23  Production/backend/routes/messages.md
2026-11-23  Production/backend/routes/mewacho.md
2026-11-23  Production/backend/routes/mfa.md
2026-11-23  Production/backend/routes/moderation.md
2026-11-23  Production/backend/routes/notifications.md
2026-11-23  Production/backend/routes/orders.md
2026-11-23  Production/backend/routes/polls.md
2026-11-23  Production/backend/routes/posts.md
2026-11-23  Production/backend/routes/privateFiles.md
2026-11-23  Production/backend/routes/products.md
2026-11-23  Production/backend/routes/profilePartnerships.md
2026-11-23  Production/backend/routes/profiles.md
2026-11-23  Production/backend/routes/proxy.md
2026-11-23  Production/backend/routes/push.md
2026-11-23  Production/backend/routes/referral.md
2026-11-23  Production/backend/routes/returns.md
2026-11-23  Production/backend/routes/reviews.md
2026-11-23  Production/backend/routes/rooms.md
2026-11-23  Production/backend/routes/saves.md
2026-11-23  Production/backend/routes/search.md
2026-11-23  Production/backend/routes/sharePreview.md
2026-11-23  Production/backend/routes/showrooms.md
2026-11-23  Production/backend/routes/social.md
2026-11-23  Production/backend/routes/stories.md
2026-11-23  Production/backend/routes/subscriptions.md
2026-11-23  Production/backend/routes/subscriptionsEtb.md
2026-11-23  Production/backend/routes/suggestions.md
2026-11-23  Production/backend/routes/tasks.md
2026-11-23  Production/backend/routes/telegram.md
2026-11-23  Production/backend/routes/trending.md
2026-11-23  Production/backend/routes/upload.md
2026-11-23  Production/backend/routes/variants.md
2026-11-23  Production/backend/routes/verification.md
2026-11-23  Production/backend/routes/wallet.md
2026-11-23  Production/backend/routes/wishlists.md
2026-11-23  Production/backend/scripts/backup-database.md
2026-11-23  Production/backend/scripts/business-subscription-lifecycle.md
2026-11-23  Production/backend/scripts/generate-api-docs.md
2026-11-23  Production/backend/scripts/migrate-verification-documents.md
2026-11-23  Production/backend/scripts/reset-admin.md
2026-11-23  Production/backend/scripts/setup-supabase.md
2026-11-23  Production/backend/scripts/showroom-digests.md
2026-11-23  Production/backend/scripts/verify-backup.md
2026-11-23  Production/backend/scripts/verify-db.md
2026-11-23  Production/backend/services/credentialEncryption.md
2026-11-23  Production/backend/services/orderInventory.md
2026-11-23  Production/backend/services/proxyGateway.md
2026-11-23  Production/backend/services/rateLimiter.md
2026-11-23  Production/backend/services/ssrfValidator.md
2026-11-23  Production/backend/socket.md
2026-11-23  Production/backend/test/overview.md
2026-11-23  Production/backend/tmp_api_test.md
2026-11-23  Production/backend/tmp_schema_check.md
2026-11-23  Production/backend/utils/crud.md
2026-11-23  Production/backend/utils/mailer.md
2026-11-23  Production/frontend-next/__mocks__/api/auth.md
2026-11-23  Production/frontend-next/__mocks__/api/client.md
2026-11-23  Production/frontend-next/__mocks__/lib/api/auth.md
2026-11-23  Production/frontend-next/__mocks__/lib/api/client.md
2026-11-23  Production/frontend-next/api.md
2026-11-23  Production/frontend-next/api/apiClient.md
2026-11-23  Production/frontend-next/api/auth.md
2026-11-23  Production/frontend-next/api/client.md
2026-11-23  Production/frontend-next/api/entities.md
2026-11-23  Production/frontend-next/api/friends.md
2026-11-23  Production/frontend-next/api/mewacho.md
2026-11-23  Production/frontend-next/api/profilePartnerships.md
2026-11-23  Production/frontend-next/api/suggestions.md
2026-11-23  Production/frontend-next/app-routes.md
2026-11-23  Production/frontend-next/architecture.md
2026-11-23  Production/frontend-next/components.md
2026-11-23  Production/frontend-next/components/AiAssistant.md
2026-11-23  Production/frontend-next/components/AiAssistant.test.md
2026-11-23  Production/frontend-next/components/AuthLayout.md
2026-11-23  Production/frontend-next/components/DeferredMount.md
2026-11-23  Production/frontend-next/components/ErrorBoundary.md
2026-11-23  Production/frontend-next/components/GlobalErrorReporter.md
2026-11-23  Production/frontend-next/components/GoogleIcon.md
2026-11-23  Production/frontend-next/components/GoogleSignInInit.md
2026-11-23  Production/frontend-next/components/NavigationProgress.md
2026-11-23  Production/frontend-next/components/PageGuide.md
2026-11-23  Production/frontend-next/components/ProtectedRoute.md
2026-11-23  Production/frontend-next/components/PushPermissionBanner.md
2026-11-23  Production/frontend-next/components/ScrollToTop.md
2026-11-23  Production/frontend-next/components/UserNotRegisteredError.md
2026-11-23  Production/frontend-next/components/ai/AssistantMarkdown.md
2026-11-23  Production/frontend-next/components/analytics.md
2026-11-23  Production/frontend-next/components/analytics/BusinessSwitcher.md
2026-11-23  Production/frontend-next/components/analytics/StatCard.md
2026-11-23  Production/frontend-next/components/auth/MfaChallenge.md
2026-11-23  Production/frontend-next/components/auth/SignInRequired.md
2026-11-23  Production/frontend-next/components/brand/BrandIntroVideo.md
2026-11-23  Production/frontend-next/components/brand/BrandLogo.md
2026-11-23  Production/frontend-next/components/brand/BrandLogoVideo.md
2026-11-23  Production/frontend-next/components/brand/GlobeLogo.md
2026-11-23  Production/frontend-next/components/brand/SplashScreen.md
2026-11-23  Production/frontend-next/components/brand/Wordmark.md
2026-11-23  Production/frontend-next/components/business/BillingHistory.md
2026-11-23  Production/frontend-next/components/business/BusinessReviews.md
2026-11-23  Production/frontend-next/components/business/ChapaCheckoutPanel.md
2026-11-23  Production/frontend-next/components/business/PaymentAccountsManager.md
2026-11-23  Production/frontend-next/components/business/TestModeHelper.md
2026-11-23  Production/frontend-next/components/business/VisibilityChoice.md
2026-11-23  Production/frontend-next/components/checkout/PurchaseModal.md
2026-11-23  Production/frontend-next/components/devops/OpsCopilot.md
2026-11-23  Production/frontend-next/components/feed/BusinessShowroomFeed.md
2026-11-23  Production/frontend-next/components/feed/BusinessSpotlight.md
2026-11-23  Production/frontend-next/components/feed/CommentMenu.md
2026-11-23  Production/frontend-next/components/feed/CreatePostForm.md
2026-11-23  Production/frontend-next/components/feed/EditPostDialog.md
2026-11-23  Production/frontend-next/components/feed/FeedPromoBanner.md
2026-11-23  Production/frontend-next/components/feed/FeedSpotlightWidget.md
2026-11-23  Production/frontend-next/components/feed/GuestSignUpPrompt.md
2026-11-23  Production/frontend-next/components/feed/PhotoViewer.md
2026-11-23  Production/frontend-next/components/feed/PostCard.md
2026-11-23  Production/frontend-next/components/feed/PostCardMenu.md
2026-11-23  Production/frontend-next/components/feed/PostMoreMenu.md
2026-11-23  Production/frontend-next/components/feed/ReactionPicker.md
2026-11-23  Production/frontend-next/components/feed/ReportDialog.md
2026-11-23  Production/frontend-next/components/feed/SpotlightProductDrawer.md
2026-11-23  Production/frontend-next/components/feed/TickerBar.md
2026-11-23  Production/frontend-next/components/feed/WhoReactedDialog.md
2026-11-23  Production/frontend-next/components/friends/UserCard.md
2026-11-23  Production/frontend-next/components/landing/DemoEndedNotice.md
2026-11-23  Production/frontend-next/components/landing/LandingContent.md
2026-11-23  Production/frontend-next/components/landing/LandingControls.md
2026-11-23  Production/frontend-next/components/landing/TryDemoButton.md
2026-11-23  Production/frontend-next/components/layout/AppLayout.md
2026-11-23  Production/frontend-next/components/layout/DemoEnvironmentBanner.md
2026-11-23  Production/frontend-next/components/layout/MainContent.md
2026-11-23  Production/frontend-next/components/layout/WorkspaceSwitcher.md
2026-11-23  Production/frontend-next/components/map/DynamicMap.md
2026-11-23  Production/frontend-next/components/map/HomeMapTab.md
2026-11-23  Production/frontend-next/components/map/LocationPinPicker.md
2026-11-23  Production/frontend-next/components/map/leafletLoader.md
2026-11-23  Production/frontend-next/components/marketplace/ProductCard.md
2026-11-23  Production/frontend-next/components/messaging/ChatHeader.md
2026-11-23  Production/frontend-next/components/messaging/ChoiceDialog.md
2026-11-23  Production/frontend-next/components/messaging/Composer.md
2026-11-23  Production/frontend-next/components/messaging/ContextCard.md
2026-11-23  Production/frontend-next/components/messaging/CreateChannelModal.md
2026-11-23  Production/frontend-next/components/messaging/CreateGroupDialog.md
2026-11-23  Production/frontend-next/components/messaging/CreateGroupModal.md
2026-11-23  Production/frontend-next/components/messaging/ForwardDialog.md
2026-11-23  Production/frontend-next/components/messaging/Inbox.md
2026-11-23  Production/frontend-next/components/messaging/MessageActions.md
2026-11-23  Production/frontend-next/components/messaging/MessageBubble.md
2026-11-23  Production/frontend-next/components/messaging/MessageList.md
2026-11-23  Production/frontend-next/components/messaging/MessageReactions.md
2026-11-23  Production/frontend-next/components/messaging/MessageSearch.md
2026-11-23  Production/frontend-next/components/messaging/MessageTicks.md
2026-11-23  Production/frontend-next/components/messaging/MessagesShell.md
2026-11-23  Production/frontend-next/components/messaging/NewChatMenu.md
2026-11-23  Production/frontend-next/components/messaging/NewMessageDialog.md
2026-11-23  Production/frontend-next/components/messaging/OrderUpdateBubble.md
2026-11-23  Production/frontend-next/components/messaging/PeoplePicker.md
2026-11-23  Production/frontend-next/components/messaging/PinnedBar.md
2026-11-23  Production/frontend-next/components/messaging/ProductMessageBubble.md
2026-11-23  Production/frontend-next/components/messaging/QuickReplies.md
2026-11-23  Production/frontend-next/components/orders/RateBusinessPrompt.md
2026-11-23  Production/frontend-next/components/orders/RequestPricing.md
2026-11-23  Production/frontend-next/components/product/ReviewsSection.md
2026-11-23  Production/frontend-next/components/products/BarcodeScanner.md
2026-11-23  Production/frontend-next/components/profile.md
2026-11-23  Production/frontend-next/components/profile/AccountSettings.md
2026-11-23  Production/frontend-next/components/profile/BusinessProfile.md
2026-11-23  Production/frontend-next/components/profile/DemoBadge.md
2026-11-23  Production/frontend-next/components/profile/PersonalProfile.md
2026-11-23  Production/frontend-next/components/profile/ProfilePartnerships.md
2026-11-23  Production/frontend-next/components/profile/ProfilePeek.md
2026-11-23  Production/frontend-next/components/profile/ProfileToggle.md
2026-11-23  Production/frontend-next/components/profile/TemplateCard.md
2026-11-23  Production/frontend-next/components/profile/VerificationRequest.md
2026-11-23  Production/frontend-next/components/profile/WebsiteSectionsPanel.md
2026-11-23  Production/frontend-next/components/profile/WebsiteStatusBanner.md
2026-11-23  Production/frontend-next/components/promo/PromoGuide.md
2026-11-23  Production/frontend-next/components/promo/PromoVideo.md
2026-11-23  Production/frontend-next/components/pwa/ServiceWorkerRegistrar.md
2026-11-23  Production/frontend-next/components/rooms/BookingSheet.md
2026-11-23  Production/frontend-next/components/rooms/RoomsSection.md
2026-11-23  Production/frontend-next/components/seo/JsonLd.md
2026-11-23  Production/frontend-next/components/settings/TelegramSettings.md
2026-11-23  Production/frontend-next/components/settings/TwoFactorSettings.md
2026-11-23  Production/frontend-next/components/showroom/BuilderForm.md
2026-11-23  Production/frontend-next/components/showroom/BuilderPreview.md
2026-11-23  Production/frontend-next/components/showroom/CategoryWizard.md
2026-11-23  Production/frontend-next/components/showroom/DataSourceStatusPanel.md
2026-11-23  Production/frontend-next/components/showroom/ExternalDataSourcePanel.md
2026-11-23  Production/frontend-next/components/showroom/FieldMapperPanel.md
2026-11-23  Production/frontend-next/components/showroom/HoursField.md
2026-11-23  Production/frontend-next/components/showroom/LiveLocationSection.md
2026-11-23  Production/frontend-next/components/showroom/NewPieces.md
2026-11-23  Production/frontend-next/components/showroom/NewsletterSignupsPanel.md
2026-11-23  Production/frontend-next/components/showroom/OwnerSiteActions.md
2026-11-23  Production/frontend-next/components/showroom/PhotoField.md
2026-11-23  Production/frontend-next/components/showroom/ProductPicker.md
2026-11-23  Production/frontend-next/components/showroom/PublishBusinessDialog.md
2026-11-23  Production/frontend-next/components/showroom/QRLandingModal.md
2026-11-23  Production/frontend-next/components/showroom/QrVisitorActions.md
2026-11-23  Production/frontend-next/components/showroom/SectionRenderer.builder.test.md
2026-11-23  Production/frontend-next/components/showroom/SectionRenderer.md
2026-11-23  Production/frontend-next/components/showroom/ShowroomDoctorPanel.md
2026-11-23  Production/frontend-next/components/showroom/WhatsAppFloat.md
2026-11-23  Production/frontend-next/components/showroom/studio/FeedSpotlightPanel.md
2026-11-23  Production/frontend-next/components/showroom/studio/FeedSpotlightPreview.md
2026-11-23  Production/frontend-next/components/showroom/studio/SectionsPanel.md
2026-11-23  Production/frontend-next/components/showroom/studio/SeeThroughPanel.md
2026-11-23  Production/frontend-next/components/showroom/studio/StudioMenus.md
2026-11-23  Production/frontend-next/components/subscription/TierGatedSection.md
2026-11-23  Production/frontend-next/components/subscription/UpgradePromptModal.md
2026-11-23  Production/frontend-next/components/suggestions/PeopleYouMayKnow.md
2026-11-23  Production/frontend-next/components/suggestions/SuggestionCard.md
2026-11-23  Production/frontend-next/components/tasks/BidModal.md
2026-11-23  Production/frontend-next/components/tasks/TaskBidsDialog.md
2026-11-23  Production/frontend-next/components/ui/AuthRequired.md
2026-11-23  Production/frontend-next/components/ui/BookmarkButton.md
2026-11-23  Production/frontend-next/components/ui/ConfirmDialog.md
2026-11-23  Production/frontend-next/components/ui/CoverPositionEditor.md
2026-11-23  Production/frontend-next/components/ui/DistanceRange.md
2026-11-23  Production/frontend-next/components/ui/EmojiInsertButton.md
2026-11-23  Production/frontend-next/components/ui/EmojiPicker.md
2026-11-23  Production/frontend-next/components/ui/ErrorState.md
2026-11-23  Production/frontend-next/components/ui/ImageUpload.md
2026-11-23  Production/frontend-next/components/ui/SafeImage.md
2026-11-23  Production/frontend-next/components/ui/ShareButton.md
2026-11-23  Production/frontend-next/components/ui/Stars.md
2026-11-23  Production/frontend-next/components/ui/UserIdentity.md
2026-11-23  Production/frontend-next/components/ui/VerifiedBadge.md
2026-11-23  Production/frontend-next/components/ui/accordion.md
2026-11-23  Production/frontend-next/components/ui/alert-dialog.md
2026-11-23  Production/frontend-next/components/ui/alert.md
2026-11-23  Production/frontend-next/components/ui/aspect-ratio.md
2026-11-23  Production/frontend-next/components/ui/avatar.md
2026-11-23  Production/frontend-next/components/ui/badge.md
2026-11-23  Production/frontend-next/components/ui/breadcrumb.md
2026-11-23  Production/frontend-next/components/ui/button.md
2026-11-23  Production/frontend-next/components/ui/calendar.md
2026-11-23  Production/frontend-next/components/ui/card.md
2026-11-23  Production/frontend-next/components/ui/carousel.md
2026-11-23  Production/frontend-next/components/ui/chart.md
2026-11-23  Production/frontend-next/components/ui/checkbox.md
2026-11-23  Production/frontend-next/components/ui/collapsible.md
2026-11-23  Production/frontend-next/components/ui/command.md
2026-11-23  Production/frontend-next/components/ui/context-menu.md
2026-11-23  Production/frontend-next/components/ui/dialog.md
2026-11-23  Production/frontend-next/components/ui/drawer.md
2026-11-23  Production/frontend-next/components/ui/dropdown-menu.md
2026-11-23  Production/frontend-next/components/ui/form.md
2026-11-23  Production/frontend-next/components/ui/hover-card.md
2026-11-23  Production/frontend-next/components/ui/input-otp.md
2026-11-23  Production/frontend-next/components/ui/input.md
2026-11-23  Production/frontend-next/components/ui/label.md
2026-11-23  Production/frontend-next/components/ui/menubar.md
2026-11-23  Production/frontend-next/components/ui/navigation-menu.md
2026-11-23  Production/frontend-next/components/ui/pagination.md
2026-11-23  Production/frontend-next/components/ui/popover.md
2026-11-23  Production/frontend-next/components/ui/progress.md
2026-11-23  Production/frontend-next/components/ui/radio-group.md
2026-11-23  Production/frontend-next/components/ui/resizable.md
2026-11-23  Production/frontend-next/components/ui/scroll-area.md
2026-11-23  Production/frontend-next/components/ui/select.md
2026-11-23  Production/frontend-next/components/ui/separator.md
2026-11-23  Production/frontend-next/components/ui/sheet.md
2026-11-23  Production/frontend-next/components/ui/sidebar.md
2026-11-23  Production/frontend-next/components/ui/skeleton.md
2026-11-23  Production/frontend-next/components/ui/slider.md
2026-11-23  Production/frontend-next/components/ui/sonner.md
2026-11-23  Production/frontend-next/components/ui/switch.md
2026-11-23  Production/frontend-next/components/ui/table.md
2026-11-23  Production/frontend-next/components/ui/tabs.md
2026-11-23  Production/frontend-next/components/ui/textarea.md
2026-11-23  Production/frontend-next/components/ui/toast.md
2026-11-23  Production/frontend-next/components/ui/toaster.md
2026-11-23  Production/frontend-next/components/ui/toggle-group.md
2026-11-23  Production/frontend-next/components/ui/toggle.md
2026-11-23  Production/frontend-next/components/ui/tooltip.md
2026-11-23  Production/frontend-next/components/ui/use-toast.md
2026-11-23  Production/frontend-next/configs.md
2026-11-23  Production/frontend-next/e2e.md
2026-11-23  Production/frontend-next/hooks.md
2026-11-23  Production/frontend-next/hooks/use-debounce.md
2026-11-23  Production/frontend-next/hooks/use-mobile.md
2026-11-23  Production/frontend-next/hooks/useCollapse.md
2026-11-23  Production/frontend-next/hooks/useDragResize.md
2026-11-23  Production/frontend-next/hooks/useStudioLayout.md
2026-11-23  Production/frontend-next/hooks/useViewerLocation.md
2026-11-23  Production/frontend-next/lib.md
2026-11-23  Production/frontend-next/lib/AuthContext.md
2026-11-23  Production/frontend-next/lib/CartContext.md
2026-11-23  Production/frontend-next/lib/PageNotFound.md
2026-11-23  Production/frontend-next/lib/ProfileViewContext.md
2026-11-23  Production/frontend-next/lib/RealModeContext.md
2026-11-23  Production/frontend-next/lib/__tests__/RealModeContext.test.md
2026-11-23  Production/frontend-next/lib/afterSignIn.md
2026-11-23  Production/frontend-next/lib/ai/streamChat.md
2026-11-23  Production/frontend-next/lib/aiOffline.md
2026-11-23  Production/frontend-next/lib/api/apiClient.md
2026-11-23  Production/frontend-next/lib/api/auth.md
2026-11-23  Production/frontend-next/lib/api/batchedLookups.md
2026-11-23  Production/frontend-next/lib/api/businessReviews.md
2026-11-23  Production/frontend-next/lib/api/client.md
2026-11-23  Production/frontend-next/lib/api/entities.md
2026-11-23  Production/frontend-next/lib/api/feed.md
2026-11-23  Production/frontend-next/lib/api/friends.md
2026-11-23  Production/frontend-next/lib/api/profilePartnerships.md
2026-11-23  Production/frontend-next/lib/api/rooms.md
2026-11-23  Production/frontend-next/lib/api/suggestions.md
2026-11-23  Production/frontend-next/lib/apiErrorMessage.md
2026-11-23  Production/frontend-next/lib/app-params.md
2026-11-23  Production/frontend-next/lib/brand/logoColors.md
2026-11-23  Production/frontend-next/lib/brand/orthographic.md
2026-11-23  Production/frontend-next/lib/brandAssets.md
2026-11-23  Production/frontend-next/lib/brandMotion.md
2026-11-23  Production/frontend-next/lib/builderFieldRules.md
2026-11-23  Production/frontend-next/lib/builderSections.md
2026-11-23  Production/frontend-next/lib/businessSectionsOnSave.md
2026-11-23  Production/frontend-next/lib/businessTemplates.md
2026-11-23  Production/frontend-next/lib/chatDisplay.md
2026-11-23  Production/frontend-next/lib/chatEvents.md
2026-11-23  Production/frontend-next/lib/chatRules.md
2026-11-23  Production/frontend-next/lib/clearUserLocalData.md
2026-11-23  Production/frontend-next/lib/colorTokens.md
2026-11-23  Production/frontend-next/lib/colourNames.md
2026-11-23  Production/frontend-next/lib/contrast.md
2026-11-23  Production/frontend-next/lib/csp.md
2026-11-23  Production/frontend-next/lib/date.md
2026-11-23  Production/frontend-next/lib/emailCheck.md
2026-11-23  Production/frontend-next/lib/etbBilling.md
2026-11-23  Production/frontend-next/lib/exportReport.md
2026-11-23  Production/frontend-next/lib/externalMappingPreview.md
2026-11-23  Production/frontend-next/lib/feedBusiness.md
2026-11-23  Production/frontend-next/lib/generateInvoice.md
2026-11-23  Production/frontend-next/lib/generateSubscriptionReceipt.md
2026-11-23  Production/frontend-next/lib/googleAuth.md
2026-11-23  Production/frontend-next/lib/i18n.md
2026-11-23  Production/frontend-next/lib/layoutTemplates.md
2026-11-23  Production/frontend-next/lib/leafletAssets.md
2026-11-23  Production/frontend-next/lib/legalIdentity.md
2026-11-23  Production/frontend-next/lib/mapLabel.md
2026-11-23  Production/frontend-next/lib/media.md
2026-11-23  Production/frontend-next/lib/messageSendQueue.md
2026-11-23  Production/frontend-next/lib/messaging.md
2026-11-23  Production/frontend-next/lib/money.md
2026-11-23  Production/frontend-next/lib/notifications.md
2026-11-23  Production/frontend-next/lib/openingHours.md
2026-11-23  Production/frontend-next/lib/paymentTestData.md
2026-11-23  Production/frontend-next/lib/personDistance.md
2026-11-23  Production/frontend-next/lib/presence.md
2026-11-23  Production/frontend-next/lib/productScan.md
2026-11-23  Production/frontend-next/lib/promoAssets.md
2026-11-23  Production/frontend-next/lib/publicPaths.md
2026-11-23  Production/frontend-next/lib/push.md
2026-11-23  Production/frontend-next/lib/query-client.md
2026-11-23  Production/frontend-next/lib/readReceipts.md
2026-11-23  Production/frontend-next/lib/redact.md
2026-11-23  Production/frontend-next/lib/roomDates.md
2026-11-23  Production/frontend-next/lib/safeReturnPath.md
2026-11-23  Production/frontend-next/lib/sectionItemPurchase.md
2026-11-23  Production/frontend-next/lib/sectionPlanRequirement.md
2026-11-23  Production/frontend-next/lib/sentry.md
2026-11-23  Production/frontend-next/lib/serverRenderedPages.md
2026-11-23  Production/frontend-next/lib/sharePreview.md
2026-11-23  Production/frontend-next/lib/showroomCategoryMapping.md
2026-11-23  Production/frontend-next/lib/showroomSectionFields.md
2026-11-23  Production/frontend-next/lib/showroomSectionsCodec.md
2026-11-23  Production/frontend-next/lib/showroomSlug.md
2026-11-23  Production/frontend-next/lib/showroomTaxonomy.md
2026-11-23  Production/frontend-next/lib/showroomTemplateSamples.md
2026-11-23  Production/frontend-next/lib/showroomTemplates.md
2026-11-23  Production/frontend-next/lib/siteFonts.md
2026-11-23  Production/frontend-next/lib/socialApi.md
2026-11-23  Production/frontend-next/lib/socket.md
2026-11-23  Production/frontend-next/lib/spotlight.md
2026-11-23  Production/frontend-next/lib/spotlightSections.md
2026-11-23  Production/frontend-next/lib/spotlightTiles.md
2026-11-23  Production/frontend-next/lib/textLimits.md
2026-11-23  Production/frontend-next/lib/uploadFile.md
2026-11-23  Production/frontend-next/lib/useChatPresence.md
2026-11-23  Production/frontend-next/lib/useChatViewport.md
2026-11-23  Production/frontend-next/lib/useMediaQuery.md
2026-11-23  Production/frontend-next/lib/useMessagesBadge.md
2026-11-23  Production/frontend-next/lib/userInitial.md
2026-11-23  Production/frontend-next/lib/utils.md
2026-11-23  Production/frontend-next/lib/youtube.md
2026-11-23  Production/frontend-next/next-config.md
2026-11-23  Production/frontend-next/proxy-ts.md
2026-11-23  Production/frontend-next/store/authSlice.md
2026-11-23  Production/frontend-next/store/bookmarksSlice.md
2026-11-23  Production/frontend-next/store/cartSlice.md
2026-11-23  Production/frontend-next/store/feedSlice.md
2026-11-23  Production/frontend-next/store/index.md
2026-11-23  Production/frontend-next/store/notificationsSlice.md
2026-11-23  Production/frontend-next/test/AiAssistant.responsive.test.md
2026-11-23  Production/frontend-next/test/AiAssistant.streaming.test.md
2026-11-23  Production/frontend-next/test/AssistantMarkdown.test.md
2026-11-23  Production/frontend-next/test/CreatePostForm.a11y.test.md
2026-11-23  Production/frontend-next/test/Friends.bug-condition.test.md
2026-11-23  Production/frontend-next/test/Friends.preservation.test.md
2026-11-23  Production/frontend-next/test/Marketplace.serverRender.test.md
2026-11-23  Production/frontend-next/test/MessagesShell.floatingButtons.test.md
2026-11-23  Production/frontend-next/test/PageGuide.autoOpen.test.md
2026-11-23  Production/frontend-next/test/PageGuide.test.md
2026-11-23  Production/frontend-next/test/ProductDetail.bug-condition.test.md
2026-11-23  Production/frontend-next/test/ProductDetail.preservation.test.md
2026-11-23  Production/frontend-next/test/ProductDetail.serverRender.test.md
2026-11-23  Production/frontend-next/test/PromoVideo.test.md
2026-11-23  Production/frontend-next/test/ShowroomView.serverRender.test.md
2026-11-23  Production/frontend-next/test/accountSettings.errors.test.md
2026-11-23  Production/frontend-next/test/apiErrorMessage.test.md
2026-11-23  Production/frontend-next/test/apiFetch.test.md
2026-11-23  Production/frontend-next/test/batchedLookups.test.md
2026-11-23  Production/frontend-next/test/bookmarks/BookmarkButton.property.test.md
2026-11-23  Production/frontend-next/test/bookmarks/BookmarksPage.hydrate-once.test.md
2026-11-23  Production/frontend-next/test/bookmarks/BookmarksPage.property.test.md
2026-11-23  Production/frontend-next/test/bookmarks/bookmarksSlice.property.test.md
2026-11-23  Production/frontend-next/test/brand/brandAssets.test.md
2026-11-23  Production/frontend-next/test/brand/globeLogo.test.md
2026-11-23  Production/frontend-next/test/brand/noCrownBranding.test.md
2026-11-23  Production/frontend-next/test/business/etbBilling.test.md
2026-11-23  Production/frontend-next/test/businessSectionsOnSave.test.md
2026-11-23  Production/frontend-next/test/businessTemplateClaims.test.md
2026-11-23  Production/frontend-next/test/cart.test.md
2026-11-23  Production/frontend-next/test/checkout/purchaseModal.test.md
2026-11-23  Production/frontend-next/test/colorTokens.test.md
2026-11-23  Production/frontend-next/test/colourNames.test.md
2026-11-23  Production/frontend-next/test/confirmDestructive.test.md
2026-11-23  Production/frontend-next/test/contrast.test.md
2026-11-23  Production/frontend-next/test/csp.test.md
2026-11-23  Production/frontend-next/test/cssUtilityCheck.test.md
2026-11-23  Production/frontend-next/test/demoEnded.test.md
2026-11-23  Production/frontend-next/test/discover/listsTyped.test.md
2026-11-23  Production/frontend-next/test/distanceRange.test.md
2026-11-23  Production/frontend-next/test/e2eGuard.test.md
2026-11-23  Production/frontend-next/test/ensureFreshToken.test.md
2026-11-23  Production/frontend-next/test/entities.pagination.test.md
2026-11-23  Production/frontend-next/test/exportReport.test.md
2026-11-23  Production/frontend-next/test/externalMappingPreview.test.md
2026-11-23  Production/frontend-next/test/feed/PhotoViewer.test.md
2026-11-23  Production/frontend-next/test/feed/PostCardHeader.property.test.md
2026-11-23  Production/frontend-next/test/feed/PostCardHeader.unit.test.md
2026-11-23  Production/frontend-next/test/feed/PostCardOwnerActions.test.md
2026-11-23  Production/frontend-next/test/feed/PostInteractions.test.md
2026-11-23  Production/frontend-next/test/feed/businessFeed.test.md
2026-11-23  Production/frontend-next/test/feed/businessSpotlight.test.md
2026-11-23  Production/frontend-next/test/feed/feedPromoBanner.test.md
2026-11-23  Production/frontend-next/test/feed/spotlight.test.md
2026-11-23  Production/frontend-next/test/feed/spotlightSections.test.md
2026-11-23  Production/frontend-next/test/googleAuth.test.md
2026-11-23  Production/frontend-next/test/i18nLazy.test.md
2026-11-23  Production/frontend-next/test/landing/landingContent.test.md
2026-11-23  Production/frontend-next/test/layout/headerBadgeLabels.test.md
2026-11-23  Production/frontend-next/test/legalPages.test.md
2026-11-23  Production/frontend-next/test/login.test.md
2026-11-23  Production/frontend-next/test/loginTwoFactor.test.md
2026-11-23  Production/frontend-next/test/map/mapLabel.test.md
2026-11-23  Production/frontend-next/test/map/mapTyped.test.md
2026-11-23  Production/frontend-next/test/map/useViewerLocation.test.md
2026-11-23  Production/frontend-next/test/mapSearch.test.md
2026-11-23  Production/frontend-next/test/marketplace.pagination.test.md
2026-11-23  Production/frontend-next/test/messaging/businessChat.test.md
2026-11-23  Production/frontend-next/test/messaging/chatUi.test.md
2026-11-23  Production/frontend-next/test/messaging/chatViewport.test.md
2026-11-23  Production/frontend-next/test/messaging/emojiReactions.test.md
2026-11-23  Production/frontend-next/test/messaging/groups.test.md
2026-11-23  Production/frontend-next/test/messaging/readReceipts.test.md
2026-11-23  Production/frontend-next/test/messaging/uniquePeople.test.md
2026-11-23  Production/frontend-next/test/money.test.md
2026-11-23  Production/frontend-next/test/noRootApiFolder.test.md
2026-11-23  Production/frontend-next/test/notifications.history.test.md
2026-11-23  Production/frontend-next/test/onboarding.test.md
2026-11-23  Production/frontend-next/test/orders/deliveryTimeline.test.md
2026-11-23  Production/frontend-next/test/personDistance.test.md
2026-11-23  Production/frontend-next/test/products/aiDescription.test.md
2026-11-23  Production/frontend-next/test/products/productBusiness.test.md
2026-11-23  Production/frontend-next/test/products/scan.test.md
2026-11-23  Production/frontend-next/test/profile/BusinessProfile.site.test.md
2026-11-23  Production/frontend-next/test/profile/VerificationRequest.private-documents.test.md
2026-11-23  Production/frontend-next/test/profile/WebsiteSectionsPanel.test.md
2026-11-23  Production/frontend-next/test/profile/WebsiteStatusBanner.test.md
2026-11-23  Production/frontend-next/test/proxy.test.md
2026-11-23  Production/frontend-next/test/qaAuditHelpers.test.md
2026-11-23  Production/frontend-next/test/qrVisitorActions.test.md
2026-11-23  Production/frontend-next/test/register.test.md
2026-11-23  Production/frontend-next/test/reviews/businessReviews.test.md
2026-11-23  Production/frontend-next/test/rooms/roomBooking.test.md
2026-11-23  Production/frontend-next/test/safeReturnPath.test.md
2026-11-23  Production/frontend-next/test/searchBusinesses.test.md
2026-11-23  Production/frontend-next/test/sentryRedaction.test.md
2026-11-23  Production/frontend-next/test/seoStructuredData.test.md
2026-11-23  Production/frontend-next/test/serverRenderedPages.test.md
2026-11-23  Production/frontend-next/test/settings/typedScreens.test.md
2026-11-23  Production/frontend-next/test/setup.md
2026-11-23  Production/frontend-next/test/showroom/PublishBusinessDialog.test.md
2026-11-23  Production/frontend-next/test/showroom/builderFieldRules.test.md
2026-11-23  Production/frontend-next/test/showroom/editReturn.test.md
2026-11-23  Production/frontend-next/test/showroom/platformReviewsOnly.test.md
2026-11-23  Production/frontend-next/test/showroom/sectionItemPurchase.test.md
2026-11-23  Production/frontend-next/test/showroom/sectionsLive.test.md
2026-11-23  Production/frontend-next/test/showroom/spotlightAndColours.test.md
2026-11-23  Production/frontend-next/test/showroom/spotlightStable.test.md
2026-11-23  Production/frontend-next/test/showroom/studioAudit.test.md
2026-11-23  Production/frontend-next/test/showroom/studioDevices.test.md
2026-11-23  Production/frontend-next/test/showroom/visitorQuality.test.md
2026-11-23  Production/frontend-next/test/showroomSectionsCodec.test.md
2026-11-23  Production/frontend-next/test/showrooms/badgeContrast.test.md
2026-11-23  Production/frontend-next/test/siteVisibility.test.md
2026-11-23  Production/frontend-next/test/storeToken.test.md
2026-11-23  Production/frontend-next/test/tapTargets.test.md
2026-11-23  Production/frontend-next/test/toastViewport.test.md
2026-11-23  Production/frontend-next/test/vendorLeaflet.test.md
2026-11-23  Production/frontend-next/test/walletTopup.test.md
2026-11-23  Production/frontend-next/types/externalApi.md
2026-11-23  Production/frontend-next/types/map-search.md
2026-11-23  Production/frontend-next/ui-primitives.md
2026-11-23  Production/frontend-next/utils/index.md
2026-11-23  Production/frontend-next/views/AccountSettings.md
2026-11-23  Production/frontend-next/views/Admin.md
2026-11-23  Production/frontend-next/views/Bookmarks.md
2026-11-23  Production/frontend-next/views/BusinessAnalytics.md
2026-11-23  Production/frontend-next/views/BusinessCreate.md
2026-11-23  Production/frontend-next/views/BusinessInventory.md
2026-11-23  Production/frontend-next/views/BusinessRooms.md
2026-11-23  Production/frontend-next/views/BusinessSubscription.md
2026-11-23  Production/frontend-next/views/Businesses.md
2026-11-23  Production/frontend-next/views/Cart.md
2026-11-23  Production/frontend-next/views/ChatMembers.md
2026-11-23  Production/frontend-next/views/ChatRoom.md
2026-11-23  Production/frontend-next/views/CouponsManage.md
2026-11-23  Production/frontend-next/views/CourseDetail.md
2026-11-23  Production/frontend-next/views/Courses.md
2026-11-23  Production/frontend-next/views/DevOps.md
2026-11-23  Production/frontend-next/views/EventCreate.md
2026-11-23  Production/frontend-next/views/Events.md
2026-11-23  Production/frontend-next/views/Explore.md
2026-11-23  Production/frontend-next/views/ForgotPassword.md
2026-11-23  Production/frontend-next/views/Friends.md
2026-11-23  Production/frontend-next/views/HashtagFeed.md
2026-11-23  Production/frontend-next/views/Home.md
2026-11-23  Production/frontend-next/views/JobCreate.md
2026-11-23  Production/frontend-next/views/Jobs.md
2026-11-23  Production/frontend-next/views/Login.md
2026-11-23  Production/frontend-next/views/Marketplace.md
2026-11-23  Production/frontend-next/views/Messages.md
2026-11-23  Production/frontend-next/views/Mewacho.md
2026-11-23  Production/frontend-next/views/MewachoGroup.md
2026-11-23  Production/frontend-next/views/NearbyMap.md
2026-11-23  Production/frontend-next/views/Notifications.md
2026-11-23  Production/frontend-next/views/Onboarding.md
2026-11-23  Production/frontend-next/views/OrderStatus.md
2026-11-23  Production/frontend-next/views/Orders.md
2026-11-23  Production/frontend-next/views/PrivacyAndSecurity.md
2026-11-23  Production/frontend-next/views/ProductCreate.md
2026-11-23  Production/frontend-next/views/ProductDetail.md
2026-11-23  Production/frontend-next/views/ProductQuickScan.md
2026-11-23  Production/frontend-next/views/Profile.md
2026-11-23  Production/frontend-next/views/ProfileEdit.md
2026-11-23  Production/frontend-next/views/Referral.md
2026-11-23  Production/frontend-next/views/Register.md
2026-11-23  Production/frontend-next/views/ResetPassword.md
2026-11-23  Production/frontend-next/views/Scorecard.md
2026-11-23  Production/frontend-next/views/Search.md
2026-11-23  Production/frontend-next/views/ServiceAgreement.md
2026-11-23  Production/frontend-next/views/ShowroomCreate.md
2026-11-23  Production/frontend-next/views/ShowroomView.md
2026-11-23  Production/frontend-next/views/ShowroomWizard.md
2026-11-23  Production/frontend-next/views/Showrooms.md
2026-11-23  Production/frontend-next/views/Stories.md
2026-11-23  Production/frontend-next/views/SubscriptionReceipt.md
2026-11-23  Production/frontend-next/views/SubscriptionReturn.md
2026-11-23  Production/frontend-next/views/TaskCalendar.md
2026-11-23  Production/frontend-next/views/TaskCreate.md
2026-11-23  Production/frontend-next/views/Tasks.md
2026-11-23  Production/frontend-next/views/Wallet.md
2026-11-23  Production/frontend-next/views/__tests__/BusinessSubscription.currency.test.md
2026-11-23  Production/frontend-next/views/__tests__/ProfileEdit.bugCondition.test.md
2026-11-23  Production/frontend-next/views/__tests__/ProfileEdit.preservation.test.md
2026-11-23  log-report/2026-08-23-042aa76c2-add-patent-4-draft-flagship-builder-feature-real.md
2026-11-23  log-report/2026-08-23-084cf8995-launch-codebase-encyclopedia-batch-1-backend-fou.md
2026-11-23  log-report/2026-08-23-08be3c441-weekly-showroom-doctor-digests-owners-get-their-.md
2026-11-23  log-report/2026-08-23-0c23c08d9-ops-alerts-telemetry-console-sev1-telegram-pagin.md
2026-11-23  log-report/2026-08-23-0eab23e71-batch-4-components-lib-store-api-hooks-98-docs.md
2026-11-23  log-report/2026-08-23-31d6253a9-showroom-doctor-phase-2-ai-advisor-narrative-doc.md
2026-11-23  log-report/2026-08-23-49dfaff21-doctor-phase-3-every-finding-is-now-actionable.md
2026-11-23  log-report/2026-08-23-4d0e1bc5d-make-ci-blocking-and-gate-production-deploys-on-.md
2026-11-23  log-report/2026-08-23-59f5f8723-batch-2-all-44-backend-route-modules.md
2026-11-23  log-report/2026-08-23-632e023f3-error-reporting-boundaries-and-flaky-test-harden.md
2026-11-23  log-report/2026-08-23-69f73d006-complete-typescript-migration-security-hardening.md
2026-11-23  log-report/2026-08-23-6ed441874-bump-types-node-in-frontend-next.md
2026-11-23  log-report/2026-08-23-880520ac7-catch-everything-telemetry-executable-alerts-mon.md
2026-11-23  log-report/2026-08-23-8919d9a7d-batch-5-complete-encyclopedia-finished-234-docs.md
2026-11-23  log-report/2026-08-23-90bcd7c8c-memory-only-access-token-td-014-chapa-status-end.md
2026-11-23  log-report/2026-08-23-92ee0f459-resolve-all-6-tracked-devops-bugs-hydration-erro.md
2026-11-23  log-report/2026-08-23-93623a133-bump-framer-motion-from-12-42-2-to-13-1-0-in-fro.md
2026-11-23  log-report/2026-08-23-9bd299762-automated-database-backups-restorability-verific.md
2026-11-23  log-report/2026-08-23-9c0980a8d-bump-typescript-from-5-9-3-to-7-0-2-in-frontend-.md
2026-11-23  log-report/2026-08-23-a2ee0e219-close-all-known-bugs-verification-schema-drift-r.md
2026-11-23  log-report/2026-08-23-a9d7e7603-live-preview-field-mapping-editor-final-patent-4.md
2026-11-23  log-report/2026-08-23-ad8949548-restyle-all-232-docs-to-the-four-question-standa.md
2026-11-23  log-report/2026-08-23-bbe623ed4-auto-generated-api-reference-255-endpoints-zero-.md
2026-11-23  log-report/2026-08-23-ceb560eff-playwright-smoke-suite-td-003-fix-prototype-poll.md
2026-11-23  log-report/2026-08-23-d1e560bbe-showroom-doctor-phase-1-sector-aware-determinist.md
2026-11-23  log-report/2026-08-23-debf1cf8e-implement-patent-4-claim-embodiments-stale-cache.md
2026-11-23  log-report/2026-08-23-e1788dc4b-full-audit-canonical-sources-align-170-docs-with.md
2026-11-23  log-report/2026-08-23-eca00290e-continuous-documentation-sync-for-docs-productio.md
2026-11-23  log-report/2026-08-23-edf12404b-ai-ops-copilot-chat-driven-operations-on-the-dev.md
2026-11-23  log-report/2026-08-23-f93b74239-batch-3-frontend-architecture-facts-all-47-view-.md
2026-11-23  log-report/2026-08-24-116212ac9-seo-robots-sitemap-a11y-labels-lazy-images-readi.md
2026-11-23  log-report/2026-08-24-1d2903731-scorecard-page-implementation-log-tab-live-readi.md
2026-11-23  log-report/2026-08-24-395ab7bdb-systematic-array-isarray-guards-on-all-api-fed-m.md
2026-11-23  log-report/2026-08-24-4c86b987a-deduplicate-explore-lists-type-safe-map-dedup-ve.md
2026-11-23  log-report/2026-08-24-60d0722e7-deduplicate-trending-posts-products-eliminates-r.md
2026-11-23  log-report/2026-08-24-7c24298d4-restore-use-client-as-first-directive-in-devops-.md
2026-11-23  log-report/2026-08-24-822df57b2-missing-unique-index-on-error-events-fingerprint.md
2026-11-23  log-report/2026-08-24-8a1f4318b-migration-runner-under-tsx-transaction-safe-dm-f.md
2026-11-23  log-report/2026-08-24-ace05ca36-realtime-chat-suite-2-browser-socket-io-delivery.md
2026-11-23  log-report/2026-08-24-c03dabdf4-remove-leftover-debug-script.md
2026-11-23  log-report/2026-08-24-d73089605-implementation-log-auto-generated-task-reports-f.md
2026-11-23  log-report/2026-08-24-e1344955f-module-scope-error-interceptors-catch-hydration-.md
2026-11-23  log-report/2026-08-24-e2a8583ab-fix-remaining-nested-button-hydration-capture-co.md
2026-11-23  log-report/2026-08-24-ee94d0468-fix-undefined-variable-reference-in-error-report.md
2026-11-23  log-report/2026-08-25-1ade27204-checkout-cod-api-test-passing-ui-tests-marked-fi.md
2026-11-23  log-report/2026-08-26-684aa976b-wire-sentry-init-close-td-003-td-011-in-technica.md
2026-11-23  log-report/2026-08-26-832df9b37-financial-audit-logging-append-only-audit-logs-t.md
2026-11-23  log-report/2026-08-26-8c5d5d45a-distinct-on-trending-cache-warm-queries-td-007-c.md
2026-11-23  log-report/2026-08-26-b7a20e61b-td-012-marked-done-in-technical-debt-register.md
2026-11-23  log-report/2026-08-26-c17a7da0d-image-optimization-config-webp-avif-30-day-cache.md
2026-11-23  log-report/2026-08-26-d556ad50f-remove-all-ts-nocheck-directives-full-strict-typ.md
2026-11-23  log-report/2026-08-27-348c6e04c-safeimage-next-image-for-full-optimization-td-00.md
2026-11-23  log-report/2026-08-27-39e93e987-lint-unused-imports-useeffect-deps-no-behavioral.md
2026-11-23  log-report/2026-08-27-5076a2f79-td-009-fully-complete-safeimage-now-uses-next-im.md
2026-11-23  log-report/2026-08-29-12570cfc3-resolve-uploads-directory-permission-error-on-re.md
2026-11-23  log-report/2026-08-29-59e4ef0d9-bump-the-minor-and-patch-group-across-1-director.md
2026-11-23  log-report/2026-08-29-6ce536995-comprehensive-bug-audit-40-suites-396-tests-all-.md
2026-11-23  log-report/2026-08-29-8b2524f08-migrate30-sql-syntax-error-split-combined-index-.md
2026-11-23  log-report/2026-08-29-8c8b466c1-move-ref-assignment-into-useeffect-in-purchasemo.md
2026-11-23  log-report/2026-08-29-b0bed7051-update-dockerfile-for-typescript-build-on-render.md
2026-11-23  log-report/2026-08-29-c26e62588-bump-the-minor-and-patch-group-across-1-director.md
2026-11-23  log-report/2026-08-29-d0df8070e-convert-cleanupstories-to-ts-so-it-compiles-into.md
2026-11-23  log-report/2026-08-30-0fb4aa8ab-install-postgresql-client-in-docker-for-pg-dump-.md
2026-11-23  log-report/2026-08-30-111382da7-bump-actions-setup-node-from-4-to-7.md
2026-11-23  log-report/2026-08-30-15c154f3a-update-favicon-to-nodbusiness-icon-svg.md
2026-11-23  log-report/2026-08-30-2c22bc5c9-add-focused-github-repository-secrets-setup-guid.md
2026-11-23  log-report/2026-08-30-434c059be-fix-supabase-pooler-connection-for-pg-dump-and-c.md
2026-11-23  log-report/2026-08-30-44bf60506-copy-scripts-into-dist-scripts-in-dockerfile-fix.md
2026-11-23  log-report/2026-08-30-564834973-normalize-deployment-config-to-render-supabase.md
2026-11-23  log-report/2026-08-30-6895e25d3-add-copy-paste-guide-for-obtaining-all-6-github-.md
2026-11-23  log-report/2026-08-30-6a1f62896-fix-render-neon-backup-and-tls-issues.md
2026-11-23  log-report/2026-08-30-6ea237280-use-app-backups-dir-for-backup-script-fixes-eacc.md
2026-11-23  log-report/2026-08-30-78445ff65-add-complete-deployment-variables-checklist-for-.md
2026-11-23  log-report/2026-08-30-8a4c2ac4c-refine-supabase-pooler-fix-use-direct-postgres-e.md
2026-11-23  log-report/2026-08-30-9d47360c5-fix-typescript-compiler-config.md
2026-11-23  log-report/2026-08-30-a420c6943-generate-pwa-icons-from-brand-svg.md
2026-11-23  log-report/2026-08-30-bfb6b50ff-bump-actions-checkout-from-4-to-7.md
2026-11-23  log-report/2026-08-30-c16ca0670-require-package-json-in-health-endpoint-google-o.md
2026-11-23  log-report/2026-08-30-d284d48bb-deploy-pipeline-no-longer-blocked-by-neon-quota-.md
2026-11-23  log-report/2026-08-30-db839dd9a-add-production-vercel-domain-to-cors-allowed-ori.md
2026-11-23  log-report/2026-08-30-dfca85e45-add-nodbusiness-icon-svg-to-public-icons.md
2026-11-23  log-report/2026-08-30-e6b17cffa-health-check-no-longer-blocks-deploy-pipeline.md
2026-11-23  log-report/2026-08-31-09d2627c0-fix-auth-test-for-is-banned-query-change.md
2026-11-23  log-report/2026-08-31-0cc96863c-merge-pull-request-16-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-08-31-131eb6f4e-trigger-deploy-with-all-secrets-configured.md
2026-11-23  log-report/2026-08-31-1d71c83d7-redesign-sign-up-page-to-professional-google-sty.md
2026-11-23  log-report/2026-08-31-1f79441d2-fix-15-inaccuracies-found-in-deep-audit.md
2026-11-23  log-report/2026-08-31-2612b4319-deep-security-audit-of-login-and-signup-auth-flo.md
2026-11-23  log-report/2026-08-31-2df7de7b0-dependabot-actions-setup-node-v4-v7.md
2026-11-23  log-report/2026-08-31-38b13819e-merge-remote-tracking-branch-origin-dependabot-g.md
2026-11-23  log-report/2026-08-31-3a9cb2234-bump-ioredis-from-5-11-1-to-6-0-0-in-backend.md
2026-11-23  log-report/2026-08-31-3d2ea39c7-bump-bullmq-from-5-79-2-to-6-3-1-in-backend.md
2026-11-23  log-report/2026-08-31-537c2115c-merge-remote-tracking-branch-origin-dependabot-n.md
2026-11-23  log-report/2026-08-31-567ce4a0d-merge-pull-request-15-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-08-31-5b88778e8-merge-pull-request-7-from-sentflix01-dependabot-.md
2026-11-23  log-report/2026-08-31-6a7e31b40-update-to-correct-supabase-database-url.md
2026-11-23  log-report/2026-08-31-6eb2fbf85-next-js-16-3-compatibility-after-dependabot-merg.md
2026-11-23  log-report/2026-08-31-7b3d23a2f-allow-google-oauth-popup-add-csp-frame-src-and-c.md
2026-11-23  log-report/2026-08-31-97cc5bef1-bump-bcryptjs-and-types-bcryptjs-in-backend.md
2026-11-23  log-report/2026-08-31-a9502dd32-redeploy-with-updated-supabase-database-url.md
2026-11-23  log-report/2026-08-31-b2e7adc33-bump-stripe-from-14-21-0-to-22-6-0-in-backend.md
2026-11-23  log-report/2026-08-31-b95762f5e-remove-email-pre-fill-on-sign-up-page.md
2026-11-23  log-report/2026-08-31-babd5120d-dependabot-frontend-minor-patch-43-safe-updates.md
2026-11-23  log-report/2026-08-31-bd6aab8d0-bump-the-minor-and-patch-group-across-1-director.md
2026-11-23  log-report/2026-08-31-d62bbf7cf-dependabot-types-node-20-26-type-definitions-onl.md
2026-11-23  log-report/2026-08-31-e182ce618-scorecard-accuracy-remove-svg-mime-residual.md
2026-11-23  log-report/2026-08-31-f704bc4fc-implement-account-lockout-5-fails-15min.md
2026-11-23  log-report/2026-08-31-fd25773c8-db-driven-sitemap-for-seo.md
2026-11-23  log-report/2026-09-01-1685c242e-workflow-loop-supabase-migration-gitignore-clean.md
2026-11-23  log-report/2026-09-01-26cd5a069-correct-supabase-pooler-direct-url-conversion-fo.md
2026-11-23  log-report/2026-09-01-30aa9caa4-add-check-skip-job-fix-glob-to-md-guard-all-ci-j.md
2026-11-23  log-report/2026-09-01-43c6ab53c-reduce-github-actions-minute-burn.md
2026-11-23  log-report/2026-09-01-562ff8e96-optimize-ci-cd-minute-spend-audit-without-npm-ci.md
2026-11-23  log-report/2026-09-01-573ad6df1-merge-pull-request-9-from-sentflix01-dependabot-.md
2026-11-23  log-report/2026-09-01-6d6188dda-add-alt-text-to-18-images-labels-to-3-inputs.md
2026-11-23  log-report/2026-09-01-7b8de1357-wcag-quick-wins-skip-link-aria-labels.md
2026-11-23  log-report/2026-09-01-884e2a41b-rename-check-neon-to-check-supabase-add-backend-.md
2026-11-23  log-report/2026-09-01-9cb386801-merge-pull-request-18-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-01-c0fa51313-gitignore-qa-screenshots-temp-files-archives-gen.md
2026-11-23  log-report/2026-09-01-d18de0c9c-merge-pull-request-11-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-01-d413f7445-resolve-test-failures-wcag-accessibility-fixes.md
2026-11-23  log-report/2026-09-01-e60e70ce9-stop-ci-docs-sync-loop-glob-depth-actor-guards-d.md
2026-11-23  log-report/2026-09-01-e782e36c4-merge-pull-request-10-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-01-ecccc5e71-force-ipv4-detect-supabase-pooler-for-pgbouncer-.md
2026-11-23  log-report/2026-09-01-ed7c782b1-broaden-db-ignore-to-backend-db-harden-check-sup.md
2026-11-23  log-report/2026-09-01-fd0ea43ab-replace-neon-with-supabase-fix-stale-railway-com.md
2026-11-23  log-report/2026-09-02-3f07f6f5a-sentry-init-backup-auth-resilience.md
2026-11-23  log-report/2026-09-02-58917ab40-google-sign-in-init-guard-coop-relaxation-for-oa.md
2026-11-23  log-report/2026-09-02-67e6c5f41-prevent-legal-page-redirect-loop.md
2026-11-23  log-report/2026-09-02-70fe0d10d-add-missing-auth-createaccount-translation-key.md
2026-11-23  log-report/2026-09-02-7a529f26a-sanitize-backup-database-urls.md
2026-11-23  log-report/2026-09-02-8e1f73df6-prevent-duplicate-google-gis-initialization.md
2026-11-23  log-report/2026-09-02-9ce816ab9-pg-dump-pgbouncer-param-sentry-init-order-migrat.md
2026-11-23  log-report/2026-09-02-9da838d4f-merge-pull-request-21-from-sentflix01-fix-google.md
2026-11-23  log-report/2026-09-02-9dfdec01d-backup-script-uses-pooler-url-ipv4-on-render-not.md
2026-11-23  log-report/2026-09-02-bced354ae-bound-vercel-deployment-latency.md
2026-11-23  log-report/2026-09-02-c5f65afd8-block-deploys-when-migrations-fail.md
2026-11-23  log-report/2026-09-02-cabc43284-clarify-google-sign-in-failures.md
2026-11-23  log-report/2026-09-02-dccfe44f3-merge-pull-request-22-from-sentflix01-fix-vercel.md
2026-11-23  log-report/2026-09-02-e2f70f24c-merge-pull-request-20-from-sentflix01-fix-google.md
2026-11-23  log-report/2026-09-02-f1b441d23-merge-branch-main-into-fix-google-gis-single-ini.md
2026-11-23  log-report/2026-09-03-192b5c264-harden-neon-configuration-and-checkout.md
2026-11-23  log-report/2026-09-03-1f4fbe4e2-security-audit-auth-hardening-across-backend-and.md
2026-11-23  log-report/2026-09-03-216667b2e-stabilize-production-ci-and-migrations.md
2026-11-23  log-report/2026-09-03-39baecbb2-resolve-high-severity-npm-audit-vulnerabilities.md
2026-11-23  log-report/2026-09-03-42835ed3e-rename-middleware-ts-back-to-proxy-ts-unwrap-pag.md
2026-11-23  log-report/2026-09-03-47233fa52-eslint-pathmatches-crash-add-explicit-target-and.md
2026-11-23  log-report/2026-09-03-4813ac261-socket-io-4-8-1-checkbox-visibility-register-ui.md
2026-11-23  log-report/2026-09-03-5e5fc11e8-accept-self-signed-tls-certs-for-redis-db-on-ren.md
2026-11-23  log-report/2026-09-03-63a4c076a-production-issues-db-migration-secret-google-sig.md
2026-11-23  log-report/2026-09-03-70f72d8cb-accept-self-signed-tls-certs-for-redis-db-on-ren.md
2026-11-23  log-report/2026-09-03-803725d24-merge-pull-request-25-from-sentflix01-fix-securi.md
2026-11-23  log-report/2026-09-03-9969983c2-merge-pull-request-26-from-sentflix01-codex-fix-.md
2026-11-23  log-report/2026-09-03-c77e7b5ee-downgrade-socket-io-to-4-8-1-4-8-4-doesn-t-exist.md
2026-11-23  log-report/2026-09-03-d94b0b225-deep-auth-unit-e2e-test-suite-google-sign-in-tok.md
2026-11-23  log-report/2026-09-03-ea8fb387d-eslint-pathmatches-crash-explicit-target-pre-hoi.md
2026-11-23  log-report/2026-09-03-efe6de67f-merge-pull-request-24-from-sentflix01-fix-auth-g.md
2026-11-23  log-report/2026-09-03-f19a4a672-merge-pull-request-23-from-sentflix01-fix-vercel.md
2026-11-23  log-report/2026-09-04-0151e4716-professional-sign-in-and-sign-up-pages-with-goog.md
2026-11-23  log-report/2026-09-04-0af283096-safer-skip-guard-whitelist-docs-bot-by-author-re.md
2026-11-23  log-report/2026-09-04-45167738e-migrate31-standalone-pool-undefined-remove-publi.md
2026-11-23  log-report/2026-09-04-4edf6b6a1-drop-eslint-config-next-spread-use-direct-plugin.md
2026-11-23  log-report/2026-09-04-59fbc0900-migrate31-standalone-pool-undefined-remove-publi.md
2026-11-23  log-report/2026-09-04-64c912d49-migrate32-33-accept-trackpool-param-switch-lint-.md
2026-11-23  log-report/2026-09-04-690d2f69d-remove-neon-use-supabase-as-sole-db-provider.md
2026-11-23  log-report/2026-09-04-7bf14a586-google-only-login-and-register-pages-remove-emai.md
2026-11-23  log-report/2026-09-04-9bd35dfc9-migrate32-33-accept-trackpool-param-switch-lint-.md
2026-11-23  log-report/2026-09-04-9e869c322-remove-neon-use-supabase-as-sole-db-provider.md
2026-11-23  log-report/2026-09-04-a0c5f5c54-non-blocking-migrations-verify-db-script-clear-e.md
2026-11-23  log-report/2026-09-04-bf69dd1e3-allow-unlimited-warnings-so-lint-exits-0-with-no.md
2026-11-23  log-report/2026-09-04-c5b265942-drop-eslint-config-next-spread-use-direct-plugin.md
2026-11-23  log-report/2026-09-04-dfd5eeec4-merge-pull-request-27-from-sentflix01-fix-eslint.md
2026-11-23  log-report/2026-09-04-f4b6439e5-disable-no-empty-rule-empty-catch-blocks-are-int.md
2026-11-23  log-report/2026-09-04-fbf0b7b68-safer-skip-guard-whitelist-docs-bot-by-author-re.md
2026-11-23  log-report/2026-09-05-0bcd8e573-add-pool-js-shim-for-migration-scripts.md
2026-11-23  log-report/2026-09-05-5cbe3a0c4-custom-google-button-removes-name-email-personal.md
2026-11-23  log-report/2026-09-05-5eb5e5e76-resolve-ci-failures-on-feature-mewacho-auth-fix-.md
2026-11-23  log-report/2026-09-05-60227bfcd-merge-branch-main-of-https-github-com-sentflix01.md
2026-11-23  log-report/2026-09-05-7f2bb72b5-merge-pull-request-29-from-sentflix01-feature-me.md
2026-11-23  log-report/2026-09-05-8d1d54f23-add-signup-e2e-tests-and-fix-login-test-navigati.md
2026-11-23  log-report/2026-09-05-a015c9a1b-update-package-lock-json-with-moment-dependency.md
2026-11-23  log-report/2026-09-05-a436468fc-update-engineering-docs-to-reflect-current-app-s.md
2026-11-23  log-report/2026-09-05-cd23a9f14-merge-branch-main-of-https-github-com-sentflix01.md
2026-11-23  log-report/2026-09-05-da2914541-merge-pull-request-28-from-sentflix01-feature-me.md
2026-11-23  log-report/2026-09-05-dc7097322-resolve-auth-logout-loop-and-mailer-placeholder-.md
2026-11-23  log-report/2026-09-05-e1311caa5-backup-script-ipv6-connectivity-and-skipped-hand.md
2026-11-23  log-report/2026-09-05-e728f081d-custom-google-button-removes-name-email-personal.md
2026-11-23  log-report/2026-09-05-fe3f53db8-add-mewacho-group-money-collection-module.md
2026-11-23  log-report/2026-09-06-0e6123995-allow-picsum-placehold-in-next-image-add-sizes-t.md
2026-11-23  log-report/2026-09-06-1d4e02b92-docs-config-add-vercel-json-vercel-setup-md-to-f.md
2026-11-23  log-report/2026-09-06-321b60c8a-export-discovermigrationfiles-isexportedfunction.md
2026-11-23  log-report/2026-09-06-7a5b29b4b-restore-td-014-memory-only-token-nb-auth-hint-co.md
2026-11-23  log-report/2026-09-06-8046db361-show-setting-up-google-sign-in-up-during-gis-loa.md
2026-11-23  log-report/2026-09-07-00f63677c-bump-multer-and-types-multer-in-backend.md
2026-11-23  log-report/2026-09-07-012b5c1f6-bump-rate-limit-redis-from-4-3-1-to-6-0-1-in-bac.md
2026-11-23  log-report/2026-09-07-67c8b7dbe-bump-testing-library-jest-dom-in-frontend-next.md
2026-11-23  log-report/2026-09-07-85e32dc04-bump-helmet-from-7-1-0-to-8-3-0-in-backend.md
2026-11-23  log-report/2026-09-10-1a5f3fa97-business-feed-toggle-businesses-page-cta-brand-c.md
2026-11-23  log-report/2026-09-10-afed5010c-remove-railway-fix-nodbusiness-branding-fix-feed.md
2026-11-23  log-report/2026-09-10-fae8a29e9-e2e-test-suite-88-88-passing.md
2026-11-23  log-report/2026-09-11-82aba4bb1-business-personal-feed-toggle-ux.md
2026-11-23  log-report/2026-09-14-8fbd81b3c-bump-the-minor-and-patch-group-across-1-director.md
2026-11-23  log-report/2026-09-14-a1e364885-bump-the-minor-and-patch-group-across-1-director.md
2026-11-23  log-report/2026-09-17-9aa9ae1-feat-personal-business-toggle-google-oauth-popup-port-3002-redis-resilience.md
2026-11-23  log-report/2026-09-18-47f4c4a69-bump-jest-from-29-7-0-to-30-5-1-in-backend.md
2026-11-23  log-report/2026-09-18-4d7f55b95-bump-framer-motion-from-12-42-2-to-13-3-0-in-fro.md
2026-11-23  log-report/2026-09-18-9cb54925e-bump-vitest-from-4-1-11-to-5-0-1-in-frontend-nex.md
2026-11-23  log-report/2026-09-18-cd82a7030-bump-jsdom-from-29-1-1-to-30-0-1-in-frontend-nex.md
2026-11-23  log-report/2026-09-18-feat-bookmarks-settings-popup-ui-fixes.md
2026-11-23  log-report/2026-09-18-ffd5a67de-personal-business-toggle-google-oauth-popup-port.md
2026-11-23  log-report/2026-09-18b-fix-dark-mode-hardcoded-light-backgrounds.md
2026-11-23  log-report/2026-09-18c-feat-settings-mobile-parity.md
2026-11-23  log-report/2026-09-18d-feat-settings-drawer-flat-section.md
2026-11-23  log-report/2026-09-18e-feat-mobile-drawer-desktop-parity.md
2026-11-23  log-report/2026-09-18f-feat-mobile-settings-popup.md
2026-11-23  log-report/2026-09-18g-fix-admin-panel-duplicate.md
2026-11-23  log-report/2026-09-18h-fix-logo-preload-warning.md
2026-11-23  log-report/2026-09-18i-fix-account-analytics-duplicates.md
2026-11-23  log-report/2026-09-18j-fix-ci-rate-limit-audit.md
2026-11-23  log-report/2026-09-18k-fix-socket-hmr-spam.md
2026-11-23  log-report/2026-09-19-02f2c48fc-merge-pull-request-35-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-19-12c1fea4b-remove-duplicate-account-settings-analytics-from.md
2026-11-23  log-report/2026-09-19-177d37462-merge-pull-request-43-from-sentflix01-feat-perso.md
2026-11-23  log-report/2026-09-19-1ab47a2eb-remove-priority-from-logo-image-eliminates-prelo.md
2026-11-23  log-report/2026-09-19-1c45a698e-dark-mode-remove-hardcoded-white-gray-background.md
2026-11-23  log-report/2026-09-19-1edc828c6-socket-hmr-spam-ci-rate-limit-peer-dep-audit-job.md
2026-11-23  log-report/2026-09-19-5b9d8f176-mobile-drawer-settings-popup-above-footer-matche.md
2026-11-23  log-report/2026-09-19-5d1ebc6c8-merge-pull-request-45-from-sentflix01-feat-perso.md
2026-11-23  log-report/2026-09-19-647f2e368-merge-pull-request-39-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-19-70fc853a9-remove-duplicate-admin-panel-from-desktop-mobile.md
2026-11-23  log-report/2026-09-19-798a5f3ba-bookmarks-end-to-end-settings-popup-ui-fixes.md
2026-11-23  log-report/2026-09-19-8a24a100e-mobile-drawer-full-desktop-parity-settings-besid.md
2026-11-23  log-report/2026-09-19-901f77cc8-merge-pull-request-37-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-19-a9ceda28d-merge-pull-request-38-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-19-abb24f1c7-merge-pull-request-42-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-19-bd7aa50f0-vercel-rootdirectory-redis-quota-crash-render-co.md
2026-11-23  log-report/2026-09-19-c7f3558e6-merge-pull-request-40-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-19-d3e8c1fc2-merge-pull-request-34-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-19-dd997dc27-merge-pull-request-32-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-19-e49912899-settings-mobile-drawer-flat-section-matching-des.md
2026-11-23  log-report/2026-09-19-ebae815b5-merge-pull-request-46-from-sentflix01-feat-perso.md
2026-11-23  log-report/2026-09-19-ee35e288f-settings-mobile-parity-full-feature-parity-deskt.md
2026-11-23  log-report/2026-09-19-f0795978e-merge-pull-request-41-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-19-f14a81188-merge-pull-request-36-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-19a-fix-vercel-redis-render-issues.md
2026-11-23  log-report/2026-09-20-44822a539-feat-personal-business-toggle-auth-port-fixes-in.md
2026-11-23  log-report/2026-09-20-5109bf6aa-remove-rootdirectory-from-vercel-json-on-main.md
2026-11-23  log-report/2026-09-20-e2f4f1fb1-detect-frontend-changes-through-merge-commits-fo.md
2026-11-23  log-report/2026-09-21-03666ec23-bump-the-minor-and-patch-group-in-backend-with-5.md
2026-11-23  log-report/2026-09-21-1b755afd5-bump-react-and-types-react-in-frontend-next.md
2026-11-23  log-report/2026-09-21-84ab5a473-bump-the-minor-and-patch-group.md
2026-11-23  log-report/2026-09-21-925f2f37f-bump-nodemailer-from-9-1-1-to-10-0-10-in-backend.md
2026-11-23  log-report/2026-09-21-df5d3b4ac-bump-react-leaflet-cluster-in-frontend-next.md
2026-11-23  log-report/2026-09-21-f5612f337-bump-typescript-from-5-9-3-to-7-0-2-in-frontend-.md
2026-11-23  log-report/2026-09-22-2c3789fd2-full-update-to-reflect-live-render-vercel-stack-.md
2026-11-23  log-report/2026-09-22-403690250-trigger-vercel-redeploy-with-updated-env-vars.md
2026-11-23  log-report/2026-09-22-641a3eb7f-add-js-extension-to-dynamic-imports-in-showroom-.md
2026-11-23  log-report/2026-09-22-7763a2b76-commit-all-doc-updates-render-yaml-workflow-fixe.md
2026-11-23  log-report/2026-09-22-7ee55a11b-add-forceexit-to-jest-and-15min-job-timeout-to-p.md
2026-11-23  log-report/2026-09-22-9e86ad461-verify-full-ci-cd-pipeline-with-corrected-github.md
2026-11-23  log-report/2026-09-22-a59d53d20-wrap-redis-calls-in-auth-login-refresh-routes-wi.md
2026-11-23  log-report/2026-09-22-d8cc5e5da-move-isolatedmodules-into-tsconfig-block-to-sile.md
2026-11-23  log-report/2026-09-23-02b02c2eb-add-seed-showrooms-js-and-seed-mewacho-js.md
2026-11-23  log-report/2026-09-23-304248c51-upgrade-express-to-4-22-3-resolve-moderate-audit.md
2026-11-23  log-report/2026-09-23-4a8bab3a6-improve-google-auth-error-logging-to-show-exact-.md
2026-11-23  log-report/2026-09-23-55cc48edb-eliminate-1440-redis-commands-day-from-health-pi.md
2026-11-23  log-report/2026-09-23-656dd198a-trigger-fresh-render-rebuild-for-google-oauth-50.md
2026-11-23  log-report/2026-09-23-832ee7e43-update-technical-debt-register-fix-stale-backend.md
2026-11-23  log-report/2026-09-23-93c5c53a8-remove-duplicate-catch-block-left-by-previous-st.md
2026-11-23  log-report/2026-09-23-9a2d2a632-give-each-rate-limiter-its-own-redisstore-with-u.md
2026-11-23  log-report/2026-09-23-a8b7b69c8-seed-media-patch-sitemap-localhost-port.md
2026-11-23  log-report/2026-09-23-a90b38e4e-force-vercel-redeploy-to-bake-corrected-next-pub.md
2026-11-23  log-report/2026-09-23-b34c4463c-fix-err-erl-double-count-by-returning-0-instead-.md
2026-11-23  log-report/2026-09-23-cd5a69012-use-in-memory-rate-limiting-only-redis-backed-li.md
2026-11-23  log-report/2026-09-23-d52883e40-replace-bullmq-health-check-queue-with-single-pi.md
2026-11-23  log-report/2026-09-24-01666fbea-merge-branch-main-into-dependabot-npm-and-yarn-b.md
2026-11-23  log-report/2026-09-24-02d4c6d18-merge-pull-request-50-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-24-0d398407a-merge-branch-main-into-dependabot-npm-and-yarn-f.md
2026-11-23  log-report/2026-09-24-0e6cb2230-resolve-fill-true-parent-position-errors-on-avat.md
2026-11-23  log-report/2026-09-24-13316dd5f-merge-branch-main-into-dependabot-npm-and-yarn-f.md
2026-11-23  log-report/2026-09-24-13f929874-merge-pull-request-54-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-24-1931f7948-qr-button-same-size-as-logo-square-full-screen-s.md
2026-11-23  log-report/2026-09-24-348189078-merge-branch-main-into-dependabot-npm-and-yarn-f.md
2026-11-23  log-report/2026-09-24-5d6f85a1e-business-feed-sections-post-image-rendering.md
2026-11-23  log-report/2026-09-24-5ed232320-bump-express-and-types-express-in-backend.md
2026-11-23  log-report/2026-09-24-6fc4dd234-bump-typescript-from-5-9-3-to-7-0-2-in-backend.md
2026-11-23  log-report/2026-09-24-7b826f3e8-merge-pull-request-57-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-24-95fa50a6f-qr-code-uses-window-location-origin-instead-of-n.md
2026-11-23  log-report/2026-09-24-997517de8-merge-pull-request-51-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-24-9a94c3737-merge-branch-main-into-dependabot-npm-and-yarn-f.md
2026-11-23  log-report/2026-09-24-a1541ada5-qr-code-on-business-feed-cards-restore-80-image-.md
2026-11-23  log-report/2026-09-24-a3f0bb511-merge-branch-main-into-dependabot-npm-and-yarn-b.md
2026-11-23  log-report/2026-09-24-a857af445-merge-branch-main-into-dependabot-npm-and-yarn-b.md
2026-11-23  log-report/2026-09-24-ab00ef8f6-merge-pull-request-49-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-24-c6979f535-merge-pull-request-52-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-24-c8e7c2457-merge-branch-main-into-dependabot-npm-and-yarn-f.md
2026-11-23  log-report/2026-09-24-d28050110-merge-pull-request-48-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-24-e4a724b2d-merge-pull-request-53-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-24-ebd4c5c6c-post-images-comment-emoji-popup-business-section.md
2026-11-23  log-report/2026-09-24-ed5ae2377-merge-branch-main-into-dependabot-npm-and-yarn-f.md
2026-11-23  log-report/2026-09-24-fab511080-merge-pull-request-56-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-24-fe2ca93af-bump-uuid-from-9-0-1-to-14-0-2-in-backend.md
2026-11-23  log-report/2026-09-25-42b5faa08-clear-stale-refresh-cookies-on-401-to-stop-infin.md
2026-11-23  log-report/2026-09-25-a998b0af8-login-cold-start-timeout-60s-timeout-warmup-ping.md
2026-11-23  log-report/2026-09-25-ae545d0bb-qr-scan-landing-flow-fix-guest-banner-flicker.md
2026-11-23  log-report/2026-09-25-ede70954f-stop-infinite-spinners-on-mobile-when-auth-resol.md
2026-11-23  log-report/2026-09-25-f17accbc3-guest-mode-for-feed-qr-codes-link-to-showroom-sl.md
2026-11-23  log-report/2026-09-25-f7fe328d5-stop-demo-traffic-consuming-redis-quota.md
2026-11-23  log-report/2026-09-25-fa836aecb-add-auth-guard-to-friends-tsx-to-prevent-401-cas.md
2026-11-23  log-report/2026-09-26-015e8c2fb-eliminate-choose-mode-redirect-loop-and-disabled.md
2026-11-23  log-report/2026-09-26-96cbd3d95-allow-is-demo-accounts-to-log-in-via-normal-logi.md
2026-11-23  log-report/2026-09-26-caa7bf47e-track-1-demo-bridge-landing-controls-choose-mode.md
2026-11-23  log-report/2026-09-26-e25486aba-chrome-status-access-violation-crash-on-choose-m.md
2026-11-23  log-report/2026-09-27-0c40379c8-choose-mode-routing-and-real-vs-demo-data-separa.md
2026-11-23  log-report/2026-09-27-136a14633-merge-branch-main-of-https-github-com-sentflix01.md
2026-11-23  log-report/2026-09-27-3fe0789d9-always-show-choose-mode-after-every-login-signup.md
2026-11-23  log-report/2026-09-27-863a11faa-use-authcontext-in-choose-mode-remove-is-demo-sh.md
2026-11-23  log-report/2026-09-27-873432e0b-feat-demo-landing-bridge-into-main.md
2026-11-23  log-report/2026-09-27-9dcc453ef-merge-pull-request-58-from-sentflix01-feat-demo-.md
2026-11-23  log-report/2026-09-27-a23ef03ea-real-account-navigates-immediately-demo-shows-re.md
2026-11-23  log-report/2026-09-27-aef5dc4c5-is-demo-accounts-also-go-through-choose-mode.md
2026-11-23  log-report/2026-09-27-cd416e92b-choose-mode-redirect-loop-after-picking-real-acc.md
2026-11-23  log-report/2026-09-27-fd7e91759-guest-on-landing-try-demo-real-account-on-choose.md
2026-11-23  log-report/2026-09-28-2509e9e23-bump-the-minor-and-patch-group-in-backend-with-9.md
2026-11-23  log-report/2026-09-28-cdd85fcf0-bump-types-node-from-20-19-43-to-26-6-2-in-backe.md
2026-11-23  log-report/2026-09-28-d63256d9f-bump-dotenv-from-16-4-5-to-18-0-3-in-backend.md
2026-11-23  log-report/2026-09-28-de42630ba-bump-the-minor-and-patch-group.md
2026-11-23  log-report/2026-09-30-0ea5d97ce-merge-pull-request-60-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-30-1238be0f3-merge-pull-request-62-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-30-3b7d58ea9-bump-sentry-node-from-10-75-0-to-11-0-0-in-backe.md
2026-11-23  log-report/2026-09-30-3bc568dea-merge-pull-request-66-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-30-4d0fa0341-bump-react-dom-and-types-react-dom-in-frontend-n.md
2026-11-23  log-report/2026-09-30-70c9e7ab6-bump-react-leaflet-from-4-2-1-to-5-0-0-in-fronte.md
2026-11-23  log-report/2026-09-30-846c5e101-merge-pull-request-61-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-30-91170f511-merge-pull-request-63-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-30-b1a38491a-make-demo-dialog-backgrounds-solid.md
2026-11-23  log-report/2026-09-30-b553ad7f6-bump-types-uuid-from-9-0-8-to-11-0-0-in-backend.md
2026-11-23  log-report/2026-09-30-b9b3099a0-merge-pull-request-64-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-30-c7e179a29-bump-eslint-from-9-39-4-to-10-11-0-in-frontend-n.md
2026-11-23  log-report/2026-09-30-d3ea73099-merge-pull-request-67-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-30-d825b7856-merge-pull-request-59-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-30-ddfb693f2-merge-pull-request-65-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-09-30-e7c609477-bump-vitest-coverage-v8-in-frontend-next.md
2026-11-23  log-report/2026-09-30-f9038e2cb-merge-pull-request-68-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-10-02-1373f42e9-sendcustomemail-missing-from-module-exports-dige.md
2026-11-23  log-report/2026-10-02-8cfd37023-full-audit-coolify-removal-ci-fixes-package-upda.md
2026-11-23  log-report/2026-10-02-ce63e985e-add-node-env-production-guard-to-bullmq-workers-.md
2026-11-23  log-report/2026-10-02-f4cdbfd95-full-audit-remove-coolify-fix-ci-update-packages.md
2026-11-23  log-report/2026-10-03-06ddd7cc4-resolve-blocking-security-audit-drop-unused-node.md
2026-11-23  log-report/2026-10-03-1f46c4b44-strip-settings-rootdirectory-after-vercel-link-t.md
2026-11-23  log-report/2026-10-03-2169aa6c9-stop-unauthenticated-post-card-profile-peek-from.md
2026-11-23  log-report/2026-10-03-26383f41a-copy-pooljsshim-cjs-into-dist-db-and-use-default.md
2026-11-23  log-report/2026-10-03-2c3ebc302-merge-branch-main-of-https-github-com-sentflix01.md
2026-11-23  log-report/2026-10-03-38ffafa1d-add-db-tls-reject-unauthorized-false-for-migrate.md
2026-11-23  log-report/2026-10-03-45b31a8dc-also-set-node-tls-reject-unauthorized-0-for-migr.md
2026-11-23  log-report/2026-10-03-66b661b36-skip-server-session-probe-on-anonymous-public-pa.md
2026-11-23  log-report/2026-10-03-66f23b0cb-restore-auth-in-dev-mode-pool-ts-module-exports-.md
2026-11-23  log-report/2026-10-03-6fc129e88-make-docs-sync-bot-commits-use-a-github-noreply-.md
2026-11-23  log-report/2026-10-03-a3f1d9e90-show-seed-posts-for-guest-and-demo-feed-add-back.md
2026-11-23  log-report/2026-10-03-ff19773fa-set-samesite-none-on-refresh-token-cookie-in-all.md
2026-11-23  log-report/2026-10-04-5db867b27-guard-post-card-and-profile-peek-auth-probes-whe.md
2026-11-23  log-report/2026-10-04-5f70d202e-add-micromatch-override-to-better-address-audit-.md
2026-11-23  log-report/2026-10-05-2dc9ef048-bump-react-leaflet-from-4-2-1-to-5-0-0-in-fronte.md
2026-11-23  log-report/2026-10-05-30d04648b-bump-vitest-coverage-v8-in-frontend-next.md
2026-11-23  log-report/2026-10-05-3f138d2dd-bump-stripe-stripe-js-in-frontend-next.md
2026-11-23  log-report/2026-10-05-577cc9828-bump-fast-check-from-3-23-2-to-4-10-2-in-backend.md
2026-11-23  log-report/2026-10-05-bc9cbb7d1-bump-typescript-from-5-9-3-to-7-0-2-in-backend.md
2026-11-23  log-report/2026-10-07-322e9bb5f-merge-branch-main-of-https-github-com-sentflix01.md
2026-11-23  log-report/2026-10-07-c219b076e-patch-critical-high-cves-in-backend-and-frontend.md
2026-11-23  log-report/2026-10-07-e78a6938c-bump-stripe-from-22-6-2-to-23-0-0-in-backend.md
2026-11-23  log-report/2026-10-07-eb1f9e763-bump-types-node-from-20-19-43-to-26-6-4-in-backe.md
2026-11-23  log-report/2026-10-08-09646c77a-default-to-bundled-supabase-ca.md
2026-11-23  log-report/2026-10-08-183e5c8f7-merge-pull-request-82-from-sentflix01-fix-next-s.md
2026-11-23  log-report/2026-10-08-40d18567b-preserve-explicit-database-tls-options.md
2026-11-23  log-report/2026-10-08-51f7e4661-enforce-verified-supabase-database-tls.md
2026-11-23  log-report/2026-10-08-68dfa669c-merge-pull-request-81-from-sentflix01-fix-verifi.md
2026-11-23  log-report/2026-10-08-698688a28-update-next-js-security-patch.md
2026-11-23  log-report/2026-10-08-c2f5ef639-merge-pull-request-84-from-sentflix01-fix-postgr.md
2026-11-23  log-report/2026-10-08-f4f0b98b9-merge-pull-request-85-from-sentflix01-fix-defaul.md
2026-11-23  log-report/2026-10-09-059f33463-reconcile-latest-main-into-demo-and-partnership-.md
2026-11-23  log-report/2026-10-09-07f902ff6-bump-stripe-react-stripe-js-in-frontend-next.md
2026-11-23  log-report/2026-10-09-09e87360f-merge-pull-request-76-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-10-09-27254975e-upgrade-vulnerable-handlebars-lockfile.md
2026-11-23  log-report/2026-10-09-2c1e051ab-merge-pull-request-88-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-10-09-3ac93674a-merge-pull-request-78-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-10-09-43e798a12-support-supabase-secret-api-keys-in-storage.md
2026-11-23  log-report/2026-10-09-5235b0d48-merge-pull-request-75-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-10-09-58ab138d5-merge-pull-request-71-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-10-09-6e719116c-bump-the-minor-and-patch-group-across-1-director.md
2026-11-23  log-report/2026-10-09-8f5a659f0-merge-branch-main-into-dependabot-npm-and-yarn-b.md
2026-11-23  log-report/2026-10-09-93fc763e1-merge-pull-request-72-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-10-09-9b71f7477-merge-pull-request-73-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-10-09-ce56a2b3c-merge-pull-request-86-from-sentflix01-fix-supaba.md
2026-11-23  log-report/2026-10-09-e144a11f9-merge-pull-request-74-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-10-09-f308db502-merge-pull-request-77-from-sentflix01-dependabot.md
2026-11-23  log-report/2026-10-09-f3b18b215-isolate-demo-workspace-and-add-profile-partnersh.md
2026-11-23  log-report/2026-10-10-11493fd8e-use-session-pooler-for-demo-deployment.md
2026-11-23  log-report/2026-10-10-2b5f71af7-align-launch-scope-and-partnership-accounting.md
2026-11-23  log-report/2026-10-10-3cab30c99-merge-pull-request-91-from-sentflix01-codex-laun.md
2026-11-23  log-report/2026-10-10-8d847633c-merge-pull-request-90-from-sentflix01-codex-laun.md
2026-11-23  log-report/2026-10-10-9cb71f963-merge-pull-request-92-from-sentflix01-codex-laun.md
2026-11-23  log-report/2026-10-10-ac82f89a5-add-public-demo-practice-entry.md
2026-11-23  log-report/2026-10-10-bf989e05d-merge-pull-request-89-from-sentflix01-fix-supaba.md
2026-11-23  log-report/2026-10-10-cf1213315-align-backend-typescript-with-ts-jest.md
2026-11-23  log-report/2026-10-10-ebbc6433b-pull-postgres-service-from-ecr-public.md
2026-11-23  log-report/2026-10-10-fc636b0bc-isolate-demo-storage-project.md
2026-11-23  log-report/2026-10-15-223a881ab-stop-productdetail-property-test-colliding-title.md
2026-11-23  log-report/2026-10-15-29d5faee4-run-frontend-tests-harden-skip-check-keep-deploy.md
2026-11-23  log-report/2026-10-15-2f3c85cf3-real-account-deletion-anonymize-and-full-data-ex.md
2026-11-23  log-report/2026-10-15-3acf7dc03-stop-locking-out-the-real-admin-account-on-every.md
2026-11-23  log-report/2026-10-15-499d0e5e9-answer-a-wrong-delete-account-password-with-422-.md
2026-11-23  log-report/2026-10-15-4af4ec141-merge-pull-request-103-from-sentflix01-claude-fe.md
2026-11-23  log-report/2026-10-15-51c25e78c-merge-pull-request-101-from-sentflix01-claude-ph.md
2026-11-23  log-report/2026-10-15-589da18ec-repair-referral-rewards-and-verification-request.md
2026-11-23  log-report/2026-10-15-620648acc-remove-concrete-secret-values-from-deployment-do.md
2026-11-23  log-report/2026-10-15-63b6918c8-honour-presence-visibility-and-stop-broadcasting.md
2026-11-23  log-report/2026-10-15-6626cd40d-enforce-ownership-on-variants-message-forward-we.md
2026-11-23  log-report/2026-10-15-6cbc3063d-merge-pull-request-104-from-sentflix01-claude-ow.md
2026-11-23  log-report/2026-10-15-75b11ceea-update-stale-migration-order-and-demo-storage-ex.md
2026-11-23  log-report/2026-10-15-ba23a9c81-align-plan-prices-to-the-live-12-pro-49-enterpri.md
2026-11-23  log-report/2026-10-15-c052fc0a1-require-the-premium-plan-to-create-external-data.md
2026-11-23  log-report/2026-10-15-c9f8d9740-mount-the-sonner-toaster-so-app-messages-actuall.md
2026-11-23  log-report/2026-10-15-d9ee8787d-query-real-business-columns-in-maps-and-load-new.md
2026-11-23  log-report/2026-10-15-dc0051992-close-account-pre-hijacking-via-unverified-regis.md
2026-11-23  log-report/2026-10-15-fee592a33-block-self-reviews-and-unsafe-login-return-paths.md
2026-11-23  log-report/2026-10-16-01c35db4f-link-previews-for-shared-business-and-product-li.md
2026-11-23  log-report/2026-10-16-0311fd7e5-give-the-marketplace-paging-test-time-for-the-se.md
2026-11-23  log-report/2026-10-16-0670ba824-keep-sign-in-security-controls-working-when-redi.md
2026-11-23  log-report/2026-10-16-079adc41b-every-migration-rebuilds-orders-status-check-fro.md
2026-11-23  log-report/2026-10-16-0a7967234-draft-reminders-failed-every-run-on-a-sql-type-e.md
2026-11-23  log-report/2026-10-16-0d3ed5f14-generate-only-visible-reviewer-names-in-the-prod.md
2026-11-23  log-report/2026-10-16-10407a085-show-the-api-s-error-message-when-a-post-edit-fa.md
2026-11-23  log-report/2026-10-16-11d2058e3-run-expiry-and-cleanup-jobs-on-a-schedule-not-on.md
2026-11-23  log-report/2026-10-16-1907df6da-merge-remote-tracking-branch-origin-main-into-cl.md
2026-11-23  log-report/2026-10-16-1a2281146-generate-theme-colour-utilities-under-tailwind-v.md
2026-11-23  log-report/2026-10-16-1dd893c5d-ship-plain-js-modules-in-the-image-and-fail-the-.md
2026-11-23  log-report/2026-10-16-1de83ff5d-merge-remote-tracking-branch-origin-main-into-cl.md
2026-11-23  log-report/2026-10-16-22f2c876d-editing-a-published-site-never-loads-template-de.md
2026-11-23  log-report/2026-10-16-28f5e8d0f-give-the-productdetail-property-test-enough-time.md
2026-11-23  log-report/2026-10-16-29a95cb9a-internal-scheduled-jobs-endpoint-migrate60-regen.md
2026-11-23  log-report/2026-10-16-2c39d0169-guests-can-buy-everywhere-and-keep-their-order-l.md
2026-11-23  log-report/2026-10-16-2e2416fac-owners-manage-payment-accounts-and-contact-visib.md
2026-11-23  log-report/2026-10-16-2e9072b16-merge-pull-request-105-from-sentflix01-claude-mv.md
2026-11-23  log-report/2026-10-16-2ee21955d-edit-the-published-website-s-sections-from-the-p.md
2026-11-23  log-report/2026-10-16-3231d33d5-make-globals-css-the-only-tailwind-config-and-fa.md
2026-11-23  log-report/2026-10-16-3531e9220-direct-payment-api-retired-collection-endpoints-.md
2026-11-23  log-report/2026-10-16-3b57e3708-merge-pull-request-113-from-sentflix01-claude-de.md
2026-11-23  log-report/2026-10-16-46557bec7-re-check-plan-entitlements-when-a-published-show.md
2026-11-23  log-report/2026-10-16-54bb32436-let-authors-edit-and-delete-their-posts.md
2026-11-23  log-report/2026-10-16-55421d7f4-merge-remote-tracking-branch-origin-claude-site-.md
2026-11-23  log-report/2026-10-16-556885ee0-merge-pull-request-112-from-sentflix01-fix-rende.md
2026-11-23  log-report/2026-10-16-57740a11f-merge-remote-tracking-branch-origin-claude-mvp-p.md
2026-11-23  log-report/2026-10-16-5a10f3bea-give-legacy-websites-a-business-profile-and-a-30.md
2026-11-23  log-report/2026-10-16-60a97cf92-merge-pull-request-107-from-sentflix01-claude-si.md
2026-11-23  log-report/2026-10-16-670bb2154-announce-newly-published-business-sites-to-follo.md
2026-11-23  log-report/2026-10-16-6718e5efb-use-the-runner-s-preinstalled-postgresql-instead.md
2026-11-23  log-report/2026-10-16-6947803f4-seller-payment-accounts-and-server-enforced-cont.md
2026-11-23  log-report/2026-10-16-6c2cd6be1-merge-remote-tracking-branch-origin-main-into-cl.md
2026-11-23  log-report/2026-10-16-705930daf-merge-pull-request-108-from-sentflix01-claude-ph.md
2026-11-23  log-report/2026-10-16-79ff4c4d2-merge-remote-tracking-branch-origin-claude-site-.md
2026-11-23  log-report/2026-10-16-7bfa94ac8-buy-view-private-order-page-and-direct-payment-a.md
2026-11-23  log-report/2026-10-16-7f947453a-merge-remote-tracking-branch-origin-claude-mvp-p.md
2026-11-23  log-report/2026-10-16-861186041-owners-choose-public-or-private-guests-get-the-b.md
2026-11-23  log-report/2026-10-16-8662858a7-merge-remote-tracking-branch-origin-claude-mvp-p.md
2026-11-23  log-report/2026-10-16-87111aec2-run-routes-and-migrations-against-a-real-postgre.md
2026-11-23  log-report/2026-10-16-877bb99fc-guest-checkout-with-direct-payment-order-links-a.md
2026-11-23  log-report/2026-10-16-8d5a6dd12-guests-browse-real-content-qr-page-offers-back-t.md
2026-11-23  log-report/2026-10-16-90a352337-real-nodbusiness-logo-instead-of-crowns-personal.md
2026-11-23  log-report/2026-10-16-92dd63178-stop-charging-commission-and-taking-money-into-n.md
2026-11-23  log-report/2026-10-16-947038eba-check-migrate41-statuses-through-the-shared-list.md
2026-11-23  log-report/2026-10-16-a58175119-public-or-private-business-sites-guests-see-busi.md
2026-11-23  log-report/2026-10-16-a70196451-merge-remote-tracking-branch-origin-claude-mvp-p.md
2026-11-23  log-report/2026-10-16-a80d2583f-merge-pull-request-110-from-sentflix01-fix-revie.md
2026-11-23  log-report/2026-10-16-b4593d865-pre-order-seller-details-and-partnership-attribu.md
2026-11-23  log-report/2026-10-16-ba3141b90-demo-workspace-browse-subscription-lifecycle-pol.md
2026-11-23  log-report/2026-10-16-c5f51d79f-product-status-filter-placeholder-short-searches.md
2026-11-23  log-report/2026-10-16-c955bc2c6-record-the-tailwind-v4-single-config-decision-an.md
2026-11-23  log-report/2026-10-16-debdc11a3-merge-remote-tracking-branch-origin-claude-mvp-p.md
2026-11-23  log-report/2026-10-16-e0831f986-merge-pull-request-111-from-sentflix01-ci-use-ru.md
2026-11-23  log-report/2026-10-16-e1c8dc89f-merge-remote-tracking-branch-origin-main-into-cl.md
2026-11-23  log-report/2026-10-16-e62aa4c2e-buy-view-uses-theme-tokens-again-now-that-tailwi.md
2026-11-23  log-report/2026-10-16-e687b8cd1-document-receipts-supabase-bucket-in-the-backend.md
2026-11-23  log-report/2026-10-16-e7b976a49-test-docs-public-private-businesses-and-guest-ac.md
2026-11-23  log-report/2026-10-16-e913ccb8c-merge-remote-tracking-branch-origin-claude-site-.md
2026-11-23  log-report/2026-10-16-e9e878d2e-owners-keep-full-access-to-an-unpaid-business-un.md
2026-11-23  log-report/2026-10-16-eb090c9aa-migrate-the-demo-database-on-every-production-de.md
2026-11-23  log-report/2026-10-16-eff32dee6-page-the-ranked-home-feed-correctly.md
2026-11-23  log-report/2026-10-16-f2f76943e-merge-pull-request-106-from-sentflix01-fix-tailw.md
2026-11-23  log-report/2026-10-16-fe5517cf9-record-platform-model-decisions-2026-10-16.md
2026-11-23  log-report/2026-10-17-0c3c320c3-never-write-reserved-field-names-when-mapping-ex.md
2026-11-23  log-report/2026-10-17-122fe1050-merge-pull-request-123-from-sentflix01-claude-bu.md
2026-11-23  log-report/2026-10-17-145d83fb1-owner-banner-when-the-business-website-is-a-draf.md
2026-11-23  log-report/2026-10-17-1cb6a3ed6-merge-pull-request-117-from-sentflix01-claude-pu.md
2026-11-23  log-report/2026-10-17-1eeb2e70a-read-api-error-bodies-the-way-the-client-rejects.md
2026-11-23  log-report/2026-10-17-22e92dccf-merge-remote-tracking-branch-origin-main-into-cl.md
2026-11-23  log-report/2026-10-17-2a8ea84ea-extend-the-legacy-websites-free-period-to-six-mo.md
2026-11-23  log-report/2026-10-17-31af6c434-merge-pull-request-131-from-sentflix01-claude-se.md
2026-11-23  log-report/2026-10-17-32c7757a3-merge-pull-request-127-from-sentflix01-fix-field.md
2026-11-23  log-report/2026-10-17-406142032-merge-pull-request-120-from-sentflix01-claude-ph.md
2026-11-23  log-report/2026-10-17-45d85560f-merge-pull-request-128-from-sentflix01-claude-pa.md
2026-11-23  log-report/2026-10-17-4add7199c-usable-on-every-device-publish-only-no-export.md
2026-11-23  log-report/2026-10-17-4b61e49b2-test-mode-helper-continue-payment-clean-chapa-re.md
2026-11-23  log-report/2026-10-17-518137fb1-merge-pull-request-114-from-sentflix01-claude-po.md
2026-11-23  log-report/2026-10-17-587f71f31-how-to-pay-me-opening-hours-menu-and-today-s-off.md
2026-11-23  log-report/2026-10-17-68269cf7b-merge-pull-request-132-from-sentflix01-claude-st.md
2026-11-23  log-report/2026-10-17-6c2128e0f-owner-screens-for-prepaid-etb-plans-phase-1-pr-2.md
2026-11-23  log-report/2026-10-17-7393065ce-prepaid-etb-plans-through-chapa-phase-1-backend.md
2026-11-23  log-report/2026-10-17-7558af5b0-merge-remote-tracking-branch-origin-main-into-cl.md
2026-11-23  log-report/2026-10-17-79d49e3ff-merge-pull-request-116-from-sentflix01-claude-pr.md
2026-11-23  log-report/2026-10-17-7c27df76f-merge-remote-tracking-branch-origin-main-into-cl.md
2026-11-23  log-report/2026-10-17-7ddf2629f-merge-pull-request-118-from-sentflix01-claude-ap.md
2026-11-23  log-report/2026-10-17-7ee365a67-merge-pull-request-125-from-sentflix01-claude-pr.md
2026-11-23  log-report/2026-10-17-8efe81b8a-merge-pull-request-129-from-sentflix01-claude-st.md
2026-11-23  log-report/2026-10-17-8fcfe9f71-merge-pull-request-115-from-sentflix01-claude-br.md
2026-11-23  log-report/2026-10-17-920e27171-link-website-cards-to-catalogue-products.md
2026-11-23  log-report/2026-10-17-942ab461f-renewal-reminders-and-payment-safety-phase-1-pr-.md
2026-11-23  log-report/2026-10-17-96988f0fc-merge-remote-tracking-branch-origin-main-into-cl.md
2026-11-23  log-report/2026-10-17-9bd014134-merge-pull-request-122-from-sentflix01-claude-ph.md
2026-11-23  log-report/2026-10-17-a023c2810-business-profile-page-shows-the-published-studio.md
2026-11-23  log-report/2026-10-17-a0a6865c8-stripe-usd-plans-work-in-test-mode-in-production.md
2026-11-23  log-report/2026-10-17-a3d80406d-every-section-works-as-shown-in-words-owners-alr.md
2026-11-23  log-report/2026-10-17-aba08a2b4-merge-pull-request-121-from-sentflix01-claude-ph.md
2026-11-23  log-report/2026-10-17-adaf29432-buy-now-popup-covers-the-screen-website-items-ca.md
2026-11-23  log-report/2026-10-17-be3073d12-merge-pull-request-126-from-sentflix01-claude-si.md
2026-11-23  log-report/2026-10-17-c7a8a3663-merge-pull-request-119-from-sentflix01-claude-ex.md
2026-11-23  log-report/2026-10-17-db5d3bc62-correct-the-legacy-free-period-end-year-2027.md
2026-11-23  log-report/2026-10-17-db716e37f-merge-pull-request-124-from-sentflix01-claude-li.md
2026-11-23  log-report/2026-10-17-f27c6bd60-create-or-choose-the-business-profile-inside-the.md
2026-11-23  log-report/2026-10-18-22839e81b-merge-pull-request-133-from-sentflix01-claude-st.md
2026-11-23  log-report/2026-10-18-4bdfb9cc0-server-rules-notifications-live-events-messaging.md
2026-11-23  log-report/2026-10-18-55e172001-barcode-lookup-mine-shared-catalogue-open-databa.md
2026-11-23  log-report/2026-10-18-5692c6e8b-scan-a-barcode-or-qr-code-to-add-products-and-qu.md
2026-11-23  log-report/2026-10-18-9357586ab-merge-remote-tracking-branch-origin-main-into-cl.md
2026-11-23  log-report/2026-10-18-96c18d180-reactions-post-more-menu-comment-tools-block-mut.md
2026-11-23  log-report/2026-10-18-9835747d2-merge-pull-request-137-from-sentflix01-claude-sc.md
2026-11-23  log-report/2026-10-18-a9d42e132-don-t-cache-an-unreachable-open-database-as-not-.md
2026-11-23  log-report/2026-10-18-bcc2a2316-personal-feed-opens-personal-profiles-tap-a-phot.md
2026-11-23  log-report/2026-10-18-e6f15b517-merge-pull-request-134-from-sentflix01-claude-fe.md
2026-11-23  log-report/2026-10-18-eb2b16180-merge-pull-request-135-from-sentflix01-claude-so.md
2026-11-23  log-report/2026-10-19-0255d8b5c-never-move-the-period-end-back-on-subscription-u.md
2026-11-23  log-report/2026-10-19-2c9cbe148-merge-pull-request-141-from-sentflix01-codex-ai-.md
2026-11-23  log-report/2026-10-19-3c2001db9-unread-counts-real-ticks-requests-mute-archive-m.md
2026-11-23  log-report/2026-10-19-7008889ad-one-provider-rule-for-every-email-resend-failure.md
2026-11-23  log-report/2026-10-19-b1334ffd4-add-responsive-page-guided-tours-142.md
2026-11-23  log-report/2026-10-19-f1db91678-guest-reaches-a-published-showroom-from-the-busi.md
2026-11-23  log-report/2026-10-19-fa3399e97-add-conversational-in-app-tour.md
2026-11-23  log-report/2026-10-20-36096073b-implement-full-in-app-page-guide-tours-across-al.md
2026-11-23  log-report/2026-10-20-366e4492f-server-side-pin-save-for-messages-feat-003.md
2026-11-23  log-report/2026-10-20-5a3831a27-feat-002-message-search-migration-search-endpoin.md
2026-11-23  log-report/2026-10-20-79f7e007d-keep-draggable-launcher-visible-on-compact-scree.md
2026-11-23  log-report/2026-10-20-ac2f5977c-ai-assistant-button-always-visible-on-all-screen.md
2026-11-23  log-report/2026-10-20-b209fd018-feat-001-message-reactions-migration-rest-endpoi.md
2026-11-23  log-report/2026-10-20-fccc02477-add-professional-messaging-system-audit-and-spec.md
2026-11-23  log-report/2026-10-21-428c120a3-feat-002-chat-room-ui-ux-polish.md
2026-11-23  log-report/2026-10-21-4a8248048-ci-failures-follow-redirects-audit-websitestatus.md
2026-11-23  log-report/2026-10-21-673389240-offline-send-queue-with-indexeddb-persistence-fe.md
2026-11-23  log-report/2026-10-21-71724de59-upgrade-follow-redirects-in-frontend-package-loc.md
2026-11-23  log-report/2026-10-21-88a220e0e-polish-messages-list-search-overlay-new-chat-men.md
2026-11-23  log-report/2026-10-21-aade30ad9-floating-page-guide-button-contacts-online-statu.md
2026-11-23  log-report/2026-10-21-e84ddac05-mark-feat-001-completed-with-verification-findin.md
2026-11-23  log-report/2026-10-21-e856a7710-feat-004-product-order-update-card-message-types.md
2026-11-23  log-report/2026-10-22-00d816d3e-render-sr-only-launcher-before-mount-so-tests-fi.md
2026-11-23  log-report/2026-10-22-097641703-restore-sort-toggle-online-indicator-on-contact-.md
2026-11-23  log-report/2026-10-22-0ee189153-merge-pull-request-139-fix-messages-server-rules.md
2026-11-23  log-report/2026-10-22-0efe54d74-remove-ssr-unsafe-localstorage-initializer-to-fi.md
2026-11-23  log-report/2026-10-22-15587cd32-implement-feed-spotlight-for-business-showrooms.md
2026-11-23  log-report/2026-10-22-2367a49e9-match-page-guide-button-theme-exactly-to-ai-assi.md
2026-11-23  log-report/2026-10-22-283f34858-business-names-everywhere-unread-badge-on-contac.md
2026-11-23  log-report/2026-10-22-4063ef34f-shared-useridentity-messaging-ux-polish-on-all-d.md
2026-11-23  log-report/2026-10-22-90c5c7e66-create-showroom-goes-directly-to-builder-step-3.md
2026-11-23  log-report/2026-10-22-958e7e62c-profile-links-timestamps-reactions-business-name.md
2026-11-23  log-report/2026-10-22-9c6f000d8-merge-origin-main-into-messaging-backend-resolve.md
2026-11-23  log-report/2026-10-22-9f91d6103-verification-type-profile-cache-for-new-entries-.md
2026-11-23  log-report/2026-10-22-b20113f26-add-useridentity-component-and-roll-out-to-all-d.md
2026-11-23  log-report/2026-10-22-bdefe3c6a-fix-duplicate-chats-missing-business-names-ghost.md
2026-11-23  log-report/2026-10-22-cfafee923-auth-guard-on-heart-reacts-reply-button-maxlengt.md
2026-11-23  log-report/2026-10-22-df6ac4190-fix-state-updater-side-effects-animation-range-e.md
2026-11-23  log-report/2026-10-22-ead124e06-rename-dms-tab-to-chats-in-messages-view.md
2026-11-23  log-report/2026-10-22-f0119baf9-restore-sr-only-launcher-button-in-pageguide-for.md
2026-11-23  log-report/2026-10-23-120890bbd-commit-next-env-d-ts-and-remove-next-dev-types-f.md
2026-11-23  log-report/2026-10-23-29051eddc-add-delivery-certifications-brands-event-schedul.md
2026-11-23  log-report/2026-10-23-43a4410cb-address-4-feed-spotlight-review-findings.md
2026-11-23  log-report/2026-10-23-545decdb9-rewrite-with-real-10-categories-correct-section-.md
2026-11-23  log-report/2026-10-23-6191b7f02-add-new-sections-to-builder-section-tiers-and-fi.md
2026-11-23  log-report/2026-10-23-72a44925a-show-full-business-card-in-personal-feed-via-bus.md
2026-11-23  log-report/2026-10-23-82f6c80b3-fix-marketplace-pagination-delegate-all-guards-t.md
2026-11-23  log-report/2026-10-23-9731cbda3-spotlight-auto-shows-hero-by-default-add-off-sta.md
2026-11-23  log-report/2026-10-23-a27bc3029-fix-seedshowroomflow-test-hours-field-and-builds.md
2026-11-23  log-report/2026-10-23-a83158786-marketplace-pagination-use-callback-ref-so-obser.md
2026-11-23  log-report/2026-10-23-bbe46c172-correct-migrate76-export-shape-and-section-type-.md
2026-11-23  log-report/2026-10-23-d04d46602-demo-shows-services-about-only-real-shows-produc.md
2026-11-23  log-report/2026-10-23-db751eceb-selling-first-spotlight-remove-contact-hours-fro.md
2026-11-23  log-report/2026-10-23-de9492438-fix-marketplace-pagination-stale-closure-interse.md
2026-11-23  log-report/2026-10-23-ec0debf01-add-sectionrenderer-blocks-test-entries-for-6-ne.md
2026-11-23  log-report/2026-10-23-efc6c7fd4-upgrade-next-16-3-8-16-4-1-add-dompurify-advisor.md
2026-11-23  log-report/2026-10-23-f86cd63fa-smart-auto-spotlight-priority-ranked-section-fal.md
2026-11-23  log-report/2026-10-24-001fe7cfd-merge-remote-tracking-branch-origin-main-into-fi.md
2026-11-23  log-report/2026-10-24-04e33f2f2-patch-high-severity-frontend-advisories-blocking.md
2026-11-23  log-report/2026-10-24-0b3bc10b0-bump-the-minor-and-patch-group-across-1-director.md
2026-11-23  log-report/2026-10-24-0cca632e8-trust-only-configured-origins-fix-payment-accoun.md
2026-11-23  log-report/2026-10-24-15738feae-merge-remote-tracking-branch-origin-main-into-fi.md
2026-11-23  log-report/2026-10-24-1578d135c-merge-pull-request-146-from-sentflix01-fix-buy-n.md
2026-11-23  log-report/2026-10-24-328a3f2c3-merge-pull-request-153-from-sentflix01-chore-pro.md
2026-11-23  log-report/2026-10-24-39114d92c-products-from-the-normal-form-are-buyable-buy-sh.md
2026-11-23  log-report/2026-10-24-4bba3bab5-name-sellers-as-recipients-state-transfers-witho.md
2026-11-23  log-report/2026-10-24-4e2802513-refuse-to-run-against-anything-but-a-local-backe.md
2026-11-23  log-report/2026-10-24-58c877e3e-merge-remote-tracking-branch-origin-main-into-fi.md
2026-11-23  log-report/2026-10-24-59ea159b3-remove-duplicate-obsref-declaration-that-broke-t.md
2026-11-23  log-report/2026-10-24-65e066fb9-merge-remote-tracking-branch-origin-main-into-fi.md
2026-11-23  log-report/2026-10-24-785592fad-patch-high-severity-backend-advisories-blocking-.md
2026-11-23  log-report/2026-10-24-7bc50a69e-merge-remote-tracking-branch-origin-main-into-fi.md
2026-11-23  log-report/2026-10-24-8db45b7cc-merge-pull-request-147-from-sentflix01-fix-cors-.md
2026-11-23  log-report/2026-10-24-9b34e8b83-merge-pull-request-150-from-sentflix01-dependabo.md
2026-11-23  log-report/2026-10-24-9eae4a3ad-merge-pull-request-149-from-sentflix01-fix-feed-.md
2026-11-23  log-report/2026-10-24-b21c2f55e-feed-spotlight-no-longer-crashes-the-feed-save-s.md
2026-11-23  log-report/2026-10-24-b8b9bfcfa-one-selling-section-at-its-real-size-on-every-bu.md
2026-11-23  log-report/2026-10-24-bdbb9a704-merge-pull-request-151-from-sentflix01-fix-legal.md
2026-11-23  log-report/2026-10-24-dc288755d-no-invented-claims-on-sellers-pages-or-in-the-si.md
2026-11-23  log-report/2026-10-24-e24012a41-real-operator-details-and-a-working-contact-arch.md
2026-11-23  log-report/2026-10-24-e6d241f6d-merge-pull-request-148-from-sentflix01-fix-e2e-l.md
2026-11-23  log-report/2026-10-24-e77d15743-merge-pull-request-152-from-sentflix01-fix-legal.md
2026-11-23  log-report/2026-10-24-f4be29ff2-prepare-main-for-branch-protection.md
2026-11-23  log-report/2026-10-25-2d2d0c310-m4-every-emoji-for-reactions-emoji-in-chat-and-c.md
2026-11-23  log-report/2026-10-25-4db6ba0b1-full-screen-chat-on-phones-sized-to-the-visible-.md
2026-11-23  log-report/2026-10-25-57b950e0d-business-inbox-context-cards-and-quick-replies-m.md
2026-11-23  log-report/2026-10-25-71cde8877-show-each-person-and-chat-once-one-profile-per-p.md
2026-11-23  log-report/2026-10-25-7e6421742-m6-groups-and-channels-work-end-to-end-160.md
2026-11-23  log-report/2026-10-25-94d9ca2ae-m5-rebuilt-chat-and-inbox-screens-split-view-cle.md
2026-11-23  log-report/2026-10-25-b8a5b1f40-messages-m7-two-person-e2e-on-phone-iphone-table.md
2026-11-23  log-report/2026-10-25-c3806da50-merge-pull-request-155-from-sentflix01-feat-mess.md
2026-11-23  log-report/2026-10-25-d2dbb3d2e-same-size-business-cards-with-a-sliding-spotligh.md
2026-11-23  log-report/2026-10-25-f60ed0cc0-merge-pull-request-154-from-sentflix01-feat-spot.md
2026-11-23  log-report/2026-10-26-35be28716-photos-refused-check-real-content-by-file-signat.md
2026-11-23  log-report/2026-10-26-56a743681-7-day-history-and-the-page-finally-shows-notific.md
2026-11-23  log-report/2026-11-01-0218498a9-bump-actions-upload-artifact-from-4-to-7-170.md
2026-11-23  log-report/2026-11-01-bad23ca6e-feat-brand-video-logo-169.md
2026-11-23  log-report/2026-11-02-045309092-fix-international-audit-ux-performance-175.md
2026-11-23  log-report/2026-11-02-5ea6d1a41-feat-spotlight-preview-tabs-171.md
2026-11-23  log-report/2026-11-02-93769087b-fix-international-audit-ux-performance-174.md
2026-11-23  log-report/2026-11-03-97907cf29-fix-international-audit-ux-performance-176.md
2026-11-23  log-report/2026-11-03-b9877bd22-fix-international-audit-ux-performance-177.md
2026-11-23  log-report/2026-11-05-33f20bb80-wave-3-functional-journeys-f-031-f-039.md
2026-11-23  log-report/2026-11-05-4822234e2-fix-f-035-evidence-and-wave-3-status-line.md
2026-11-23  log-report/2026-11-05-4e0b8e4b4-wave-2-security-and-privacy-findings-f-013-f-029.md
2026-11-23  log-report/2026-11-05-504b8813f-keep-wave-3-browser-checks-with-the-audit.md
2026-11-23  log-report/2026-11-05-5ab9f974b-add-shared-claude-code-setup-and-audit-standards.md
2026-11-23  log-report/2026-11-05-648cd36c5-production-passive-checks-and-wave-2-summary.md
2026-11-23  log-report/2026-11-05-d497dc1af-fix-output-path-in-first-visit-tour-check.md
2026-11-23  log-report/2026-11-05-f8766df18-wave-1-inventory-and-first-12-findings.md
2026-11-23  log-report/2026-11-06-071605f72-allow-the-font-src-csp-directive-in-the-css-chec.md
2026-11-23  log-report/2026-11-06-136d7519d-add-the-console-s-missing-error-routes-drop-the-.md
2026-11-23  log-report/2026-11-06-13bd1eb9e-answer-404-422-instead-of-500-for-malformed-ids-.md
2026-11-23  log-report/2026-11-06-1cf5fe88c-give-sign-in-errors-the-standard-error-shape-f-0.md
2026-11-23  log-report/2026-11-06-23ab1859f-make-the-secret-scan-blocking-f-024.md
2026-11-23  log-report/2026-11-06-2c747d4fb-send-guests-from-product-builder-pages-to-sign-i.md
2026-11-23  log-report/2026-11-06-2c8dc6fd7-wave-5-and-final-report-f-051-f-056.md
2026-11-23  log-report/2026-11-06-36725c305-record-the-flaky-frontend-test-investigation-f-0.md
2026-11-23  log-report/2026-11-06-38ae1c657-redact-guest-order-tokens-and-signed-link-secret.md
2026-11-23  log-report/2026-11-06-4ca967ac1-allow-the-sql-upsert-false-positive-in-the-secre.md
2026-11-23  log-report/2026-11-06-4ecb392e8-admin-only-version-board-minimal-coupon-validati.md
2026-11-23  log-report/2026-11-06-4edcb7eca-reject-common-passwords-require-otp-salt-in-prod.md
2026-11-23  log-report/2026-11-06-5035ac993-page-guide-opens-only-on-request-by-default-comp.md
2026-11-23  log-report/2026-11-06-5619cb5fb-revocation-without-redis-legacy-chapa-routes-san.md
2026-11-23  log-report/2026-11-06-69620f861-drop-the-1-mb-intro-video-and-the-long-splash-f-.md
2026-11-23  log-report/2026-11-06-6d7418dfe-require-a-business-for-every-new-product-f-033.md
2026-11-23  log-report/2026-11-06-713d46086-read-the-right-table-and-add-the-settings-routes.md
2026-11-23  log-report/2026-11-06-768fad41a-make-the-service-worker-install-and-cache-only-p.md
2026-11-23  log-report/2026-11-06-7a9c0a5ca-rename-the-migration-ledger-so-deploys-do-not-fa.md
2026-11-23  log-report/2026-11-06-7ea00519a-record-applied-migrations-in-schema-migrations-f.md
2026-11-23  log-report/2026-11-06-8a0791a3e-name-every-control-and-stop-nesting-interactive-.md
2026-11-23  log-report/2026-11-06-8af9a46ca-run-all-chromium-journeys-as-a-blocking-ci-job-f.md
2026-11-23  log-report/2026-11-06-8ea64b2d4-two-factor-sign-in-with-authenticator-apps-requi.md
2026-11-23  log-report/2026-11-06-96e486778-load-saved-items-once-instead-of-looping-f-040.md
2026-11-23  log-report/2026-11-06-9dd34ecc8-add-the-product-description-route-the-ai-button-.md
2026-11-23  log-report/2026-11-06-9e98b822a-describe-the-route-visibility-policy-f-036.md
2026-11-23  log-report/2026-11-06-a1b9ec3a8-add-post-api-upload-multiple-for-product-photos-.md
2026-11-23  log-report/2026-11-06-a2c67d1cd-give-every-page-a-skip-link-target-one-main-land.md
2026-11-23  log-report/2026-11-06-a37334d61-name-the-email-verification-code-field-f-035.md
2026-11-23  log-report/2026-11-06-a9c23df2d-wave-4-accessibility-ux-performance-f-040-f-050.md
2026-11-23  log-report/2026-11-06-ac55109af-show-404-for-unknown-urls-instead-of-sign-in-f-0.md
2026-11-23  log-report/2026-11-06-b15a1beb2-add-the-missing-update-name-route-f-004.md
2026-11-23  log-report/2026-11-06-b23d76684-make-delivery-tracking-load-and-save-f-003.md
2026-11-23  log-report/2026-11-06-b50316aa0-escape-names-in-map-marker-labels-f-057.md
2026-11-23  log-report/2026-11-06-ca26841d4-real-database-tests-for-money-paths-fix-three-bu.md
2026-11-23  log-report/2026-11-06-d20275b5d-list-api-ai-status-in-the-productcreate-page-not.md
2026-11-23  log-report/2026-11-06-d30d50cf7-keep-identity-documents-private-delete-files-on-.md
2026-11-23  log-report/2026-11-06-d4cdf44c6-nonce-based-script-policy-without-unsafe-inline-.md
2026-11-23  log-report/2026-11-06-ec0be9a46-meet-wcag-aa-colour-contrast-in-light-and-dark-t.md
2026-11-23  log-report/2026-11-06-fcb67a948-least-privilege-tokens-sha-pinned-actions-secret.md
2026-11-23  log-report/2026-11-07-0b60dfd21-patch-follow-redirects-and-nodemailer-empty-the-.md
2026-11-23  log-report/2026-11-07-13d56b472-remove-dead-page-guide-state-and-stale-lint-dire.md
2026-11-23  log-report/2026-11-07-195d93ea1-one-colour-system-blue-primary-violet-secondary-.md
2026-11-23  log-report/2026-11-07-2f1249eb6-bring-engineering-docs-in-line-with-the-code-f-0.md
2026-11-23  log-report/2026-11-07-cc9a40a6a-fix-reflow-at-320-px-password-toggle-size-forced.md
2026-11-23  log-report/2026-11-07-d7fde5dcf-remove-unused-packages-drop-stripe-hosts-from-th.md
2026-11-23  log-report/2026-11-07-ee509036c-publish-an-accessibility-statement-add-a-proprie.md
2026-11-23  log-report/2026-11-07-ef157c6db-stop-promoting-a-wallet-and-payments-the-platfor.md
2026-11-23  log-report/2026-11-07-fa30c2e1b-merge-178-international-audit-nov-2026-and-fixes.md
2026-11-23  log-report/2026-11-07-fd9eb8ed9-merge-179-unblock-the-production-deploy-audit-fi.md
2026-11-23  log-report/2026-11-08-3d921920e-close-out-report-with-production-verification.md
2026-11-23  log-report/2026-11-08-45ea768f9-small-logo-shows-the-globe-logo-files-versioned-.md
2026-11-23  log-report/2026-11-08-53c6af2af-merge-183-logo-in-brand-blue-audit-close-out-rep.md
2026-11-23  log-report/2026-11-08-756932dcb-merge-180-audit-fixes-colour-system-accessibilit.md
2026-11-23  log-report/2026-11-08-c003bb0e2-recolour-the-logo-to-white-on-brand-blue.md
2026-11-23  log-report/2026-11-08-d64cc49a1-layering-scale-strict-typescript-openapi-docs-fr.md
2026-11-23  log-report/2026-11-09-08ccf3a20-open-sites-saved-without-sections-strict-types-f.md
2026-11-23  log-report/2026-11-09-1097a330c-showrooms-filter-works-in-amharic-formatted-pric.md
2026-11-23  log-report/2026-11-09-3ddf47746-fix-business-analytics-revenue-added-as-text-str.md
2026-11-23  log-report/2026-11-09-7ef6cb334-strict-typescript-ratchet-for-the-frontend-fix-o.md
2026-11-23  log-report/2026-11-09-8b43e389f-business-analytics-revenue-counts-paid-orders-on.md
2026-11-23  log-report/2026-11-09-a55b73aff-leave-demo-with-an-explanation-when-the-session-.md
2026-11-23  log-report/2026-11-09-b0d9e7437-sharp-vector-logo-white-ring-logo-on-blue-wordma.md
2026-11-23  log-report/2026-11-09-e59b97564-business-analytics-show-product-saves-fix-the-bu.md
2026-11-23  log-report/2026-11-10-5051b3658-strict-types-for-every-non-map-file-fix-telegram.md
2026-11-23  log-report/2026-11-12-0cf750e4e-bump-the-minor-and-patch-group-across-1-director.md
2026-11-23  log-report/2026-11-12-5cc9d73ca-strict-map-screens-whole-frontend-at-zero-strict.md
2026-11-23  log-report/2026-11-12-782ec92a8-answer-503-auth-unavailable-when-the-user-lookup.md
2026-11-23  log-report/2026-11-12-856f5c84f-close-db-pools-per-suite-return-503-when-the-aut.md
2026-11-23  log-report/2026-11-13-4597b1c5d-bump-the-minor-and-patch-group-across-1-director.md
2026-11-23  log-report/2026-11-13-52af6d175-google-auth-library-11-on-node-22-redo-of-215-22.md
2026-11-23  log-report/2026-11-13-5e6aae460-quiet-dotenv-18-in-backend-scripts-record-td-029.md
2026-11-23  log-report/2026-11-13-681fa0269-feed-banner-animation-first-a-slider-fades-the-t.md
2026-11-23  log-report/2026-11-13-6b6e94956-bump-the-minor-and-patch-group-213.md
2026-11-23  log-report/2026-11-13-71fc16147-feed-banner-the-promo-plays-inside-the-banner-be.md
2026-11-23  log-report/2026-11-13-8d9e777e0-bump-jsdom-from-30-1-3-to-31-0-0-in-frontend-nex.md
2026-11-23  log-report/2026-11-13-a4a26fd9a-maximum-lengths-for-text-sent-to-the-api-re-audi.md
2026-11-23  log-report/2026-11-13-a645e992a-nearest-first-businesses-verified-reviews-room-b.md
2026-11-23  log-report/2026-11-13-b040c01cf-dotenv-18-and-sentry-11-replaces-100-and-99-remo.md
2026-11-23  log-report/2026-11-13-c9e39685b-bump-the-minor-and-patch-group-across-1-director.md
2026-11-23  log-report/2026-11-13-d29fd9666-skip-typescript-7-and-uuid-12-updates-until-tool.md
2026-11-23  log-report/2026-11-13-d3effd682-bump-i18next-from-26-5-4-to-27-1-0-in-frontend-n.md
2026-11-23  log-report/2026-11-13-e61d039bb-bump-react-i18next-from-17-1-0-to-18-0-1-in-fron.md
2026-11-23  log-report/2026-11-13-e688449d4-web-push-4-on-node-22-and-push-loading-fails-lou.md
2026-11-23  log-report/2026-11-13-efecf6032-people-get-a-rounded-distance-on-the-map-and-in-.md
2026-11-23  log-report/2026-11-13-f2bef2a8f-run-the-backend-and-ci-on-node-22-lts-td-029-218.md
2026-11-23  log-report/2026-11-13-fda8d5d5e-restore-applied-migrations-so-production-deploys.md
2026-11-23  log-report/2026-11-13-fde4702ba-bump-the-minor-and-patch-group-in-backend-with-7.md
2026-11-23  log-report/2026-11-13-fece61b59-bump-framer-motion-from-13-4-0-to-14-6-0-in-fron.md
2026-11-23  log-report/2026-11-14-0037f4645-website-builder-audit-platform-owned-customer-re.md
2026-11-23  log-report/2026-11-14-0b0795c0f-big-spinning-logo-alone-above-the-headline-720-o.md
2026-11-23  log-report/2026-11-14-15b64e6f8-feed-spotlight-shows-every-chosen-section-in-the.md
2026-11-23  log-report/2026-11-14-4d45473dd-landing-hero-dark-in-both-themes-left-aligned-gr.md
2026-11-23  log-report/2026-11-14-5bc1462e2-landing-page-showroom-first-hero-one-type-scale-.md
2026-11-23  log-report/2026-11-14-5cacf004c-builder-video-build-and-change-your-website-with.md
2026-11-23  log-report/2026-11-14-77a1196db-landing-hero-fits-one-screen-on-every-device-a-r.md
2026-11-23  log-report/2026-11-14-7993afd4d-spotlight-save-touch-targets-studio-save-and-che.md
2026-11-23  log-report/2026-11-14-acaaed40f-studio-audit-spotlight-save-button-undeformed-co.md
2026-11-23  log-report/2026-11-14-cf7607bc0-landing-hero-for-everyone-build-it-connect-share.md
2026-11-23  log-report/2026-11-15-442bc7ee5-spotlight-save-button-undeformed-controls-platfo.md
2026-11-23  log-report/2026-11-15-4781c78d2-studio-colours-pick-by-sight-and-name-no-colour-.md
2026-11-23  log-report/2026-11-15-50d5c3be3-spotlight-preview-never-disappears-a-live-site-s.md
2026-11-23  log-report/2026-11-15-581b1324b-showroom-card-badge-65-black-scrim-so-it-meets-4.md
2026-11-23  log-report/2026-11-15-7746c02fc-merge-remote-tracking-branch-origin-main-into-cl.md
2026-11-23  log-report/2026-11-15-9aa368cb3-new-user-audit-first-visit-to-first-success-repo.md
2026-11-23  log-report/2026-11-15-a707c1927-assistant-and-page-guide-launchers-stay-below-th.md
2026-11-23  log-report/2026-11-15-b59136721-studio-colours-pick-by-sight-and-name-no-colour-.md
2026-11-23  log-report/2026-11-15-bb17c17b6-e2e-a-published-site-s-studio-button-reads-updat.md
2026-11-23  log-report/2026-11-15-bc2e7ce03-new-user-audit-fixes-sign-up-to-first-success-in.md
2026-11-23  log-report/2026-11-15-c71e2a45f-spotlight-preview-never-disappears-a-live-site-s.md
2026-11-23  log-report/2026-11-16-081e99410-merge-branch-main-into-dependabot-npm-and-yarn-f.md
2026-11-23  log-report/2026-11-16-21c347c62-merge-pull-request-241-from-sentflix01-chore-fro.md
2026-11-23  log-report/2026-11-16-3118a3a4c-merge-pull-request-237-from-sentflix01-dependabo.md
2026-11-23  log-report/2026-11-16-4c408e76b-merge-pull-request-240-from-sentflix01-fix-landi.md
2026-11-23  log-report/2026-11-16-6fa7e134c-bump-the-minor-and-patch-group.md
2026-11-23  log-report/2026-11-16-8e68d309d-merge-pull-request-243-from-sentflix01-fix-spotl.md
2026-11-23  log-report/2026-11-16-920d080d4-spotlight-shows-the-owner-s-current-sections-nev.md
2026-11-23  log-report/2026-11-16-963a56c44-fix-landing-axe-check-timing-and-make-scheduled-.md
2026-11-23  log-report/2026-11-16-a0398a29f-bump-types-nodemailer-from-6-4-24-to-8-0-2-in-ba.md
2026-11-23  log-report/2026-11-16-b1413dadb-say-what-a-ticked-section-needs-with-fill-it-in.md
2026-11-23  log-report/2026-11-16-b93f833ee-merge-pull-request-242-from-sentflix01-fix-spotl.md
2026-11-23  log-report/2026-11-16-bc44bb657-merge-pull-request-238-from-sentflix01-dependabo.md
2026-11-23  log-report/2026-11-16-cb7b759fb-bump-the-minor-and-patch-group-in-backend-with-2.md
2026-11-23  log-report/2026-11-17-55cc32967-merge-pull-request-245-from-sentflix01-fix-spotl.md
2026-11-23  log-report/2026-11-17-cfcf546c8-spotlight-preview-shows-every-ticked-tab-video-p.md
2026-11-23  log-report/2026-11-17-d1790eb70-the-feed-card-shows-every-ticked-tab-like-the-pr.md
2026-11-23  log-report/2026-11-23-03ef73780-qa-audit-2026-11-22-investigation-and-fix-log.md
2026-11-23  log-report/2026-11-23-04630542b-merge-pull-request-254-from-sentflix01-feat-ai-s.md
2026-11-23  log-report/2026-11-23-075b0a9e8-merge-pull-request-268-from-sentflix01-docs-qa-a.md
2026-11-23  log-report/2026-11-23-0cf7ab6ff-merge-pull-request-276-from-sentflix01-perf-ai-g.md
2026-11-23  log-report/2026-11-23-118933902-merge-pull-request-251-from-sentflix01-feat-ai-w.md
2026-11-23  log-report/2026-11-23-19a435b2e-cart-stock-and-labels-amharic-plurals-sitemap-lo.md
2026-11-23  log-report/2026-11-23-22ca08510-retry-busy-gemini-once-then-fall-back-to-gemini-.md
2026-11-23  log-report/2026-11-23-2681d16fb-merge-pull-request-261-from-sentflix01-feat-seo-.md
2026-11-23  log-report/2026-11-23-28e26cbcb-merge-pull-request-279-from-sentflix01-fix-showr.md
2026-11-23  log-report/2026-11-23-2b879be7f-merge-pull-request-252-from-sentflix01-feat-ai-s.md
2026-11-23  log-report/2026-11-23-3383c25c1-merge-pull-request-260-from-sentflix01-fix-looku.md
2026-11-23  log-report/2026-11-23-360f42a3a-post-api-ai-chat-stream-server-sent-events.md
2026-11-23  log-report/2026-11-23-3a61fc8a0-merge-pull-request-267-from-sentflix01-fix-ux-co.md
2026-11-23  log-report/2026-11-23-3dbc355d6-confirm-destructive-actions-skip-ends-auto-tours.md
2026-11-23  log-report/2026-11-23-3fd87dca3-list-identical-showroom-copies-once-in-the-sitem.md
2026-11-23  log-report/2026-11-23-403d2d8a8-merge-pull-request-256-from-sentflix01-perf-auth.md
2026-11-23  log-report/2026-11-23-4808dca73-time-limit-on-every-ai-answer-no-repeat-request-.md
2026-11-23  log-report/2026-11-23-48c9539fb-messages-fill-the-measured-height-two-columns-on.md
2026-11-23  log-report/2026-11-23-4d7e9d8d6-one-plan-visibility-query-per-list-not-per-profi.md
2026-11-23  log-report/2026-11-23-4fec45f63-open-the-page-guide-only-once-its-lazy-listener-.md
2026-11-23  log-report/2026-11-23-5034de6d3-provider-streaming-for-openai-gemini-and-anthrop.md
2026-11-23  log-report/2026-11-23-573334acc-merge-pull-request-248-from-sentflix01-fix-web-q.md
2026-11-23  log-report/2026-11-23-5b7747e7a-merge-pull-request-266-from-sentflix01-i18n-amha.md
2026-11-23  log-report/2026-11-23-61649f26b-guests-no-longer-call-private-endpoints-on-produ.md
2026-11-23  log-report/2026-11-23-641f993fb-merge-pull-request-262-from-sentflix01-fix-messa.md
2026-11-23  log-report/2026-11-23-6af956e3e-business-profile-titles-server-rendered-marketpl.md
2026-11-23  log-report/2026-11-23-6bf0e280f-one-revocation-query-parallel-lookups-on-refresh.md
2026-11-23  log-report/2026-11-23-6cdf56b13-one-lookup-per-feed-page-prefetch-nav-on-intent-.md
2026-11-23  log-report/2026-11-23-774179f78-read-only-workspace-snapshot-for-the-assistant.md
2026-11-23  log-report/2026-11-23-7f0b9166b-server-render-public-product-pages.md
2026-11-23  log-report/2026-11-23-90b0444c2-merge-pull-request-265-from-sentflix01-feat-seo-.md
2026-11-23  log-report/2026-11-23-95916c96c-merge-pull-request-246-from-sentflix01-fix-ai-pr.md
2026-11-23  log-report/2026-11-23-a5a75e1f7-working-gemini-default-clear-503-502-codes-5xx-r.md
2026-11-23  log-report/2026-11-23-a5c0d5aa0-run-the-journeys-and-the-landing-hero-matrix-as-.md
2026-11-23  log-report/2026-11-23-b0c5147cc-merge-pull-request-278-from-sentflix01-fix-sitem.md
2026-11-23  log-report/2026-11-23-b714c1e33-batched-user-ids-and-owner-ids-lookups.md
2026-11-23  log-report/2026-11-23-b94ef98c9-gemini-answers-no-longer-stop-mid-sentence.md
2026-11-23  log-report/2026-11-23-b97c5a072-merge-pull-request-275-from-sentflix01-fix-ai-ge.md
2026-11-23  log-report/2026-11-23-bcc1333cb-merge-pull-request-257-from-sentflix01-perf-feed.md
2026-11-23  log-report/2026-11-23-bfc2aeac8-merge-pull-request-271-from-sentflix01-feat-ai-a.md
2026-11-23  log-report/2026-11-23-c380c69a0-bump-testing-library-jest-dom-in-frontend-next.md
2026-11-23  log-report/2026-11-23-c6f85177e-merge-pull-request-255-from-sentflix01-perf-batc.md
2026-11-23  log-report/2026-11-23-c8bf4040d-merge-pull-request-277-from-sentflix01-perf-prof.md
2026-11-23  log-report/2026-11-23-cd0b28761-bump-the-minor-and-patch-group.md
2026-11-23  log-report/2026-11-23-cff3df772-bump-the-minor-and-patch-group-in-backend-with-7.md
2026-11-23  log-report/2026-11-23-d1e177cb6-server-render-app-pages-real-only-filter-set-bef.md
2026-11-23  log-report/2026-11-23-d3db807ef-merge-pull-request-249-from-sentflix01-feat-ai-w.md
2026-11-23  log-report/2026-11-23-d7c4a10ea-stream-assistant-replies-with-a-stop-button-and-.md
2026-11-23  log-report/2026-11-23-d9134f80c-verified-purchase-reviews-cart-stock-limits-demo.md
2026-11-23  log-report/2026-11-23-db15deb15-merge-pull-request-263-from-sentflix01-feat-seo-.md
2026-11-23  log-report/2026-11-23-dbafce022-assistant-shows-sources-copy-and-follow-up-sugge.md
2026-11-23  log-report/2026-11-23-deceb46cc-api-ai-chat-answers-from-workspace-data-with-cit.md
2026-11-23  log-report/2026-11-23-e1174e85a-share-preview-fields-for-structured-data-busines.md
2026-11-23  log-report/2026-11-23-e1b23d2e5-merge-pull-request-259-from-sentflix01-fix-app-p.md
2026-11-23  log-report/2026-11-23-e626616c4-render-public-business-sites-on-the-server.md
2026-11-23  log-report/2026-11-23-ea197182e-product-and-site-json-ld-titles-for-public-list-.md
2026-11-23  log-report/2026-11-23-f166c4263-merge-pull-request-280-from-sentflix01-ci-e2e-pa.md
2026-11-23  log-report/2026-11-23-f2f5d9c62-merge-pull-request-250-from-sentflix01-feat-ai-w.md
2026-11-23  log-report/2026-11-23-f3f55d556-i18n-amharic-review-sheet-for-233-untranslated-s.md
2026-11-23  log-report/2026-11-23-f4868f799-merge-pull-request-270-from-sentflix01-fix-ai-ti.md
2026-11-23  log-report/2026-11-23-f492c0394-clear-cached-feed-lookups-after-profile-business.md
2026-11-23  log-report/2026-11-23-f78e55d77-merge-pull-request-253-from-sentflix01-feat-ai-s.md
2026-11-23  log-report/2026-11-23-f9285b5e0-merge-pull-request-264-from-sentflix01-fix-guest.md
2026-11-23  log-report/2026-11-23-fa2c38bf0-send-the-guide-only-the-page-and-flow-knowledge-.md
2026-11-23  log-report/2026-11-23-faccd530d-merge-pull-request-247-from-sentflix01-fix-revie.md
2026-11-23  log-report/2026-11-23-fd758f445-merge-pull-request-258-from-sentflix01-feat-seo-.md
2026-11-23  log-report/2026-11-23-fdd2a812e-optional-backup-provider-ai-fallback-provider-cl.md
2026-11-23  log-report/2026-11-24-244d4b31d-blocking-now-applies-to-stories.md
2026-11-23  log-report/2026-11-24-286863307-refuse-out-of-range-prices-and-malformed-save-id.md
2026-11-23  log-report/2026-11-24-34e9490a1-merge-pull-request-286-from-sentflix01-fix-a11y-.md
2026-11-23  log-report/2026-11-24-3652031e4-signed-in-seller-pages-pass-axe-wcag-2-2-aa-now-.md
2026-11-23  log-report/2026-11-24-413cb57ba-merge-pull-request-274-from-sentflix01-dependabo.md
2026-11-23  log-report/2026-11-24-4c20d7cf2-merge-branch-main-into-dependabot-npm-and-yarn-f.md
2026-11-23  log-report/2026-11-24-79db638eb-merge-pull-request-285-from-sentflix01-fix-landi.md
2026-11-23  log-report/2026-11-24-7dac8eefd-badge-counts-in-header-link-names-read-notificat.md
2026-11-23  log-report/2026-11-24-7f4c1dfeb-merge-pull-request-284-from-sentflix01-fix-csp-a.md
2026-11-23  log-report/2026-11-24-8ab10f71a-merge-pull-request-282-from-sentflix01-fix-stori.md
2026-11-23  log-report/2026-11-24-abb630450-merge-pull-request-273-from-sentflix01-dependabo.md
2026-11-23  log-report/2026-11-24-b2d08eae4-merge-branch-main-into-dependabot-npm-and-yarn-b.md
2026-11-23  log-report/2026-11-24-b30d9303c-merge-branch-main-into-dependabot-npm-and-yarn-f.md
2026-11-23  log-report/2026-11-24-b344aac8f-merge-pull-request-272-from-sentflix01-dependabo.md
2026-11-23  log-report/2026-11-24-bf306b568-landing-footer-links-every-policy-and-shows-who-.md
2026-11-23  log-report/2026-11-24-ce4a1000d-allow-the-svg-stroke-width-attribute-in-the-map-.md
2026-11-23  log-report/2026-11-24-d13f8ca9c-serve-map-assets-ourselves-and-drop-localhost-fr.md
2026-11-23  log-report/2026-11-24-f4fca005b-merge-pull-request-283-from-sentflix01-fix-input.md
2026-11-23  log-report/INDEX.md
2026-11-23  log-report/README.md
```
</details>

Generated files were covered by the automated checks (links, anchors, secrets, emails, IPs, insecure practices, code fences, headings, npm scripts) and by the freshness, coverage and spec-equality checks in section 4; they were not read line by line. All 259 hand-written files (258 Markdown files plus `docs/backend/openapi.json`) were read in full, line by line, across rounds 1 and 2; round 2 completed the folders that round 1 had only sampled (`strategy/` incl. every version folder, `people/`, `investor/`, `finance/`, `growth/`, `patent/`, `brand/`, `trust-safety/`, `compliance/`, `support/`).

**Incidental code bug (outside the docs scope, recorded for follow-up):** `backend/services/ssrfValidator.ts:86`: the CGNAT range check never matches, so `isBlockedIp('100.64.0.1')` returns `false` (checked with tsx on 2026-12-04). SSRF protection therefore does not block 100.64.0.0/10. It is not counted in the findings table because it is a code defect, not a documentation defect.

---

**Files reviewed: 1,902 of 1,902 (100%)**: 259 hand-written (258 Markdown + `docs/backend/openapi.json`), 781 `Production/` pages, 862 `log-report/` pages.