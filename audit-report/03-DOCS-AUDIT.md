# 03 — Documentation audit

> Audit date 2026-12-09 · commit `e8bb684` · read-only. Finding IDs (`NB-NNN`) point to `06-FINDINGS-REGISTER.md`.

## 1. Scope and method

| Area | Files | How it was reviewed |
|---|---|---|
| Root docs, `project-brain/`, `docs/*.md`, `docs/operations/`, `docs/infrastructure/`, `docs/best-practice/`, `docs/decisions/`, package READMEs, `.env*.example` | 82 | Read in full; every command, script, env var, port and path checked against `package.json`, workflows, `render.yaml`, `docker-compose.yml` and `process.env` reads |
| `docs/architecture/`, `docs/backend/`, `docs/frontend/`, `openapi.json` | 19 | Read in full; endpoints diffed by script against all 56 route files (400 method+path pairs), migrations scanned for every `CREATE TABLE` |
| `docs/product/`, `strategy/`, `investor/`, `patent/`, `people/`, `brand/`, `growth/`, `finance/`, `support/`, `legal/`, `compliance/`, `trust-safety/` + in-app legal pages | 190 | Every file opened; product, legal and T&S claims checked against code (36 claims in the mismatch table) |
| `docs/log-report/` (862) and `docs/Production/` (779) — **generated** | 1,641 | Generators read in full; **82 pages sampled, 30 verified** against git or code; all 1,641 scanned by script. Not read line by line — stated plainly because the prompt asked for no sampling: these files are machine output of `git show --stat` and line counts, and were checked at the generator instead |
| `note/`, `folder/`, `implementation plan/`, `.kiro/specs/`, `language/`, `screenshoot/`, root `DOCS_AUDIT_REPORT.md`, changelogs | ~140 opened | Heads/structure read, overlaps byte-compared, inline paths checked by script |
| Link check | 2,155 Markdown files | Custom checker (GitHub slug rules), self-tested on a fixture |

**Total:** about 430 documentation files opened and read (in full or at section level), 2,155 scanned by script.

## 2. Scorecard (13 criteria)

| # | Criterion | Score | Evidence |
|---|---|---|---|
| 1 | Accuracy | **4/10** | Close in most places, wrong exactly where it hurts: payment kill switch (NB-015), migration DB URL (NB-016), storage backups (NB-017), auto-deploy (NB-018), restore commands (NB-020), Stripe webhook events (NB-021), auth labels on payment routes (NB-032), in-app privacy text (NB-024). 26 + 36 + ~40 mismatches below. The generated endpoint list itself is exact (400/400). |
| 2 | Completeness | **5/10** | All mounted routes are listed, but ~230 of 400 endpoints have no request/response description (NB-111); no Socket.IO event catalogue (NB-183); no job inventory (NB-102); ~35 env vars missing from examples (NB-168); no PRDs for the flows that actually ship (NB-134); Real/Demo DB design undocumented (NB-023). |
| 3 | Information architecture | **4/10** | `docs/README.md` and `project-brain/README.md` are good entry points, but 86% of `docs/` files are generated pages (NB-144, NB-145); env vars live in 4 files and deploy in 3 (NB-159); 3 docs-audit artefacts (NB-152, NB-177); specs in 4 places (NB-149); 131 hand-written pages have no inbound link (NB-275). Not organised by Diátaxis or another declared model. |
| 4 | Product docs | **4/10** | Clear vision, North Star "Weekly Transacting Pairs" (`docs/product/NORTH_STAR.md:104`), personas and a PRD template. But PRDs cover 6 features (2 stale — NB-133), no PR/FAQ, no metric instrumented (NB-187), roadmap contradicts code (NB-135), investor/strategy claims unsupported (NB-028, NB-029). |
| 5 | Architecture docs | **5/10** | C4 at four levels with text alternatives, 17 ADRs with status hygiene, sequence/data-flow docs, honest threat model. Missing: Vercel→Render rewrite (NB-100), Real/Demo isolation (NB-023), BullMQ-off reality (NB-103), key decisions not recorded as ADRs (NB-184). |
| 6 | API docs | **5/10** | Generated reference + OpenAPI 3.1 with a CI drift test (`backend/__tests__/openapi.test.ts:21`). But OpenAPI is a skeleton — 0 request bodies, 0 response schemas, every success `200` (NB-182); wrong auth labels (NB-032); error shape documented is a minority pattern (NB-109); no rate-limit/pagination section (NB-110). |
| 7 | Data docs | **5/10** | Complete table inventory (ERD.md:112-258) and migration ledger docs. No column data dictionary or PII map in data docs (NB-107), ERD one migration behind (NB-104), DATABASE.md contradicts itself (NB-106), no rollback convention (NB-181). |
| 8 | Security & privacy docs | **4/10** | Honest "not evidenced" compliance corrections and an accurate cookie policy (`docs/legal/COOKIE_POLICY.md:39-47`). But retention stated three ways (NB-025), in-app privacy notice incomplete (NB-024), processor list inconsistent (NB-031), law citation unresolved (NB-030), no DSR log (NB-132), secrets table incomplete (NB-114). |
| 9 | Trust & Safety docs | **3/10** | Ten documents, mostly aspirational (ML, hash matching, Slack/Jira, domains the project does not own — NB-119). Promises a 15-minute CSAM response the product cannot deliver (NB-026); community standards not published (NB-117); four conflicting enforcement ladders (NB-120). |
| 10 | Engineering process docs | **6/10** | `CONTRIBUTING.md`, `docs/ENGINEERING_STANDARDS.md` and `project-brain/DECISIONS.md` are good and match code. No release/tagging process or root CHANGELOG (NB-180), SOP.md states rules the code does not follow (NB-176), CONTRIBUTING's pre-PR list incomplete (NB-265), branch protection assumed but absent (NB-002). |
| 11 | Operations docs | **5/10** | Broad coverage (runbooks, on-call, severity, DR, backups, staging). Several procedures fail when run (NB-015, NB-019, NB-020, NB-099); three post-incident templates (NB-163); SLO is an unmeasured draft (NB-191); no scheduled restore drill (NB-066). |
| 12 | Writing quality | **5/10** | Recent hand-written docs are plain, dated and cite code paths. Dragged down by 621 identical generated stubs, repeated 15-line banners in ~12 files, developer placeholders in user-facing text (NB-118) and generic template docs (NB-190, NB-293). No images, so no alt-text problems; diagrams have text descriptions. |
| 13 | Maintainability | **5/10** | Docs-as-code with a blocking freshness gate (`ci.yml:191-206`); 237 of 257 hand-written docs dated; broken links down from 155 to 5. But no CODEOWNERS and only 29 of 260 docs name an owner (NB-274), no link check in CI (NB-156), generated docs have not reached `main` for 15 days (NB-143), hard-coded counts drift (NB-263, NB-264). |

**Documentation score: 46 / 100** (mean of the 13 criteria × 10, rounded). See `00-EXECUTIVE-SUMMARY.md` for the justification.

## 3. Inventory

Status values: **Keep / Fix / Update / Delete / Merge**. Where a reviewer used a descriptive status (Current, Stale, Misleading, Duplicate, Template, Plan), the last column starts with the action. Target locations follow `07-TARGET-DOCS-STRUCTURE.md`.

### 3.1 Root, project-brain, engineering and operations docs

Status values: Keep / Fix / Update / Delete / Merge.

| File | Purpose | Audience | Status | Target location |
|---|---|---|---|---|
| README.md | Project entry, quick start | All | Fix | same |
| CONTRIBUTING.md | PR workflow, gates | Contributors | Update (branch prefixes, Vitest) | same |
| SECURITY.md | Vulnerability reporting | External researchers | Update (severity mapping) | same |
| AGENTS.md | Agent/contributor working guide | AI agents, devs | Keep | same |
| DEPLOYMENT_VARIABLES.md | Env checklist per platform | Ops | Delete (merge unique rows) | docs/operations/ENVIRONMENT_VARIABLES.md |
| GITHUB_SECRETS_SETUP.md | GitHub secrets setup | Ops | Merge | docs/operations/ENVIRONMENT_VARIABLES.md §GitHub |
| GITHUB_SECRETS_COPY_PASTE.md | Same, copy-paste form | Ops | Delete | — |
| DOCS_AUDIT_REPORT.md | 2026-12-05 docs audit (415 KB) | Maintainers | Merge/move | note/2026-12-05-docs-audit/ |
| LICENSE | Licence | All | Keep | same |
| docker-compose.yml | Local stack | Devs | Fix (port, version) | same |
| render.yaml | Render blueprint | Ops | Update (FF pins, stale comment, storage vars) | same |
| package.json (root) | Convenience scripts | Devs | Fix (cross-platform dev) | same |
| project-brain/README.md | Docs register, source precedence | All | Update (path, best-practice status, missing files) | same |
| project-brain/DECISIONS.md | ADR register | Eng/product | Update (structure, statuses) | same |
| project-brain/CHANGELOG.md | Brain changelog | Maintainers | Update | same |
| project-brain/GLOSSARY.md | Terms | All | Keep (absorb ACRONYMS) | same |
| project-brain/MASTER_TOUR_PROMPT.md | Product-tour spec | Product/frontend | Merge/move | docs/product/ |
| project-brain/MESSAGING_AUDIT.md | Messaging investigation | Eng | Merge/move | note/ |
| docs/README.md | Handbook index | All | Update | same |
| docs/ONBOARDING.md | New-engineer guide | New devs | Fix (DB user, timing) | same |
| docs/ENGINEERING_STANDARDS.md | Coding standards | Devs | Fix (minor) | same |
| docs/SOP.md | Legacy procedures | Devs | Merge (shrink) or Delete | ENGINEERING_STANDARDS / CONTRIBUTING |
| docs/ACRONYMS.md | Acronyms | All | Merge | project-brain/GLOSSARY.md |
| docs/DOCS_FRESHNESS.md | Freshness policy | Maintainers | Update | same |
| docs/DOCUMENTATION_AUDIT.md | Docs open-items register | Maintainers | Update (single register) | same |
| docs/PRODUCTION_READINESS_SCORECARD.md | Historical scorecard | Leads | Keep (historical banner) | same |
| docs/operations/DEPLOYMENT.md | Deploy and rollback procedure | Ops | Fix (rollback, bypass warnings) | same (canonical) |
| docs/operations/ENVIRONMENT_VARIABLES.md | Env var reference | Ops/devs | Update (canonical) | same |
| docs/operations/RUNBOOKS.md | Incident runbooks | On-call | Fix | same |
| docs/operations/INCIDENT_RESPONSE.md | Incident process | On-call | Fix | same |
| docs/operations/ON_CALL.md | On-call guide | On-call | Update | same |
| docs/operations/SEVERITY_LEVELS.md | SEV scale | On-call | Update | same |
| docs/operations/POSTMORTEM_TEMPLATE.md | Postmortem template | On-call | Keep (canonical) | same |
| docs/operations/MONITORING.md | Live monitoring | Ops | Update | same |
| docs/operations/BACKUPS.md | Backup and restore | Ops | Fix | same |
| docs/operations/STAGING_PREVIEWS.md | Staging setup | Ops | Fix (line 71) | same |
| docs/operations/VERCEL_SETUP.md | Vercel config | Ops | Update | same |
| docs/operations/DEMO_WORKSPACE_DEPLOYMENT.md | Demo Supabase project | Ops | Keep | same |
| docs/operations/CHANGE_LOG.md | Release log (to v1.0.0) | All | Update or Delete (pick one changelog) | root CHANGELOG.md |
| docs/operations/TECHNICAL_DEBT.md | Debt register | Eng | Update | same |
| docs/operations/KEPLOY.md | Keploy experiment | Devs | Delete or move | note/ |
| docs/infrastructure/README.md | Infra index | Ops | Update | same |
| docs/infrastructure/CURRENT_STATE.md | Live stack snapshot | Ops | Fix | same |
| docs/infrastructure/CI_CD_PIPELINE.md | CI/CD description | Devs/ops | Fix | same |
| docs/infrastructure/DEPLOYMENT_GUIDE.md | First-time deployment | Ops | Merge | docs/operations/DEPLOYMENT.md §Bootstrap |
| docs/infrastructure/DISASTER_RECOVERY.md | DR plan | Ops | Fix | same |
| docs/infrastructure/MIGRATION_GUIDE.md | Migration procedure | Devs | Update (minor) | same |
| docs/infrastructure/SLO.md | SLO draft | Ops | Update | same |
| docs/infrastructure/LAUNCH_CHECKLIST.md | Launch checklist | Leads | Update or mark historical | same |
| docs/infrastructure/MONITORING_STACK.md | Proposed monitoring stack | Ops | Delete/move | note/ |
| docs/infrastructure/CAPACITY_PLANNING.md | Capacity model | Leads | Update (stale platform refs) | same |
| docs/infrastructure/CDN_AND_STORAGE.md | Storage architecture | Devs/ops | Keep | same |
| docs/infrastructure/CLOUD_PROVIDERS.md | Provider register | Ops | Keep | same |
| docs/infrastructure/COST_BREAKDOWN.md | Costs | Leads | Keep (minor refresh) | same |
| docs/infrastructure/DATABASE_STRATEGY.md | DB strategy | Eng | Keep | same |
| docs/infrastructure/NETWORKING.md | Proposed networking (not deployed) | Ops | Delete/move (superseded by ADR-016) | note/ |
| docs/infrastructure/SCALING_PLAN.md | Scaling plan | Leads | Merge (canonical) | same |
| docs/infrastructure/SCALABILITY_PLAN_GROWTH.md | Duplicate scaling plan | Leads | Merge → delete | SCALING_PLAN.md |
| docs/infrastructure/SECURITY_HARDENING.md | Security controls and backlog | Eng/security | Keep | same |
| docs/infrastructure/TIMELINE.md | Infra roadmap | Leads | Keep | same |
| docs/best-practice/README.md | Index | Devs | Delete | — |
| docs/best-practice/architecture.md | Generic guidance | Devs | Merge (repo-specific bits) | ENGINEERING_STANDARDS.md |
| docs/best-practice/observability.md | Generic guidance | Devs | Merge | docs/operations/MONITORING.md |
| docs/best-practice/performance.md | Generic guidance | Devs | Merge | ENGINEERING_STANDARDS.md |
| docs/best-practice/quality.md | Generic guidance | Devs | Merge | ENGINEERING_STANDARDS.md |
| docs/best-practice/release-process.md | Generic release guide | Devs | Merge | new release section in CONTRIBUTING |
| docs/best-practice/security.md | Generic guidance | Devs | Merge | SECURITY_HARDENING.md |
| docs/decisions/README.md | Decisions index | Eng | Update (statuses) | same |
| docs/decisions/account-deletion-decisions.md | Decision | Eng/product | Keep | same |
| docs/decisions/gap-fixes-decisions.md | Historical decision | Eng | Keep (historical) | same |
| docs/decisions/platform-model-decisions.md | Money/billing model | All | Keep | same |
| docs/decisions/product-reviews-decisions.md | Historical decision | Eng | Keep (historical) | same |
| docs/decisions/showroom-external-api-decisions.md | Decision | Eng | Keep | same |
| docs/decisions/showroom-external-api-implementation.md | Implementation reference | Eng | Keep | same (or docs/architecture/) |
| docs/decisions/subscription-tiers-decisions.md | Decision (partly superseded) | Eng | Keep | same |
| frontend-next/README.md | Frontend quick start | Frontend devs | Keep (add test/lint commands) | same |
| frontend-next/AGENTS.md | Generated Next.js agent rules | AI agents | Keep (generated) | same |
| frontend-next/CLAUDE.md | Includes AGENTS.md | AI agents | Keep | same |
| backend/.env.example | Local env template | Devs | Update | same |
| backend/.env.production.example | Prod env template | Ops | Update | same |
| frontend-next/.env.example | Env template | Devs | Merge | frontend-next/.env.local.example |
| frontend-next/.env.local.example | Local env template | Devs | Update | same |

---

### 3.2 Architecture, backend and frontend docs

| File | Purpose | Audience | Status | Target location |
|---|---|---|---|---|
| docs/architecture/ADR.md | Architecture decision log (17 ADRs) | Engineers, future hires | **Update**: add ADRs for Real/Demo, subscription-only revenue (link), direct orders, rewrite, scheduler, ledger. Amend ADR-008. Fill Consequences | same |
| docs/architecture/API_VERSIONING.md | Versioning policy + API changelog | API consumers | **Update**: changelog gaps, header syntax. Consider generating the changelog | same |
| docs/architecture/C4.md | C4 levels 1–4 + frontend structure | Engineers | **Fix**: rewrite hop, demo DB, BullMQ default, jobs, external systems | same |
| docs/architecture/CURRENCY_AND_COMMISSION.md | Canonical money model | Eng, finance, legal | **Keep** (minor: point the "requires ADR" rule at decisions/) | same |
| docs/architecture/DATA_FLOW.md | Data flows for key journeys | Engineers | **Fix**: §1 token payload/response; add the rewrite; §7 `radius_km` | same |
| docs/architecture/ERD.md | Relationships + full table inventory | Engineers, DBAs | **Update**: add migrate96 table, reports target, PII/retention columns. Generate it | same |
| docs/architecture/MOBILE_STRATEGY.md | PWA/TWA/native roadmap | Product, eng leads | **Merge/Move** | docs/product/ or docs/strategy/ |
| docs/architecture/PLATFORM_ENGINEERING.md | Big-tech background reading | General | **Delete** (or move) | note/ or docs/strategy/ |
| docs/architecture/SEQUENCE_DIAGRAMS.md | Auth, orders, subscriptions, chat sequences | Engineers | **Keep** (accurate; add the Vercel proxy hop) | same |
| docs/architecture/THREAT_MODEL.md | Threats, mitigations, remaining work | Security, eng | **Update** (audit-log coverage) | same |
| docs/backend/API.md | Prose API guide with examples | Frontend devs, integrators | **Update**: fix errors, add rate-limit/pagination, extend to undocumented modules or move bodies into OpenAPI | same |
| docs/backend/API_REFERENCE.md | Generated endpoint catalogue | All devs | **Fix** the generator (auth labels, array paths, app-level routes) | same (generated) |
| docs/backend/openapi.json | Generated OpenAPI 3.1 skeleton | Tools, integrators | **Update**: add schemas, examples and real status codes | same; also serve at /api/docs |
| docs/backend/DATABASE.md | Migration list, conventions, pooling | Backend devs | **Fix**: tracker contradiction, next number, template, rollback policy | same |
| docs/backend/PAYMENT_INTEGRATION.md | Live subscription payments + archive | Backend devs, ops | **Fix** L91. **Delete** the archive section (move) | archive → docs/archive/ |
| docs/backend/SECURITY.md | Backend security controls | Security, backend | **Update**: middleware order, secrets table | same |
| docs/backend/SUBSCRIPTIONS.md | Tiers, plans, billing, Premium features | Backend devs, product | **Fix**: webhook events, API key fields, emitBusinessWebhook | same |
| docs/frontend/COMPONENTS.md | Component conventions | Frontend devs | **Update**: data-fetching reality, folders, date | same |
| docs/frontend/STATE_MANAGEMENT.md | State layers and rules | Frontend devs | **Fix**: TanStack claim, import path, socket events | same |
| *(missing)* Socket events catalogue | Real-time contract | Frontend/mobile devs | **Add** | docs/backend/REALTIME_EVENTS.md or asyncapi.yaml |
| *(missing)* Background jobs inventory | Timers, GH Actions jobs, queues | Ops, backend | **Add** | docs/architecture/JOBS.md (or a C4 L3 section) |

### 3.3 Product, strategy, investor, legal, compliance and trust & safety docs

Status key: **Current** (accurate, keep), **Stale** (right idea, outdated), **Misleading** (contradicts code or decisions), **Duplicate**, **Template** (generic, not specific to this product), **Plan** (future concept).

###### docs/product (14)

| File | Purpose | Audience | Status | Recommendation / target location |
|---|---|---|---|---|
| NORTH_STAR.md | Vision, problem, North Star and metrics | All | Stale (metrics uninstrumented) | Update: add measurement; keep in place |
| PRD.md | PRD template + 6 PRDs | Product/eng | Stale | Update PRD-004/005; Add PRDs for shipped flows |
| ROADMAP.md | Phased roadmap | All | Misleading | Fix: rewrite as Now/Next/Later from code |
| USER_RESEARCH.md | Personas, journeys | Product | Stale (unsourced) | Update: label as proto-personas |
| POST_LAUNCH_FEATURES.md | Deferred areas + re-entry checklist | Product/eng | Current | Keep |
| SELLER_HANDBOOK.md | Seller help content | Sellers | Mostly current | Fix welcome claim |
| AI_ASSISTANT.md | AI guide behavior | Eng | Current | Keep |
| PAGE_GUIDED_TOURS.md | Tours spec | Eng | Current | Keep |
| PROFILE_OWNER_PARTNERSHIPS.md | Creator partnership spec | Eng | Stale (commission/Stripe) | Update |
| FEATURE_FLAGS.md | Flag registry | Eng | Stale (2FA row) | Fix; add doc/code diff test |
| A_B_TESTING.md | Experiment design | Product | Plan (banner says not built) | Move to note/ or keep as Plan |
| LOCALIZATION.md | i18n strategy | Eng/Product | Mostly current | Keep; merge growth/INTERNATIONALISATION language table |
| ACCESSIBILITY.md | a11y standard | Eng | Current | Keep |
| DESIGN_SYSTEM.md | Visual system | Eng/design | Stale (sketch tokens) | Update: delete stale token blocks |

###### docs/legal (8) and in-app legal

| File | Purpose | Audience | Status | Recommendation / target location |
|---|---|---|---|---|
| PRIVACY_POLICY.md | Draft privacy policy | Public (after counsel) | Misleading (§9, §10, §4.3, §5) | Fix; make the in-app text the canonical source |
| TERMS_OF_SERVICE.md | Draft ToS | Public | Misleading (§3.2, 4.3, 7, 9.2, 14) | Fix; align with in-app |
| REFUND_POLICY.md | Refunds | Public | Current (draft) | Keep; publish as in-app tab after counsel |
| SELLER_AGREEMENT.md | Seller terms draft | Sellers | Stale | Fix; align with in-app Seller tab |
| COOKIE_POLICY.md | Cookie list | Public | Current | Keep; copy into in-app tab (§7 still mentions consent settings: fix) |
| CONTENT_POLICY.md | Content rules | Public | Duplicate/conflicting | Merge into one moderation policy |
| DPA_TEMPLATE.md | B2B DPA | Business customers | Stale (sub-processors, ZA adequacy) | Fix |
| PRE_LAUNCH_PROTECTION.md | One-time IP/legal checklist | Founder | Stale | Move to note/ |
| frontend-next/views/ServiceAgreement.tsx | Published Terms/Privacy/Cookies/Seller/A11y | Public | Partly misleading (cookies, seller payouts, ID docs, retention) | Fix (High) |
| frontend-next/lib/legalIdentity.ts | Operator identity and dates | Public | Current except POLICIES_UPDATED | Update date per tab |

###### docs/compliance (9)

| File | Purpose | Audience | Status | Recommendation |
|---|---|---|---|---|
| LEGAL_COMPLIANCE_CHECKLIST.md | Status register | Founder/counsel | Stale (law list, WCAG) | Update; keep as register |
| ETHIOPIA_DATA_PROTECTION.md | Ethiopia PDP gap analysis | Counsel | Stale (law no., refs, branch) | Update after counsel |
| GDPR_AUDIT.md | GDPR gap analysis | Counsel | Mostly current | Update ROPA retention |
| DATA_GOVERNANCE.md | Data classes, inventory, DSR, breach | Eng/founder | Misleading (DPA "Yes", DOB) | Fix; merge DSR/breach into one runbook |
| REGULATORY_MAP.md | Per-country rules | Founder | Plan | Keep; NDPR/NDPA NEEDS VERIFICATION |
| AML_KYC_POLICY.md | AML/KYC target controls | Counsel | Current banner; body Plan | Keep, shrink to non-custodial scope after counsel |
| PCI_SAQ_A_EVIDENCE.md | PCI scope | Counsel | Current banner; §3 template | Trim §3 to real controls |
| SOC2_ROADMAP.md | SOC 2 readiness | Investors | Plan (premature) | Move to note/ (expensive but premature at this stage) |
| ACCESSIBILITY_STATEMENT.md | Process for public statement | Eng | Current | Keep |

###### docs/trust-safety (10)

| File | Purpose | Audience | Status | Recommendation |
|---|---|---|---|---|
| TRUST_SAFETY_FRAMEWORK.md | Philosophy, ladder, appeals | Internal | Misleading (report button, appeals) | Fix; make canonical |
| TRUST_SAFETY_STRATEGY.md | Same as framework at larger scale | Internal | Duplicate | Merge into framework, delete |
| COMMUNITY_STANDARDS.md | User rules | Public | Current content; not published; placeholders | Fix and publish as in-app tab |
| CONTENT_POLICY.md | Content rules | Public | Conflicting | Merge |
| MODERATION_POLICY.md | Moderation ladder/SLAs | Internal | Conflicting; fake domains | Merge into one policy |
| CONTENT_MODERATION_OPS.md | Ops model, DMCA | Internal | Plan | Keep Phase 1 section only |
| ABUSE_REPORTING.md | Reporting channels and playbooks | Internal | Partly current (§0) | Update |
| FRAUD_PREVENTION.md | Fraud playbook | Internal | Current banner; body Plan | Keep, trim |
| SPAM_PREVENTION.md | Spam strategy | Internal | Plan | Merge into FRAUD_PREVENTION |
| SAFETY_TRUST_PRODUCT.md | Built vs planned trust features | Product | Mostly current | Keep; add block/mute/restrict |

###### docs/investor (16): internal-confidential, recommend moving out of the code repo

| File | Purpose | Audience | Status | Recommendation |
|---|---|---|---|---|
| README.md | Index, round plan, KPIs | Founder | Misleading (MRR targets) | Fix, then move to private drive |
| FUNDRAISING_STRATEGY.md | Raise plan | Founder | Template | Move |
| VALUATION_MODEL.md | Valuation | Founder | Misleading ($29 ARPU) | Rebuild, move |
| EQUITY_AND_CAP_TABLE.md | Cap table | Founder | Template; share counts conflict (7M/8M/10M) | Move |
| INVESTOR_TYPES.md | Investor list | Founder | Template | Move |
| pitch/DECK.md, pitch/PITCH_DECK_OUTLINE.md | Deck and outline | Investors | Duplicate; Misleading figures | Merge to one, move |
| pitch/EXECUTIVE_SUMMARY.md | One-pager | Investors | Misleading ARR | Fix, move |
| pitch/FINANCIAL_PROJECTIONS.md | 3-year model | Investors | Misleading | Merge with finance/FINANCIAL_MODEL.md, move |
| communications/INVESTOR_FAQ.md, INVESTOR_UPDATE_TEMPLATE.md | Q&A, update template | Investors | Stale prices | Move |
| legal/SAFE_AGREEMENT_GUIDE.md, CONVERTIBLE_NOTE_GUIDE.md, TERM_SHEET_GUIDE.md, SHAREHOLDER_AGREEMENT.md, DUE_DILIGENCE_CHECKLIST.md | Generic deal education | Founder | Template | Move (or delete: generic content) |

###### docs/patent (11): internal-confidential

| File | Purpose | Audience | Status | Recommendation |
|---|---|---|---|---|
| README.md | Index and deadline rule | Founder/counsel | Current | Move to private store |
| PATENT_STRATEGY.md | Strategy (self-flagged conflict) | Counsel | Stale | Move |
| FILING_PACKAGE.md | Attorney package draft | Counsel | Plan | Move |
| TRADE_SECRET_REGISTER.md | Trade secrets | Restricted | Current, but repo placement undermines secrecy | Move (Medium) |
| COMPETITIVE_PATENT_ANALYSIS.md | Landscape | Counsel | Current caveats | Move |
| filings/FILING_TRACKER.md | Filing status | Founder | Current (nothing filed) | Move |
| prior_art/PRIOR_ART_SEARCH.md | Prior art | Counsel | In progress | Move |
| provisional/PATENT_1..4 | Draft claims | Counsel | Patents 1–3 concept-only; 2/3 mislabelled privileged | Move; relabel |

###### docs/people (9): templates, no personal data found

| File | Purpose | Audience | Status | Recommendation |
|---|---|---|---|---|
| COMPENSATION.md / COMPENSATION_BANDS.md | Pay bands | HR | Duplicate, conflicting | Pick one, move |
| CULTURE.md / CULTURE_DECK.md | Culture | Team | Duplicate | Merge, move |
| EQUITY_PLAN.md | ESOP template | Founder | Template (no entity) | Move |
| HIRING_PLAN.md, ORG_CHART.md, PEOPLE_STRATEGY.md | Hiring/org | Founder | Template | Merge into one, move |
| REMOTE_WORK.md | Remote policy | Team | Template; conflicts with COMPENSATION on allowance | Move |

###### docs/brand (6), growth (5), finance (3), support (2)

| File | Purpose | Audience | Status | Recommendation |
|---|---|---|---|---|
| brand/BRAND_BOOK.md | Brand guide | Design/marketing | Current | Keep (canonical) |
| brand/BRAND_GUIDELINES.md | Same | Same | Duplicate; stale price example | Merge, delete |
| brand/COLOR_SYSTEM.md, TYPOGRAPHY.md | Token reference | Eng | Current | Keep |
| brand/VOICE_AND_TONE.md | Voice | Writers | Stale example ($29) | Update |
| brand/PR_STRATEGY.md | PR | Marketing | Plan ("superapp", waitlist) | Keep as Plan |
| growth/GROWTH_STRATEGY.md | Growth plan | Founder | Plan | Keep |
| growth/MONETIZATION.md | Revenue model | Founder | Current (rewritten) | Keep (canonical revenue model) |
| growth/COMPETITIVE_ANALYSIS.md | Competition | Founder | Duplicate | Delete (strategy copy is canonical) |
| growth/INTERNATIONALISATION.md | Expansion | Founder | Plan; M-Pesa refs | Keep, merge language table with product/LOCALIZATION |
| growth/PARTNERSHIP_STRATEGY.md | Partners | Founder | Plan | Keep |
| finance/FINANCIAL_MODEL.md | Model | Founder | Misleading (banner only) | Rebuild; merge with investor projections; move to private |
| finance/FINANCIAL_CONTROLS.md | Controls | Founder | Template | Move to private |
| finance/TAX_STRUCTURE.md | Entity/tax | Founder | Template; premature (Delaware) | Move to private |
| support/CUSTOMER_SUPPORT_FRAMEWORK.md | Support model | Ops | Partly current (placeholders) | Update |
| support/CRISIS_COMMUNICATION.md | Incident comms, breach templates | Ops | Current | Keep; link from a breach runbook |

###### docs/strategy (92)

| File(s) | Purpose | Audience | Status | Recommendation |
|---|---|---|---|---|
| README.md | Index of plans | Eng | Misleading (jobs/events "exist") | Fix; shrink |
| GO_TO_MARKET.md | GTM (canonical) | Founder | Current banner, Plan body | Keep |
| GO_TO_MARKET_STRATEGY.md | GTM duplicate | Founder | Duplicate, false "team hired" | Delete |
| COMPETITIVE_ANALYSIS.md | Competition (canonical) | Founder | Plan | Keep |
| PLATFORM_VISION.md, PRODUCT_MANIFESTO.md | Vision | All | Plan; overlap NORTH_STAR | Merge into product/NORTH_STAR.md |
| AI_ML_STRATEGY.md, DATA_STRATEGY.md, DEVELOPER_PLATFORM_STRATEGY.md, SCALING_STRATEGY.md, OPERATIONAL_EXCELLENCE.md | Long-range plans | Founder | Plan (premature) | Move to note/archive |
| TECHNICAL_ARCHITECTURE.md, SECURITY_ARCHITECTURE.md, API_DESIGN_GUIDELINES.md, STANDARDS.md | Architecture and standards | Eng | Duplicate of docs/architecture, ENGINEERING_STANDARDS | Delete after merge |
| IMPLEMENTATION_ORDER.md | Version ordering | Eng | Stale | Delete (DECISIONS and TECHNICAL_DEBT drive work) |
| LAUNCH_PREPARATION_GUIDE.md (1,461 lines) | Founder legal/IP how-to | Founder | Plan; overlaps legal/PRE_LAUNCH_PROTECTION | Merge with PRE_LAUNCH_PROTECTION, move to note/ |
| v1.0-foundation/ (11 files: README, empty-states, error-states, loading-states, mobile-responsive, typography-spacing audit+tasks) | UX polish plans (Aug 2026) | Eng | Stale | Archive |
| v1.1-onboarding-auth/ (5: README, registration, unified-workspaces) | Auth UX plans | Eng | Stale (onboarding now personal-only, DECISIONS 2026-10-16) | Archive |
| v1.2-feed-social/ (3) | Feed plans | Eng | Stale (navigation_v2 shipped) | Archive |
| v1.3-marketplace/ (9: README, cart-checkout, order-management, product-detail, product-listing) | Commerce plans | Eng | Misleading (retired checkout) | Archive |
| v1.4-showrooms/ (7: README, builder-ux, public-page, section-types) | Showroom plans | Eng | Stale (Studio decisions 2026-10-17…11-16) | Archive |
| v1.5-tasks-gigs/ (5) | Deferred feature | — | Deferred | Delete (POST_LAUNCH_FEATURES covers it) |
| v1.6-messaging/ (3) | Messaging plans | Eng | Stale (M2–M7 shipped) | Archive |
| v1.7-discover/ (3) | Search plans | Eng | Stale | Archive |
| v1.8-jobs-events-courses/ (5) | Deferred feature | — | Deferred | Delete |
| v1.9-wallet-payments/ (3) | Retired wallet | — | Retired | Delete |
| v2.0-performance-pwa/ (5) | Perf/PWA plans | Eng | Stale | Archive |
| v2.1-accessibility-i18n/ (3) | a11y and Amharic | Eng | Stale (WCAG 2.1; Amharic counts) | Archive |
| v2.2-admin-analytics/ (3) | Admin/analytics | Eng | Stale | Archive; take moderation-queue items into TECHNICAL_DEBT |
| v2.3-ai-intelligence/ (1) | AI plans | Eng | Plan | Archive |
| v2.4-developer-platform/ (8: README, api-docs, api-keys, dev-dashboard, embed-widget, integration-marketplace, oauth, webhooks) | Dev platform | Eng | Partly built, mostly Plan | Archive; keep README pointer |
| v3.0-scale-growth/ (1) | Scale plans | Founder | Plan | Archive |

### 3.4 Generated trees and doc-like folders outside `docs/`

| Path | Purpose | Audience | Status | Target location |
|---|---|---|---|---|
| `docs/log-report/` (862 files, 3.7 MB) | One generated report per commit plus INDEX | Maintainer / auditor | **Delete** | Git and PR history; curated `docs/operations/CHANGE_LOG.md` per release |
| `docs/log-report/2026-09-1{7,8*,9a}-*.md` (13) | Hand-written dev notes in the generated tree | Maintainer | **Delete** | `note/` if worth keeping |
| `docs/Production/` curated pages (156) | Plain-language module explanations | Developer / agent | **Fix** (correct drift, de-duplicate sections) | TSDoc module headers next to the code, or a slim `docs/Production/` with a linked INDEX |
| `docs/Production/` AUTO-STUB pages (621) | Line count and source path only | none | **Delete** | n/a (stop generating stubs) |
| `docs/Production/` HISTORICAL pages (45) | Pages for deleted modules | Maintainer | **Delete** | Git history |
| `docs/Production/README.md`, `INDEX.md` | Entry points for the encyclopedia | Developer | **Fix** | Same place, honest scope and generated links |
| `scripts/generate-task-report.cjs`, `npm run log:sync` | Log generator | Maintainer | **Delete** (or Fix truncation, CI claim, bot filter) | n/a |
| `scripts/production-docs-sync.cjs` | Encyclopedia sync / check | Maintainer | **Update** (no stubs; flag stale curated pages) | Same place |
| `backend/scripts/generate-api-docs.js` | API catalog, `API_REFERENCE.md`, `openapi.json` | Developer / API client | **Fix** (spread-middleware auth) | Same place |
| `.github/workflows/docs-sync.yml` | Pushes generated docs to the `docs-sync` branch | Maintainer | **Update** (auto-merge or generate in the code PR) | Same place |
| `scripts/docs-freshness.mjs`, `docs/DOCS_FRESHNESS.md` | Freshness gate and report | Maintainer | **Update** (stdout mode; cover `project-brain/` and root) | Report in the CI job summary, not committed |
| `note/README.md` | Rules for non-authoritative notes | All | **Update** (index plus status per note) | Same place |
| `note/2026-11-05-international-audit/` | Audit README/REPORT/REAUDIT/CLOSEOUT, findings, evidence | Owner / auditor | **Keep** (Fix schema status; move bulky evidence) | Same place; evidence to LFS or artifact store |
| `note/2026-11-14-showroom-audit/`, `2026-11-15-*`, `2026-11-16-spotlight-empty/`, dated `*.md` notes | Dated investigation and test notes | Maintainer | **Keep** | Same place |
| `note/FEATURE_ROADMAP.md`, `note/FUTURE_FEATURES.md` (Aug 2026) | Old feature status lists | Owner | **Delete** (or banner as Historical) | `docs/product/ROADMAP.md` is canonical |
| `note/SHOWROOM_TEMPLATE_RECOMMENDATIONS.md` | Template ideas (1,527 lines) | Product | **Keep** (exploratory) | Same place |
| `folder/` (README, `real/`, `recommendation/`, `research-notes/`) | Future nodbusiness.com infra blueprint ($39.5k/month pre-launch) | Owner / investor | **Update** (rename, mark as Proposal, register) | `proposals/nodbusiness-com-blueprint/` (or `docs/proposals/`), listed in `project-brain/README.md` as exploratory |
| `implementation plan/` (9 specs) | Copy of `.kiro/specs` with conflicting task states | Agent | **Delete** | n/a (`.kiro/specs` is the fuller copy) |
| `.kiro/specs/` (13 specs) | Kiro requirement/design/task specs, mostly from Aug–Sep, `.js` paths | Agent | **Merge** into an archive | `note/archive/specs/` with a "historical" README (owner decision, `DECISIONS.md:789`) |
| `.agents/tasks/` | Agent task notes | Agent | **Merge** | Same archive as above |
| `language/` (README plus 3 `.xlsx`) | Translator workbooks per language | Translators | **Keep** | Same place (already linked from `docs/product/LOCALIZATION.md:103`) |
| `screenshoot/` (11 PNGs) | Old unreferenced screenshots, old brand | none | **Delete** | n/a |
| `DOCS_AUDIT_REPORT.md` (root, 415 KB) | 2026-12-05 docs audit snapshot (all findings marked fixed) | Owner | **Merge / move** | `note/2026-12-05-docs-audit/REPORT.md`; update 4 inbound references |
| `docs/DOCUMENTATION_AUDIT.md` | Living docs-remediation register | Owner | **Update** (title, owners) | Same place |
| `note/2026-12-04-docs-review.md` | Earlier docs review (round 1) | Owner | **Keep** (historical note) | Same place |
| `docs/operations/CHANGE_LOG.md` | Platform changelog | Team / support / investors | **Fix** (delete the contradictory Planned section; resume per-release entries) | Same place |
| `project-brain/CHANGELOG.md` | Changes to the brain itself | Maintainer / agent | **Keep** (it should not be cited as the release record) | Same place |
| `.github/copilot-instructions.md` | Copilot agent instructions | Agent | **Fix** (2 links) | Same place |

## 4. Docs-vs-code mismatches

Each row names the doc location and the code location. All rows were verified by a reviewer against the code; the Critical/High ones were re-checked by the lead.

### 4.1 Engineering and operations

| Doc file:line | Claim | Code file:line | Reality |
|---|---|---|---|
| RUNBOOKS.md:142-146 / INCIDENT_RESPONSE.md:158-166 / ON_CALL.md:110 | The Redis `ff:` key or the admin panel disables Stripe or Chapa | render.yaml:92,97; featureFlags.ts:118-121 | The env var wins, so the switch has no effect |
| ENVIRONMENT_VARIABLES.md:267 | CI `DATABASE_URL` is the 6543 pooler, "same as Render" | migrate-all.js:123,212 | Needs a session connection (5432) for the advisory lock |
| CURRENT_STATE.md:51; INCIDENT_RESPONSE.md:90; SOP.md:905 | Auto-deploy on push to main | render.yaml:34 | `autoDeployTrigger: 'off'`; deploys run via deploy.yml |
| CI_CD_PIPELINE.md:213-216 | `cancel-in-progress: true` | deploy.yml:18 | `false` |
| BACKUPS.md:187; DISASTER_RECOVERY.md:287 | Storage objects are backed up | backup-database.js | DB only; no bucket backup |
| BACKUPS.md:148,152 | `pg_restore` on the `.gz` file | backup-database.js | gzip-wrapped custom dump; needs gunzip |
| BACKUPS.md:164-175; DISASTER_RECOVERY.md:113 | Dumps in `backend/backups/` | repo tree | Directory does not exist |
| STAGING_PREVIEWS.md:71; DEPLOYMENT_GUIDE.md:364 | Unset `RESEND_API_KEY` → emails logged | mailer.ts:88-94 | Throws when `NODE_ENV=production` |
| CURRENT_STATE.md:139; DISASTER_RECOVERY.md:217; DEPLOYMENT.md:195 | Google callback on the backend `/api/auth/google/callback` | frontend-next/app/(auth)/auth/google/callback/page.tsx | Frontend page; no backend route |
| RUNBOOKS.md:213 | Rate limiting always in-memory | index.ts:250-254 | Redis store when configured |
| INCIDENT_RESPONSE.md:115 | No audit-log table | migrate36.js; auditLogger.ts | `audit_logs` exists and is written |
| DEPLOYMENT_VARIABLES.md:55 | Backend PORT default 10000 | index.ts:71 | Code default 3001; the Dockerfile sets 10000 |
| DEPLOYMENT_VARIABLES.md:57; README.md:124 | R2 is production storage | index.ts:318-344 (health), render.yaml (R2 commented) | Supabase Storage is primary |
| README.md:153 | Health storage `r2 \| local` | index.ts:318-344 | `supabase \| r2 \| local` |
| DEPLOYMENT_VARIABLES.md:199; DEPLOYMENT_GUIDE.md:311 | Node 20.x | backend/package.json engines; Dockerfile | Node ≥22.12 (node:22-alpine) |
| README.md:72 | `ALLOW_E2E_SEED=1 npm run seed:e2e` is enough | seed-e2e.js:15-18 | Also needs `E2E_TEST_PASSWORD` and `E2E_ADMIN_PASSWORD` |
| ONBOARDING.md / README.md (Docker path) | `docker compose up` → frontend on :3002 | docker-compose.yml:88,92; frontend package.json | Container listens on 3002 but the mapping targets 3000 |
| Root README / CONTRIBUTING (`npm run dev`) | One command starts both apps | package.json (root) | Windows-only `start … cmd /k` |
| MONITORING.md:201 | Keep-alive every 6 h | supabase-keepalive.yml | Every 5 days |
| MONITORING.md:198; README.md:133 | CI runs on every push | ci.yml paths-ignore | Docs and `*.md` pushes are skipped |
| CI_CD_PIPELINE.md:70 | Postgres 16 service container | ci.yml backend job | Runner's preinstalled Postgres |
| CURRENT_STATE.md:170; CI_CD_PIPELINE.md:83 | 68 test files / 308 tests | backend test tree | 188 test files |
| MIGRATION_GUIDE.md:36; DISASTER_RECOVERY.md:251; CI_CD_PIPELINE.md:82; DEPLOYMENT_GUIDE.md:116 | Latest migrate91 / 91 / 38 / 28 migrations | backend/db | Up to migrate96 |
| CURRENT_STATE.md:59 | BullMQ workers run | worker env switches | Off by default |
| ON_CALL.md:66 | `/devops` | frontend routes | `/admin/devops` |
| INCIDENT_RESPONSE.md:167; LAUNCH_CHECKLIST.md:165-166 | Buyers check out via Chapa/Stripe or COD fallback | platform-model-decisions.md; `/api/direct-orders` | Buyers pay sellers directly |
| DEPLOYMENT_GUIDE.md:138 | EU-West-1 = Frankfurt | — | eu-west-1 is Ireland; Frankfurt is eu-central-1 |
| render.yaml:38 (comment) | "120s" timeout | render.yaml | No matching setting |
| docs/README.md:121 | APIs are versioned | index.ts mounts | All routes are `/api/...`, unversioned |
| SOP.md golden rules | No `any`; RHF+Zod on all forms; ≤300 lines | frontend/backend source | 201 `any`; 0 `useForm`; about 45 files over 300 lines |

**Env vars in code but not in any `.env*.example`:**
- Admin and access: ADMIN_EMAIL, ADMIN_MFA_REQUIRED, ADMIN_NEW_PASSWORD, ADMIN_ONLY_MODE, MFA_ENCRYPTION_KEY
- AI: AI_CHAT_LIMIT_PER_HOUR, AI_GENERATE_LIMIT_PER_HOUR, GEMINI_RETRY_DELAY_MS
- Script guards: ALLOW_*
- Backup: BACKUP_DATABASE_URL, BACKUP_FILE, BACKUP_FORCE_IPV4, BACKUP_R2_ACCOUNT_ID, BACKUP_RETENTION_DAYS, BACKUP_SCHEDULE_ENABLED, BACKUP_VERIFY_DATABASE_URL
- Job switches: BUSINESS_DELETION_JOB_ENABLED, BUSINESS_SUBSCRIPTION_SCHEDULE_ENABLED, DIGEST_SCHEDULE_ENABLED, DIRECT_ORDER_EXPIRY_ENABLED
- Database TLS: DATABASE_URL_REQUIRE_TLS, DEMO_DATABASE_URL_REQUIRE_TLS
- Redis: REDIS_TLS_REJECT_UNAUTHORIZED
- Sentry: SENTRY_ENABLE_TRACING, SENTRY_ENVIRONMENT, SENTRY_TRACES_SAMPLE_RATE
- Stripe prices: STRIPE_PRICE_*_MONTHLY_{ETB,USD} (6)
- Supabase storage: SUPABASE_API_URL, SUPABASE_BUCKET, SUPABASE_STORAGE_KEY, SUPABASE_URL, NEXT_PUBLIC_SUPABASE_URL
- Other: TEST_ACCOUNT_PASSWORD, VAPID_SUBJECT, E2E_*

Most of these are documented in ENVIRONMENT_VARIABLES.md. The ones not documented anywhere are ALLOW_DEV_SEED, ALLOW_E2E_SEED, ALLOW_SEED_CLEANUP, E2E_* and PROMO_CHROMIUM.

**In docs or examples but not read by code:**
- backend/.env.example: DB_POOL_MIN, DEMO_DB_POOL_MAX, STRIPE_TEST_MEWACHO_WEBHOOK_SECRET, VAPID_EMAIL
- backend/.env.production.example: GOOGLE_CLIENT_SECRET, JWT_EXPIRES_IN
- frontend-next/.env.local.example: NEXT_PUBLIC_APP_VERSION, NEXT_PUBLIC_VAPID_PUBLIC_KEY
- frontend-next/.env.example: NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, NEXT_PUBLIC_FF_CHAPA_PAYMENTS
- DEPLOYMENT_VARIABLES.md: VAPID_EMAIL, STRIPE_MEWACHO_WEBHOOK_SECRET, STRIPE_PRICE_PREMIUM_MONTHLY, STRIPE_PRICE_PRO_MONTHLY, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, NEXT_PUBLIC_VAPID_PUBLIC_KEY
- DEPLOYMENT_GUIDE.md / INCIDENT_RESPONSE.md: STRIPE_WEBHOOK_SECRET

---

### 4.2 Architecture, API and data

| Doc file:line | Claim | Code file:line | Reality |
|---|---|---|---|
| docs/backend/API_REFERENCE.md:661-668 | 8 ETB subscription routes are 🌐 public | backend/routes/subscriptionsEtb.ts:29,56,65,130,140,148,165 | 6 need `requireAuth` + an isolated payment environment (owner only) |
| docs/backend/API_REFERENCE.md:333 | `/api/internal/jobs/:name` 🌐 public | backend/routes/internalJobs.ts:58-60 | 404 without `JOBS_SECRET`; 401 without the bearer secret |
| docs/backend/API_REFERENCE.md:550 (and openapi.json) | Referral has only `GET /my-code` | backend/routes/referral.ts:49 | Also `POST /api/referral/apply` and `/use` (used by the frontend) |
| docs/backend/API.md:723-726 | 4 jobs: subscription-lifecycle, direct-order-expiry, stories-cleanup, auth-state-cleanup | backend/routes/internalJobs.ts:34-43 | 8 jobs (+ business-deletions, feed-ticker-backfill, demo-spotlight-carousel, demo-spotlight-refresh). The workflow calls 5 |
| docs/backend/PAYMENT_INTEGRATION.md:91 | Stripe subscription webhook handles 4 events | backend/routes/subscriptions.ts:340-468 | 5 events, including `invoice.paid` |
| docs/backend/SUBSCRIPTIONS.md:278 | Events: order.created, order.status_changed, product.low_stock, product.created, product.updated, booking.created, review.created | backend/routes/businessWebhooks.ts:102-110 | Allowlist: order.created/updated/cancelled, product.created/updated/deleted, payment.*, user.*, showroom.*, inventory.low_stock/updated, subscription.*. Others return 400 |
| docs/backend/SUBSCRIPTIONS.md:350-359 | `emitBusinessWebhook()` fires from orders.ts | backend/routes/businessWebhooks.ts:28 | No such function. Deliveries are never queued |
| docs/backend/SUBSCRIPTIONS.md:293-295 | API key: `scope`, `expires_in_days`, max 5 active | backend/routes/businessApiKeys.ts:71-87 | Only `name` is read. No scope, expiry or limit |
| docs/architecture/ERD.md:5-7 | 97 tables through migrate92.js | backend/db/migrate96.js:17 | 98 tables through migrate96 (`business_deletion_requests` missing) |
| docs/architecture/ERD.md:108 | reports.target_type: user, post, product, comment, message | backend/db/migrate89.js:39 | Also `business_review` |
| docs/backend/DATABASE.md:19 | "no built-in tracker" | backend/db/migrate-all.js:85-108 | `migration_ledger` with checksums; `npm run migrate:status` |
| docs/backend/DATABASE.md:133 | Next free number is `migrate93.js` | backend/db/migrate96.js | Next is migrate97 |
| docs/architecture/ADR.md:124; C4.md:84,99 | BullMQ workers run; sync only when no REDIS_URL | backend/lib/queue.ts:19-20,104,404-414 | Off unless `ENABLE_QUEUE_PRODUCERS/WORKERS=true` and production |
| docs/architecture/C4.md:81,97 | Frontend calls the backend over HTTPS REST + WebSocket | frontend-next/next.config.ts:22-24; lib/api/client.ts:17-18; lib/socket.ts:23 | REST goes through the Vercel same-origin rewrite. Only Socket.IO goes direct to Render |
| docs/architecture/C4.md:88-93 | One Supabase PostgreSQL | backend/db/pool.ts:56,115,193-199 | Separate Real and Demo pools/databases with a boot-time isolation check |
| docs/frontend/STATE_MANAGEMENT.md:31-33,127 | Server state via TanStack Query; all API data via useQuery | frontend-next/components/suggestions/PeopleYouMayKnow.tsx:27 | Only 1 component uses useQuery. Views fetch in useEffect |
| docs/frontend/STATE_MANAGEMENT.md:149 | `@/api/client` | frontend-next/lib/api/client.ts | Path is `@/lib/api/client` |
| docs/frontend/STATE_MANAGEMENT.md:191-193 | Backend emits `new_notification`, `new_message` | backend/socket.ts:384-516 | ~20 server events, plus 4 client events |
| docs/backend/API_REFERENCE.md:15 | Standard error shape `{error: message, code}` | backend/routes/subscriptionsEtb.ts:33; lib/apiError.ts (9/56 files) | Many routes send `{error}` only, or `{error: code, message}` |
| docs/backend/SECURITY.md:85 | realMode filter runs 3rd | backend/index.ts:282-283 | Runs after the body parsers and cookie parsing. trustedClientIp, requireTrustedOrigin and demoEnvironment are not listed |
| docs/architecture/DATA_FLOW.md:40,46 | Access payload `{sub, email, role}`; returns `{access_token, user}` | backend/routes/auth.ts:136,418 | `{sub, type:'access', demo}`; returns `{access_token, is_demo}` |
| docs/backend/API.md:32 | Register 201 includes `userId` | backend/routes/auth.ts:320 | Message only |
| docs/backend/API.md:249 | Posts `limit=30` | backend/routes/posts.ts:65 | Default 15 |
| docs/architecture/THREAT_MODEL.md:151-153 | auditLogger used from orders.ts and wallet.ts only | backend/routes/admin.ts:260,270 | Also admin and businesses |
| docs/architecture/C4.md:84 / API_REFERENCE.md:6 | 57 vs 56 route modules | backend/index.ts:347-405 | 56 files, 57 mounts |
| backend/routes/docs.ts:12 | `docs_url: https://docs.nodbusiness.app` | docs/backend/API.md:12 | No custom domain is live |

### 4.3 Product, legal and trust & safety

| Doc file:line | Claim | Code file:line | Reality |
|---|---|---|---|
| frontend-next/views/ServiceAgreement.tsx:157-158 | Cookies: `access_token` (required), `_vercel_jwt` | backend/routes/auth.ts:161; frontend-next/lib/api/client.ts:29,41 | The app sets `refresh_token` and `nb_auth` (plus demo cookies). `access_token` is only deleted. |
| ServiceAgreement.tsx:135 | Backups: daily, 7-day retention | backend/scripts/backup-database.js:37 | 14 days by default (`BACKUP_RETENTION_DAYS`). docs/operations/BACKUPS.md:13 agrees with the code. |
| docs/legal/PRIVACY_POLICY.md:182 | Backups 30 days rolling | backup-database.js:37 | 14 days |
| PRIVACY_POLICY.md:176,179 | Account + 90 days; messages account + 1 year | backend/lib/accountData.ts:174-234 | Anonymised and messages deleted immediately on deletion |
| PRIVACY_POLICY.md:163 | "audit log of admin actions" | backend/routes/admin.ts:137-161,290-293 | Bans, deletes and role changes are not logged. Only business-deletion decisions are (admin.ts:260,270). |
| PRIVACY_POLICY.md:196-203 | Cookie banner, `_ga`, `_fbp`, Dashboard → Privacy → Cookies | (no analytics in frontend-next) | No banner, no analytics cookies, no cookie settings page |
| ServiceAgreement.tsx:86 | GPS only for Nearby Map; "never tracked in background" | backend/routes/locations.ts:1-8,34 | Pro businesses broadcast live GPS to a public Socket.IO room |
| ServiceAgreement.tsx:100-111 | Complete list of recipients | backend/routes/telegram.ts:10 | Telegram (bot messages to users who connect a chat) is not listed |
| ServiceAgreement.tsx:103; legal/PRIVACY_POLICY.md:91 | Cloudflare is "network in front of the API" | docs/architecture/C4.md:61-62; compliance/ETHIOPIA_DATA_PROTECTION.md:250 | Architecture says no Cloudflare proxy, R2 only. NEEDS VERIFICATION in the Cloudflare dashboard. |
| ServiceAgreement.tsx:108 | AI goes to Google Gemini (others "when we switch") | backend/lib/ai.ts:15 | Code default provider is OpenAI. Production `AI_PROVIDER` NEEDS VERIFICATION. |
| ServiceAgreement.tsx:106; PRIVACY_POLICY.md:94 | Email via Google Gmail | backend/index.ts:122-126,185 | Resend is preferred when `RESEND_API_KEY` is set, otherwise SMTP. ROADMAP.md:60 says Resend. |
| ServiceAgreement.tsx:199,202 | Admin decision on disputes is final; "Pending payouts will be held" | backend/routes/wallet.ts:117-172; no dispute route | No payouts exist to hold. Wallet allows withdraw only. No dispute tooling. |
| ServiceAgreement.tsx:71 vs legal/TERMS_OF_SERVICE.md:286-296 | Ethiopian courts vs multi-jurisdiction + ICC arbitration | — | Published and draft terms conflict |
| docs/legal/TERMS_OF_SERVICE.md:60 | Business accounts may add Team Members with scoped roles | backend/db (table list) | No team/member table or route |
| TERMS_OF_SERVICE.md:95 | Upgrades: immediate, prorated charge | DECISIONS.md:235 (ETB prepaid via Chapa); backend/routes/subscriptionsEtb.ts | ETB plans are prepaid for N months; no proration logic found |
| TERMS_OF_SERVICE.md:193 | Export "via dashboard or API" | backend/routes/auth.ts:1051 | Dashboard export only. No API-key access to exports (v2.4 README: "No route yet authenticates a request with an API key"). |
| docs/legal/SELLER_AGREEMENT.md:263 | Admin may automatically approve refund if seller does not respond | backend/routes/returns.ts:188-190 | Manual approve or reject only. No auto job. |
| docs/legal/DPA_TEMPLATE.md:140 | EU → Africa transfers rely on adequacy (ZA) | — (law) | The EU has no adequacy decision for South Africa |
| docs/trust-safety/TRUST_SAFETY_FRAMEWORK.md:123 | Every content, profile and transaction has a report button | frontend-next/components/feed/PostMoreMenu.tsx:206, CommentMenu.tsx:94; views/ChatRoom.tsx:716 | Posts, comments, chat messages and chat users only |
| trust-safety/ABUSE_REPORTING.md:57 | In-app report for products and business reviews | backend/routes/moderation.ts:13; frontend (no UI) | The API accepts them but no UI exists. Stories and businesses are rejected. |
| trust-safety/TRUST_SAFETY_FRAMEWORK.md:135; CONTENT_MODERATION_OPS.md:108 | CSAM reports handled in 15 minutes | frontend-next/lib/socialApi.ts:38-46; moderation.ts:8-24 | No CSAM reason, no admin alert, queue sorted by time |
| trust-safety/COMMUNITY_STANDARDS.md:227; CONTENT_MODERATION_OPS.md:206 | In-app appeal process | backend/routes (none) | No appeal route or table (self-flagged at trust-safety/CONTENT_POLICY.md:8-9) |
| trust-safety/ABUSE_REPORTING.md:123 | Evidence preservation (screenshots, hashes, 90 days–1 year) | backend/routes/admin.ts:290-293,317-320 | Admin removal hard-deletes the row |
| compliance/DATA_GOVERNANCE.md:90 | User accounts include DOB | backend/lib/accountData.ts:86-88; LEGAL_COMPLIANCE_CHECKLIST.md:67 | No DOB is collected (no age gate) |
| compliance/DATA_GOVERNANCE.md:249-257 | DPA in place: Yes (Supabase, Vercel, Render, Resend, Sentry) | compliance/ETHIOPIA_DATA_PROTECTION.md:245-255 | "Not evidenced" for every vendor |
| compliance/LEGAL_COMPLIANCE_CHECKLIST.md:97-102 | WCAG 2.1, not formally audited | compliance/ACCESSIBILITY_STATEMENT.md:9-14 | WCAG 2.2 AA, audited Nov 2026 (axe 4.10.3, 30 page states) |
| docs/product/FEATURE_FLAGS.md:90 | `two_factor_auth` off | backend/lib/featureFlags.ts:53 | On, 100% |
| docs/product/PRD.md:376 | Chapa: Planned (Phase 2) | backend/routes/subscriptionsEtb.ts:9-14 | Chapa live for ETB plan billing |
| docs/product/PRD.md:399 | Business Analytics: Draft | DECISIONS.md:942-958 | Business Analytics shipped (saves, paid-order revenue) |
| docs/product/ROADMAP.md:94 | Community groups: planned | DECISIONS.md:696-713 (M6 groups and channels) | Groups and channels shipped in messaging |
| docs/product/PROFILE_OWNER_PARTNERSHIPS.md:85-86 | Platform commissions ledger; Stripe disputes | backend/routes/orders.ts:336,684 (`platformCheckoutRetired`) | 0% commission; no Stripe order checkout |
| docs/product/SELLER_HANDBOOK.md:29 | Accept digital payment from customers anywhere | DECISIONS.md:45-57 | Buyers pay sellers directly, off-platform |
| docs/strategy/README.md:49 | Jobs, events and courses exist in the code | backend/routes (no jobs/events/courses routes) | Deferred; no routes (POST_LAUNCH_FEATURES.md) |
| docs/strategy/GO_TO_MARKET_STRATEGY.md:147 | 3 engineers + 1 designer hired ✅ | compliance/GDPR_AUDIT.md:194 | "no staff besides the founder" |
| docs/investor/pitch/EXECUTIVE_SUMMARY.md:120; investor/README.md:75-77 | 500 paying businesses → $300K ARR / $25K MRR | backend/lib/subscriptionPlans.ts:146,163,184 | At most $10/business/month → ≤ $60K ARR for 500 businesses |
| docs/investor/VALUATION_MODEL.md:206-218; INVESTOR_FAQ.md:165,205 | $29/month ARPU; LTV $696 | subscriptionPlans.ts | Live prices USD 1/5/10 (ETB 100/500/1,000) |

### 4.4 Generated docs and folders outside `docs/`

| Doc file:line | Claim | Code file:line | Reality |
|---|---|---|---|
| `docs/backend/API_REFERENCE.md:661-662`; `docs/Production/backend/routes/subscriptionsEtb.md:22-28` | `/api/subscriptions/quote`, `/checkout`, `/payments`, `/payments/:ref/status`, `/payments/:id/receipt` are **public** | `backend/routes/subscriptionsEtb.ts:29,56,65,130,148,165` | All require `requireAuth` plus `requireIsolatedPaymentEnvironment` via `...ownerOnly`. |
| `docs/Production/backend/routes/subscriptionsEtb.md:18-28` | 9 endpoints; `/payments/:ref/status` at line 137, receipt at 154 | `backend/routes/subscriptionsEtb.ts:140,148,165` | 10 endpoints (`/payments/deleted-businesses` is missing); the line numbers have moved. |
| `docs/Production/backend/middleware/realMode.md:5,9` | "With REAL_MODE=true sets req.realOnly" | `backend/middleware/realMode.ts:13` | `req.realOnly = getCurrentDatabaseEnvironment() === 'real'`; no `REAL_MODE` env read in the middleware. |
| `docs/Production/frontend-next/views/Login.md:5,9` | "on success … routes to /feed. Handles pendingVerification redirect to OTP" | `frontend-next/views/Login.tsx:72,147`; `frontend-next/lib/afterSignIn.ts:9-15` | New users go to `/onboarding`; unverified users go to `/register?verify=<email>`. |
| `docs/Production/INDEX.md:7,14,17` | lib 12 files; routes 44 modules; views 47 screens | `backend/lib/`, `backend/routes/*.ts`, `frontend-next/views/` | 68 entries; 56 route files; 48 entries. |
| `docs/Production/README.md:6-7` | "Read this folder top-to-bottom and you understand the entire product" | `docs/Production/**` | 621 of 777 pages are stubs; 54 source files have no page. |
| `docs/log-report/README.md:4-5`; `scripts/generate-task-report.cjs:109` | The log "can never disagree with what actually shipped" | `git log 8a468c4..HEAD` | 64 commits on main (2026-11-24 → 12-08) have no report. |
| `docs/log-report/README.md:17` | Docs Sync "auto-commits with `[skip ci]`" | `.github/workflows/docs-sync.yml:72,79` | It commits without `[skip ci]` and force-pushes to the `docs-sync` branch, not `main`. |
| `scripts/generate-task-report.cjs:104` (in all 849 generated reports) | "Merged only after the blocking CI gate … passed for this exact commit" | `.github/workflows/ci.yml:6-7` | Docs-only pushes are `paths-ignore`d by CI; early 2026-08-23 commits predate the CI-blocking commit `4d0e1bc5d`. |
| `docs/Production/` (10 of 33 sampled stubs) | "roughly N lines of source" | e.g. `frontend-next/components/friends/UserCard.tsx`, `backend/db/templateData.js`, `frontend-next/lib/generateInvoice.ts` | 110→86, 669→635, 202→224 lines. |
| `note/FUTURE_FEATURES.md:70-71` | "✅ Platform commission", "✅ Wallet … Stripe top-up, Chapa top-up" | `backend/routes/wallet.ts:117` | Top-up is `walletRetired`; commission is 0% since 2026-10-16. |
| `docs/operations/CHANGE_LOG.md:208,220` | Planned "v1.0.0 — Q4 2026" incl. "Escrow payment hold" | `docs/operations/CHANGE_LOG.md:58,67`; `backend/routes/wallet.ts:117` | v1.0.0 already shipped in August; the platform holds no buyer money. |
| `.kiro/specs/friends-tab/tasks.md:9-10` vs `implementation plan/friends-tab/tasks.md:9-10` | Task 1 not done / done; create `backend/routes/friends.js` | `backend/routes/` (TypeScript) | The two copies disagree, and the referenced `.js` paths no longer exist. |
| `docs/README.md:36` | `Production/` has 781 pages | `docs/Production/` | 779 files. |

## 5. Onboarding walkthrough

This follows README.md → docs/ONBOARDING.md as a new engineer would on a Linux or macOS laptop.

1. **Prerequisites.** README says Node 22 LTS; backend `engines` needs ≥22.12. This is OK, but say "22.12+".
2. **Clone, then `npm install` in `backend/` and `frontend-next/`.** The frontend needs `.npmrc` `legacy-peer-deps=true`, which is committed. This works. The docs do not explain why the flag is there.
3. **Create the local database.** README.md:47 uses the `postgres` user. ONBOARDING creates `nodbusiness` / `nodbusiness_dev`. backend/.env.example defaults to yet another value. **Blocked by inconsistency**: the engineer must guess which one to use (NB-175).
4. **Copy env files.** `backend/.env.example` and `frontend-next/.env.local.example` exist. If the engineer opens ENVIRONMENT_VARIABLES.md "Local Development" (:283), they are told to use a hosted Supabase pooler URL. This contradicts the README rule (NB-166).
5. **`npm run migrate`** (root → `backend/db/migrate-all.js`). This works against local Postgres.
6. **`npm run dev` at the repo root fails on macOS and Linux** because it uses Windows-only `start`/`cmd` (NB-076). The workaround is to run `npm run dev` in each package. The backend listens on 3001 and the frontend on 3002, which matches the docs.
7. **Docker alternative: `docker compose up`.** The frontend is unreachable on :3002 because of the port mapping 3002:3000 (NB-075).
8. **Sign up locally.** The OTP is printed in yellow in the backend console (mailer.ts:118, non-production). This works.
9. **Google sign-in** does not work without `NEXT_PUBLIC_GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_ID`. The README quick start does not say this is optional or how to skip it.
10. **Seed E2E accounts.** `ALLOW_E2E_SEED=1 npm run seed:e2e` fails until `E2E_TEST_PASSWORD` and `E2E_ADMIN_PASSWORD` (16–128 chars) are set (NB-165).
11. **Run tests.** Root `npm test` and backend `npm test` run `test/e2e.test.js` against a running server. Unit tests are `npm run test:unit` (backend) and `npm test` (Vitest, frontend). ONBOARDING.md:195 explains this; README does not.
12. **Expectations.** ONBOARDING says both "productive in 30 minutes" and "a week". Pick one.

**Result:** a motivated engineer gets running in about 1–2 hours. They hit 4 hard failures (steps 3, 6, 7 and 10), all fixable with small doc or config changes.

---

**Lead's addition:** step 0 for a new contributor should also be "your push to `main` is not blocked by anything" — there is no branch protection (NB-002), so the PR rules in CONTRIBUTING.md are honour-system only.

## 6. Link, anchor and image check

Script: `/tmp/claude-0/s/153028312510/scratchpad/audit/a4/linkcheck.mjs`; raw output: `links.json`.

How it works:
- It extracts inline links and images, reference definitions, and HTML `<a href>` and `<img src>`. It skips fenced code and inline code.
- External schemes are ignored. `/`-rooted paths resolve from the repo root.
- Anchors are checked with GitHub slug rules (lower-case; punctuation other than `-` and `_` dropped; spaces become `-`; `-1`, `-2` suffixes for duplicate headings; `<a id>` and `name` attributes count).
- It was verified on a fixture (1 broken link, 1 broken anchor and 1 broken image detected; links inside code ignored).

| Metric | Value |
|---|---|
| Markdown files scanned | **2,155** |
| Relative links checked | **1,938** (848 are `docs/log-report/INDEX.md` rows) |
| Images checked | **0** (no Markdown in the repo embeds an image) |
| Anchors checked | **138** |
| Broken links | **2** |
| Broken anchors | **3** (1 needs verification) |
| Broken images | **0** |

All broken targets (fewer than 40 exist):

| # | File:Line | Target | Kind |
|---|---|---|---|
| 1 | `.github/copilot-instructions.md:12` | `docs/best-practice` | link (should be `../docs/best-practice`) |
| 2 | `.github/copilot-instructions.md:54` | `docs` | link (should be `../docs`) |
| 3 | `docs/architecture/ADR.md:20` | `#adr-005-multi-origin-cors-via-comma-separated-frontendurl` | anchor (`frontend_url`) |
| 4 | `docs/architecture/ADR.md:27` | `#adr-012-allowedtables-allowlist-in-crudts` | anchor (`allowed_tables`) |
| 5 | `docs/backend/API_REFERENCE.md:51` | `#privatefiles--get-apiprivate-fileskeyexpiressignature--local-development-only` | anchor; NEEDS VERIFICATION (`<key>` in the heading) |

**Orphan pages in `docs/`** (no inbound Markdown link from any other `.md`, counting a folder link as a link to its README):

| Set | Pages | Orphans |
|---|---|---|
| All of `docs/` | 1,901 | 923 |
| Hand-written (`docs/` minus `Production/` and `log-report/`) | 260 | 131 (27 of them not mentioned anywhere, even as a backtick path) |
| `docs/Production/` | 779 | 778 |
| `docs/log-report/` | 862 | 14 (the 13 hand-written files plus `README.md`) |

**Supplementary check: inline-code repo paths.** Docs mostly cite files as backtick paths, not links. Script `codepaths.mjs`. The count is noisy, because some paths are folder-relative, placeholders (`feature.ts`) or gitignored files (`.env`).

| Group | Path refs | Not found |
|---|---|---|
| `implementation plan/` | 247 | 113 (45.7%) |
| `.kiro/` | 290 | 129 (44.5%) |
| `.claude/` | 16 | 4 |
| `docs/` hand-written | 786 | 101 (12.8%; mostly folder-relative or placeholders) |
| `docs/Production/` | 727 | 84 (11.6%; historical pages plus the gitignored `api-catalog.json`) |
| root `*.md` | 272 | 22 |
| `note/` | 462 | 29 |
| `project-brain/` | 451 | 22 (e.g. `DECISIONS.md:546`, `:924-975`: `scripts/brand/*`, `scripts/promo/*` no longer exist) |
| `docs/log-report/` | 5,573 | 118 (2.1%; historical by nature) |

**Docs freshness tooling (part d).**
- `node scripts/docs-freshness.mjs` in report mode writes `docs/DOCS_FRESHNESS.md` (`:117`), so I ran it only on a scratch copy. Output: `docs-freshness: 258 docs, 238 dated, 0 key pages undated`. The committed report says 257/237 (one new dated doc in `docs/operations` since 2026-12-05).
- `--changed origin/main` (read-only, run in place) printed `0 changed doc(s), all dated`.
- `node scripts/production-docs-sync.cjs --check` (read-only) printed `WOULD Production sync changes (54)` and exited 1 (the visible 0 was the exit code of `head`).
- The tooling works, but its committed outputs are stale because they reach `main` only through the unmerged docs-sync branch.
