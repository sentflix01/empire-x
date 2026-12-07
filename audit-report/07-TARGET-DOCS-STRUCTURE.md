# 07 — Target documentation structure

Second, independent pass, 2026-12-06. A proposal only: nothing has been moved. It is sized for **one founder now** and for a small team later.

## Design rules

1. **One entry point.** `README.md` (repo) points to `docs/README.md` (handbook) for humans; `project-brain/README.md` stays the governance layer for agents and links to the same handbook. Neither repeats the other's reading list.
2. **Every page has one Diátaxis type** (tutorial, how-to, reference, explanation) declared in front-matter, after https://diataxis.fr/.
3. **Every kept page has an owner and a review date** in front-matter; the freshness check (`docs/DOCS_FRESHNESS.md`, CI `docs-sync`) is extended to the repo root and `project-brain/` and fails on a missing owner.
4. **One source for each fact.** Prices come from `backend/lib/subscriptionPlans.ts`, flags from `backend/lib/featureFlags.ts`, env vars from `backend/.env.example`, endpoints from the generated OpenAPI. Business docs link to these instead of copying numbers.
5. **Business and investor material is separate from engineering docs** (`docs/business/`), owner-only, and every forward-looking claim is labelled "plan" with a date.
6. **Archive, don't delete.** `docs/archive/` keeps history out of search and out of the freshness check; Git keeps everything else.
7. **Generated output lives under `docs/generated/`** and is never edited by hand.

Front-matter for every page:

```yaml
---
title: Direct orders
type: how-to            # tutorial | how-to | reference | explanation
owner: "@founder"       # GitHub handle or role
last_reviewed: 2026-12-06
status: current         # current | plan | historical
source_of_truth: backend/routes/directOrders.ts
---
```

## Recommended tree

```text
README.md                      # what it is, status (honest), 5-minute local start, links
CONTRIBUTING.md  SECURITY.md  AGENTS.md  CHANGELOG.md (new, Keep a Changelog)
project-brain/                 # governance layer for agents (unchanged role)
docs/
  README.md                    # the only handbook index, grouped by Diátaxis type
  getting-started/             # TUTORIALS
    ONBOARDING.md              # local setup that works end to end (Docker + no-Docker)
    FIRST_SALE_WALKTHROUGH.md  # new: sandbox plan → publish showroom → guest order
  guides/                      # HOW-TO
    backend/  frontend/  payments/  i18n/
  reference/                   # REFERENCE
    api/                       # openapi.json (with schemas), API_REFERENCE.md, ASYNCAPI.md (new: socket + webhooks)
    data/                      # ERD.md, DATABASE.md, MIGRATIONS.md
    config/                    # ENVIRONMENT_VARIABLES.md, FEATURE_FLAGS.md, SECRETS.md (merged)
  architecture/                # EXPLANATION
    C4, SEQUENCE_DIAGRAMS, API_VERSIONING
    decisions/                 # ADR-NNN-*.md (one log; DECISIONS.md entries migrate here over time)
  engineering/                 # ENGINEERING_STANDARDS (absorbs best-practice/*), SOP, DOCS_FRESHNESS, ACRONYMS
  operations/                  # runbooks, deploy, monitoring, SLO, incidents, postmortems, backups, support/
  security-privacy/            # threat model, data governance, PDPP/GDPR, PCI SAQ A evidence, retention
  legal/                       # public policies (ToS, privacy, cookies, seller agreement) — counsel-owned
  trust-safety/                # ONE policy (CONTENT_POLICY) + ONE ops manual (MODERATION) + standards
  product/                     # NORTH_STAR, PRFAQ (new), PRDs, ROADMAP, LOCALIZATION, ACCESSIBILITY
  business/                    # owner-only: strategy/, growth/, investor/, brand/, patent/
  templates/                   # ADR, PRD, RFC, API endpoint, runbook, postmortem (below)
  generated/                   # Production/, log-report/ (moved from docs/)
  archive/                     # everything retired, read-only
```

**Effect:** the maintained set falls from 272 hand-written files to about 140 (55 kept in place + 86 moved), of which about 50 are business documents only the founder edits. `folder/` stays a standalone reference outside `docs/` (it already says so in `folder/README.md:5`); add a one-line "reference only" banner to each of its sub-pages.

## Move / merge / archive plan for every existing file

How to do it with low risk: one PR per top-level folder; move with `git mv`; run the repo's link checker after each PR (it currently reports 0 broken links, so any new break is from the move); update `docs/README.md` last. "Fix" and "Update" items are the register rows for that file.

Summary: **Keep in place 55, Move 86, Merge then archive 29, Archive 103** (273 files: 272 hand-written plus the previous audit report).

| Current file | Status | Plan | Target |
|---|---|---|---|
| `README.md` | Fix | Keep in place + fix (see register) | `README.md` |
| `CONTRIBUTING.md` | Fix | Keep in place + fix (see register) | `CONTRIBUTING.md` |
| `SECURITY.md` | Fix | Keep in place + fix (see register) | `SECURITY.md` |
| `AGENTS.md` | Keep | Keep in place | `AGENTS.md` |
| `DEPLOYMENT_VARIABLES.md` | Delete (Merge with docs/operations/ENVIRONMENT_VARIABLES.md) | Merge into docs/operations/ENVIRONMENT_VARIABLES.md, then archive | `docs/archive/DEPLOYMENT_VARIABLES.md` |
| `GITHUB_SECRETS_SETUP.md` | Merge with docs/infrastructure/CI_CD_PIPELINE.md | Merge into docs/infrastructure/CI_CD_PIPELINE.md, then archive | `docs/archive/GITHUB_SECRETS_SETUP.md` |
| `GITHUB_SECRETS_COPY_PASTE.md` | Delete (duplicate of GITHUB_SECRETS_SETUP.md) | Archive (remove from maintained set) | `docs/archive/GITHUB_SECRETS_COPY_PASTE.md` |
| `DOCS_AUDIT_REPORT.md` | Update (move to note/) | Move to `note/` (audit history, not handbook) | `note/DOCS_AUDIT_REPORT.md` |
| `project-brain/README.md` | Fix | Keep in place + fix (see register) | `project-brain/README.md` |
| `project-brain/DECISIONS.md` | Update | Keep in place + update | `project-brain/DECISIONS.md` |
| `project-brain/CHANGELOG.md` | Update (last entry 2026-11-05) | Keep in place + update | `project-brain/CHANGELOG.md` |
| `project-brain/GLOSSARY.md` | Keep | Keep in place | `project-brain/GLOSSARY.md` |
| `project-brain/MASTER_TOUR_PROMPT.md` | Merge with docs/product/PAGE_GUIDED_TOURS.md | Merge into docs/product/PAGE_GUIDED_TOURS.md, then archive | `docs/archive/project-brain/MASTER_TOUR_PROMPT.md` |
| `project-brain/MESSAGING_AUDIT.md` | Delete (move to note/) | Move to `note/` (audit history, not handbook) | `note/MESSAGING_AUDIT.md` |
| `docs/README.md` | Fix | Keep in place + fix (see register) | `docs/README.md` |
| `docs/ONBOARDING.md` | Fix | Move + fix (see register) | `docs/getting-started/ONBOARDING.md` |
| `docs/ENGINEERING_STANDARDS.md` | Fix | Move + fix (see register) | `docs/engineering/ENGINEERING_STANDARDS.md` |
| `docs/SOP.md` | Merge with docs/ENGINEERING_STANDARDS.md | Merge into docs/ENGINEERING_STANDARDS.md, then archive | `docs/archive/SOP.md` |
| `docs/ACRONYMS.md` | Merge with project-brain/GLOSSARY.md | Merge into project-brain/GLOSSARY.md, then archive | `docs/archive/ACRONYMS.md` |
| `docs/DOCUMENTATION_AUDIT.md` | Delete (superseded by DOCS_AUDIT_REPORT.md) | Archive (remove from maintained set) | `docs/archive/DOCUMENTATION_AUDIT.md` |
| `docs/DOCS_FRESHNESS.md` | Keep (widen scope, F-123) | Move | `docs/engineering/DOCS_FRESHNESS.md` |
| `docs/PRODUCTION_READINESS_SCORECARD.md` | Update or Delete | Archive (remove from maintained set) | `docs/archive/PRODUCTION_READINESS_SCORECARD.md` |
| `docs/architecture/ADR.md` | Keep | Keep in place | `docs/architecture/ADR.md` |
| `docs/architecture/API_VERSIONING.md` | Fix | Keep in place + fix (see register) | `docs/architecture/API_VERSIONING.md` |
| `docs/architecture/C4.md` | Keep | Keep in place | `docs/architecture/C4.md` |
| `docs/architecture/CURRENCY_AND_COMMISSION.md` | Keep | Keep in place | `docs/architecture/CURRENCY_AND_COMMISSION.md` |
| `docs/architecture/DATA_FLOW.md` | Update | Keep in place + update | `docs/architecture/DATA_FLOW.md` |
| `docs/architecture/ERD.md` | Keep (verified: inventory = 97 tables in code) | Keep in place | `docs/architecture/ERD.md` |
| `docs/architecture/MOBILE_STRATEGY.md` | Keep (label as plan) | Keep in place | `docs/architecture/MOBILE_STRATEGY.md` |
| `docs/architecture/PLATFORM_ENGINEERING.md` | Delete (not project-specific) | Archive (remove from maintained set) | `docs/archive/architecture/PLATFORM_ENGINEERING.md` |
| `docs/architecture/SEQUENCE_DIAGRAMS.md` | Keep | Keep in place | `docs/architecture/SEQUENCE_DIAGRAMS.md` |
| `docs/architecture/THREAT_MODEL.md` | Keep | Keep in place | `docs/architecture/THREAT_MODEL.md` |
| `docs/backend/API.md` | Update | Move + update | `docs/reference/api/API.md` |
| `docs/backend/API_REFERENCE.md` | Keep | Move | `docs/reference/api/API_REFERENCE.md` |
| `docs/backend/DATABASE.md` | Fix | Move + fix (see register) | `docs/reference/data/DATABASE.md` |
| `docs/backend/PAYMENT_INTEGRATION.md` | Update (archive section) | Move + update | `docs/guides/backend/PAYMENT_INTEGRATION.md` |
| `docs/backend/SECURITY.md` | Fix | Move + fix (see register) | `docs/guides/backend/SECURITY.md` |
| `docs/backend/SUBSCRIPTIONS.md` | Keep (prices match `subscriptionPlans.ts`) | Move | `docs/guides/backend/SUBSCRIPTIONS.md` |
| `docs/frontend/COMPONENTS.md` | Keep | Move | `docs/guides/frontend/COMPONENTS.md` |
| `docs/frontend/STATE_MANAGEMENT.md` | Keep | Move | `docs/guides/frontend/STATE_MANAGEMENT.md` |
| `docs/operations/BACKUPS.md` | Fix | Keep in place + fix (see register) | `docs/operations/BACKUPS.md` |
| `docs/operations/CHANGE_LOG.md` | Update or Delete | Archive (remove from maintained set) | `docs/archive/operations/CHANGE_LOG.md` |
| `docs/operations/DEMO_WORKSPACE_DEPLOYMENT.md` | Keep | Keep in place | `docs/operations/DEMO_WORKSPACE_DEPLOYMENT.md` |
| `docs/operations/DEPLOYMENT.md` | Fix | Keep in place + fix (see register) | `docs/operations/DEPLOYMENT.md` |
| `docs/operations/ENVIRONMENT_VARIABLES.md` | Fix | Keep in place + fix (see register) | `docs/operations/ENVIRONMENT_VARIABLES.md` |
| `docs/operations/INCIDENT_RESPONSE.md` | Update | Keep in place + update | `docs/operations/INCIDENT_RESPONSE.md` |
| `docs/operations/KEPLOY.md` | Keep | Keep in place | `docs/operations/KEPLOY.md` |
| `docs/operations/MONITORING.md` | Keep | Keep in place | `docs/operations/MONITORING.md` |
| `docs/operations/ON_CALL.md` | Update | Keep in place + update | `docs/operations/ON_CALL.md` |
| `docs/operations/POSTMORTEM_TEMPLATE.md` | Keep | Keep in place | `docs/operations/POSTMORTEM_TEMPLATE.md` |
| `docs/operations/RUNBOOKS.md` | Keep | Keep in place | `docs/operations/RUNBOOKS.md` |
| `docs/operations/SEVERITY_LEVELS.md` | Fix | Keep in place + fix (see register) | `docs/operations/SEVERITY_LEVELS.md` |
| `docs/operations/TECHNICAL_DEBT.md` | Update | Keep in place + update | `docs/operations/TECHNICAL_DEBT.md` |
| `docs/operations/VERCEL_SETUP.md` | Keep | Keep in place | `docs/operations/VERCEL_SETUP.md` |
| `docs/infrastructure/README.md` | Fix | Move + fix (see register) | `docs/operations/README.md` |
| `docs/infrastructure/CAPACITY_PLANNING.md` | Keep (plan) | Move | `docs/operations/CAPACITY_PLANNING.md` |
| `docs/infrastructure/CDN_AND_STORAGE.md` | Keep | Move | `docs/operations/CDN_AND_STORAGE.md` |
| `docs/infrastructure/CI_CD_PIPELINE.md` | Fix | Move + fix (see register) | `docs/operations/CI_CD_PIPELINE.md` |
| `docs/infrastructure/CLOUD_PROVIDERS.md` | Keep | Move | `docs/operations/CLOUD_PROVIDERS.md` |
| `docs/infrastructure/COST_BREAKDOWN.md` | Keep | Move | `docs/operations/COST_BREAKDOWN.md` |
| `docs/infrastructure/CURRENT_STATE.md` | Keep (best "what is live" page) | Move | `docs/operations/CURRENT_STATE.md` |
| `docs/infrastructure/DATABASE_STRATEGY.md` | Keep | Move | `docs/operations/DATABASE_STRATEGY.md` |
| `docs/infrastructure/DEPLOYMENT_GUIDE.md` | Merge with docs/operations/DEPLOYMENT.md | Merge into docs/operations/DEPLOYMENT.md, then archive | `docs/archive/infrastructure/DEPLOYMENT_GUIDE.md` |
| `docs/infrastructure/DISASTER_RECOVERY.md` | Update (RTO not tested) | Move + update | `docs/operations/DISASTER_RECOVERY.md` |
| `docs/infrastructure/LAUNCH_CHECKLIST.md` | Keep | Move | `docs/operations/LAUNCH_CHECKLIST.md` |
| `docs/infrastructure/MIGRATION_GUIDE.md` | Fix | Move + fix (see register) | `docs/operations/MIGRATION_GUIDE.md` |
| `docs/infrastructure/MONITORING_STACK.md` | Delete (archive) | Archive (remove from maintained set) | `docs/archive/infrastructure/MONITORING_STACK.md` |
| `docs/infrastructure/NETWORKING.md` | Delete (archive) | Archive (remove from maintained set) | `docs/archive/infrastructure/NETWORKING.md` |
| `docs/infrastructure/SCALABILITY_PLAN_GROWTH.md` | Merge with SCALING_PLAN.md | Merge into SCALING_PLAN.md, then archive | `docs/archive/infrastructure/SCALABILITY_PLAN_GROWTH.md` |
| `docs/infrastructure/SCALING_PLAN.md` | Keep (merge target) | Move | `docs/operations/SCALING_PLAN.md` |
| `docs/infrastructure/SECURITY_HARDENING.md` | Fix | Move + fix (see register) | `docs/operations/SECURITY_HARDENING.md` |
| `docs/infrastructure/SLO.md` | Keep (needs owner) | Move | `docs/operations/SLO.md` |
| `docs/infrastructure/TIMELINE.md` | Keep (plan) | Move | `docs/operations/TIMELINE.md` |
| `docs/decisions/README.md` | Update (three decision logs, F-161) | Move + update | `docs/architecture/decisions/README.md` |
| `docs/decisions/account-deletion-decisions.md` | Keep | Move | `docs/architecture/decisions/account-deletion-decisions.md` |
| `docs/decisions/gap-fixes-decisions.md` | Keep (historical) | Move | `docs/architecture/decisions/gap-fixes-decisions.md` |
| `docs/decisions/platform-model-decisions.md` | Keep | Move | `docs/architecture/decisions/platform-model-decisions.md` |
| `docs/decisions/product-reviews-decisions.md` | Delete (historical, Vite era) | Archive (remove from maintained set) | `docs/archive/decisions/product-reviews-decisions.md` |
| `docs/decisions/showroom-external-api-decisions.md` | Keep | Move | `docs/architecture/decisions/showroom-external-api-decisions.md` |
| `docs/decisions/showroom-external-api-implementation.md` | Keep (move to docs/backend) | Move | `docs/architecture/decisions/showroom-external-api-implementation.md` |
| `docs/decisions/subscription-tiers-decisions.md` | Keep | Move | `docs/architecture/decisions/subscription-tiers-decisions.md` |
| `docs/best-practice/README.md` | Merge with ENGINEERING_STANDARDS.md | Merge into ENGINEERING_STANDARDS.md, then archive | `docs/archive/best-practice/README.md` |
| `docs/best-practice/architecture.md` | Merge with ENGINEERING_STANDARDS.md | Merge into ENGINEERING_STANDARDS.md, then archive | `docs/archive/best-practice/architecture.md` |
| `docs/best-practice/observability.md` | Merge with operations/MONITORING.md | Merge into operations/MONITORING.md, then archive | `docs/archive/best-practice/observability.md` |
| `docs/best-practice/performance.md` | Merge with ENGINEERING_STANDARDS.md | Merge into ENGINEERING_STANDARDS.md, then archive | `docs/archive/best-practice/performance.md` |
| `docs/best-practice/quality.md` | Merge with ENGINEERING_STANDARDS.md | Merge into ENGINEERING_STANDARDS.md, then archive | `docs/archive/best-practice/quality.md` |
| `docs/best-practice/release-process.md` | Merge with operations/DEPLOYMENT.md | Merge into operations/DEPLOYMENT.md, then archive | `docs/archive/best-practice/release-process.md` |
| `docs/best-practice/security.md` | Merge with backend/SECURITY.md | Merge into backend/SECURITY.md, then archive | `docs/archive/best-practice/security.md` |
| `docs/compliance/ACCESSIBILITY_STATEMENT.md` | Keep | Move | `docs/security-privacy/ACCESSIBILITY_STATEMENT.md` |
| `docs/compliance/AML_KYC_POLICY.md` | Update (no funds held) | Move + update | `docs/security-privacy/AML_KYC_POLICY.md` |
| `docs/compliance/DATA_GOVERNANCE.md` | Keep | Move | `docs/security-privacy/DATA_GOVERNANCE.md` |
| `docs/compliance/ETHIOPIA_DATA_PROTECTION.md` | Keep | Move | `docs/security-privacy/ETHIOPIA_DATA_PROTECTION.md` |
| `docs/compliance/GDPR_AUDIT.md` | Keep | Move | `docs/security-privacy/GDPR_AUDIT.md` |
| `docs/compliance/LEGAL_COMPLIANCE_CHECKLIST.md` | Keep | Move | `docs/security-privacy/LEGAL_COMPLIANCE_CHECKLIST.md` |
| `docs/compliance/PCI_SAQ_A_EVIDENCE.md` | Fix | Move + fix (see register) | `docs/security-privacy/PCI_SAQ_A_EVIDENCE.md` |
| `docs/compliance/REGULATORY_MAP.md` | Keep | Move | `docs/security-privacy/REGULATORY_MAP.md` |
| `docs/compliance/SOC2_ROADMAP.md` | Keep (plan) | Move | `docs/security-privacy/SOC2_ROADMAP.md` |
| `docs/legal/CONTENT_POLICY.md` | Merge with trust-safety/CONTENT_POLICY.md | Merge into trust-safety/CONTENT_POLICY.md, then archive | `docs/archive/legal/CONTENT_POLICY.md` |
| `docs/legal/COOKIE_POLICY.md` | Fix | Keep in place + fix (see register) | `docs/legal/COOKIE_POLICY.md` |
| `docs/legal/DPA_TEMPLATE.md` | Keep (counsel) | Keep in place | `docs/legal/DPA_TEMPLATE.md` |
| `docs/legal/PRE_LAUNCH_PROTECTION.md` | Keep (move out of legal/) | Keep in place | `docs/legal/PRE_LAUNCH_PROTECTION.md` |
| `docs/legal/PRIVACY_POLICY.md` | Fix | Keep in place + fix (see register) | `docs/legal/PRIVACY_POLICY.md` |
| `docs/legal/REFUND_POLICY.md` | Keep (counsel) | Keep in place | `docs/legal/REFUND_POLICY.md` |
| `docs/legal/SELLER_AGREEMENT.md` | Keep (counsel) | Keep in place | `docs/legal/SELLER_AGREEMENT.md` |
| `docs/legal/TERMS_OF_SERVICE.md` | Fix | Keep in place + fix (see register) | `docs/legal/TERMS_OF_SERVICE.md` |
| `docs/support/CRISIS_COMMUNICATION.md` | Keep | Move | `docs/operations/support/CRISIS_COMMUNICATION.md` |
| `docs/support/CUSTOMER_SUPPORT_FRAMEWORK.md` | Keep | Move | `docs/operations/support/CUSTOMER_SUPPORT_FRAMEWORK.md` |
| `docs/trust-safety/ABUSE_REPORTING.md` | Update (appeal conflict) | Keep in place + update | `docs/trust-safety/ABUSE_REPORTING.md` |
| `docs/trust-safety/COMMUNITY_STANDARDS.md` | Keep | Keep in place | `docs/trust-safety/COMMUNITY_STANDARDS.md` |
| `docs/trust-safety/CONTENT_MODERATION_OPS.md` | Merge with MODERATION_POLICY.md | Merge into MODERATION_POLICY.md, then archive | `docs/archive/trust-safety/CONTENT_MODERATION_OPS.md` |
| `docs/trust-safety/CONTENT_POLICY.md` | Merge with legal/CONTENT_POLICY.md | Merge into legal/CONTENT_POLICY.md, then archive | `docs/archive/trust-safety/CONTENT_POLICY.md` |
| `docs/trust-safety/FRAUD_PREVENTION.md` | Keep | Keep in place | `docs/trust-safety/FRAUD_PREVENTION.md` |
| `docs/trust-safety/MODERATION_POLICY.md` | Merge target | Merge target: absorb the files merged into it | `docs/trust-safety/MODERATION_POLICY.md` |
| `docs/trust-safety/SAFETY_TRUST_PRODUCT.md` | Keep | Keep in place | `docs/trust-safety/SAFETY_TRUST_PRODUCT.md` |
| `docs/trust-safety/SPAM_PREVENTION.md` | Merge with FRAUD_PREVENTION.md | Merge into FRAUD_PREVENTION.md, then archive | `docs/archive/trust-safety/SPAM_PREVENTION.md` |
| `docs/trust-safety/TRUST_SAFETY_FRAMEWORK.md` | Merge with TRUST_SAFETY_STRATEGY.md | Merge into TRUST_SAFETY_STRATEGY.md, then archive | `docs/archive/trust-safety/TRUST_SAFETY_FRAMEWORK.md` |
| `docs/trust-safety/TRUST_SAFETY_STRATEGY.md` | Merge target | Merge target: absorb the files merged into it | `docs/trust-safety/TRUST_SAFETY_STRATEGY.md` |
| `docs/product/ACCESSIBILITY.md` | Keep (add owner) | Keep in place | `docs/product/ACCESSIBILITY.md` |
| `docs/product/AI_ASSISTANT.md` | Keep | Keep in place | `docs/product/AI_ASSISTANT.md` |
| `docs/product/A_B_TESTING.md` | Archive | Archive (remove from maintained set) | `docs/archive/product/A_B_TESTING.md` |
| `docs/product/DESIGN_SYSTEM.md` | Fix, or Merge with brand/COLOR_SYSTEM.md + brand/TYPOGRAPHY.md | Keep in place + fix (see register) | `docs/product/DESIGN_SYSTEM.md` |
| `docs/product/FEATURE_FLAGS.md` | Fix | Keep in place + fix (see register) | `docs/product/FEATURE_FLAGS.md` |
| `docs/product/LOCALIZATION.md` | Update; Merge with growth/INTERNATIONALISATION.md | Keep in place + update | `docs/product/LOCALIZATION.md` |
| `docs/product/NORTH_STAR.md` | Update (canonical vision) | Keep in place + update | `docs/product/NORTH_STAR.md` |
| `docs/product/PAGE_GUIDED_TOURS.md` | Keep (add date) | Keep in place | `docs/product/PAGE_GUIDED_TOURS.md` |
| `docs/product/POST_LAUNCH_FEATURES.md` | Keep (add date) | Keep in place | `docs/product/POST_LAUNCH_FEATURES.md` |
| `docs/product/PRD.md` | Update + ADD core-flow PRDs | Keep in place + update | `docs/product/PRD.md` |
| `docs/product/PROFILE_OWNER_PARTNERSHIPS.md` | Update | Keep in place + update | `docs/product/PROFILE_OWNER_PARTNERSHIPS.md` |
| `docs/product/ROADMAP.md` | Update | Keep in place + update | `docs/product/ROADMAP.md` |
| `docs/product/SELLER_HANDBOOK.md` | Fix | Keep in place + fix (see register) | `docs/product/SELLER_HANDBOOK.md` |
| `docs/product/USER_RESEARCH.md` | Update | Keep in place + update | `docs/product/USER_RESEARCH.md` |
| `docs/growth/COMPETITIVE_ANALYSIS.md` | Merge with strategy/COMPETITIVE_ANALYSIS.md | Merge into strategy/COMPETITIVE_ANALYSIS.md, then archive | `docs/archive/growth/COMPETITIVE_ANALYSIS.md` |
| `docs/growth/GROWTH_STRATEGY.md` | Update | Move + update | `docs/business/growth/GROWTH_STRATEGY.md` |
| `docs/growth/INTERNATIONALISATION.md` | Merge with product/LOCALIZATION.md | Merge into product/LOCALIZATION.md, then archive | `docs/archive/growth/INTERNATIONALISATION.md` |
| `docs/growth/MONETIZATION.md` | Update (margin maths) | Move + update | `docs/business/growth/MONETIZATION.md` |
| `docs/growth/PARTNERSHIP_STRATEGY.md` | Archive | Archive (remove from maintained set) | `docs/archive/growth/PARTNERSHIP_STRATEGY.md` |
| `docs/strategy/AI_ML_STRATEGY.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/AI_ML_STRATEGY.md` |
| `docs/strategy/API_DESIGN_GUIDELINES.md` | Update (keep as target) | Move + update | `docs/business/strategy/API_DESIGN_GUIDELINES.md` |
| `docs/strategy/COMPETITIVE_ANALYSIS.md` | Fix (canonical) | Move + fix (see register) | `docs/business/strategy/COMPETITIVE_ANALYSIS.md` |
| `docs/strategy/DATA_STRATEGY.md` | Archive (move §5 Privacy first) | Archive (remove from maintained set) | `docs/archive/strategy/DATA_STRATEGY.md` |
| `docs/strategy/DEVELOPER_PLATFORM_STRATEGY.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/DEVELOPER_PLATFORM_STRATEGY.md` |
| `docs/strategy/GO_TO_MARKET.md` | Fix | Move + fix (see register) | `docs/business/strategy/GO_TO_MARKET.md` |
| `docs/strategy/GO_TO_MARKET_STRATEGY.md` | Delete/Archive | Archive (remove from maintained set) | `docs/archive/strategy/GO_TO_MARKET_STRATEGY.md` |
| `docs/strategy/IMPLEMENTATION_ORDER.md` | Update | Move + update | `docs/business/strategy/IMPLEMENTATION_ORDER.md` |
| `docs/strategy/LAUNCH_PREPARATION_GUIDE.md` | Fix | Move + fix (see register) | `docs/business/strategy/LAUNCH_PREPARATION_GUIDE.md` |
| `docs/strategy/OPERATIONAL_EXCELLENCE.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/OPERATIONAL_EXCELLENCE.md` |
| `docs/strategy/PLATFORM_VISION.md` | Fix, then Merge with product/NORTH_STAR.md | Move + fix (see register) | `docs/business/strategy/PLATFORM_VISION.md` |
| `docs/strategy/PRODUCT_MANIFESTO.md` | Merge with product/NORTH_STAR.md | Merge into product/NORTH_STAR.md, then archive | `docs/archive/strategy/PRODUCT_MANIFESTO.md` |
| `docs/strategy/README.md` | Update | Move + update | `docs/business/strategy/README.md` |
| `docs/strategy/SCALING_STRATEGY.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/SCALING_STRATEGY.md` |
| `docs/strategy/SECURITY_ARCHITECTURE.md` | Fix | Move + fix (see register) | `docs/business/strategy/SECURITY_ARCHITECTURE.md` |
| `docs/strategy/STANDARDS.md` | Keep | Move | `docs/business/strategy/STANDARDS.md` |
| `docs/strategy/TECHNICAL_ARCHITECTURE.md` | Fix, or Archive in favour of docs/architecture/ | Move + fix (see register) | `docs/business/strategy/TECHNICAL_ARCHITECTURE.md` |
| `docs/strategy/v1.0-foundation/README.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.0-foundation/README.md` |
| `docs/strategy/v1.0-foundation/empty-states/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.0-foundation/empty-states/audit.md` |
| `docs/strategy/v1.0-foundation/empty-states/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.0-foundation/empty-states/tasks.md` |
| `docs/strategy/v1.0-foundation/error-states/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.0-foundation/error-states/audit.md` |
| `docs/strategy/v1.0-foundation/error-states/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.0-foundation/error-states/tasks.md` |
| `docs/strategy/v1.0-foundation/loading-states/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.0-foundation/loading-states/audit.md` |
| `docs/strategy/v1.0-foundation/loading-states/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.0-foundation/loading-states/tasks.md` |
| `docs/strategy/v1.0-foundation/mobile-responsive/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.0-foundation/mobile-responsive/audit.md` |
| `docs/strategy/v1.0-foundation/mobile-responsive/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.0-foundation/mobile-responsive/tasks.md` |
| `docs/strategy/v1.0-foundation/typography-spacing/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.0-foundation/typography-spacing/audit.md` |
| `docs/strategy/v1.0-foundation/typography-spacing/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.0-foundation/typography-spacing/tasks.md` |
| `docs/strategy/v1.1-onboarding-auth/README.md` | Update | Move + update | `docs/business/strategy/v1.1-onboarding-auth/README.md` |
| `docs/strategy/v1.1-onboarding-auth/registration/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.1-onboarding-auth/registration/audit.md` |
| `docs/strategy/v1.1-onboarding-auth/registration/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.1-onboarding-auth/registration/tasks.md` |
| `docs/strategy/v1.1-onboarding-auth/unified-workspaces/audit.md` | Keep; move to engineering docs | Move | `docs/business/strategy/v1.1-onboarding-auth/unified-workspaces/audit.md` |
| `docs/strategy/v1.1-onboarding-auth/unified-workspaces/tasks.md` | Keep; move to engineering docs | Move | `docs/business/strategy/v1.1-onboarding-auth/unified-workspaces/tasks.md` |
| `docs/strategy/v1.2-feed-social/README.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.2-feed-social/README.md` |
| `docs/strategy/v1.2-feed-social/feed-layout/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.2-feed-social/feed-layout/audit.md` |
| `docs/strategy/v1.2-feed-social/feed-layout/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.2-feed-social/feed-layout/tasks.md` |
| `docs/strategy/v1.3-marketplace/README.md` | Fix then Archive | Move + fix (see register) | `docs/business/strategy/v1.3-marketplace/README.md` |
| `docs/strategy/v1.3-marketplace/cart-checkout/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.3-marketplace/cart-checkout/audit.md` |
| `docs/strategy/v1.3-marketplace/cart-checkout/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.3-marketplace/cart-checkout/tasks.md` |
| `docs/strategy/v1.3-marketplace/order-management/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.3-marketplace/order-management/audit.md` |
| `docs/strategy/v1.3-marketplace/order-management/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.3-marketplace/order-management/tasks.md` |
| `docs/strategy/v1.3-marketplace/product-detail/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.3-marketplace/product-detail/audit.md` |
| `docs/strategy/v1.3-marketplace/product-detail/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.3-marketplace/product-detail/tasks.md` |
| `docs/strategy/v1.3-marketplace/product-listing/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.3-marketplace/product-listing/audit.md` |
| `docs/strategy/v1.3-marketplace/product-listing/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.3-marketplace/product-listing/tasks.md` |
| `docs/strategy/v1.4-showrooms/README.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.4-showrooms/README.md` |
| `docs/strategy/v1.4-showrooms/builder-ux/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.4-showrooms/builder-ux/audit.md` |
| `docs/strategy/v1.4-showrooms/builder-ux/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.4-showrooms/builder-ux/tasks.md` |
| `docs/strategy/v1.4-showrooms/public-page/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.4-showrooms/public-page/audit.md` |
| `docs/strategy/v1.4-showrooms/public-page/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.4-showrooms/public-page/tasks.md` |
| `docs/strategy/v1.4-showrooms/section-types/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.4-showrooms/section-types/audit.md` |
| `docs/strategy/v1.4-showrooms/section-types/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.4-showrooms/section-types/tasks.md` |
| `docs/strategy/v1.5-tasks-gigs/README.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.5-tasks-gigs/README.md` |
| `docs/strategy/v1.5-tasks-gigs/bidding/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.5-tasks-gigs/bidding/audit.md` |
| `docs/strategy/v1.5-tasks-gigs/bidding/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.5-tasks-gigs/bidding/tasks.md` |
| `docs/strategy/v1.5-tasks-gigs/task-creation/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.5-tasks-gigs/task-creation/audit.md` |
| `docs/strategy/v1.5-tasks-gigs/task-creation/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.5-tasks-gigs/task-creation/tasks.md` |
| `docs/strategy/v1.6-messaging/README.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.6-messaging/README.md` |
| `docs/strategy/v1.6-messaging/chat-room/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.6-messaging/chat-room/audit.md` |
| `docs/strategy/v1.6-messaging/chat-room/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.6-messaging/chat-room/tasks.md` |
| `docs/strategy/v1.7-discover/README.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.7-discover/README.md` |
| `docs/strategy/v1.7-discover/global-search/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.7-discover/global-search/audit.md` |
| `docs/strategy/v1.7-discover/global-search/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.7-discover/global-search/tasks.md` |
| `docs/strategy/v1.8-jobs-events-courses/README.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.8-jobs-events-courses/README.md` |
| `docs/strategy/v1.8-jobs-events-courses/courses/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.8-jobs-events-courses/courses/audit.md` |
| `docs/strategy/v1.8-jobs-events-courses/courses/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.8-jobs-events-courses/courses/tasks.md` |
| `docs/strategy/v1.8-jobs-events-courses/job-board/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.8-jobs-events-courses/job-board/audit.md` |
| `docs/strategy/v1.8-jobs-events-courses/job-board/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.8-jobs-events-courses/job-board/tasks.md` |
| `docs/strategy/v1.9-wallet-payments/README.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.9-wallet-payments/README.md` |
| `docs/strategy/v1.9-wallet-payments/wallet-dashboard/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.9-wallet-payments/wallet-dashboard/audit.md` |
| `docs/strategy/v1.9-wallet-payments/wallet-dashboard/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v1.9-wallet-payments/wallet-dashboard/tasks.md` |
| `docs/strategy/v2.0-performance-pwa/README.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.0-performance-pwa/README.md` |
| `docs/strategy/v2.0-performance-pwa/core-web-vitals/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.0-performance-pwa/core-web-vitals/audit.md` |
| `docs/strategy/v2.0-performance-pwa/core-web-vitals/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.0-performance-pwa/core-web-vitals/tasks.md` |
| `docs/strategy/v2.0-performance-pwa/pwa-manifest/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.0-performance-pwa/pwa-manifest/audit.md` |
| `docs/strategy/v2.0-performance-pwa/pwa-manifest/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.0-performance-pwa/pwa-manifest/tasks.md` |
| `docs/strategy/v2.1-accessibility-i18n/README.md` | Archive (product/ACCESSIBILITY.md covers it) | Archive (remove from maintained set) | `docs/archive/strategy/v2.1-accessibility-i18n/README.md` |
| `docs/strategy/v2.1-accessibility-i18n/amharic/audit.md` | Merge with product/LOCALIZATION.md | Merge into product/LOCALIZATION.md, then archive | `docs/archive/strategy/v2.1-accessibility-i18n/amharic/audit.md` |
| `docs/strategy/v2.1-accessibility-i18n/amharic/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.1-accessibility-i18n/amharic/tasks.md` |
| `docs/strategy/v2.2-admin-analytics/README.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.2-admin-analytics/README.md` |
| `docs/strategy/v2.2-admin-analytics/seller-analytics/audit.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.2-admin-analytics/seller-analytics/audit.md` |
| `docs/strategy/v2.2-admin-analytics/seller-analytics/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.2-admin-analytics/seller-analytics/tasks.md` |
| `docs/strategy/v2.3-ai-intelligence/README.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.3-ai-intelligence/README.md` |
| `docs/strategy/v2.4-developer-platform/README.md` | Update, or Archive | Move + update | `docs/business/strategy/v2.4-developer-platform/README.md` |
| `docs/strategy/v2.4-developer-platform/api-docs/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.4-developer-platform/api-docs/tasks.md` |
| `docs/strategy/v2.4-developer-platform/api-keys/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.4-developer-platform/api-keys/tasks.md` |
| `docs/strategy/v2.4-developer-platform/dev-dashboard/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.4-developer-platform/dev-dashboard/tasks.md` |
| `docs/strategy/v2.4-developer-platform/embed-widget/tasks.md` | Archive (or keep as backlog) | Archive (remove from maintained set) | `docs/archive/strategy/v2.4-developer-platform/embed-widget/tasks.md` |
| `docs/strategy/v2.4-developer-platform/integration-marketplace/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.4-developer-platform/integration-marketplace/tasks.md` |
| `docs/strategy/v2.4-developer-platform/oauth/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.4-developer-platform/oauth/tasks.md` |
| `docs/strategy/v2.4-developer-platform/webhooks/tasks.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v2.4-developer-platform/webhooks/tasks.md` |
| `docs/strategy/v3.0-scale-growth/README.md` | Archive | Archive (remove from maintained set) | `docs/archive/strategy/v3.0-scale-growth/README.md` |
| `docs/investor/README.md` | Fix ($25K MRR line) | Move + fix (see register) | `docs/business/investor/README.md` |
| `docs/investor/EQUITY_AND_CAP_TABLE.md` | Fix, or Archive until incorporation | Move + fix (see register) | `docs/business/investor/EQUITY_AND_CAP_TABLE.md` |
| `docs/investor/FUNDRAISING_STRATEGY.md` | Update (seed size/timing conflict) | Move + update | `docs/business/investor/FUNDRAISING_STRATEGY.md` |
| `docs/investor/INVESTOR_TYPES.md` | Archive | Archive (remove from maintained set) | `docs/archive/investor/INVESTOR_TYPES.md` |
| `docs/investor/VALUATION_MODEL.md` | Archive | Archive (remove from maintained set) | `docs/archive/investor/VALUATION_MODEL.md` |
| `docs/investor/communications/INVESTOR_FAQ.md` | Fix | Move + fix (see register) | `docs/business/investor/communications/INVESTOR_FAQ.md` |
| `docs/investor/communications/INVESTOR_UPDATE_TEMPLATE.md` | Fix ($3,500 MRR from 100 payers) | Move + fix (see register) | `docs/business/investor/communications/INVESTOR_UPDATE_TEMPLATE.md` |
| `docs/investor/legal/CONVERTIBLE_NOTE_GUIDE.md` | Archive | Archive (remove from maintained set) | `docs/archive/investor/legal/CONVERTIBLE_NOTE_GUIDE.md` |
| `docs/investor/legal/DUE_DILIGENCE_CHECKLIST.md` | Update | Move + update | `docs/business/investor/legal/DUE_DILIGENCE_CHECKLIST.md` |
| `docs/investor/legal/SAFE_AGREEMENT_GUIDE.md` | Archive | Archive (remove from maintained set) | `docs/archive/investor/legal/SAFE_AGREEMENT_GUIDE.md` |
| `docs/investor/legal/SHAREHOLDER_AGREEMENT.md` | Archive | Archive (remove from maintained set) | `docs/archive/investor/legal/SHAREHOLDER_AGREEMENT.md` |
| `docs/investor/legal/TERM_SHEET_GUIDE.md` | Archive | Archive (remove from maintained set) | `docs/archive/investor/legal/TERM_SHEET_GUIDE.md` |
| `docs/investor/pitch/DECK.md` | Fix | Move + fix (see register) | `docs/business/investor/pitch/DECK.md` |
| `docs/investor/pitch/EXECUTIVE_SUMMARY.md` | Fix | Move + fix (see register) | `docs/business/investor/pitch/EXECUTIVE_SUMMARY.md` |
| `docs/investor/pitch/FINANCIAL_PROJECTIONS.md` | Merge with finance/FINANCIAL_MODEL.md | Merge into finance/FINANCIAL_MODEL.md, then archive | `docs/archive/investor/pitch/FINANCIAL_PROJECTIONS.md` |
| `docs/investor/pitch/PITCH_DECK_OUTLINE.md` | Merge with investor/pitch/DECK.md | Merge into investor/pitch/DECK.md, then archive | `docs/archive/investor/pitch/PITCH_DECK_OUTLINE.md` |
| `docs/finance/FINANCIAL_CONTROLS.md` | Archive | Archive (remove from maintained set) | `docs/archive/finance/FINANCIAL_CONTROLS.md` |
| `docs/finance/FINANCIAL_MODEL.md` | Archive, or rebuild from plan prices | Archive (remove from maintained set) | `docs/archive/finance/FINANCIAL_MODEL.md` |
| `docs/finance/TAX_STRUCTURE.md` | Archive (update first if kept) | Archive (remove from maintained set) | `docs/archive/finance/TAX_STRUCTURE.md` |
| `docs/people/COMPENSATION.md` | Archive | Archive (remove from maintained set) | `docs/archive/people/COMPENSATION.md` |
| `docs/people/COMPENSATION_BANDS.md` | Archive | Archive (remove from maintained set) | `docs/archive/people/COMPENSATION_BANDS.md` |
| `docs/people/CULTURE.md` | Keep one page, or Archive | Move | `docs/business/people/CULTURE.md` |
| `docs/people/CULTURE_DECK.md` | Merge with people/CULTURE.md | Merge into people/CULTURE.md, then archive | `docs/archive/people/CULTURE_DECK.md` |
| `docs/people/EQUITY_PLAN.md` | Archive | Archive (remove from maintained set) | `docs/archive/people/EQUITY_PLAN.md` |
| `docs/people/HIRING_PLAN.md` | Archive | Archive (remove from maintained set) | `docs/archive/people/HIRING_PLAN.md` |
| `docs/people/ORG_CHART.md` | Archive | Archive (remove from maintained set) | `docs/archive/people/ORG_CHART.md` |
| `docs/people/PEOPLE_STRATEGY.md` | Archive | Archive (remove from maintained set) | `docs/archive/people/PEOPLE_STRATEGY.md` |
| `docs/people/REMOTE_WORK.md` | Archive | Archive (remove from maintained set) | `docs/archive/people/REMOTE_WORK.md` |
| `docs/patent/README.md` | Fix | Move + fix (see register) | `docs/business/patent/README.md` |
| `docs/patent/COMPETITIVE_PATENT_ANALYSIS.md` | Archive | Archive (remove from maintained set) | `docs/archive/patent/COMPETITIVE_PATENT_ANALYSIS.md` |
| `docs/patent/FILING_PACKAGE.md` | Update | Move + update | `docs/business/patent/FILING_PACKAGE.md` |
| `docs/patent/PATENT_STRATEGY.md` | Fix | Move + fix (see register) | `docs/business/patent/PATENT_STRATEGY.md` |
| `docs/patent/TRADE_SECRET_REGISTER.md` | Update | Move + update | `docs/business/patent/TRADE_SECRET_REGISTER.md` |
| `docs/patent/filings/FILING_TRACKER.md` | Fix (assignee) | Move + fix (see register) | `docs/business/patent/filings/FILING_TRACKER.md` |
| `docs/patent/prior_art/PRIOR_ART_SEARCH.md` | Update | Move + update | `docs/business/patent/prior_art/PRIOR_ART_SEARCH.md` |
| `docs/patent/provisional/PATENT_1_AI_PRICING.md` | Keep (concept) | Move | `docs/business/patent/provisional/PATENT_1_AI_PRICING.md` |
| `docs/patent/provisional/PATENT_2_REVENUE_SHARE.md` | Update | Move + update | `docs/business/patent/provisional/PATENT_2_REVENUE_SHARE.md` |
| `docs/patent/provisional/PATENT_3_DISCOVERY.md` | Update | Move + update | `docs/business/patent/provisional/PATENT_3_DISCOVERY.md` |
| `docs/patent/provisional/PATENT_4_SECTION_DATA_BINDING.md` | Keep (fix privilege label) | Move | `docs/business/patent/provisional/PATENT_4_SECTION_DATA_BINDING.md` |
| `docs/brand/BRAND_BOOK.md` | Update (canonical) | Move + update | `docs/business/brand/BRAND_BOOK.md` |
| `docs/brand/BRAND_GUIDELINES.md` | Merge with brand/BRAND_BOOK.md | Merge into brand/BRAND_BOOK.md, then archive | `docs/archive/brand/BRAND_GUIDELINES.md` |
| `docs/brand/COLOR_SYSTEM.md` | Keep | Move | `docs/business/brand/COLOR_SYSTEM.md` |
| `docs/brand/PR_STRATEGY.md` | Archive | Archive (remove from maintained set) | `docs/archive/brand/PR_STRATEGY.md` |
| `docs/brand/TYPOGRAPHY.md` | Keep | Move | `docs/business/brand/TYPOGRAPHY.md` |
| `docs/brand/VOICE_AND_TONE.md` | Keep (fix $29 example) | Move | `docs/business/brand/VOICE_AND_TONE.md` |

## New documents to add (outlines)

| New doc | Type | Outline | Closes |
|---|---|---|---|
| `docs/product/PRFAQ.md` | Explanation | Press release (one page: who, problem, how Nodbusiness solves it, quote, call to action) · External FAQ (pricing, payments go straight to sellers, safety, languages) · Internal FAQ (why 0% commission, unit economics at real prices, top risks, what we will not build) | F-063, F-008 |
| `docs/product/prd/PRD-direct-orders.md` | Reference | Problem · users · flow (request → price → pay seller → receipt → confirm/reject → expiry) · states and timers · edge cases (guest, rooms, stock) · metrics · non-goals (no escrow) | F-063 |
| `docs/product/prd/PRD-plan-billing.md` | Reference | Plans and prices (link `subscriptionPlans.ts`) · publish gate · Chapa and Stripe flows · renewal, grace, hide, day-10 removal · refunds · what each plan really unlocks | F-063, F-035, F-044, F-004 |
| `docs/getting-started/FIRST_SALE_WALKTHROUGH.md` | Tutorial | Local stack · `CHAPA_SECRET_KEY=SANDBOX` · buy a plan on the sandbox page · add a payment account · publish · place a guest order · confirm | F-109 |
| `docs/reference/config/SECRETS.md` | Reference | One table of every GitHub and Render secret (name, used by, required?, how to rotate), including `JOBS_SECRET` and `DEMO_DATABASE_URL`; replaces three overlapping pages | F-055, F-058 |
| `docs/reference/api/ASYNCAPI.md` (+ `asyncapi.yaml`) | Reference | Socket.IO channels and events; outbound business webhook events (once built) with signature scheme | F-061, F-023 |
| `docs/architecture/decisions/ADR-0xx-no-funds-held.md` | Explanation | Context (licensing, chargebacks), decision (direct buyer→seller payment), consequences (no buyer protection, dispute tooling needed), status | Docs-A finding on missing ADR |
| `docs/trust-safety/APPEALS.md` | How-to | Who can appeal, how (in-app or email until a route exists), time limit, who decides, what the user is told | F-060 |
| `CHANGELOG.md` | Reference | Keep a Changelog sections per production deploy (Added / Changed / Deprecated / Removed / Fixed / Security) | Lead finding on missing changelog |

## Templates

Put each in `docs/templates/`. They are short on purpose.

### ADR template — `docs/templates/ADR.md`

```markdown
# ADR-NNN: <decision in a short phrase>

- Status: proposed | accepted | superseded by ADR-MMM
- Date: YYYY-MM-DD
- Owner: @handle
- Related: PR link, PRD, RFC

## Context
What forces are at play (technical, legal, cost, people)? Link evidence (file:line, metrics).

## Decision
The choice, stated in one or two sentences.

## Options considered
| Option | Pros | Cons |
|---|---|---|

## Consequences
What becomes easier, what becomes harder, what we must now do (tests, docs, migrations).

## Revisit when
The signal that should make us reopen this (scale, law, cost).
```

### PRD template — `docs/templates/PRD.md`

```markdown
# PRD-NNN: <feature>

- Status: draft | approved | shipped | retired · Owner: @handle · Last reviewed: YYYY-MM-DD
- PR/FAQ: link · Feature flag: `name` · Plans: which plans get it

## Problem and evidence
Who has the problem, how we know (interviews, data), and why now.

## Users and jobs to be done

## User flow
Numbered steps, plus a state diagram if there are states.

## Requirements
| ID | Requirement | Priority (must/should/could) | Acceptance test |
|---|---|---|---|

## Non-goals

## Privacy, safety and abuse review
What personal data, who can see it, how it can be abused, how we stop it.

## Metrics
Primary metric, guardrail metrics, how measured (event names).

## Rollout and rollback
Flag plan, migration plan, how to turn it off.

## Open questions
```

### RFC template — `docs/templates/RFC.md`

```markdown
# RFC: <title>

- Author: @handle · Status: draft | in review | accepted | rejected · Review by: YYYY-MM-DD

## Summary
One paragraph.

## Motivation
Problem, evidence, who is affected.

## Detailed design
APIs, data model and migration, sequence diagram, failure modes.

## Security and privacy
Threats (STRIDE), data handled, access rules.

## Alternatives
## Rollout, testing and observability
## Unresolved questions
## Decision
Filled in when closed; link the resulting ADR.
```

### API endpoint template — `docs/templates/API_ENDPOINT.md`

```markdown
# <METHOD> /api/<path>

- Status: stable | beta | deprecated (Sunset: YYYY-MM-DD) · Since: API-Version 1
- Auth: none | user | business owner | admin · Plan: any | premium+ | pro
- Rate limit: N per window per user/IP · Idempotent: yes/no (key: `Idempotency-Key`)
- Source: backend/routes/<file>.ts:<line>

## Request
Path params · query params · body schema (link to OpenAPI component) · example

## Responses
| Status | When | Body |
|---|---|---|
| 200 | | |
| 4xx | | `{ "error": "...", "code": "...", "request_id": "..." }` |

## Side effects
DB writes, emails, socket events, webhooks emitted.

## Example
curl with placeholder token (`Bearer <token>`).

## Changelog
```

### Runbook template — `docs/templates/RUNBOOK.md`

```markdown
# Runbook: <symptom, e.g. "Chapa webhooks failing">

- Severity guide: SEV-n · Owner: @handle · Last tested: YYYY-MM-DD

## Signals
Alert name, dashboard link, log query, `/health` field.

## Impact
Who is affected and how badly.

## Diagnose
1. Step with exact command or console link.
2. ...

## Mitigate
Fastest safe action first (feature flag, rollback, pause job).

## Fix and verify
## Communicate
Status page / email template; who must be told (regulator within 72 hours if personal data — see security-privacy/).

## Follow-up
Link the postmortem.
```

### Postmortem template — `docs/templates/POSTMORTEM.md`

Blameless, after Google SRE practice.

```markdown
# Postmortem: <title> (YYYY-MM-DD)

- Severity: SEV-n · Duration: start → end (UTC) · Author: @handle · Status: draft | reviewed

## Summary
Two or three sentences a customer could read.

## Impact
Users, businesses, orders or payments affected; data exposed (yes/no, what).

## Timeline (UTC)
| Time | Event |
|---|---|

## Root cause and contributing factors
## What went well / what went badly / where we got lucky
## Action items
| Action | Type (prevent/detect/mitigate) | Owner | Due | Issue |
|---|---|---|---|---|

## Lessons
```
