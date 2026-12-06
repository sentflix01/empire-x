# 03 — Documentation audit

Audit date 2026-12-06, commit `cdcab33`. Read-only. Findings are listed with their IDs in `06-FINDINGS-REGISTER.md`; this file holds the scorecard, the full inventory, the docs-vs-code mismatch list and the onboarding walkthrough.

## Coverage

| Set | Files | How it was reviewed |
|---|---|---|
| Hand-written docs in `docs/` plus root guides (README, CONTRIBUTING, SECURITY, AGENTS, GITHUB_SECRETS_*, DEPLOYMENT_VARIABLES, DOCS_AUDIT_REPORT) and `project-brain/` | 272 | Every file opened and classified (Diátaxis type, audience, status, owner/date). 170 read in full or in large parts and checked line by line against code; the rest read by section with scripted checks. |
| All Markdown in the repo | 468 | Scripted: links and anchors, images, heading structure, code-fence languages, dates, owners, repo paths, env var names, `METHOD /api/...` strings. |
| Generated docs: `docs/Production/` (779), `docs/log-report/` (862), `docs/backend/openapi.json` | 1,642 | Scripted only: generator present, counts, OpenAPI operation/schema coverage. |
| `folder/` (future infrastructure blueprint, reference only) | 136 `.md` | Classified only (README read in full, first 15 lines of every page). |

Result of the scripted checks: **0 broken links, 0 broken anchors, 0 missing images**. 195 of 259 `docs/` files name no owner; 27 have no date; about 85 were bulk-stamped 2026-12-05 in one pass, so a date no longer proves a review.

## Scorecard (13 criteria, 1–10)

| # | Criterion | Score | Why (evidence → register IDs) |
|---|---|---|---|
| 1 | Accuracy (docs match code) | 5 | Core setup and architecture pages are mostly right after PR #329, but an investor doc claims 4 patents that are not filed (F-002), README still says "Production-ready… full Stripe + Chapa" (F-020), and several pages give commands that fail (F-013, F-014, F-019). |
| 2 | Completeness | 6 | Almost every area has a page; missing PRDs for direct orders and plan billing (F-032), missing secrets (F-017), no request/response schemas in OpenAPI (F-039). |
| 3 | Information architecture / findability | 4 | Three competing entry points, three decision logs, two content policies, 75 versioned strategy files mixed with live pages, no Diátaxis split. |
| 4 | Onboarding (time to first success) | 4 | Local non-Docker path works. The "recommended" Docker path, Day-1 task, both seed commands and the first migration template all stall (see walkthrough). |
| 5 | Architecture docs | 7 | C4, ERD (all 97 tables), sequence diagrams and ADRs exist and match. The "no funds held" model change has no ADR. |
| 6 | API docs | 6 | Generated reference covers 392 operations; narrative guide accurate where it speaks; no body schemas (F-039); array-path routes skipped. |
| 7 | Data docs | 6 | ERD and migration list complete; migration-writing guide broken and contradicts the runner (F-014, F-015). |
| 8 | Security & privacy docs | 6 | Honest built-vs-planned banners and an accurate threat model; wrong middleware order, two severity scales, cookie controls that do not exist, a `gdpr_restrict` flag that does not exist (F-025). |
| 9 | Trust & safety docs | 4 | Ten long pages; four disagree on enforcement and appeals; no appeal route exists in code (F-023). |
| 10 | Product docs (vision, PR/FAQ, PRDs, metrics) | 4 | No PR/FAQ, unevidenced personas, revenue targets impossible at real prices (F-028), "free tier" that does not exist (F-029). |
| 11 | Operations docs (deploy, runbooks, incidents) | 6 | RUNBOOKS, MONITORING and CURRENT_STATE match the live stack; DATABASE_URL guidance conflicts (F-016); on-call promises one person cannot keep. |
| 12 | Writing quality | 7 | Mostly plain and specific with useful banners; long policy pages padded; banners sometimes contradict the body beneath them. |
| 13 | Maintainability (ownership, freshness, duplication) | 3 | Freshness CI and generated API reference help, but owners are missing on 75% of docs, the freshness check skips root and `project-brain/`, and the same numbers are copied across 10+ files. |

**Documentation score: 52 / 100** (mean of the 13 criteria = 5.2).

## Inventory

Status: Keep / Fix / Update / Delete / Merge (Merge and Archive mean: fold into the named file, then move to `docs/archive/`). Diátaxis: T tutorial, H how-to, R reference, E explanation, M mixed.

### Part A — root guides, project-brain, architecture, backend, frontend, operations, infrastructure, decisions, best-practice, compliance, legal, support, trust-safety (116 files)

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

### Part B — product, growth, strategy, investor, finance, people, patent, brand (156 files)

- **Keep**: accurate enough to keep as it is.
- **Fix**: has a wrong or dangerous claim.
- **Update**: stale or incomplete.
- **Merge with X**: fold into X, then archive.
- **Archive**: move to docs/archive/, which removes it from the maintained set (a soft Delete).

Owner/date column: "o/d" means an owner, then a date, appears in the first 20 lines (y or n). Obvious false positives (for example `owner_id` in SQL, or "business owner" in prose) are set to n.

Severity note: small numeric drift in files already marked historical is rated Medium or Low, so that the High rows stay actionable.

---

#### docs/product (14)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| product/ACCESSIBILITY.md | WCAG targets and how to meet them | Engineers | Reference / how-to | Keep (add owner) | n/y |
| product/AI_ASSISTANT.md | How the AI guide works (aiGuidePrompt/aiGuideFocus) | Engineers | Reference | Keep | n/y |
| product/A_B_TESTING.md | Experiment framework that is not built | Founder/eng | Explanation | Archive | n/y |
| product/DESIGN_SYSTEM.md | Tokens, components, logo | Designers/eng | Reference | Fix, or Merge with brand/COLOR_SYSTEM.md + brand/TYPOGRAPHY.md | n/y |
| product/FEATURE_FLAGS.md | Flag catalogue | Engineers | Reference | Fix | n/y |
| product/LOCALIZATION.md | Locales, currency display | Engineers/translators | Reference | Update; Merge with growth/INTERNATIONALISATION.md | n/y |
| product/NORTH_STAR.md | Vision, problem, personas, metrics | Founder/investors | Explanation | Update (canonical vision) | n/y |
| product/PAGE_GUIDED_TOURS.md | Guided tour spec | Engineers | Reference | Keep (add date) | y/n |
| product/POST_LAUNCH_FEATURES.md | Deferred features and re-entry criteria | Founder/eng | Reference | Keep (add date) | y/n |
| product/PRD.md | PRD-001..00x | Founder/eng | Reference | Update + ADD core-flow PRDs | y/y |
| product/PROFILE_OWNER_PARTNERSHIPS.md | Partnership attribution spec | Engineers | Reference | Update | y/n |
| product/ROADMAP.md | Phase roadmap | Founder/investors | Explanation | Update | y/y |
| product/SELLER_HANDBOOK.md | Seller guide | Sellers (public-facing) | How-to | Fix | n/y |
| product/USER_RESEARCH.md | Personas, research plan | Founder | Explanation | Update | n/y |

#### docs/growth (5)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| growth/COMPETITIVE_ANALYSIS.md | Competitor table | Founder/investors | Explanation | Merge with strategy/COMPETITIVE_ANALYSIS.md | y/y |
| growth/GROWTH_STRATEGY.md | Acquisition and referral plan | Founder | Explanation | Update | n/y |
| growth/INTERNATIONALISATION.md | Translation status and steps | Translators/eng | How-to | Merge with product/LOCALIZATION.md | n/y |
| growth/MONETIZATION.md | Plan pricing and revenue logic | Founder/investors | Explanation | Update (margin maths) | n/y |
| growth/PARTNERSHIP_STRATEGY.md | Telco, NGO and partner ideas | Founder | Explanation | Archive | n/y |

#### docs/strategy, top level (17)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| strategy/AI_ML_STRATEGY.md | AI systems and ML team plan | Investors | Explanation | Archive | n/y |
| strategy/API_DESIGN_GUIDELINES.md | Target API conventions | Engineers | Reference | Update (keep as target) | y/y |
| strategy/COMPETITIVE_ANALYSIS.md | Competitor matrix and positioning | Investors | Explanation | Fix (canonical) | n/y |
| strategy/DATA_STRATEGY.md | Data domains, privacy, metrics | Eng/investors | Explanation | Archive (move §5 Privacy first) | n/y |
| strategy/DEVELOPER_PLATFORM_STRATEGY.md | Developer ecosystem concept | Investors | Explanation | Archive | n/y |
| strategy/GO_TO_MARKET.md | Canonical GTM phases | Founder | Explanation | Fix | n/y |
| strategy/GO_TO_MARKET_STRATEGY.md | Older GTM (superseded) | None | Explanation | Delete/Archive | y/y |
| strategy/IMPLEMENTATION_ORDER.md | Build order v1.0..v3.0 | Founder/eng | Reference | Update | n/y |
| strategy/LAUNCH_PREPARATION_GUIDE.md | Founder launch checklist | Founder | How-to | Fix | n/y |
| strategy/OPERATIONAL_EXCELLENCE.md | On-call, SLOs for a team | Eng team | Explanation | Archive | n/y |
| strategy/PLATFORM_VISION.md | Layered platform vision | Investors | Explanation | Fix, then Merge with product/NORTH_STAR.md | n/y |
| strategy/PRODUCT_MANIFESTO.md | Vision, moats, metrics | Investors | Explanation | Merge with product/NORTH_STAR.md | n/y |
| strategy/README.md | Index of strategy/ and v*/ | All | Reference | Update | n/y |
| strategy/SCALING_STRATEGY.md | Phase gates for scale | Eng/investors | Explanation | Archive | n/y |
| strategy/SECURITY_ARCHITECTURE.md | Security controls | Eng/reviewers | Reference | Fix | n/y |
| strategy/STANDARDS.md | Code/UI standards | Engineers | Reference | Keep | n/y |
| strategy/TECHNICAL_ARCHITECTURE.md | Stack overview | Engineers | Reference | Fix, or Archive in favour of docs/architecture/ | n/y |

#### docs/strategy/v*/ (75)

These were written in August 2026 as generic UX audit/task checklists. Most say "Not Started (recorded August 2026; not re-checked)".

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| v1.0-foundation/README.md | UX foundation scope | Eng | Reference | Archive | n/n |
| v1.0-foundation/empty-states/audit.md | Empty-state audit | Eng | Reference | Archive | n/y |
| v1.0-foundation/empty-states/tasks.md | Empty-state tasks | Eng | How-to | Archive | n/y |
| v1.0-foundation/error-states/audit.md | Error-state audit | Eng | Reference | Archive | n/y |
| v1.0-foundation/error-states/tasks.md | Error-state tasks (cites Zod, which is not used) | Eng | How-to | Archive | n/y |
| v1.0-foundation/loading-states/audit.md | Loading audit | Eng | Reference | Archive | n/n |
| v1.0-foundation/loading-states/tasks.md | Loading tasks | Eng | How-to | Archive | n/y |
| v1.0-foundation/mobile-responsive/audit.md | Responsive audit | Eng | Reference | Archive | n/n |
| v1.0-foundation/mobile-responsive/tasks.md | Responsive tasks | Eng | How-to | Archive | n/y |
| v1.0-foundation/typography-spacing/audit.md | Typography audit (gold/primary colours) | Eng | Reference | Archive | n/n |
| v1.0-foundation/typography-spacing/tasks.md | Typography tasks | Eng | How-to | Archive | n/y |
| v1.1-onboarding-auth/README.md | Onboarding scope | Eng | Reference | Update | n/y |
| v1.1-onboarding-auth/registration/audit.md | Registration audit | Eng | Reference | Archive | n/y |
| v1.1-onboarding-auth/registration/tasks.md | Registration tasks | Eng | How-to | Archive | n/y |
| v1.1-onboarding-auth/unified-workspaces/audit.md | Unified identity audit (current) | Eng | Reference | Keep; move to engineering docs | n/n |
| v1.1-onboarding-auth/unified-workspaces/tasks.md | Unified identity tasks with [x] progress | Eng | How-to | Keep; move to engineering docs | y/n |
| v1.2-feed-social/README.md | Feed scope | Eng | Reference | Archive | n/y |
| v1.2-feed-social/feed-layout/audit.md | Feed layout audit | Eng | Reference | Archive | n/y |
| v1.2-feed-social/feed-layout/tasks.md | Feed layout tasks | Eng | How-to | Archive | n/y |
| v1.3-marketplace/README.md | Marketplace scope (Redux claim) | Eng | Reference | Fix then Archive | n/y |
| v1.3-marketplace/cart-checkout/audit.md | Cart/checkout audit (retired checkout) | Eng | Reference | Archive | n/y |
| v1.3-marketplace/cart-checkout/tasks.md | Rebuilds the retired checkout | Eng | How-to | Archive | n/y |
| v1.3-marketplace/order-management/audit.md | Orders audit | Eng | Reference | Archive | n/y |
| v1.3-marketplace/order-management/tasks.md | Orders tasks | Eng | How-to | Archive | n/y |
| v1.3-marketplace/product-detail/audit.md | Product detail audit | Eng | Reference | Archive | n/n |
| v1.3-marketplace/product-detail/tasks.md | Product detail tasks | Eng | How-to | Archive | n/y |
| v1.3-marketplace/product-listing/audit.md | Listing audit | Eng | Reference | Archive | n/n |
| v1.3-marketplace/product-listing/tasks.md | Listing tasks | Eng | How-to | Archive | n/y |
| v1.4-showrooms/README.md | Showroom scope | Eng | Reference | Archive | y/y |
| v1.4-showrooms/builder-ux/audit.md | Builder audit | Eng | Reference | Archive | y/y |
| v1.4-showrooms/builder-ux/tasks.md | Builder tasks | Eng | How-to | Archive | n/y |
| v1.4-showrooms/public-page/audit.md | Public page audit | Eng | Reference | Archive | n/y |
| v1.4-showrooms/public-page/tasks.md | Public page tasks ("Starter $29/mo") | Eng | How-to | Archive | n/y |
| v1.4-showrooms/section-types/audit.md | Section types audit | Eng | Reference | Archive | n/n |
| v1.4-showrooms/section-types/tasks.md | Creates removed showroomTaxonomy.ts | Eng | How-to | Archive | n/y |
| v1.5-tasks-gigs/README.md | Tasks/gigs (deferred) | Eng | Reference | Archive | n/y |
| v1.5-tasks-gigs/bidding/audit.md | Bidding (deferred) | Eng | Reference | Archive | n/y |
| v1.5-tasks-gigs/bidding/tasks.md | Bidding, wallet release (deferred) | Eng | How-to | Archive | n/y |
| v1.5-tasks-gigs/task-creation/audit.md | Task creation (deferred) | Eng | Reference | Archive | n/y |
| v1.5-tasks-gigs/task-creation/tasks.md | Task creation (deferred) | Eng | How-to | Archive | n/y |
| v1.6-messaging/README.md | Messaging scope | Eng | Reference | Archive | n/y |
| v1.6-messaging/chat-room/audit.md | Chat audit | Eng | Reference | Archive | n/y |
| v1.6-messaging/chat-room/tasks.md | Chat tasks | Eng | How-to | Archive | n/y |
| v1.7-discover/README.md | Discover scope (tasks/jobs/events) | Eng | Reference | Archive | n/y |
| v1.7-discover/global-search/audit.md | Search audit | Eng | Reference | Archive | n/y |
| v1.7-discover/global-search/tasks.md | Search tasks (indexes on tasks/jobs/events) | Eng | How-to | Archive | n/y |
| v1.8-jobs-events-courses/README.md | Jobs/events/courses (deferred) | Eng | Reference | Archive | n/y |
| v1.8-jobs-events-courses/courses/audit.md | Courses (deferred) | Eng | Reference | Archive | n/y |
| v1.8-jobs-events-courses/courses/tasks.md | Courses (deferred) | Eng | How-to | Archive | n/y |
| v1.8-jobs-events-courses/job-board/audit.md | Jobs (deferred) | Eng | Reference | Archive | n/y |
| v1.8-jobs-events-courses/job-board/tasks.md | Jobs (deferred) | Eng | How-to | Archive | n/y |
| v1.9-wallet-payments/README.md | Wallet (retired) | Eng | Reference | Archive | n/y |
| v1.9-wallet-payments/wallet-dashboard/audit.md | Wallet (retired) | Eng | Reference | Archive | n/y |
| v1.9-wallet-payments/wallet-dashboard/tasks.md | Wallet (retired) | Eng | How-to | Archive | n/y |
| v2.0-performance-pwa/README.md | Perf/PWA scope | Eng | Reference | Archive | n/y |
| v2.0-performance-pwa/core-web-vitals/audit.md | CWV checklist | Eng | Reference | Archive | n/n |
| v2.0-performance-pwa/core-web-vitals/tasks.md | CWV tasks | Eng | How-to | Archive | n/y |
| v2.0-performance-pwa/pwa-manifest/audit.md | PWA checklist (manifest already exists) | Eng | Reference | Archive | n/n |
| v2.0-performance-pwa/pwa-manifest/tasks.md | PWA tasks (corrected banner, body outdated) | Eng | How-to | Archive | n/y |
| v2.1-accessibility-i18n/README.md | A11y/i18n scope | Eng | Reference | Archive (product/ACCESSIBILITY.md covers it) | n/y |
| v2.1-accessibility-i18n/amharic/audit.md | Amharic status (corrected 2026-12-05) | Translators | Reference | Merge with product/LOCALIZATION.md | n/y |
| v2.1-accessibility-i18n/amharic/tasks.md | Amharic tasks (namespace layout wrong) | Translators | How-to | Archive | n/y |
| v2.2-admin-analytics/README.md | Admin/analytics scope | Eng | Reference | Archive | n/y |
| v2.2-admin-analytics/seller-analytics/audit.md | Seller analytics audit | Eng | Reference | Archive | n/n |
| v2.2-admin-analytics/seller-analytics/tasks.md | Seller analytics tasks | Eng | How-to | Archive | n/y |
| v2.3-ai-intelligence/README.md | AI scope | Eng | Reference | Archive | n/y |
| v2.4-developer-platform/README.md | Dev platform (partly built banner) | Eng | Reference | Update, or Archive | n/y |
| v2.4-developer-platform/api-docs/tasks.md | OpenAPI/docs site tasks | Eng | How-to | Archive | n/y |
| v2.4-developer-platform/api-keys/tasks.md | API keys (already built differently) | Eng | How-to | Archive | n/y |
| v2.4-developer-platform/dev-dashboard/tasks.md | Developer dashboard ($29 Pro) | Eng | How-to | Archive | n/y |
| v2.4-developer-platform/embed-widget/tasks.md | Showroom embed widget | Eng | How-to | Archive (or keep as backlog) | n/y |
| v2.4-developer-platform/integration-marketplace/tasks.md | Integration marketplace, wallet payouts | Eng | How-to | Archive | n/y |
| v2.4-developer-platform/oauth/tasks.md | OAuth server (wallet scope) | Eng | How-to | Archive | n/y |
| v2.4-developer-platform/webhooks/tasks.md | Webhooks (already built differently) | Eng | How-to | Archive | n/y |
| v3.0-scale-growth/README.md | Scale/expansion wish list | Founder | Explanation | Archive | n/y |

#### docs/investor (16)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| investor/README.md | Index and fundraising phases | Founder | Reference | Fix ($25K MRR line) | n/y |
| investor/EQUITY_AND_CAP_TABLE.md | Cap table "today" | Founder/investors | Reference | Fix, or Archive until incorporation | y/y |
| investor/FUNDRAISING_STRATEGY.md | Raise plan | Founder | Explanation | Update (seed size/timing conflict) | n/y |
| investor/INVESTOR_TYPES.md | Investor landscape | Founder | Explanation | Archive | n/y |
| investor/VALUATION_MODEL.md | Valuation methods | Founder | Explanation | Archive | y/y |
| investor/communications/INVESTOR_FAQ.md | Q&A prep | Founder | Reference | Fix | y/y |
| investor/communications/INVESTOR_UPDATE_TEMPLATE.md | Monthly update template | Founder | How-to | Fix ($3,500 MRR from 100 payers) | y/y |
| investor/legal/CONVERTIBLE_NOTE_GUIDE.md | Generic explainer | Founder | Explanation | Archive | n/y |
| investor/legal/DUE_DILIGENCE_CHECKLIST.md | DD checklist | Founder | Reference | Update | y/y |
| investor/legal/SAFE_AGREEMENT_GUIDE.md | Generic explainer | Founder | Explanation | Archive | n/y |
| investor/legal/SHAREHOLDER_AGREEMENT.md | Generic explainer | Founder | Explanation | Archive | y/y |
| investor/legal/TERM_SHEET_GUIDE.md | Generic explainer | Founder | Explanation | Archive | n/y |
| investor/pitch/DECK.md | Pitch deck copy | Investors | Reference | Fix | y/y |
| investor/pitch/EXECUTIVE_SUMMARY.md | One-pager | Investors | Reference | Fix | y/y |
| investor/pitch/FINANCIAL_PROJECTIONS.md | Projections | Investors | Reference | Merge with finance/FINANCIAL_MODEL.md | y/y |
| investor/pitch/PITCH_DECK_OUTLINE.md | Deck outline | Founder | How-to | Merge with investor/pitch/DECK.md | y/y |

#### docs/finance (3)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| finance/FINANCIAL_CONTROLS.md | Controls for a 20+ team | CFO | Reference | Archive | y/y |
| finance/FINANCIAL_MODEL.md | Unit economics, headcount | Founder/investors | Reference | Archive, or rebuild from plan prices | y/y |
| finance/TAX_STRUCTURE.md | Entity/tax plan (no Ethiopia section) | Founder/counsel | Explanation | Archive (update first if kept) | y/y |

#### docs/people (9)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| people/COMPENSATION.md | Pay philosophy | HR | Explanation | Archive | y/y |
| people/COMPENSATION_BANDS.md | Pay bands (L6 below L5) | HR | Reference | Archive | y/y |
| people/CULTURE.md | Values | Team | Explanation | Keep one page, or Archive | n/y |
| people/CULTURE_DECK.md | Culture deck | Candidates | Explanation | Merge with people/CULTURE.md | y/y |
| people/EQUITY_PLAN.md | ESOP design | Founder/counsel | Explanation | Archive | n/y |
| people/HIRING_PLAN.md | 21-role hiring plan | HR | Reference | Archive | n/y |
| people/ORG_CHART.md | Org chart with 2024 start dates | Team | Reference | Archive | n/y |
| people/PEOPLE_STRATEGY.md | HR strategy | HR | Explanation | Archive | n/y |
| people/REMOTE_WORK.md | Remote policy | Team | Reference | Archive | y/y |

#### docs/patent (11)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| patent/README.md | Index and key rules | Founder/counsel | Reference | Fix | n/y |
| patent/COMPETITIVE_PATENT_ANALYSIS.md | Competitor patents (unverified numbers) | Counsel | Explanation | Archive | n/y |
| patent/FILING_PACKAGE.md | Filing bundle plan | Counsel | How-to | Update | n/y |
| patent/PATENT_STRATEGY.md | Patent strategy and timeline | Founder | Explanation | Fix | y/y |
| patent/TRADE_SECRET_REGISTER.md | Trade-secret register | Founder | Reference | Update | n/y |
| patent/filings/FILING_TRACKER.md | Filing status tracker | Founder | Reference | Fix (assignee) | y/y |
| patent/prior_art/PRIOR_ART_SEARCH.md | Prior art (P1/P2 placeholders) | Counsel | Reference | Update | n/y |
| patent/provisional/PATENT_1_AI_PRICING.md | Concept draft, unbuilt | Counsel | Reference | Keep (concept) | n/y |
| patent/provisional/PATENT_2_REVENUE_SHARE.md | Concept draft, conflicts with 0% model | Counsel | Reference | Update | n/y |
| patent/provisional/PATENT_3_DISCOVERY.md | Concept draft, unbuilt | Counsel | Reference | Update | n/y |
| patent/provisional/PATENT_4_SECTION_DATA_BINDING.md | Draft on built feature; code map accurate | Counsel | Reference | Keep (fix privilege label) | n/y |

#### docs/brand (6)

| File | Purpose | Audience | Diátaxis | Status | o/d |
|---|---|---|---|---|---|
| brand/BRAND_BOOK.md | Brand identity, naming rules | All | Reference | Update (canonical) | n/y |
| brand/BRAND_GUIDELINES.md | Duplicate brand rules | All | Reference | Merge with brand/BRAND_BOOK.md | n/y |
| brand/COLOR_SYSTEM.md | Colour tokens (source of truth) | Designers/eng | Reference | Keep | y/y |
| brand/PR_STRATEGY.md | PR plan | Founder | Explanation | Archive | n/y |
| brand/TYPOGRAPHY.md | Type scale (source of truth) | Designers/eng | Reference | Keep | n/y |
| brand/VOICE_AND_TONE.md | Writing rules | All writers | Reference | Keep (fix $29 example) | n/y |

#### folder/ (repository root, not docs/): classification only

| Item | Classification | Clearly reference-only? |
|---|---|---|
| folder/ (138 files, 136 `.md`) | Standalone future-state infrastructure blueprint for "nodbusiness.com" at 1M-user scale: AWS Aurora, Cloudflare, and other choices. In Diátaxis terms it is Explanation plus Reference; it is not current-state documentation. | **Partly.** folder/README.md:5 says plainly: "**Reference only.** … not part of the empire-x project's maintained documentation or decision record, and nothing in empire-x links to it". The second half was checked: no link to folder/ from docs/, project-brain/, README.md, AGENTS.md or CONTRIBUTING.md. However, only 1 of 136 `.md` files carries a reference-only line. A sub-page opened on its own (for example folder/real/06-database/README.md) reads as an adopted decision, and README.md:38 says "If something is in `real/`, it is the plan". |

---


## Docs-vs-code mismatches

### Part A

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

### Part B

| # | Doc claim | Code reality | Verified |
|---|---|---|---|
| M1 | strategy/PLATFORM_VISION.md:81 "Tasks & gigs ✅ Built"; :84 "Jobs, events, courses ✅ Built" | No route or page exists. backend/routes has only internalJobs.ts, a scheduled-job runner. frontend-next/app/(app) has no tasks/jobs/events/courses folder. Only schema tables exist (backend/db/migrate.js:187 `tasks`; migrate2.js:120/154/190 `events`/`jobs`/`courses`). product/POST_LAUNCH_FEATURES.md lists them as deferred. | Twice |
| M2 | strategy/SECURITY_ARCHITECTURE.md:277 "Feature flag `gdpr_restrict`" | There is no such flag among the 25 in backend/lib/featureFlags.ts, and grep finds no use anywhere. strategy/DATA_STRATEGY.md:152 itself says there is no self-service restriction route. | Twice |
| M3 | strategy/v1.3-marketplace/README.md:9 "the frontend uses Redux Toolkit … not a Zustand cartSlice" | frontend-next/package.json:96 has `zustand ^5.1.0` and no Redux package. store/index.ts uses `create` from 'zustand'. strategy/TECHNICAL_ARCHITECTURE.md:7,67,243 says Zustand and "no Redux". | Twice |
| M4 | product/FEATURE_FLAGS.md:90 `two_factor_auth` "❌ off" | featureFlags.ts: enabled true, rollout 100 | Twice |
| M5 | product/PRD.md:142 PRD-004 Chapa "Planned (Phase 2)" | Chapa is live for plan billing (subscriptionsEtb route; ETB prices in subscriptionPlans.ts). The `chapa_payments` flag is off, but that flag only gated the retired wallet top-up. | Twice |
| M6 | "500 paying → $25K MRR" (DECK.md:131, GO_TO_MARKET.md:257, SCALING_STRATEGY.md:64, DATA_STRATEGY.md:197, PRODUCT_MANIFESTO.md:261 and others) | subscriptionPlans.ts: the highest public price is Pro at USD 10, so 500 × $10 = $5K MRR at most. | Twice |
| M7 | "Free tier" / "Phase 1 free, invite-only showrooms" (strategy/README.md:44, GO_TO_MARKET.md:82, INVESTOR_FAQ.md:225, DECK.md:130) | backend/lib/businessSubscriptionPolicy.ts: canPublishBusinessSite needs `access.paid`, and freemium is hiddenFromPublic. GO_TO_MARKET.md:160 itself says "No free business tier". | Twice |
| M8 | finance/FINANCIAL_CONTROLS.md:165 "After 7 days failed: account downgraded to free tier" (then 30-day suspension) | 24h recovery grace, then hidden; deletion on Day 10 (businessSubscriptionPolicy.ts:62-66) | Twice |
| M9 | strategy/GO_TO_MARKET.md:399 "Both get 20 points" | backend/routes/referral.ts: 50 to the referrer, 20 to the referee | Once |
| M10 | Points "redeemable for discounts / boosts / subscription credit" (GROWTH_STRATEGY.md:184, SELLER_HANDBOOK.md:206) | Nothing redeems points: grep "redeem" finds nothing in backend/routes or frontend-next | Twice |
| M11 | finance/FINANCIAL_MODEL.md:97 "$15 credit each side" referral | Points only (50/20); no cash credit | Once |
| M12 | strategy/TECHNICAL_ARCHITECTURE.md:113 "48 route files", :111 "91 files", :128 "18 flags", :196 "20 flags", :144 "66 test files" | 56 route files, 93 migrate*.js, 25 flags, 186 backend test files | Once (counts) |
| M13 | DECK.md / EXECUTIVE_SUMMARY.md "57 API route modules"; v2.4 README.md:47 "42+ API routes" | 56 .ts files in backend/routes | Once |
| M14 | strategy/COMPETITIVE_ANALYSIS.md:156 "Local Payments (ETB/KES/NGN) ✅ Native"; :106 "Native checkout, payments" | Only ETB (Chapa) and USD (Stripe), and only for plan billing. No KES/NGN appears in backend/lib or backend/routes. Platform checkout returns 410. | Twice |
| M15 | investor/communications/INVESTOR_FAQ.md:116 "we integrate with WhatsApp for notifications" | No WhatsApp notification sender exists. WhatsApp appears only as a contact field (lib/showroomDoctor.ts:59) | Twice |
| M16 | product/SELLER_HANDBOOK.md:255 "Message the Nodbusiness Support account"; also the community group, in-app workshops and buyer-currency conversion | No support account was found. `community_groups` flag is off. No workshops feature. Display is ETB only. | Twice |
| M17 | brand/BRAND_BOOK.md:37 "❌ NodBusiness" | 36 uses of "NodBusiness" in code, e.g. the Stripe product name built in subscriptionPlans.ts | Once |
| M18 | LAUNCH_PREPARATION_GUIDE.md:428,438,441 "© 2026 Nodbusiness Technologies"; FILING_TRACKER.md:143, TERM_SHEET_GUIDE.md:365 "Nodbusiness Technologies PLC" | LEGAL_NAME = 'Nodbusiness' (frontend-next/lib/legalIdentity.ts). LICENSE says "Copyright (c) 2026 Nodbusiness". VOICE_AND_TONE.md:186 forbids "Technologies/PLC" before registration. | Twice |
| M19 | backend/lib/subscriptionPlans.ts:188 Pro plan lists "Everything in Pro"; :192-193 "Custom domain support", "White-label option"; :170 Premium "Booking & appointments" (APP side) | "Everything in Pro" refers to its own tier (probably meant Premium). No custom-domain code was found in backend/routes or backend/lib (NEEDS VERIFICATION in frontend-next and the hosting config). The `business_hours` flag ("Business hours and appointment booking") is off. | Once |
| M20 | product/LOCALIZATION.md:31 Swahili "📅 Planned"; growth/INTERNATIONALISATION.md Amharic "610 of 2,377" vs en total 2,157 | frontend-next/locales/sw.json and fr.json exist (as stubs). The two denominators disagree. | Once |
| M21 | strategy/v2.4-developer-platform/api-docs/tasks.md:46 key format "hale_live_"; api-keys/tasks.md "nodb_live_" | backend/routes/businessApiKeys.ts stores an 8-character key_prefix. The v2.4 README banner already says the tasks predate this. | Once |
| M22 | product/A_B_TESTING.md:198 "Phase 1 (current): … feature_flags table + PostHog" | The file's own banner (:8) says there is no feature_flags table and no PostHog | Once |

GO_TO_MARKET.md:160 ("unsubscribed draft showroom is deleted after 3 days") was checked and is consistent with the code. backend/routes/showrooms.ts:337-338 returns 410 `draft_expired` "after three days".

---

## Onboarding walkthrough

There are three competing "start here" pages:
- `README.md` sends you to `project-brain/README.md` and `docs/README.md`.
- `docs/README.md:9` says "start with project-brain".
- `project-brain/README.md` says the handbook is canonical.

The reading order differs in each, and nothing says which one a new human developer should follow.

| Step | Source | Result |
|---|---|---|
| Prerequisites | README:20 (Postgres 14+), ONBOARDING:42-46 (Postgres 16, Docker 24+) | Inconsistent minimum version. Not blocking: the migrations need only `pgcrypto` and `pg_trgm`, both trusted extensions on PG13+. |
| Clone | ONBOARDING:60 `github.com/sentflix01/empire-x` | OK (private repo; access is not explained). |
| Root `npm run dev` | package.json:8 | Not documented, but a dev may try it. It uses Windows-only `start … cmd /k` and fails on macOS/Linux. |
| Docker path: `cp backend/.env.example backend/.env`, `docker compose up -d` | docker-compose.yml | **STUCK.** The frontend is unreachable on :3002 (port mapping 3002:3000 vs `next dev --port 3002`). The backend container is reported "unhealthy" because the image HEALTHCHECK probes :10000 while compose sets PORT=3001 (cosmetic). |
| `docker compose exec backend npm run migrate` | migrate-all.js | OK. |
| Local path: create user/db, edit .env, `npm install`, `npm run migrate`, `npm run dev` | .env.example, index.ts:111-119 | OK. `checkEnv` needs only `DATABASE_URL` and `JWT_SECRET`. The password blocklist file ships in `backend/data/`. |
| Frontend: `cp .env.local.example .env.local`, `npm install`, `npm run dev` | .npmrc (`legacy-peer-deps=true`), dev script port 3002 | OK. |
| Register; OTP in the yellow terminal line | utils/mailer.ts:119 | OK. Resend/SMTP lines are commented out in `.env.example`:87-97. |
| Day 1 step 4: publish a showroom, place a guest order, confirm payment | businessSubscriptionPolicy.ts:71-75; chapaClient.ts:55-69; .env.example:132 | **STUCK.** Publishing needs a paid plan. With the template key the checkout is unavailable. The way out (`CHAPA_SECRET_KEY=SANDBOX`, then pay on the sandbox page) lives in PAYMENT_INTEGRATION.md:98 only. Guest ordering also needs a seller payment account (409 `NO_PAYMENT_ACCOUNTS`), which ONBOARDING does not mention. |
| `npm run seed` (Helpful Commands) | seed.js:12-13 | **STUCK.** Refused without `ALLOW_DEV_SEED=1` and a 16+ char `TEST_ACCOUNT_PASSWORD`. |
| README optional E2E: `ALLOW_E2E_SEED=1 npm run seed:e2e`, then `npm run test:e2e` | seed-e2e.js:15-18; playwright.config.ts:80-92 | **STUCK.** The seed throws without the two E2E passwords. Playwright browsers need `npx playwright install` (not mentioned). Specs skip without `E2E_TEST_EMAIL`/`PASSWORD`, so a local run can look green while testing little. |
| `npm test` in backend | package.json `test` = `node test/e2e.test.js` | Documented correctly as a live-server smoke test (ONBOARDING:195,222). |
| Day 2-3 reading list | C4, ADR, SEQUENCE_DIAGRAMS, ERD, ENGINEERING_STANDARDS | All files exist. ERD matches the code (97 tables). |
| "How to add a feature" step 4: new migration | ONBOARDING:159 → DATABASE.md template | **STUCK** at the first migration: the template's `require('./pool')` cannot load (see section 2). |
| Key Files table (15 paths) | — | All 15 exist. |

**Where a new developer gets stuck, in order:**
1. The Docker frontend port, if they take the "recommended" path.
2. Publishing a showroom on Day 1 (no sandbox key in the template).
3. `npm run seed` and `seed:e2e` refuse to run.
4. The first migration template fails.

---

**Lead check (2026-12-06):** every file, npm script and environment template the guide names exists; Node 22 matches `backend/package.json` engines, `backend/Dockerfile` and CI. The blocking steps above were each confirmed against the code (F-013, F-014, F-018, F-019).
