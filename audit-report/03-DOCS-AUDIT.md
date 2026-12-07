# 03 — Documentation audit

Second, independent pass, 2026-12-06, commit `cdcab33`. Read-only. Findings are in `06-FINDINGS-REGISTER.md` by ID; this file holds the scorecard, the inventory, the docs-vs-code mismatch lists and the live onboarding walkthrough.

## Coverage and method

| Set | Files | How it was reviewed in pass 2 |
|---|---|---|
| Business docs: `docs/product`, `growth`, `strategy` (incl. 75 versioned files), `investor`, `finance`, `people`, `patent`, `brand` | 156 | Read in full by a new, independent reviewer; every claim checked against code and other docs. |
| Engineering docs: root guides, `project-brain/`, `docs/` root, `architecture`, `backend`, `frontend`, `operations`, `infrastructure`, `decisions`, `best-practice`, `compliance`, `legal`, `support`, `trust-safety` | 116 | The independent reviewer for this half stopped on a usage limit after the live setup run. Because `main` is unchanged since the first pass (`cdcab33`), the first-pass inventory and findings for these files still apply; the lead re-checked every High against the code and added the new findings from the live run. |
| All Markdown in the repo | 513 | Scripted: links, anchors, headings, fences, dates, owners, secrets. |
| Generated docs (`docs/Production/` 779, `docs/log-report/` 862) + `openapi.json` | 1,642 | Scripted only. |
| `folder/` | 136 `.md` | Classified (README in full, first 15 lines of every page). |

Scripted results: **2 broken links in the whole repo** (both in `.github/copilot-instructions.md`, F-row Low), **0 broken anchors**, 0 multiple-H1 pages, 24 files with untagged code fences, 27 `docs/` files with no date, **248 of 259 `docs/` files with no `Owner:` line**, and 2 secret-like example values that are placeholders (`…abc123`).

## Scorecard (13 criteria, 1–10)

| # | Criterion | Pass 1 | Pass 2 | Why (pass 2; IDs in the register) |
|---|---|---|---|---|
| 1 | Accuracy | 5 | 4 | Four Critical false claims to investors (patents, "patented AI systems", stale FAQ, impossible projections: F-005–F-008), "Production-ready" README (F-057), built-but-not-built features (F-040). |
| 2 | Completeness | 6 | 6 | Most areas covered; no PRD/PR-FAQ for the core flows (F-063); OpenAPI without schemas (F-061); 17 undocumented env vars. |
| 3 | Information architecture | 4 | 4 | Three entry points, three decision logs, duplicate GTM / competitive / brand docs, 75 versioned strategy files mixed with live pages. |
| 4 | Onboarding | 4 | 5 | Live run: the no-Docker path works end to end in about 15 minutes with three undocumented extra steps; the Docker path, `npm test`, seeds and the migration template fail as written (F-034, F-051, F-052, F-056). |
| 5 | Architecture docs | 7 | 6 | C4, ERD and sequence diagrams match; `TECHNICAL_ARCHITECTURE.md` calls itself the source of truth with wrong facts (F-049). |
| 6 | API docs | 6 | 5 | Generated reference matches routes; no schemas; a "mandatory" API guide puts roles in client headers (F-043). |
| 7 | Data docs | 6 | 6 | ERD covers all 97 tables; migration templates broken (F-052, F-053). |
| 8 | Security & privacy docs | 6 | 5 | Threat model accurate; `SECURITY_ARCHITECTURE.md` presents unbuilt controls as current (F-062). |
| 9 | Trust & safety docs | 4 | 4 | Four policies disagree; no appeal route exists (F-060). |
| 10 | Product docs | 4 | 4 | Useful flag, AI and accessibility references; no PR/FAQ, unevidenced personas. |
| 11 | Operations docs | 6 | 6 | Runbooks and current-state pages match; secrets and `DATABASE_URL` guidance conflict (F-054, F-055). |
| 12 | Writing quality | 7 | 6 | Plain and structured; correction banners sit on top of unchanged wrong text. |
| 13 | Maintainability | 3 | 3 | Owners missing almost everywhere; same figures copied across 10+ files; banners instead of edits. |

**Documentation score: 49 / 100** (mean 4.9; pass 1: 52).

## Inventory

### Part A — engineering docs (116 files; carried from pass 1, re-checked)

Diátaxis: T tutorial, H how-to, R reference, E explanation, M mixed. Owner/date: O = owner line, D = date, - = missing.

| File | Purpose | Audience | Diátaxis | Status | Owner/date |
|---|---|---|---|---|---|
| README.md | Repo landing page, quick start, doc table, stack | New devs, visitors | M (T+R) | Fix | -/- |
| CONTRIBUTING.md | PR rules, gates, agent tooling | Contributors | H | Fix | -/- |
| SECURITY.md | Vulnerability disclosure policy | Researchers | R | Fix | -/- |
| AGENTS.md | Rules for coding agents | AI agents | H | Keep | -/- |
| DEPLOYMENT_VARIABLES.md | Old env + secrets checklist (Sep 2026) | Operator | R | Delete (Merge with docs/operations/ENVIRONMENT_VARIABLES.md) | -/D |
| GITHUB_SECRETS_SETUP.md | GitHub Actions secrets how-to | Operator | H | Merge with docs/infrastructure/CI_CD_PIPELINE.md | -/D |
| GITHUB_SECRETS_COPY_PASTE.md | Same secrets, copy-paste form | Operator | H | Delete (duplicate of GITHUB_SECRETS_SETUP.md) | -/D |
| DOCS_AUDIT_REPORT.md | Previous audit (header and follow-ups read only) | Owner | R | Update (move to note/) | -/D |
| project-brain/README.md | Governance layer, source precedence, register | Agents, devs | R+E | Fix | -/- |
| project-brain/DECISIONS.md | Cross-cutting decision log (1,421 lines) | Owner, devs | R | Update | O/- |
| project-brain/CHANGELOG.md | Changes to the brain folder | Maintainers | R | Update (last entry 2026-11-05) | -/- |
| project-brain/GLOSSARY.md | Project terms | All | R | Keep | -/- |
| project-brain/MASTER_TOUR_PROMPT.md | Guided-tour spec and prompt (81 KB) | Product/agents | M | Merge with docs/product/PAGE_GUIDED_TOURS.md | -/- |
| project-brain/MESSAGING_AUDIT.md | Messaging audit, partly superseded (76 KB) | Engineers | E | Delete (move to note/) | -/- |
| docs/README.md | Handbook index, folder map, principles | All | M (R+E) | Fix | -/D |
| docs/ONBOARDING.md | Local setup and week-1 path | New devs | T+H | Fix | -/D |
| docs/ENGINEERING_STANDARDS.md | Git, naming, API, DB, test standards | Devs | R | Fix | O/D |
| docs/SOP.md | Overlapping standards (1,019 lines) | Devs | M | Merge with docs/ENGINEERING_STANDARDS.md | -/D |
| docs/ACRONYMS.md | Acronym glossary | All | R | Merge with project-brain/GLOSSARY.md | -/D |
| docs/DOCUMENTATION_AUDIT.md | Docs audit register, Aug 2026 | Maintainers | R | Delete (superseded by DOCS_AUDIT_REPORT.md) | -/D |
| docs/DOCS_FRESHNESS.md | Generated freshness report | Maintainers | R | Keep (widen scope, F-35) | -/D |
| docs/PRODUCTION_READINESS_SCORECARD.md | Aug 2026 scorecard snapshot | Owner, investors | R | Update or Delete | -/D |
| docs/architecture/ADR.md | ADR-001 to ADR-017 | Devs | E | Keep | O/D |
| docs/architecture/API_VERSIONING.md | Versioning policy | Devs, API users | E | Fix | -/D |
| docs/architecture/C4.md | C4 diagrams | Devs | E | Keep | -/D |
| docs/architecture/CURRENCY_AND_COMMISSION.md | Money model, canonical | Devs, finance, legal | E+R | Keep | O/D |
| docs/architecture/DATA_FLOW.md | Data-flow diagrams (half dated Aug) | Devs | E | Update | -/D |
| docs/architecture/ERD.md | Relationships plus a full 97-table inventory | Devs | R | Keep (verified: inventory = 97 tables in code) | -/D |
| docs/architecture/MOBILE_STRATEGY.md | PWA, then native plan | Product, devs | E | Keep (label as plan) | -/D |
| docs/architecture/PLATFORM_ENGINEERING.md | How big tech works (background) | Devs | E | Delete (not project-specific) | -/D |
| docs/architecture/SEQUENCE_DIAGRAMS.md | Auth, order, billing, chat flows | Devs | E+R | Keep | -/D |
| docs/architecture/THREAT_MODEL.md | Threats and mitigations | Security | E+R | Keep | -/D |
| docs/backend/API.md | Narrative API guide with examples | Devs, integrators | R+H | Update | -/D |
| docs/backend/API_REFERENCE.md | Generated endpoint list | Devs | R | Keep (F-30) | -/- (generated) |
| docs/backend/DATABASE.md | Migrations, conventions, queries | Devs | R+H | Fix | -/D |
| docs/backend/PAYMENT_INTEGRATION.md | Plan billing, direct orders, archive | Devs | R+H | Update (archive section) | -/D |
| docs/backend/SECURITY.md | Backend controls | Devs, security | E+R | Fix | -/D |
| docs/backend/SUBSCRIPTIONS.md | Tier API and enforcement | Devs | R | Keep (prices match `subscriptionPlans.ts`) | O/D |
| docs/frontend/COMPONENTS.md | Component conventions | FE devs | R | Keep | -/D |
| docs/frontend/STATE_MANAGEMENT.md | Zustand, contexts, TanStack Query | FE devs | E+R | Keep | -/D |
| docs/operations/BACKUPS.md | Backup strategy and restore | Operator | H+R | Fix | -/D |
| docs/operations/CHANGE_LOG.md | Platform changelog (stopped Aug 2026) | Team, investors | R | Update or Delete | -/D |
| docs/operations/DEMO_WORKSPACE_DEPLOYMENT.md | Separate Demo Supabase setup | Operator | H | Keep | -/D |
| docs/operations/DEPLOYMENT.md | Deploy, rollback, first-time setup | Operator | H | Fix | -/D |
| docs/operations/ENVIRONMENT_VARIABLES.md | Env var reference, canonical | Operator, devs | R | Fix | -/D |
| docs/operations/INCIDENT_RESPONSE.md | Incident playbooks | Operator | H | Update | -/D |
| docs/operations/KEPLOY.md | Optional Keploy tool | Devs | H | Keep | -/D |
| docs/operations/MONITORING.md | Live monitoring stack | Operator | R+H | Keep | -/D |
| docs/operations/ON_CALL.md | On-call guide | Operator | H | Update | O/D |
| docs/operations/POSTMORTEM_TEMPLATE.md | Postmortem template | Operator | R | Keep | -/D |
| docs/operations/RUNBOOKS.md | 8 runbooks for the live stack | Operator | H | Keep | -/D |
| docs/operations/SEVERITY_LEVELS.md | Canonical SEV matrix | Operator | R | Fix | -/D |
| docs/operations/TECHNICAL_DEBT.md | Debt register | Devs, owner | R | Update | -/D |
| docs/operations/VERCEL_SETUP.md | Vercel project setup | Operator | H | Keep | -/D |
| docs/infrastructure/README.md | Infra index and cost table | Operator | M | Fix | -/D |
| docs/infrastructure/CAPACITY_PLANNING.md | Capacity model (estimates) | Owner | E | Keep (plan) | -/D |
| docs/infrastructure/CDN_AND_STORAGE.md | Storage design | Devs | E+R | Keep | -/D |
| docs/infrastructure/CI_CD_PIPELINE.md | Workflow reference | Devs, operator | R | Fix | -/D |
| docs/infrastructure/CLOUD_PROVIDERS.md | Provider register | Operator | R | Keep | -/D |
| docs/infrastructure/COST_BREAKDOWN.md | Costs | Owner | R | Keep | -/D |
| docs/infrastructure/CURRENT_STATE.md | What is live | Operator | R | Keep (best "what is live" page) | -/D |
| docs/infrastructure/DATABASE_STRATEGY.md | DB plan by stage | Devs | E | Keep | -/D |
| docs/infrastructure/DEPLOYMENT_GUIDE.md | Stand up the stack from zero (419 lines) | Operator | T/H | Merge with docs/operations/DEPLOYMENT.md | -/D |
| docs/infrastructure/DISASTER_RECOVERY.md | DR procedures, RTO/RPO | Operator | H | Update (RTO not tested) | -/D |
| docs/infrastructure/LAUNCH_CHECKLIST.md | Pre-launch checklist | Owner | H | Keep | -/D |
| docs/infrastructure/MIGRATION_GUIDE.md | Write and run migrations | Devs | H | Fix | O/D |
| docs/infrastructure/MONITORING_STACK.md | Never-built Oracle/Coolify monitoring | — | E | Delete (archive) | -/D |
| docs/infrastructure/NETWORKING.md | Never-built Oracle/Cloudflare network | — | E | Delete (archive) | -/D |
| docs/infrastructure/SCALABILITY_PLAN_GROWTH.md | Scale plan | Owner | E | Merge with SCALING_PLAN.md | -/D |
| docs/infrastructure/SCALING_PLAN.md | Scale plan by stage | Owner | E | Keep (merge target) | -/D |
| docs/infrastructure/SECURITY_HARDENING.md | Hardening controls and open work | Security | M | Fix | -/D |
| docs/infrastructure/SLO.md | Draft SLOs | Operator | R | Keep (needs owner) | -/D |
| docs/infrastructure/TIMELINE.md | Infra roadmap | Owner | E | Keep (plan) | -/D |
| docs/decisions/README.md | Decision index | Devs | R | Update (three decision logs, F-27) | -/D |
| docs/decisions/account-deletion-decisions.md | Deletion/export decision | Devs, legal | E | Keep | -/- |
| docs/decisions/gap-fixes-decisions.md | Kiro spec decisions | Devs | E | Keep (historical) | -/D |
| docs/decisions/platform-model-decisions.md | No funds held, 0% commission | All | E | Keep | O/D |
| docs/decisions/product-reviews-decisions.md | Pre-Next.js historical spec | Devs | E | Delete (historical, Vite era) | -/D |
| docs/decisions/showroom-external-api-decisions.md | External API spec decisions | Devs | E | Keep | -/D |
| docs/decisions/showroom-external-api-implementation.md | Implementation reference (1,261 lines) | Devs | R | Keep (move to docs/backend) | -/D |
| docs/decisions/subscription-tiers-decisions.md | Tier mechanism decisions | Devs | E | Keep | -/D |
| docs/best-practice/README.md | Index of guides | Devs | R | Merge with ENGINEERING_STANDARDS.md | -/- |
| docs/best-practice/architecture.md | Generic architecture advice | Devs | E | Merge with ENGINEERING_STANDARDS.md | -/D |
| docs/best-practice/observability.md | Generic advice | Devs | E | Merge with operations/MONITORING.md | -/- |
| docs/best-practice/performance.md | Generic advice | Devs | E | Merge with ENGINEERING_STANDARDS.md | -/- |
| docs/best-practice/quality.md | Generic advice | Devs | E | Merge with ENGINEERING_STANDARDS.md | -/D |
| docs/best-practice/release-process.md | Generic release advice | Devs | E | Merge with operations/DEPLOYMENT.md | -/D |
| docs/best-practice/security.md | Generic advice | Devs | E | Merge with backend/SECURITY.md | -/- |
| docs/compliance/ACCESSIBILITY_STATEMENT.md | Pointer to in-app statement | Public, owner | R | Keep | O/D |
| docs/compliance/AML_KYC_POLICY.md | AML/KYC policy | Owner, counsel | R | Update (no funds held) | O/D |
| docs/compliance/DATA_GOVERNANCE.md | Data classes, retention | Owner, counsel | R+E | Keep | O/D |
| docs/compliance/ETHIOPIA_DATA_PROTECTION.md | Ethiopia gap assessment | Counsel | R | Keep | -/D |
| docs/compliance/GDPR_AUDIT.md | GDPR gap assessment | Counsel | R | Keep | -/D |
| docs/compliance/LEGAL_COMPLIANCE_CHECKLIST.md | Compliance status register | Owner, counsel | R | Keep | -/D |
| docs/compliance/PCI_SAQ_A_EVIDENCE.md | PCI SAQ-A evidence | Auditor | R | Fix | -/D |
| docs/compliance/REGULATORY_MAP.md | Per-country regulation | Owner | R | Keep | O/D |
| docs/compliance/SOC2_ROADMAP.md | SOC 2 roadmap | Owner | E | Keep (plan) | -/D |
| docs/legal/CONTENT_POLICY.md | User content policy (legal) | Users | R | Merge with trust-safety/CONTENT_POLICY.md | -/D |
| docs/legal/COOKIE_POLICY.md | Cookie policy draft | Users | R | Fix | -/D |
| docs/legal/DPA_TEMPLATE.md | DPA template | Business customers | R | Keep (counsel) | -/D |
| docs/legal/PRE_LAUNCH_PROTECTION.md | IP and legal protection plan (990 lines) | Owner | E | Keep (move out of legal/) | O/D |
| docs/legal/PRIVACY_POLICY.md | Privacy policy draft | Users | R | Fix | -/D |
| docs/legal/REFUND_POLICY.md | Refund policy draft | Users | R | Keep (counsel) | -/D |
| docs/legal/SELLER_AGREEMENT.md | Seller agreement draft | Sellers | R | Keep (counsel) | -/D |
| docs/legal/TERMS_OF_SERVICE.md | ToS draft | Users | R | Fix | -/D |
| docs/support/CRISIS_COMMUNICATION.md | Crisis comms playbook | Owner | H | Keep | O/D |
| docs/support/CUSTOMER_SUPPORT_FRAMEWORK.md | Support framework | Support | H+E | Keep | O/D |
| docs/trust-safety/ABUSE_REPORTING.md | Abuse intake and response | T&S | H | Update (appeal conflict) | -/D |
| docs/trust-safety/COMMUNITY_STANDARDS.md | Community rules | Users | R | Keep | -/D |
| docs/trust-safety/CONTENT_MODERATION_OPS.md | Moderation operations | T&S | H | Merge with MODERATION_POLICY.md | O/D |
| docs/trust-safety/CONTENT_POLICY.md | Content policy (T&S copy) | Users | R | Merge with legal/CONTENT_POLICY.md | -/D |
| docs/trust-safety/FRAUD_PREVENTION.md | Fraud playbook (built vs planned) | T&S | H+E | Keep | O/D |
| docs/trust-safety/MODERATION_POLICY.md | Moderation policy | T&S | R | Merge target | -/D |
| docs/trust-safety/SAFETY_TRUST_PRODUCT.md | Safety product features | Product | E | Keep | -/D |
| docs/trust-safety/SPAM_PREVENTION.md | Spam strategy | T&S | E | Merge with FRAUD_PREVENTION.md | -/D |
| docs/trust-safety/TRUST_SAFETY_FRAMEWORK.md | T&S framework | T&S | E | Merge with TRUST_SAFETY_STRATEGY.md | O/D |
| docs/trust-safety/TRUST_SAFETY_STRATEGY.md | T&S strategy | T&S | E | Merge target | -/D |

**Totals (116 files):**
- Keep 50, Fix 22, Update 15 (2 of them "Update or Delete"), Merge 20 (including 2 merge targets), Delete 8.
- Explicit owner line: 17 of 116.
- Review date: 100 of 116.
- Missing both: 16, including README, CONTRIBUTING, SECURITY, AGENTS and all of `project-brain/`.

---

### Part B — business docs (156 files; pass 2)


Status key: Keep, Fix, Update, Merge with X, Archive. The o/d column shows whether an owner and a date appear in the first 20 lines (y or n). A date that appears only in a correction banner counts as y.

#### docs/product (14)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| PRD.md | PRD-001..006 index and specs | Founder, engineers | Reference | Fix (Chapa "planned", showroom checkout "non-goal", analytics "Draft"; add PRDs for direct orders and plan billing) | y/y |
| ROADMAP.md | Phased roadmap | Founder, investors | Explanation | Fix (open items in the body contradict the "built" banner) | n/y |
| POST_LAUNCH_FEATURES.md | Deferred features record | Founder, engineers | Reference | Keep (add date) | n/n |
| NORTH_STAR.md | Vision and metrics | Founder, investors | Explanation | Fix (global payments, COD split, commission, USD 5K MRR) | n/y |
| SELLER_HANDBOOK.md | Seller guide | Sellers (public) | Tutorial / How-to | Fix (false promises to sellers) | n/y |
| FEATURE_FLAGS.md | Flag catalogue | Engineers | Reference | Fix (2FA shown off, cache, retired checkout) | n/y |
| AI_ASSISTANT.md | AI assistant behaviour | Engineers | Reference | Keep | n/y |
| PAGE_GUIDED_TOURS.md | Page guide behaviour | Engineers | Reference | Keep (add date) | n/n |
| PROFILE_OWNER_PARTNERSHIPS.md | Partner promotion rules | Engineers | Reference | Fix (commission and Stripe dispute references) | n/n |
| USER_RESEARCH.md | Personas, research plan | Founder | Explanation | Fix (label personas as hypotheses; remove unbuilt features) | n/y |
| A_B_TESTING.md | Experiment framework | Engineers | Explanation | Archive (not built; contradicts its own banner) | n/y |
| LOCALIZATION.md | Currency and i18n rules | Engineers | Reference | Merge with growth/INTERNATIONALISATION.md (false exchange-rate claim) | n/y |
| ACCESSIBILITY.md | A11y standard | Engineers | Reference | Keep | n/y |
| DESIGN_SYSTEM.md | UI tokens and patterns | Designers, engineers | Reference | Merge with brand/COLOR_SYSTEM.md and TYPOGRAPHY.md (tokens wrong, crown logo) | n/y |

#### docs/growth (5)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| MONETIZATION.md | Plans and revenue model | Founder, investors | Explanation | Fix (MRR target, Stripe fee math); make it the single pricing source | n/y |
| GROWTH_STRATEGY.md | Growth loops, referral | Founder | Explanation | Fix (referral trigger and redemption are false) | n/y |
| COMPETITIVE_ANALYSIS.md | Competitor matrix | Founder | Explanation | Archive (duplicate of strategy/COMPETITIVE_ANALYSIS.md, false checkmarks) | n/y |
| INTERNATIONALISATION.md | i18n status | Engineers | Reference | Fix (key counts disagree) then Merge with product/LOCALIZATION.md | n/y |
| PARTNERSHIP_STRATEGY.md | Partner plan | Founder | Explanation | Update (Chapa checkout badge, free Pro promise) | n/y |

#### docs/strategy top level (17)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| README.md | Strategy index | All | Reference | Fix (claims jobs/events/courses exist; free invite-only showrooms) | n/n |
| STANDARDS.md | Engineering standards | Engineers | Reference | Fix (response envelope does not match code) | n/y |
| PRODUCT_MANIFESTO.md | Vision and patents | Investors, team | Explanation | Archive or Merge with NORTH_STAR.md (patent and revenue claims) | n/y |
| GO_TO_MARKET.md | Canonical GTM | Founder, investors | Explanation | Fix (free tier, unbuilt features, unreachable MRR) | n/y |
| GO_TO_MARKET_STRATEGY.md | Old GTM | None (superseded) | Explanation | Archive | n/y |
| PLATFORM_VISION.md | Superapp vision | Investors | Explanation | Archive (claims tasks, jobs, events, courses are built) | n/y |
| COMPETITIVE_ANALYSIS.md | Positioning | Investors | Explanation | Fix now (states 4 provisional patents) | n/y |
| AI_ML_STRATEGY.md | AI patents and models | Investors | Explanation | Archive ("Four Patented AI Systems") | n/y |
| DATA_STRATEGY.md | Data domains, BI | Founder | Explanation | Update (wallet domain, MRR, Metabase status) | n/y |
| DEVELOPER_PLATFORM_STRATEGY.md | Dev platform concept | Founder | Explanation | Archive (concept only) | n/y |
| API_DESIGN_GUIDELINES.md | API conventions | Engineers | Reference | Fix (header-based RBAC; tiers; "target" vs "mandatory") | n/y |
| IMPLEMENTATION_ORDER.md | Build order | Founder | Explanation | Archive (deferred features; subscriptions listed as v3.0) | n/y |
| TECHNICAL_ARCHITECTURE.md | Architecture | Engineers | Explanation | Fix (counts, flags table, retired checkout, cost sum) | n/y |
| SECURITY_ARCHITECTURE.md | Security controls | Engineers, DD | Explanation | Fix (claims controls that do not exist) | n/y |
| OPERATIONAL_EXCELLENCE.md | SRE target state | Future team | Explanation | Archive (5-person on-call) | n/y |
| SCALING_STRATEGY.md | Scale gates | Founder | Explanation | Archive or Fix (revenue gates unreachable) | n/y |
| LAUNCH_PREPARATION_GUIDE.md | Legal and launch checklist | Founder | How-to | Fix (entity name, logo, dates, budget) | n/y |

#### docs/strategy v* (75)

The owner is n for all of these.

| File(s) | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| v1.0-foundation/README.md | Foundation scope | Engineers | Explanation | Archive | n/n |
| v1.0 empty-states/audit.md, tasks.md | Empty-state plan | Engineers | How-to | Archive (August 2026, not re-checked) | n/y, n/y |
| v1.0 error-states/audit.md, tasks.md | Error-state plan | Engineers | How-to | Archive (ErrorState.tsx exists) | n/y, n/y |
| v1.0 loading-states/audit.md, tasks.md | Loading plan | Engineers | How-to | Archive (skeleton.tsx exists) | n/n, n/y |
| v1.0 mobile-responsive/audit.md, tasks.md | Responsive plan | Engineers | How-to | Archive | n/n, n/y |
| v1.0 typography-spacing/audit.md, tasks.md | Type plan | Engineers | How-to | Archive (brand/TYPOGRAPHY.md supersedes) | n/n, n/y |
| v1.1-onboarding-auth/README.md | Auth scope | Engineers | Explanation | Archive | n/y |
| v1.1 registration/audit.md, tasks.md | Registration plan | Engineers | How-to | Archive (asks about Zod, which is not used) | n/y, n/y |
| v1.1 unified-workspaces/audit.md, tasks.md | Workspace model | Engineers | Explanation | Keep (move to docs/architecture) | n/n, n/n |
| v1.2-feed-social/README.md, feed-layout/audit.md, tasks.md | Feed plan | Engineers | How-to | Archive | n/y |
| v1.3-marketplace/README.md | Marketplace scope | Engineers | Explanation | Fix now (Redux claim) then Archive | n/y |
| v1.3 cart-checkout, order-management, product-detail, product-listing (8 files) | Commerce plans | Engineers | How-to | Archive (built on the retired checkout) | n/y or n/n |
| v1.4-showrooms/README.md and builder-ux, public-page, section-types (7 files) | Builder plans | Engineers | How-to | Archive (the 20-category taxonomy was replaced; see TRADE_SECRET_REGISTER line 197) | n/y or n/n |
| v1.5-tasks-gigs (5 files) | Task marketplace | None | How-to | Archive (DEFERRED; wallet payout) | n/y |
| v1.6-messaging (3 files) | Chat plan | Engineers | How-to | Archive | n/y |
| v1.7-discover (3 files) | Search plan | Engineers | How-to | Archive | n/y |
| v1.8-jobs-events-courses (5 files) | Jobs, events, courses | None | How-to | Archive (DEFERRED; "wallet or Stripe" tickets) | n/y |
| v1.9-wallet-payments (3 files) | Wallet | None | How-to | Archive (RETIRED 2026-10-16) | n/y |
| v2.0-performance-pwa (5 files) | CWV and PWA | Engineers | How-to | Archive (manifest, sw.js and offline route exist) | n/y or n/n |
| v2.1-accessibility-i18n (3 files) | Amharic plan | Engineers | How-to | Merge with growth/INTERNATIONALISATION.md | n/y |
| v2.2-admin-analytics (3 files) | Admin and analytics | Engineers | How-to | Archive ("Revenue and commission" chart) | n/y or n/n |
| v2.3-ai-intelligence/README.md | AI scope | Engineers | Explanation | Archive (no audits written) | n/y |
| v2.4-developer-platform/README.md | Dev platform status | Engineers | Explanation | Keep (accurate "partly built" banner) | n/y |
| v2.4 api-docs, api-keys, dev-dashboard, embed-widget, integration-marketplace, oauth, webhooks (7 tasks.md) | Dev platform plans | Engineers | How-to | Archive (USD 29 tiers, wallet scope and payouts) | n/y |
| v3.0-scale-growth/README.md | Expansion | Founder | Explanation | Archive | n/y |

#### docs/investor (16)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| README.md | Index, round plan, KPIs | Founder | Reference | Fix (USD 25K MRR with 500 businesses; entity name) | n/y |
| pitch/DECK.md | Seed deck | Investors | Reference | Fix (remove retired tables; "First 500 Free" Pro; counts) | n/y |
| pitch/EXECUTIVE_SUMMARY.md | 1-page brief | Investors | Reference | Fix (ARR table, LTV:CAC 23:1, "global superapp") | n/y |
| pitch/FINANCIAL_PROJECTIONS.md | 3-year model | Investors | Reference | Merge with finance/FINANCIAL_MODEL.md and rebuild | n/y |
| pitch/PITCH_DECK_OUTLINE.md | Slide guide | Founder | How-to | Fix (slide 11 numbers; crown logo line 68) | n/y |
| communications/INVESTOR_FAQ.md | Rehearsed answers | Founder, investors | Reference | Fix now (free tier, USD 29-99, stale counts) | n/y |
| communications/INVESTOR_UPDATE_TEMPLATE.md | Monthly update | Founder | How-to | Keep | n/y |
| EQUITY_AND_CAP_TABLE.md | Cap table | Founder, investors | Explanation | Fix (shows "Today" shares for an unregistered company) | n/y |
| FUNDRAISING_STRATEGY.md | Raise plan | Founder | How-to | Update (example email with invented traction; 10K vs 1K MAU) | n/y |
| VALUATION_MODEL.md | Valuation method | Founder | Explanation | Merge with finance/FINANCIAL_MODEL.md | n/y |
| INVESTOR_TYPES.md | Investor directory | Founder | Reference | Archive (generic; programme terms go stale) | n/y |
| legal/SAFE_AGREEMENT_GUIDE.md | SAFE primer | Founder | Explanation | Archive (generic; good entity caveat at line 225) | n/y |
| legal/CONVERTIBLE_NOTE_GUIDE.md | Note primer | Founder | Explanation | Archive (generic) | n/y |
| legal/TERM_SHEET_GUIDE.md | Term sheet primer | Founder | Explanation | Archive (example names an unregistered PLC) | n/y |
| legal/SHAREHOLDER_AGREEMENT.md | SHA primer | Founder | Explanation | Archive (generic) | n/y |
| legal/DUE_DILIGENCE_CHECKLIST.md | Data room and DD answers | Founder | How-to | Fix (DD answers use USD 29 ARPU and USD 25K MRR) | n/y |

#### docs/finance (3)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| FINANCIAL_MODEL.md | Revenue and cost model | Founder, investors | Explanation | Fix (make it the one model; referral credit, Flutterwave, patents) | n/y |
| FINANCIAL_CONTROLS.md | Spend and revenue controls | Future team | How-to | Fix (failed payment "downgraded to free tier") or Archive | n/y |
| TAX_STRUCTURE.md | Entity and tax plan | Founder, counsel | Explanation | Keep (open-decision banner is good) | n/y |

#### docs/people (9)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| COMPENSATION.md | Pay policy | Future team | Reference | Archive (conflicts, flagged DOC-098) | n/y |
| COMPENSATION_BANDS.md | Pay bands | Future team | Reference | Archive (L6 below L5) | n/y |
| CULTURE.md | Values | Team | Explanation | Merge with CULTURE_DECK.md | n/y |
| CULTURE_DECK.md | Values deck | Team, candidates | Explanation | Fix (claims patents-based "AI pricing", GDPR/CCPA by default) then Merge | n/y |
| EQUITY_PLAN.md | ESOP template | Counsel | Reference | Archive (draft template; good banner) | n/y |
| HIRING_PLAN.md | Headcount plan | Founder | Explanation | Archive ("Current" diversity percentages for a team with no employees) | n/y |
| ORG_CHART.md | Org chart | Founder | Reference | Archive | n/y |
| PEOPLE_STRATEGY.md | People plan | Founder | Explanation | Archive (ISO for Ethiopia contradicts EQUITY_PLAN) | n/y |
| REMOTE_WORK.md | Remote policy | Future team | Reference | Archive (conflicting hours and allowances) | n/y |

#### docs/patent (11)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| README.md | IP index | Founder, counsel | Reference | Fix ("file before public launch" rule is moot) | n/y |
| PATENT_STRATEGY.md | Filing plan | Founder, counsel | Explanation | Fix (Patent 3 "live" vs not built; fee figure) | n/y |
| FILING_PACKAGE.md | Attorney handoff | Counsel | Reference | Merge with filings/FILING_TRACKER.md | n/y |
| filings/FILING_TRACKER.md | Filing status | Founder, counsel | Reference | Keep (accurate; single source) | y/y |
| TRADE_SECRET_REGISTER.md | Trade secrets | Counsel | Reference | Fix (lists secrets that do not exist) | n/y |
| COMPETITIVE_PATENT_ANALYSIS.md | Competitor patents | Founder | Explanation | Update ("Patent Pending" label advice) | n/y |
| prior_art/PRIOR_ART_SEARCH.md | Prior art | Counsel | Reference | Keep (placeholders flagged) | n/y |
| provisional/PATENT_1_AI_PRICING.md | Concept draft | Counsel | Reference | Archive to counsel (not built; Alice risk noted) | n/y |
| provisional/PATENT_2_REVENUE_SHARE.md | Concept draft | Counsel | Reference | Archive to counsel ("File before public launch"; "privileged" label) | n/y |
| provisional/PATENT_3_DISCOVERY.md | Concept draft | Counsel | Reference | Fix then hold (banner copy-pasted; strategy says it is live) | n/y |
| provisional/PATENT_4_SECTION_DATA_BINDING.md | Built invention draft | Counsel | Reference | Keep (fee figure) | n/y |

#### docs/brand (6)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| COLOR_SYSTEM.md | Colour tokens | Engineers, designers | Reference | Keep | y/y |
| TYPOGRAPHY.md | Font and radius tokens | Engineers | Reference | Keep | n/y |
| BRAND_BOOK.md | Brand identity | All | Reference | Merge with BRAND_GUIDELINES.md (tagline "The Global Superapp"; WCAG 2.1) | n/y |
| BRAND_GUIDELINES.md | Brand identity | All | Reference | Merge into BRAND_BOOK.md (patents, RTL, Amharic-first claims) | n/y |
| VOICE_AND_TONE.md | Copy rules | Writers | Reference | Keep (swap USD 29 example) | n/y |
| PR_STRATEGY.md | PR plan | Founder | How-to | Update (boilerplate says "task services") | n/y |

#### folder/ (136 .md, 2 other files)

| File(s) | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| folder/README.md | Production infrastructure blueprint for nodbusiness.com | Future owner, investors | Explanation | Archive out of the main branch, or move to note/ | n/y |
| folder/real/00..20 (21 README.md) | "Authoritative decisions" per layer | Future engineers | Explanation | Archive (no per-file reference-only marker) | n/y (spot check) |
| folder/recommendation/** (107 .md) | 106 REC items (69 P0) | Future engineers | Reference | Archive | n/y (spot check) |
| folder/research-notes (7 .md) | Evidence notes | Writers | Explanation | Archive | n/y (spot check) |

Classification of folder/:

- It is clearly marked reference-only, but only in folder/README.md. The README says: "Reference only... not part of the empire-x project's maintained documentation or decision record, and nothing in empire-x links to it."
- None of the other 135 .md files carry a reference-only marker in their first 15 lines (checked with grep).
- The README also says "If something is in real/, it is the plan". That makes it read as a decision record to any agent that opens a sub-file directly.
- It is not linked from docs/, project-brain/, README.md, AGENTS.md or CONTRIBUTING.md (grep found no link). It entered through commit d120409 (#326).

## Docs-vs-code mismatches

### Part A (pass 1, still valid at the same commit)

| Doc file:line | Code file:line | What differs |
|---|---|---|
| docs/ONBOARDING.md:44,56-77 ("recommended" Docker path, open :3002) | docker-compose.yml:101 (`"3002:3000"`), frontend-next/package.json `dev` = `next dev --port 3002` | The container's Next.js listens on 3002, but the host port maps to container 3000. http://localhost:3002 never answers. |
| docs/backend/DATABASE.md:131-154; docs/infrastructure/MIGRATION_GUIDE.md:48-76 (template `require('./pool')`) | backend/db/ has only `pool.ts` and `poolJsShim.cjs`. Legacy migrations use `require('./poolJsShim.cjs')` (db/migrate7.js:2); new ones use `module.exports = async function (pool)` (db/migrate-all.js:15, migrate92.js) | The documented template fails with "Cannot find module './pool'" when `migrate-all.js` spawns it with plain `node` (migrate-all.js:177). It also uses the legacy style the runner calls inferior. |
| docs/backend/DATABASE.md:16-20 ("node db/migrate7.js"; "no built-in tracker") | backend/db/migrate-all.js:1-3,123,212 (`migration_ledger`, `--status`, `pg_advisory_lock`) | The ledger and status command exist. Running a file directly skips the ledger and lock. The same page says the opposite at line 155. |
| docs/operations/DEPLOYMENT.md:186 and docs/infrastructure/CI_CD_PIPELINE.md:140 (GitHub `DATABASE_URL` = pooler, port 6543) vs GITHUB_SECRETS_SETUP.md:14,74, DEPLOYMENT_VARIABLES.md:21, docs/backend/DATABASE.md:224, MIGRATION_GUIDE.md:44 (direct, port 5432) | .github/workflows/deploy.yml:145 runs `migrate-all.js` with `secrets.DATABASE_URL`; migrate-all.js:212 takes a session-level `pg_advisory_lock` | Five docs give two answers for the secret that runs production migrations. A transaction pooler is not safe for session locks or some DDL. |
| README.md:72 (`ALLOW_E2E_SEED=1 npm run seed:e2e`) | backend/db/seed-e2e.js:15-18 | The seed throws unless `E2E_TEST_PASSWORD` and `E2E_ADMIN_PASSWORD` (16-128 chars) are set. The same values must be exported for Playwright (e2e/auth.spec.ts:14). |
| docs/ONBOARDING.md:218 (`npm run seed`) | backend/db/seed.js:12-13,37-40 | Needs `ALLOW_DEV_SEED=1` and `TEST_ACCOUNT_PASSWORD` of 16+ characters. Neither is mentioned. |
| docs/ONBOARDING.md:14 (Day 1: publish a showroom, take a guest order) | backend/lib/businessSubscriptionPolicy.ts:71-75 (publish needs `paid`); backend/lib/chapaClient.ts:55-69; backend/.env.example:132-136 (`CHAPA_SECRET_KEY=CHASECK_test_...`, empty webhook secret) | Publishing needs a paid plan. With the template `.env`, Chapa is "not configured", so a new dev cannot pay or publish. The fix, `CHAPA_SECRET_KEY=SANDBOX`, is only in docs/backend/PAYMENT_INTEGRATION.md:98. |
| README.md:5 ("Production-ready… full Stripe + Chapa payment integration") | backend/routes/orders.ts:44,336,684 and wallet.ts:172,296 (410 `PLATFORM_COLLECTION_RETIRED`); platform-model-decisions.md | Customer payments through the platform are retired. Stripe and Chapa only bill business plans. The project is a demo on free tiers. |
| DEPLOYMENT_VARIABLES.md:80,82,127 (`STRIPE_MEWACHO_WEBHOOK_SECRET`, `STRIPE_PRICE_PREMIUM_MONTHLY`, `STRIPE_PRICE_PRO_MONTHLY`, `VAPID_EMAIL`) | backend/lib/subscriptionPlans.ts:141-180 (`STRIPE_PRICE_<TIER>_MONTHLY_{USD,ETB}`), backend/routes/push.ts:13 (`VAPID_SUBJECT`) | Wrong names. Setting them configures nothing. Mewacho is removed (ADR-013). |
| DEPLOYMENT_VARIABLES.md:55 ("binds to `process.env.PORT ?? 10000`") | backend/index.ts:71 (`?? '3001'`); backend/Dockerfile `ENV PORT=10000` | The default is 3001. The image sets 10000. |
| GITHUB_SECRETS_SETUP.md:10-20; GITHUB_SECRETS_COPY_PASTE.md; DEPLOYMENT_VARIABLES.md:17-31; docs/operations/DEPLOYMENT.md:185-190 | .github/workflows/scheduled-jobs.yml:36-42 (`JOBS_SECRET`), deploy.yml (`DEMO_DATABASE_URL`) | None of the "must have" secret lists names `JOBS_SECRET`. Without it the scheduled-jobs workflow prints "skipping" and exits 0, so subscription lifecycle and direct-order expiry silently never run. |
| docs/operations/ENVIRONMENT_VARIABLES.md:137 ("Flag `FF_CHAPA_PAYMENTS=true`" for ETB plan billing) | backend/routes/subscriptionsEtb.ts (no flag check); `chapa_payments` is used only in orders.ts:684 and wallet.ts:172 (retired) | The flag does nothing for live billing. |
| docs/operations/ENVIRONMENT_VARIABLES.md:173-179 (flag table) | backend/lib/featureFlags.ts:35-63 | The table lists `FF_PERSONALIZED_FEED`, `FF_VIDEO_POSTS`, `FF_COMMUNITY_GROUPS` and `FF_LIVE_STREAMING`. No route reads them (grep: no `isEnabled` calls). Live flags (`navigation_v2`, `business_type_picker`, `language_picker`, `two_factor_auth`, `page_guided_tours`) are missing. |
| docs/backend/SECURITY.md:80-97 (middleware order) | backend/index.ts:69,84-109,195,232,245,254-283 | `realModeMiddleware` is listed third but runs after `cookieParser` (index.ts:283). Missing: `trustedClientIp` (69), `requireTrustedOrigin` (245, the cookie-route Origin check), `defaultBody`, `cookieParser` and `demoEnvironmentMiddleware`. |
| docs/operations/BACKUPS.md:14,101,166 (manual backups go to `backend/backups/`) | backend/scripts/backup-database.js:38 (`LOCAL_DIR = path.join('/app','backups')`) | On a developer machine the dump goes to `/app/backups`. That folder usually does not exist or is not writable. |
| docs/operations/DEPLOYMENT.md:217 ("Render hot-reloads env vars") | docs/infrastructure/MIGRATION_GUIDE.md:253 ("Render redeploys on save") | The two docs contradict each other. NEEDS VERIFICATION against Render's documentation; my understanding is that saving env vars triggers a redeploy. |
| docs/infrastructure/README.md:136 ("New stack: $1.50/month, no sleep, no restrictions") | render.yaml:41 (`plan: free # … Sleeps after 15 min`); docs/operations/VERCEL_SETUP.md (Vercel Hobby ToS section) | The diagram on the same page says Render sleeps. Hobby restricts commercial use. |
| SECURITY.md:36-43 ("Aligned with SEVERITY_LEVELS.md": Critical immediate, High 7 days…) | docs/operations/SEVERITY_LEVELS.md:28-33,42 (SEV-1 to SEV-4; a vulnerability is "SEV-2 minimum", response under 15 min, 24/7) | Different scale and different clocks. |
| docs/operations/SEVERITY_LEVELS.md:30,41 ("payments double-charging; wallet balances wrong"; "Stripe webhook failing: orders stuck pending") | platform model (no wallet; Stripe only bills plans) | Stale examples. |
| docs/operations/SEVERITY_LEVELS.md:30 (SEV-1 immediate, 24/7) | docs/operations/ON_CALL.md:28-31 ("best effort — no formal rotation") | The promise cannot be kept by one person. |
| docs/infrastructure/SECURITY_HARDENING.md:358-365 (security.txt: `security@nodbusiness.app`, Policy/Acknowledgments URLs) | frontend-next/public/.well-known/security.txt (`mailto:nodbusinesses@gmail.com`, no Policy) | The doc shows a file that differs from the one shipped, on a domain that is not registered (NETWORKING.md:43). |
| docs/legal/COOKIE_POLICY.md:102-103 ("dashboard → Privacy → Cookies", "Clear All Data button") | frontend-next: no such UI (grep "clear all data", "cookie settings": 0 hits) | Describes controls that do not exist. |
| docs/legal/TERMS_OF_SERVICE.md:84 (Pro: "custom domain, white-label option, priority support") | backend/lib/subscriptionPlans.ts:186-193 (marketing text only); no `custom_domain` code in routes or lib | The ToS sells features that are not built. |
| docs/operations/TECHNICAL_DEBT.md:67-74 (TD-026 "Fixed", then "Problem: always returns undefined") | backend/index.ts:254 (`store: buildRateLimitStore(prefix, kind)`), lib/rateLimitStore.ts | Contradictory text inside the entry. A fixed item is still filed under "High Priority". |
| docs/operations/TECHNICAL_DEBT.md:119-125 (TD-008 Prisma migration planned) | docs/architecture/ADR.md:64 (ADR-003 raw SQL, revisited 2026-12-05) | The register plans what the ADR rejects. |
| docs/backend/API_REFERENCE.md / openapi.json (no `POST /api/referral/apply`) | backend/routes/referral.ts:49 (`router.post(['/apply','/use'], …)`) | The generator skips array paths. API.md:954 documents the endpoint by hand. |
| CONTRIBUTING.md:29 ("money paths `orders.ts`, `wallet.ts`, `commission.ts` require an owning-reviewer") | No `.github/CODEOWNERS`; the live money paths are `directOrders.ts`, `subscriptions.ts` and `subscriptionsEtb.ts` | Names retired files. No mechanism enforces the rule. |
| docs/architecture/API_VERSIONING.md:33-36 (next version = `/api/v1`) | backend/middleware/apiVersion.ts (current = `API-Version: 1`) | The "new" version has the same number as the current one. |
| docs/README.md:36,40 (Production 781, brand 5) | `find`: Production 779, brand 6 | Stale counts. |
| README.md:111 ("13 known issues") | docs/operations/TECHNICAL_DEBT.md: 22 `### TD-` entries | Stale count. |
| README.md:119 (State: TanStack Query, React context) | frontend-next/store/index.ts (Zustand); docs/frontend/STATE_MANAGEMENT.md | Omits Zustand. (`@reduxjs/toolkit` is not a dependency.) |

---

### Part B (pass 2)

| # | Doc claim (file:line) | Code reality (file:line) | Verified |
|---|---|---|---|
| 1 | "protected by 4 provisional patents" (strategy/COMPETITIVE_ANALYSIS.md:169); "✅ 4 Patents" (:161) | None filed (patent/filings/FILING_TRACKER.md:39,147,181,205,233; investor/pitch/DECK.md:106) | twice |
| 2 | "The Four Patented AI Systems" (strategy/AI_ML_STRATEGY.md:37) | Patents 1-3 have no code (patent/FILING_PACKAGE.md:115-117); no ML models (AI_ML_STRATEGY.md:237) | twice |
| 3 | "Patent 4 ✅ Built + Tested", "Patents 1-3 ✅ Designed" (strategy/PRODUCT_MANIFESTO.md:100-103) | Nothing filed (FILING_TRACKER.md) | twice |
| 4 | Investor answer: "plans USD 29-99", "Free tier gives enough", "Our free tier beats their paid tier" (investor/communications/INVESTOR_FAQ.md:165-178,225) | No free publishing tier (backend/lib/businessSubscriptionPolicy.ts:52,74); maximum USD 10 (backend/lib/subscriptionPlans.ts:184) | twice |
| 5 | LTV USD 696 from USD 29 ARPU; payback 1.2 months (INVESTOR_FAQ.md:192,205-206; investor/legal/DUE_DILIGENCE_CHECKLIST.md:288-289; PITCH_DECK_OUTLINE.md:323-326) | Prices are USD 1/5/10 (subscriptionPlans.ts:146,163,184) | twice |
| 6 | Year 1: 500 paying businesses = USD 300K ARR (DECK.md:209; EXECUTIVE_SUMMARY.md:120; PITCH_DECK_OUTLINE.md:316-318); USD 25K MRR from 500 businesses (investor/README.md:75-76) | 500 x USD 10 = USD 5K MRR maximum (subscriptionPlans.ts:184) | twice |
| 7 | "252 tests passing, 0 TypeScript errors, 28 migrations" (INVESTOR_FAQ.md:252) | 186 backend test files; 91 migration files (backend/db/migrate*.js) | twice |
| 8 | "57 API route modules; 66 backend and 140 frontend test files" (DECK.md:104,247; EXECUTIVE_SUMMARY.md:83) | 56 files in backend/routes; 186 backend test files | twice |
| 9 | "we integrate with WhatsApp for notifications" (INVESTOR_FAQ.md:116) | Only backend/lib/showroomDoctor.ts mentions WhatsApp; no notification integration | once |
| 10 | "launch boost" featuring for 7 days (INVESTOR_FAQ.md:298) | No featured or boost field in backend (grep) | once |
| 11 | Pro plan "Custom domain support", "White-label option" (shown to customers) | Strings exist only in backend/lib/subscriptionPlans.ts:192-193, rendered by frontend-next/views/BusinessSubscription.tsx:432; no implementation | twice |
| 12 | Webhooks and API keys listed only under Pro (subscriptionPlans.ts:185-195) | FEATURE_MIN_TIER grants them at premium (subscriptionPlans.ts:33-42) | twice |
| 13 | Referral points "can be used for discounts and featured listing boosts" (product/SELLER_HANDBOOK.md:206; growth/GROWTH_STRATEGY.md:184) | No redeem route (grep "redeem" in backend/routes and lib is empty; backend/routes/referral.ts) | twice |
| 14 | Points awarded when referee "completes onboarding" (GROWTH_STRATEGY.md:182) | Awarded on POST /apply or /use (backend/routes/referral.ts) | twice |
| 15 | "Both get 20 points (USD 0.20 value)" (strategy/GO_TO_MARKET.md:399) | 50 and 20 points, no cash value (referral.ts REFERRER_POINTS, REFEREE_POINTS) | twice |
| 16 | `two_factor_auth` off (product/FEATURE_FLAGS.md:90) | enabled: true (backend/lib/featureFlags.ts:53) | twice |
| 17 | Flags "take effect immediately" (FEATURE_FLAGS.md:38) | 60-second in-process cache (featureFlags.ts) | once |
| 18 | "frontend uses Redux Toolkit" (strategy/v1.3-marketplace/README.md:9) | zustand ^5.1.0, no redux (frontend-next/package.json:96); store/cartSlice.ts imports zustand | twice |
| 19 | Jobs, events, courses exist in code (strategy/README.md:52); "Tasks and gigs ✅ Built", "Jobs, events, courses ✅ Built" (strategy/PLATFORM_VISION.md:65-66,81-84) | No such route in backend/routes (56 files listed); no such page in frontend-next/app | twice |
| 20 | super_admin, team_member, developer roles (strategy/SECURITY_ARCHITECTURE.md:141); PII AES-256-GCM field encryption (:256); gdpr_restrict flag (:277) | Roles absent; AES-GCM only in services/credentialEncryption.ts and lib/mfa.ts; no gdpr_restrict flag | twice |
| 21 | Failed subscription "downgraded to free tier" after 7 days (finance/FINANCIAL_CONTROLS.md:165) | 24-hour grace, then hidden (businessSubscriptionPolicy.ts:62,98); no free tier | twice |
| 22 | "Stripe handles all subscription billing automatically" (FINANCIAL_CONTROLS.md:163) | ETB billing runs through Chapa (backend/routes/subscriptionsEtb.ts) | once |
| 23 | Buyers "see the equivalent in their currency" (SELLER_HANDBOOK.md:99); "Exchange rates fetched daily and cached in Redis" (product/LOCALIZATION.md:57) | No exchange-rate fetch in code; products.currency defaults to ETB; docs/architecture/CURRENCY_AND_COMMISSION.md:34 says it is roadmap | twice |
| 24 | Chapa "Planned (Phase 2)" (product/PRD.md:144) | Chapa plan billing is live (subscriptionsEtb.ts) | once |
| 25 | "48 route files", "18 flags", "20 flags", "66 test files", feature_flags table (strategy/TECHNICAL_ARCHITECTURE.md:113,128,196,144,302) | 56 route files, 25 flags, 186 backend tests, no table | twice |
| 26 | Response envelope {data, meta} (strategy/STANDARDS.md:58) | Routes return flat JSON and {error} | once |
| 27 | Phase 1 "free beta business showrooms"; "Free forever for early users" (GO_TO_MARKET.md:74-89,329) | No free publishing (businessSubscriptionPolicy.ts:52,74); the file's own banner (lines 3-9) says there is no free tier | twice |
| 28 | "First 500 Free" Pro plan (DECK.md:130) | Same as 27 | twice |
| 29 | Developer tiers "Free" and "Pro USD 29/mo" (strategy/v2.4-developer-platform/dev-dashboard/tasks.md:105-106) | API keys and webhooks are plan-gated at premium (subscriptionPlans.ts:33-42) | once |
| 30 | `© 2026 Nodbusiness Technologies` in LICENSE and footer (strategy/LAUNCH_PREPARATION_GUIDE.md:428-461) | LICENSE:1 "Nodbusiness"; legalIdentity.ts LEGAL_NAME "Nodbusiness" | twice |
| 31 | Entity "Nodbusiness Technologies PLC" (patent/FILING_PACKAGE.md:154; investor/legal/TERM_SHEET_GUIDE.md:365) | Not registered (FILING_TRACKER.md CORP-001; legalIdentity.ts "Business registration pending") | twice |
| 32 | Phase 1 "Telebirr, M-Pesa" known payment methods (INVESTOR_FAQ.md:75); "Flutterwave settlements" (finance/FINANCIAL_MODEL.md:267) | No M-Pesa or Flutterwave code (grep) | once |
| 33 | Referral "USD 15 credit each side" (FINANCIAL_MODEL.md:97) | Points only, no credit (referral.ts) | once |
| 34 | Brand: "Amharic + English + RTL" (brand/BRAND_GUIDELINES.md:36) | Locales am, en, fr, sw only (frontend-next/locales); no RTL | once |
| 35 | Patent 3 covers "live features" (patent/PATENT_STRATEGY.md:133) | "Nothing in backend/ implements this method" (patent/provisional/PATENT_3_DISCOVERY.md:12; FILING_PACKAGE.md:117) | twice |
| 36 | TS-4 dataset of template conversion and price elasticity (patent/TRADE_SECRET_REGISTER.md:154-170) | There is no template marketplace and no pricing data (TRADE_SECRET_REGISTER.md:42-47,88-90) | once |
| 37 | Plan header "Three tiers" (subscriptionPlans.ts:4) | Four tiers listed in the same file (lines 6-8 plus freemium) | twice |
| 38 | Customer support "Message the Nodbusiness Support account"; "Free monthly workshops register in-app"; Seller Community group (SELLER_HANDBOOK.md:255,258,259) | No support account or workshops in code; `community_groups` flag is false (featureFlags.ts) | once |

## Live onboarding walkthrough (pass 2)

Run on a fresh copy of the repository (not the working tree), following `README.md` and `docs/ONBOARDING.md` literally on the no-Docker path. Times are wall-clock from the run logs.

| Step | Source | Result |
|---|---|---|
| Start Postgres | ONBOARDING:79-84 assumes it is running | **Extra step needed**: the local cluster was down and had to be started; the guide has no start command (register: "no-Docker path assumes Postgres is running"). |
| Create user and database; copy `backend/.env.example` and set `DATABASE_URL`, `JWT_SECRET` | ONBOARDING:81-92 | OK. |
| `npm install` (backend) | ONBOARDING:93 | OK, 12 s. |
| `npm run migrate` | ONBOARDING:94 | OK: 91 migrations applied in 3 s. |
| `npm run dev` (backend), `/health` | ONBOARDING:95 | OK; the startup log prints the health URL and notes OTPs go to the console. |
| `npm install` + `npm run dev` (frontend) | ONBOARDING:98-102 | OK, install 59 s; `/register` and `/onboarding` render ("Create account \| Nodbusiness"). |
| Register, read OTP in the backend terminal, verify | ONBOARDING:105-107 | OK: `DEV OTP for …` printed; `/api/auth/verify-otp` succeeded. |
| Plan checkout call | Day-1 task | `/api/subscriptions/checkout` answered 200 with the template key; a real paid publish still needs `CHAPA_SECRET_KEY=SANDBOX`, which `.env.example:135` now hints at but ONBOARDING does not mention (Medium). |
| `npm run seed` | ONBOARDING:218 | **Stuck twice**: refused without `ALLOW_DEV_SEED=1`, then without a 16+ character `TEST_ACCOUNT_PASSWORD`; succeeded on the third try. |
| `ALLOW_E2E_SEED=1 npm run seed:e2e` | README:72 | **Stuck twice**: needs `E2E_TEST_PASSWORD` and `E2E_ADMIN_PASSWORD`; succeeded on the third try (F-056). |
| `npm test` (backend) | ONBOARDING:222 | **Broken**: crashes with `Cannot find module '../db/pool'` even with the backend running (F-034). |
| `npm run test:unit` (backend) | ENGINEERING_STANDARDS | OK: 125 suites, 1,005 tests, 1 min 39 s. |
| `npm run test:db` | CONTRIBUTING | First run 56 suites failed ("needs DATABASE_URL"); with `DATABASE_URL` exported: 56 suites, 444 tests pass in 38 s. Not documented. |
| `npx tsc --noEmit` (backend) | ENGINEERING_STANDARDS | OK, 7 s. |
| `npm test` (frontend) | ONBOARDING:229 | OK: 141 files, 948 tests, 1 min 15 s. |
| Docker path | ONBOARDING:56-77 | Not run (no Docker daemon in the audit environment). Statically still broken: host port 3002 maps to container 3000 while Next.js listens on 3002 (F-051). |

**Where a new developer gets stuck, in order:** (1) Postgres not running, no command given; (2) the seed commands refuse twice each; (3) `npm test` crashes; (4) `npm run test:db` needs an exported `DATABASE_URL`; (5) on the Docker path, the frontend never loads; (6) the first new migration copied from the template fails.

**Time to a running app on the no-Docker path:** about 15 minutes including installs, plus about 10 minutes lost on the undocumented steps.

