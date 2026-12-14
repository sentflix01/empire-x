# 02 — Best-practice benchmark

> Researched 2026-12-09 with web search. Every claim about a company or standard cites a public URL (full list at the end). Where a company's internal practice is not public, the entry says so instead of guessing. Some sources could only be read as search excerpts (owasp.org, mondaq.com, lawlab.africa were not reachable from the audit sandbox); those entries are marked in the text.

## How to use this file

1. Sections 1–4 explain each practice: what it is, who uses it publicly (with the source), **why it matters for Nodbusiness**, and a one-line "what good looks like".
2. Section 5 is the comparison table: practice → public example → what to check in this repo → **status here (Present / Partial / Missing / N/A)** → gap, with links to findings (`NB-NNN`, see `06-FINDINGS-REGISTER.md`).
3. Practices that do not fit this app today (native-mobile MASVS, RTL, KYC/AML, super-app mini-programs) are kept but marked **N/A**, with the trigger that would make them relevant.

**Result at a glance:** 3 Present · 31 Partial · 9 Missing · 3 N/A out of 46 practices. The project has *started* almost everything; the pattern is "partial and drifting", not "absent".

## 1. Documentation

### 1.1 Diátaxis
- **What:** A documentation framework that splits docs into four kinds: tutorials, how-to guides, reference, and explanation. Created by Daniele Procida (https://diataxis.fr/).
- **Who:** Canonical adopted it for Ubuntu documentation (https://ubuntu.com/blog/diataxis-a-new-foundation-for-canonical-documentation). Cloudflare said Diátaxis "became our north star for information architecture" when it rebuilt its developer docs (https://blog.cloudflare.com/new-dev-docs/). Gatsby's contributing docs say their structure is based on it (https://www.gatsbyjs.com/contributing/docs-templates).
- **Why here:** `docs/` has many folders, with ops, product, compliance, and how-to material mixed together. Diátaxis gives a test for each page: who reads it, and for what purpose.
- **Good looks like:** Each doc can be labelled as one of tutorial, how-to, reference, or explanation; reference pages (API, env vars) carry no narrative; the README index is organised by reader need.

### 1.2 Google developer documentation style guide
- **What:** Google's public editorial guide for developer docs. It asks for second person, active voice, sentence-case headings, and descriptive link text, and it keeps a word list (https://developers.google.com/style). Google made the guide public in 2017 to support external contributors (https://developers.googleblog.com/2017/09/making-google-developers-documentation.html).
- **Who:** Google developer docs. Recent changes are listed at https://developers.google.com/style/whats-new.
- **Why here:** English is the source language for Amharic translation. Plain, literal wording translates more cleanly.
- **Good looks like:** `CONTRIBUTING.md` or `docs/ENGINEERING_STANDARDS.md` names a style guide; headings use sentence case; no "click here" links.

### 1.3 Microsoft Writing Style Guide
- **What:** Microsoft's guide to style and terminology for technical writing (https://learn.microsoft.com/en-us/style-guide/welcome/). Its change log is at https://learn.microsoft.com/en-us/style-guide/welcome/whats-new.
- **Who:** Microsoft product and Learn content.
- **Why here:** A second reference for UI microcopy (buttons, errors) in the storefront and the social features.
- **Good looks like:** UI strings in `frontend-next/locales/en.json` follow one guide consistently; error messages say what happened and what to do next.

### 1.4 Google engineering practices: code review
- **What:** Google's public code review guide. The main rule: approve a change once it clearly improves overall code health, even if it isn't perfect. Reviewers should watch for over-engineering (https://google.github.io/eng-practices/review/reviewer/standard.html, https://google.github.io/eng-practices/review/reviewer/looking-for.html).
- **Who:** Google publishes it at https://google.github.io/eng-practices/review/. It is expanded in *Software Engineering at Google*, ch. 9 (https://abseil.io/resources/swe-book/html/ch09.html).
- **Why here:** A small team needs a short, written review standard. That matters most for authorization, payment, and migration changes.
- **Good looks like:** `CONTRIBUTING.md` defines the review standard; the PR template has checklist items for tests, docs, and security; required reviewers are set for `backend/routes` payment and webhook paths.

### 1.5 Google SRE book: on-call, playbooks, postmortems, SLOs
- **What:** Google's public SRE books cover these topics:
  - Being On-Call (https://sre.google/sre-book/being-on-call/; Workbook ch. 8: https://sre.google/workbook/on-call/).
  - Postmortem Culture: "a blameless postmortem... must focus on identifying the contributing causes of the incident without indicting any individual or team" (https://sre.google/sre-book/postmortem-culture/; https://sre.google/workbook/postmortem-culture/).
  - Service Level Objectives (https://sre.google/sre-book/service-level-objectives?hl=id, chapter 4; Workbook: https://sre.google/workbook/implementing-slos/).
  - An example error budget policy (https://sre.google/workbook/error-budget-policy/).
  - Google's Incident Management Guide says up-to-date playbooks "can speed up incident response significantly" (https://sre.google/resources/practices-and-processes/incident-management-guide/).
- **Who:** Google SRE (public books).
- **Why here:** The app is live with paid subscriptions and messaging. It needs written on-call duties, playbooks per alert, blameless postmortems, and user-facing SLOs.
- **Good looks like:** `docs/operations/ON_CALL.md` defines rotation and escalation; `RUNBOOKS.md` has one entry per alert, with mitigation steps; `POSTMORTEM_TEMPLATE.md` is blameless and has action items with owners; `docs/infrastructure/SLO.md` gives SLIs, targets, and an error budget policy.

### 1.6 Amazon Working Backwards (PR/FAQ) and narrative memos
- **What:** Teams write a short press release and FAQ before they build anything. Amazon's own article says the press release portion is "a few paragraphs, always less than one page" (https://www.aboutamazon.com/md/news/workplace/an-insider-look-at-amazons-culture-and-processes). AWS describes writing the PR "before requesting a budget or writing code" (https://aws.amazon.com/executive-insights/content/product-management-at-amazon/).
  - Secondary sources: Colin Bryar's PR/FAQ guide (https://coda.io/@colin-bryar/working-backwards-how-write-an-amazon-pr-faq); the six-page limit and silent-reading meetings (https://commoncog.com/working-backwards/, https://a16z.com/podcast/amazon-narratives-memos-working-backwards-from-release-more/).
  - The exact internal templates and approval gates are **not public** beyond these accounts.
- **Who:** Amazon / AWS.
- **Why here:** It is a cheap way to test new features (marketplace, groups, subscriptions tiers) with users in Ethiopia before the team commits build time.
- **Good looks like:** Major product bets in `docs/product/` begin with a customer-facing PR plus FAQ (who, problem, price in ETB/USD, top objections).

### 1.7 C4 model
- **What:** Architecture diagrams at four zoom levels: context, container, component, and code. Created by Simon Brown (https://c4model.com/; FAQ: https://c4model.com/faq).
- **Who:** Brown reports teaching it to 10,000+ people (https://c4model.com/). Named corporate adopters: **not public** on the official site.
- **Why here:** It shows the backend, frontend, Postgres, Redis, Socket server, Stripe, Chapa, and storage in one consistent picture.
- **Good looks like:** `docs/architecture/C4.md` has at least a Context diagram and a Container diagram; every external system (Stripe, Chapa, email/SMS, CDN) appears; diagrams match the deployment in `render.yaml` and the Vercel config.

### 1.8 arc42
- **What:** An open template for architecture documentation with 12 sections (goals, constraints, context, solution strategy, building blocks, runtime, deployment, crosscutting concepts, decisions, quality, risks, glossary). Every section is optional (https://arc42.org/overview, https://docs.arc42.org/home/).
- **Who:** Open source since 2005 (https://arc42.org/contact/). Named company adopters: **not public** in the sources I found.
- **Why here:** It is a checklist for finding gaps in `docs/architecture/` (for example, quality requirements and risks/tech debt).
- **Good looks like:** Architecture docs cover quality goals, constraints, a deployment view, crosscutting concepts (authentication, i18n, money), and risks (`docs/operations/TECHNICAL_DEBT.md`).

### 1.9 ADRs (Michael Nygard; adr.github.io / MADR)
- **What:** Short records of significant decisions. Nygard's 2011 format is Title, Status, Context, Decision, Consequences (format described at https://faq.arc42.org/questions/C-9-3/; overview: https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html). MADR is the Markdown template set from the ADR GitHub organisation (https://adr.github.io, https://adr.github.io/madr, https://github.com/adr/madr).
- **Who:** GOV.UK publishing repos (https://docs.publishing.service.gov.uk/repos/content-publisher/adr/0001-record-architecture-decisions.html); Microsoft's Code-With Engineering Playbook (https://playbook.microsoft.com/code-with-engineering/design/design-reviews/decision-log/doc/adr/0001-record-architecture-decisions/).
- **Why here:** `AGENTS.md` requires durable decisions in `project-brain/DECISIONS.md`. Decisions are also spread across `docs/architecture/ADR.md` and `docs/decisions/*.md`.
- **Good looks like:** There is one canonical decision log; each record has Status, Context, Decision, and Consequences, plus a date; superseded records link to their replacement; there are no conflicting copies.

### 1.10 RFC / design-doc processes
- **What:** Written proposals that are reviewed before substantial changes.
  - **Google design docs:** informal, with no strict template; about 10–20 pages for a larger project (Malte Ubl: https://www.industrialempathy.com/posts/design-docs-at-google/).
  - **Rust RFCs:** for "substantial" changes, via a PR to the RFC repo, a shepherd, and a sub-team decision (https://rust-lang.github.io/rfcs/; https://rust-lang.github.io/rfcs/0002-rfc-process.html).
  - **Oxide RFD:** states run prediscussion → ideation → discussion → published → committed / abandoned (https://oxide.computer/blog/rfd-1-requests-for-discussion; https://rfd.shared.oxide.computer/rfd/0001).
  - **Uber RFCs:** described by Gergely Orosz (https://blog.pragmaticengineer.com/scaling-engineering-teams-via-writing-things-down-rfcs/). Uber's current internal tooling is **not public** beyond that account.
- **Why here:** Payment, messaging, and data-deletion changes are high-risk. A lightweight written proposal catches problems before code exists.
- **Good looks like:** Cross-cutting changes start from a template (problem, goals/non-goals, design, alternatives, security/privacy, rollout/rollback), linked from the PR; an `implementation plan/` or `note/` doc carries a status.

### 1.11 OpenAPI and AsyncAPI
- **What:**
  - OpenAPI is a machine-readable description of HTTP APIs. 3.1 aligns with JSON Schema 2020-12, and the HTML at spec.openapis.org is authoritative (https://spec.openapis.org/oas/v3.1.1).
  - AsyncAPI does the same for event-driven APIs, including WebSocket. Version 3.0 separates operations from channels and adds request/reply (https://www.asyncapi.com/docs/reference/specification/v3.0.0; https://www.asyncapi.com/blog/release-notes-3.0.0).
- **Who:** OpenAPI Initiative / Linux Foundation; AsyncAPI Initiative.
- **Why here:** The REST API needs OpenAPI. Socket.IO messaging and notification events (`backend/socket.ts`) are the natural fit for AsyncAPI.
- **Good looks like:** `docs/backend/openapi.json` is generated from or validated against routes in CI; it declares a version, auth schemes, error schemas, and examples; socket events are documented with their payload schemas.

### 1.12 Public API docs used as exemplars

#### Stripe
- **What:** Date-based API versions. Since 2024-09-30.acacia, monthly releases carry no breaking changes, and major releases may break. Stripe recommends pinning the version in code, and webhook endpoints have their own version (https://docs.stripe.com/api/versioning, https://docs.stripe.com/upgrades, https://docs.stripe.com/api-versions).
- **Why here:** The app is a Stripe client. Pin the API version and the webhook endpoint version.
- **Good looks like:** The Stripe client is constructed with an explicit `apiVersion`; the webhook endpoint version matches the SDK.

#### Meta Graph API
- **What:** Each version stays available "for at least 2 years". Older versions can be called only if the app already called them (https://developers.facebook.com/docs/graph-api/guides/versioning/; changelog: https://developers.facebook.com/docs/graph-api/changelog/versions).
- **Why here:** A model for a public deprecation window.
- **Good looks like:** Any public or partner API states a minimum support window.

#### Telegram Bot API
- **What:** A single reference page, plus a dated public changelog (https://core.telegram.org/bots/api-changelog).
- **Why here:** Telegram is widely used in Ethiopia, so a bot or notification channel is plausible.
- **Good looks like:** API changes appear in a dated changelog.

#### LinkedIn Marketing API
- **What:** Monthly versions, each supported for at least one year. The version is sent in a header, and LinkedIn "will not default you to the latest version" (https://learn.microsoft.com/en-us/linkedin/marketing/versioning). Engineering write-up: https://engineering.linkedin.com/blog/2022/-under-the-hood--how-we-built-api-versioning-for-linkedin-market.
- **Good looks like:** If the app exposes a partner API (for example the showroom external API in `docs/decisions/showroom-external-api-decisions.md`), callers must send an explicit version.

#### Amazon Selling Partner API
- **What:** A public deprecation schedule listing a deprecation date and a removal date per API, plus release notes (https://developer-docs.amazon.com/sp-api/docs/sp-api-deprecations; https://developer-docs.amazon.com/sp-api/docs/sp-api-release-notes).
- **Good looks like:** A deprecations table with removal dates.

#### Alibaba Open Platform
- **What:** I could not find the official Alibaba.com open-platform docs through search. Only Alibaba Cloud OpenAPI docs appeared: per-operation pages cover throttling, error codes, and change history (https://www.alibabacloud.com/help/en/openapi/api-overview). A third-party connector describes HMAC-SHA256 request signing and App Key/Secret (https://apps.odoo.com/apps/modules/18.0/alibaba_store_management).
- **Status:** The Alibaba.com seller API specifics are **NEEDS VERIFICATION** (primary source not found).

### 1.13 Semantic Versioning
- **What:** MAJOR.MINOR.PATCH. Bump MAJOR for incompatible API changes. A project "MUST declare a public API" (https://semver.org/).
- **Who:** npm ecosystem convention, used by this repo's dependencies.
- **Why here:** It gives meaningful version numbers for releases, the public/partner API, and shared packages.
- **Good looks like:** `package.json` versions and git tags follow SemVer; breaking API changes bump the major version or the API version path.

### 1.14 Keep a Changelog
- **What:** A human-written changelog. Newest entries go first, with sections Added / Changed / Deprecated / Removed / Fixed / Security and dated releases (https://keepachangelog.com/en/1.1.0/).
- **Why here:** There are currently several changelogs: `project-brain/CHANGELOG.md` and `docs/operations/CHANGE_LOG.md`.
- **Good looks like:** One canonical `CHANGELOG.md` with an `Unreleased` section and dated versions; user-visible and security changes are called out.

### 1.15 Conventional Commits
- **What:** `<type>[scope]: <description>`. `fix` maps to PATCH and `feat` to MINOR, and a `BREAKING CHANGE` footer marks a major change (https://raw.githubusercontent.com/conventional-commits/conventionalcommits.org/refs/heads/master/content/v1.0.0/index.md; overview: https://en.wikipedia.org/wiki/Conventional_Commits_Specification).
- **Why here:** Changelogs and release notes can be generated automatically, and the history is easier to audit.
- **Good looks like:** `CONTRIBUTING.md` mandates the format; commitlint or a PR-title check runs in `.github/workflows/ci.yml`.

### 1.16 API deprecation signalling (Stripe, Graph API, RFC 8594, RFC 9745)
- **What:**
  - RFC 8594 defines the `Sunset` header: an HTTP-date after which a resource is likely to stop responding. It is Informational (https://www.rfc-editor.org/rfc/rfc8594).
  - RFC 9745 (Standards Track, March 2025) defines the `Deprecation` response header and a `deprecation` link relation. A Sunset value must not be earlier than the Deprecation value (https://www.rfc-editor.org/rfc/rfc9745; https://datatracker.ietf.org/doc/rfc9745/).
  - Company practice: Stripe's pinned versions (above) and Meta's at-least-two-year window (above).
- **Why here:** Mobile/PWA clients and partner integrations can lag behind web deploys. Deprecated endpoints need a signal that machines can read.
- **Good looks like:** `docs/architecture/API_VERSIONING.md` defines the policy; deprecated routes emit `Deprecation` and `Sunset` headers plus `Link: rel="deprecation"`; middleware and tests verify the headers.

---

## 2. Engineering and operations

### 2.1 AWS Well-Architected Framework (six pillars)
- **What:** Six pillars: operational excellence, security, reliability, performance efficiency, cost optimization, and sustainability (https://aws.amazon.com/blogs/apn/the-6-pillars-of-the-aws-well-architected-framework/ — note the URL slug on some locales still says "5 pillars"; sustainability pillar: https://docs.aws.amazon.com/wellarchitected/latest/sustainability-pillar/sustainability-pillar.html; definitions: https://docs.aws.amazon.com/wellarchitected/latest/framework/definitions.html).
- **Who:** AWS and its customers. The framework is vendor-neutral enough to use as a review lens for Render, Vercel, and Supabase deployments.
- **Why here:** It is a structured way to review a small live stack: backups/DR, cost, scaling, and security.
- **Good looks like:** `docs/PRODUCTION_READINESS_SCORECARD.md` or `docs/infrastructure/*` scores the app against each pillar, with owners and dates.

### 2.2 Twelve-Factor App
- **What:** Config is stored in environment variables, never hard-coded (https://12factor.net/config). Backing services are attached resources reached by URL or credentials held in config (https://12factor.net/backing-services). Index: https://12factor.net/.
- **Why here:** The same Express and Next.js code is deployed to several hosts (Render, Vercel, Supabase), and a demo workspace exists.
- **Good looks like:** All config is read from env and validated at boot; `.env.example` templates exist; no secrets live in code or docs (compare `GITHUB_SECRETS_COPY_PASTE.md` at the repo root); dev, staging, and prod differ only by env.

### 2.3 DORA metrics
- **What:** Software delivery performance metrics. The original four are deployment frequency, lead time for changes, change failure rate, and time to restore. DORA now lists five (https://dora.dev/guides/dora-metrics-four-keys). A fifth, deployment rework rate, was added in 2024 per IBM's secondary summary (https://www.ibm.com/think/topics/dora-metrics).
- **Who:** Google Cloud's DORA research programme.
- **Why here:** These are cheap health signals for a small team. They can be computed from GitHub Actions and deploy history.
- **Good looks like:** A doc or dashboard tracks at least deploy frequency, lead time, change failure rate, and restore time, sourced from `.github/workflows/deploy.yml` runs and incident logs.

### 2.4 SLO / SLI / error budgets
- **What:** An SLI is a measured service level. An SLO is "a target value or range of values for a service level that is measured by an SLI" (https://sre.google/sre-book/service-level-objectives?hl=id). An error budget policy says what happens when the budget is spent. Google's example: if one outage class consumes more than 20% of the quarterly budget, it gets a P0 planning item (https://sre.google/workbook/error-budget-policy/). See also https://cloud.google.com/blog/products/gcp/building-good-slos-cre-life-lessons/.
- **Why here:** User-visible journeys need explicit targets: checkout, order placement, message delivery, feed load, and Chapa/Stripe webhook processing.
- **Good looks like:** `docs/infrastructure/SLO.md` and `docs/support/SLO.md` agree; each SLO names its SLI query/source, window, and target; burn-rate alerts exist in `MONITORING.md`; there is a written error budget policy.

### 2.5 Incident management and blameless postmortems
- **What:**
  - Google SRE (above).
  - PagerDuty open-sourced a cut-down version of its internal incident response docs. They are based on the Incident Command System, with an Incident Commander role, severity definitions, and postmortems (https://response.pagerduty.com; https://response.pagerduty.com/about/).
  - Atlassian's handbook: blameless postmortems for every incident of severity 2 or higher, each tracked as a Jira issue with an approver (https://www.atlassian.com/incident-management/handbook/postmortems; https://www.atlassian.com/incident-management/postmortem/blameless). Atlassian's support docs advise drafting the review within two days (https://support.atlassian.com/jira-service-management-cloud/docs/post-incident-review-best-practices/).
- **Why here:** Payments, messaging, and moderation incidents directly affect user trust.
- **Good looks like:** `docs/operations/SEVERITY_LEVELS.md` defines SEV levels with examples; `INCIDENT_RESPONSE.md` names the IC, comms, and scribe roles; postmortems are required above a threshold and stored with action items and owners; `docs/support/CRISIS_COMMUNICATION.md` covers status-page and user comms.

### 2.6 OpenTelemetry
- **What:** A vendor-neutral standard and SDKs for traces, metrics, and logs. The Node SDK auto-instruments Express and is loaded with `--require ./instrumentation.js` (https://opentelemetry.io/docs/instrumentation/js/getting-started/nodejs/).
  - Defaults per Google Cloud's guide: OTLP export and W3C Trace Context propagation (https://docs.cloud.google.com/trace/docs/setup/nodejs).
  - Node logs support was reported as still maturing (https://docs.dynatrace.com/docs/ingest-from/opentelemetry/walkthroughs/nodejs). **NEEDS VERIFICATION** against the current OTel status page.
- **Why here:** One request trace should cover browser → Next.js → Express → Postgres → Stripe/Chapa. `frontend-next/instrumentation.ts` already exists as a hook point.
- **Good looks like:** Trace IDs propagate across services and appear in structured logs; the error tracker links to traces; no PII appears in span attributes.

---

## 3. Security, privacy, and trust

### 3.1 OWASP ASVS 5.0
- **What:** The Application Security Verification Standard. 5.0.0 was released 30 May 2025. It has three cumulative levels (L1 ⊂ L2 ⊂ L3), and v5 rebalances L1 to be easier to reach (https://owasp.org/www-project-application-security-verification-standard/; https://github.com/OWASP/ASVS; secondary: https://softwaremill.com/whats-new-in-asvs-5-0/).
- **Who:** OWASP project page lists users and supporters (https://owasp.org/projects/asvs?tab=asvs-users).
- **Why here:** The repo's `security-audit` skill already targets ASVS 5.0 L2, and L3 for payment paths.
- **Good looks like:** A requirement-by-requirement checklist (V-numbers) with pass, fail, or N/A, plus evidence links; payment and webhook code is mapped to L3 items.

### 3.2 OWASP Top 10:2025
- **What:** The 2025 list (https://owasp.org/Top10/2025/0x00_2025-Introduction/):
  - A01 Broken Access Control
  - A02 Security Misconfiguration
  - A03 Software Supply Chain Failures (new)
  - A04 Cryptographic Failures
  - A05 Injection
  - A06 Insecure Design
  - A07 Authentication Failures
  - A08 Software or Data Integrity Failures
  - A09 Security Logging & Alerting Failures
  - A10 Mishandling of Exceptional Conditions (new)
  
  Ordering confirmed via https://www.theregister.com/2025/11/11/new_owasp_top_ten_broken/ and https://orca.security/resources/blog/owasp-top-10/.
- **Why here:** Multi-tenant merchant data plus social content makes A01 the dominant risk. A03 and A10 call for dependency hygiene and correct error handling.
- **Good looks like:** Each category maps to concrete controls and tests in `docs/architecture/THREAT_MODEL.md` / `docs/backend/SECURITY.md`; Dependabot is on (`.github/dependabot.yml`); a central Express error handler does not leak stack traces.

### 3.3 OWASP API Security Top 10 (2023)
- **What:** API1 Broken Object Level Authorization (BOLA) is #1. The 2023 edition was released June 2023 (https://owasp.org/www-project-api-security/; secondary: https://www.imperva.com/blog/understanding-the-owasp-api-security-top-10-why-bola-is-the-number-one-risk-for-apis/, https://akamai.com/blog/security/owasp-top-10-api-security-risks-2023-edition).
- **Why here:** Orders, carts, messages, group membership, stories, and store admin routes are all object-ID based.
- **Good looks like:** Every `/:id` route in `backend/routes` checks ownership or membership server-side; there are tests that try another user's IDs; function-level admin checks (API5 BFLA) are in middleware.

### 3.4 OWASP Top 10 for LLM Applications 2025
- **What:** The OWASP GenAI list, dated Nov 2024. LLM01 is Prompt Injection, and System Prompt Leakage and Vector/Embedding Weaknesses are new (https://genai.owasp.org/resource/owasp-top-10-for-llm-applications-2025/; https://genai.owasp.org/2024/11/17/owasp-reveals-2025-top-10-risks-for-llms-new-sponsorship-program/).
- **Why here:** Applicable only if the AI assistant or tour guide is live. Planning docs exist (`docs/product/AI_ASSISTANT.md`, `note/2026-10-19-ai-tour-guide-discovery.md`).
- **Good looks like:** Model output is treated as untrusted; the assistant has no direct DB or write tools without authorization checks; there is no secret in the system prompt; rate limits and cost caps are in place.

### 3.5 OWASP MASVS (mobile only)
- **What:** The Mobile Application Security Verification Standard, v2.x, part of OWASP MAS (https://owasp.org/mas; https://github.com/OWASP/masvs).
- **Why here:** **Not applicable to a web/PWA.** It becomes relevant only if a native or wrapped app ships (see `docs/architecture/MOBILE_STRATEGY.md`).
- **Good looks like:** The audit records "N/A — web/PWA"; it is revisited if a store app is planned.

### 3.6 STRIDE threat modelling (Microsoft)
- **What:** Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege. It is applied per element of a data-flow diagram (https://learn.microsoft.com/azure/security/develop/threat-modeling-tool-threats; SDL guidance: https://www.microsoft.com/en-us/securityengineering/sdl/practices/secure-by-design).
- **Why here:** Trust boundaries include the browser, Express, Postgres, the Socket server, Stripe and Chapa webhooks, and file uploads.
- **Good looks like:** `docs/architecture/THREAT_MODEL.md` has a DFD with trust boundaries and per-element STRIDE threats, each with mitigation and status; it is updated when payments or messaging change.

### 3.7 Secrets management
- **What:** The OWASP Secrets Management Cheat Sheet covers centralised storage, least privilege, rotation, revocation, auditing, and detecting leaked secrets (https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html).
- **Why here:** The app holds Stripe keys, Chapa secret and webhook keys, DB URLs, and JWT secrets across Render, Vercel, and GitHub. The repo root contains `GITHUB_SECRETS_COPY_PASTE.md` and `GITHUB_SECRETS_SETUP.md`, which should be inspected for live values.
- **Good looks like:** No secrets are in git history or docs; secret scanning runs in CI; a rotation runbook exists; webhook secrets differ per environment.

### 3.8 SBOM (CISA; CycloneDX / SPDX) and SLSA
- **What:**
  - CISA's SBOM Minimum Elements name SPDX and CycloneDX as the formats. The 2025 draft is at https://www.cisa.gov/sites/default/files/2025-08/2025_CISA_SBOM_Minimum_Elements.pdf, and the original NTIA baseline at https://www.ntia.doc.gov/files/ntia/publications/sbom_minimum_elements_report.pdf.
  - Secondary reporting says a 2026 final version was published on 29 July 2026 (https://fossa.com/blog/cisa-releases-2026-minimum-sbom-elements/). **NEEDS VERIFICATION** on cisa.gov.
  - SLSA build levels: L1 provenance exists, L2 signed provenance from a hosted build platform, L3 hardened build platform (https://slsa.dev/spec/v1.0/onepage; https://slsa.dev/spec/v1/levels).
- **Why here:** A03:2025 (supply chain) applies. There are two npm trees (backend and frontend-next).
- **Good looks like:** CI generates a CycloneDX or SPDX SBOM per release; lockfiles are committed; GitHub Actions are pinned to SHAs; build provenance is recorded (SLSA L1–L2 is realistic for a small team).

### 3.9 GDPR (reference model for "global later")
All article text references: https://www.legislation.gov.uk/eur/2016/679/ (UK-retained copy of the EU text), or EUR-Lex.
- **Art. 5 — principles:** lawfulness/fairness/transparency, purpose limitation, minimisation, accuracy, storage limitation, integrity/confidentiality, and accountability (https://www.legislation.gov.uk/eur/2016/679/article/5/adopted/data.html).
- **Art. 15 / 17 / 20 — rights:** access, erasure, and portability ("structured, commonly used, machine-readable"). Chapter III: https://www.legislation.gov.uk/eur/2016/679/chapter/III/section/3/adopted/data.html.
- **Art. 25 — by design and by default:** only data necessary for each purpose (https://www.legislation.gov.uk/eur/2016/679/article/25/adopted/data.html; EDPB Guidelines 4/2019: https://edpb.europa.eu/sites/default/files/consultation/edpb_guidelines_201904_dataprotection_by_design_and_by_default.pdf).
- **Art. 28 — processor contracts / DPAs:** Chapter IV, https://www.legislation.gov.uk/eur/2016/679/chapter/IV/section/1/adopted/data.html.
- **Art. 30 — records of processing:** has an under-250-employee exemption with exceptions (https://www.legislation.gov.uk/eur/2016/679/article/30/data.html; Irish DPC guidance: https://dataprotection.ie/en/dpc-guidance/records-of-processing-article-30-guidance).
- **Art. 32 — security of processing:** encryption/pseudonymisation, plus regular testing (https://www.legislation.gov.uk/eur/2016/679/article/32/data.htm?view=plain; NCSC: https://www.ncsc.gov.uk/guidance/gdpr-security-outcomes).
- **Art. 33 — breach notification:** to the supervisory authority without undue delay and, where feasible, within 72 hours; all breaches documented (https://www.legislation.gov.uk/eur/2016/679/article/33/adopted/data.html).
- **Why here:** It is the global baseline, and Ethiopia's law closely mirrors it (see 3.10).
- **Good looks like:** `docs/compliance/GDPR_AUDIT.md` maps each article to code and process; export and delete endpoints exist and are tested (see `docs/decisions/account-deletion-decisions.md`); a RoPA exists; DPAs with Stripe, Chapa, hosting, and email are recorded (`docs/legal/DPA_TEMPLATE.md`); a 72-hour breach runbook exists.

### 3.10 Ethiopia — Personal Data Protection Proclamation No. 1321/2024
- **Primary text:** Negarit Gazeta PDF mirrored by DataGuidance (https://www.dataguidance.com/sites/default/files/personal_data_protection_proclamation_1321-2024.pdf). I could not open it in this session.
- **What is publicly reported (secondary sources):**
  - **Regulator:** The Ethiopian Communications Authority (ECA) is the supervisory authority. The law is reported in force from 24 July 2024 (https://www.michalsons.com/blog/the-ethiopian-data-protection-law/75488; https://cipit.strathmore.edu/?p=4868).
  - **Registration:** Controllers and processors must register with the ECA before processing (reported Arts. 33–38). The certificate is reportedly valid 2 years, and details are left to an ECA directive (https://tazalegal.com/ethiopias-new-personal-data-protection-proclamation-no-1321-2024/; https://www.mondaq.com/privacy-protection/1766200/ethiopian-personal-data-protection-law-proclamation-13212024-business-compliance-guide). **NEEDS VERIFICATION** (article numbers, validity period).
  - **Data subject rights:** be informed, access, rectification, erasure (in certain circumstances), restriction, objection, portability, and not to be subject to automated decisions. Rights reportedly survive up to 10 years after death (https://www.michalsons.com/blog/the-ethiopian-data-protection-law/75488; https://mehrteableul.com/insight/legal-update-on-personal-data-protection-under-the-ethiopian-regime/). **NEEDS VERIFICATION** (exact articles and exceptions).
  - **Cross-border transfer:** The controller must show the ECA that the destination is adequate. Sensitive data reportedly needs prior ECA authorisation, and there are reports of a local-storage expectation (https://tazalegal.com/ethiopias-new-personal-data-protection-proclamation-no-1321-2024/; https://www.kiyalaw.com/insights/data-protection-proclamation-1321-2024-legal-update/). **NEEDS VERIFICATION** — this matters directly because the stack is hosted outside Ethiopia (Render, Vercel, Supabase).
  - **Breach notification:** to the ECA within 72 hours (reasons required if late), and to data subjects within 72 hours unless exceptions apply (for example, encryption); a processor informs the controller without undue delay (https://www.kiyalaw.com/insights/data-protection-proclamation-1321-2024-legal-update/; https://tazalegal.com/ethiopias-new-personal-data-protection-proclamation-no-1321-2024/). **NEEDS VERIFICATION** on whether the subject-notice deadline really is 72 hours.
  - **Penalties:** reportedly up to 4% of worldwide turnover for some violations (secondary). **NEEDS VERIFICATION**.
  - **Enforcement status:** One analysis reports that as of July 2026 the ECA had not issued the implementing directives (registration, breach notification, DPIA, cross-border), had opened no registration channel, and had taken no enforcement action (https://www.lawlab.africa/analysis/ethiopia-enforcement-gap.html). **NEEDS VERIFICATION** — the status may have changed since.
  - **Citation discrepancy:** One firm cites the law as "1324/2024" (Mehrteab Eul, above). Almost all other sources cite 1321/2024.
- **Why here:** Ethiopia is the primary market. Registration, hosting location, and breach procedures are launch-condition questions. **This needs a product/legal decision, not an engineering choice. Surface it to the lead and do not resolve it silently.**
- **Good looks like:** `docs/compliance/ETHIOPIA_DATA_PROTECTION.md` cites the gazette text, tracks ECA directive status with dates, records the decision on hosting/transfer basis, and has a 72-hour breach runbook covering both ECA and user notice.

### 3.11 Ethiopia — Computer Crime Proclamation No. 958/2016
- **What (secondary sources):** Service providers must retain traffic data for at least one year (Art. 24), must comply with preservation and production orders, and must notify authorities when they know a crime is committed through their system (https://www.article19.org/data/files/medialibrary/38450/Ethiopia-Computer-Crime-Proclamation-Legal-Analysis-July-(1).pdf; https://rm.coe.int/octocom-legal-profile-ethiopia-version-1apr2020/16809e9270; https://dlapiperdataprotection.com/?c=ET&t=law).
- **Status:** Whether Nodbusiness counts as a "service provider" under this law, and whether the law has since been amended, is **NEEDS VERIFICATION**.
- **Why here:** Messaging and the social layer may bring traffic-data retention and lawful-request handling into scope. Data minimisation under 1321/2024 pulls in the opposite direction.
- **Good looks like:** There is a documented legal position on applicability; a retention schedule reconciles 958/2016 and 1321/2024; a law-enforcement request procedure exists.

### 3.12 PCI DSS v4.0.1 — SAQ A for hosted checkout
- **What:**
  - SAQ A applies when all card capture is outsourced. In v4.0.1, requirements 6.4.3 and 11.6.1 were removed from SAQ A and replaced by an eligibility criterion: the merchant confirms its site is protected from script attacks (https://blog.pcisecuritystandards.org/faq-clarifies-new-saq-a-eligibility-criteria-for-e-commerce-merchants; PCI SSC FAQ 1588: https://www.pcisecuritystandards.org/faqs/1588/).
  - Vendor views differ on redirect versus iframe scope, so confirm with the acquirer or a QSA.
  - Stripe says Checkout/Elements qualify a merchant for SAQ A, and that compliance is a shared responsibility (https://support.stripe.com/questions/pci-compliance-faq?locale=en-GB; https://stripe.com/guides/pci-compliance).
  - Chapa uses a hosted checkout form POST, with verification via `GET /v1/transaction/verify/{tx_ref}` and webhooks signed with HMAC-SHA256 in a `chapa-signature` / `x-chapa-signature` header (https://developer.chapa.co/docs/html-checkout; https://developer.chapa.co/docs/verify-payments; https://developer.chapa.co/docs/webhooks/; merchant handbook: https://developer.chapa.co/chapa-merchant-handbook).
- **Why here:** Both providers are hosted, so card data should never reach Nodbusiness servers.
- **Good looks like:** `docs/compliance/PCI_SAQ_A_EVIDENCE.md` states the integration type (redirect vs embedded); there is a CSP and script inventory on pages that start checkout; webhook handlers verify signatures on the raw body and dedupe event IDs; payment state is set from verified webhook or verify-API results, never from the browser redirect alone.

### 3.13 KYC/AML (only if wallet or payouts)
- **What:** With Stripe Connect, KYC responsibility depends on the account and dashboard type. Stripe advises not to rely on its verification for independent legal KYC duties (https://docs.stripe.com/connect/identity-verification; https://docs.stripe.com/connect/risk-management; https://docs.stripe.com/docs/connect/best-practices).
- **Why here:** **App decision: the platform never holds customer funds.** If that holds (subscriptions only; merchants are paid directly), platform-level KYC/AML is largely out of scope. It becomes in scope if a wallet, escrow, or seller payouts are added.
- **Good looks like:** `docs/compliance/AML_KYC_POLICY.md` and `project-brain/DECISIONS.md` state the no-funds-held decision and the triggers that would reopen it; no code path credits a user balance.

### 3.14 Trust & Safety reference models
- **Meta Transparency Center:** a semi-annual Community Standards Enforcement Report with prevalence as the headline metric, plus enforcement precision (https://transparency.meta.com/reports/community-standards-enforcement/; https://transparency.meta.com/policies/improving/sharing-results-enforcement-report/).
- **LinkedIn:** a Community Report covering fake accounts, spam/scams, and policy removals (https://about.linkedin.com/transparency/community-report); also DSA transparency reports (e.g. https://content.linkedin.com/content/dam/help/tns/en/August-2025-Digital-Services-Act-Transparency-Report.pdf).
- **Match Group:** public trust-and-safety pages exist (https://mtch.com/trust-safety/). Reporting says a promised transparency report had not been released (https://www.engadget.com/big-tech/investigation-finds-match-group-failed-to-act-on-reports-of-sexual-assault-151556608.html). Treat this as a cautionary example. Match's internal enforcement data is **not public**.
- **EU Digital Services Act (reference model only):**
  - **Art. 16 notice-and-action:** an easy mechanism to report illegal content, with notices that are "sufficiently precise and adequately substantiated".
  - **Art. 17 statement of reasons:** for every removal or restriction, give the affected user clear, specific reasons, including whether the action followed a notice or was taken on the platform's own initiative.
  - Sources: https://eur-lex.europa.eu/eli/reg/2022/2065/oj; https://www.crowell.com/en/insights/client-alerts/notice-and-action-mechanisms-in-the-dsa-balancing-the-removal-of-illegal-content-and-the-freedom-of-expression; https://digital-strategy.ec.europa.eu/en/faqs/dsa-transparency-database-questions-and-answers.
- **Why here:** The feed, stories, groups, DMs, and reviews create user-generated content (UGC) risk. A small team needs a minimal but consistent loop: report, review, decide, notify, appeal.
- **Good looks like:** A report button on every UGC type; a moderation queue with reason codes; the user is notified of the action and the reason (Art. 17 style); an appeal path; a periodic internal metrics summary (reports, actions, time-to-action) in `docs/trust-safety/`.

### 3.15 WCAG 2.2 AA
- **What:** WCAG 2.2 adds 9 criteria and removes 4.1.1 Parsing. New AA criteria include 2.4.11 Focus Not Obscured (Minimum), 2.5.8 Target Size (Minimum) at 24×24 CSS px, 3.3.8 Accessible Authentication, 3.2.6 Consistent Help, 3.3.7 Redundant Entry, and 2.5.7 Dragging Movements (https://w3.org/WAI/standards-guidelines/wcag/new-in-22/; https://webaim.org/standards/wcag/wcag22).
- **Why here:** It is the mobile-first storefront baseline. Sticky headers and bottom navs commonly fail 2.4.11.
- **Good looks like:** `docs/compliance/ACCESSIBILITY_STATEMENT.md` names WCAG 2.2 AA; axe + Playwright checks run in CI (the repo has an `a11y-audit` skill); OTP/login does not require cognitive tests (3.3.8).

### 3.16 W3C internationalization: language tags, Ethiopic/Amharic, calendar, CLDR, RTL
- **Language tags:** Declare `lang` on `<html>` using BCP 47 tags (`am`, `en`), and mark inline language changes (https://www.w3.org/international/articles/language-tags; https://www.w3.org/International/questions/qa-html-language-declarations).
- **Ethiopic script:** W3C Ethiopic Layout Requirements and Gap Analysis. Amharic uses spaces or the Ethiopic wordspace, and Ethiopic numerals are additive (https://www.w3.org/TR/elreq/; https://www.w3.org/TR/2024/DNOTE-elreq-gap-20240704/).
- **Ethiopian calendar:** CLDR carries Amharic locale data and the `ethiopic` and `ethioaa` (Amete Alem) calendars (https://www.unicode.org/cldr/charts/48/delta/am.html). ECMAScript Intl calendar identifiers `ethiopic` and `ethioaa` are described in the TC39 era/monthCode proposal (https://tc39.es/proposal-intl-era-monthcode/); Intl API docs: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/DateTimeFormat.
- **RTL:** Use `dir="rtl"` on `<html>`, not CSS, and use logical CSS properties (https://w3.org/International/questions/qa-html-dir). **The app has no RTL language yet.** Logical properties are cheap insurance.
- **Why here:** Amharic is a launch language; `frontend-next/locales/` contains `am`, `en`, `fr`, and `sw`. Dates, prices (ETB), and numerals must be locale-aware.
- **Good looks like:**
  - `<html lang>` follows the active locale.
  - Fonts cover Ethiopic glyphs (for example Noto Sans Ethiopic).
  - Dates and numbers go through `Intl` with the locale.
  - Whether to show the Ethiopian calendar alongside Gregorian is a recorded product decision (`docs/product/LOCALIZATION.md`).
  - Locale key parity between `en.json` and `am.json` is checked in CI.
  - No physical `left`/`right` in new CSS.

---

## 4. Category-specific references

### 4.1 Marketplace / e-commerce
- **Shopify:** merchants can refund full or partial orders (https://help.shopify.com/manual/orders/refund-cancel-order). Chargeback states are open, submitted, won, or lost; the merchant can't refund once a chargeback has started, and the bank decides the outcome (https://help.shopify.com/en/manual/payments/chargebacks; https://help.shopify.com/en/manual/payments/chargebacks/chargeback-process).
- **Amazon:** the A-to-z Guarantee covers seller-fulfilled delivery and condition. Sellers respond via Performance → A-to-z claims, and claims feed the Order Defect Rate (https://sellercentral.amazon.com/gp/help/external/G27951; https://sellercentral.amazon.com/help/hub/reference/external/1781).
- **Stripe Connect:** platform vs Stripe liability for negative balances; KYC is collected through hosted or embedded onboarding (https://docs.stripe.com/connect/risk-management; https://docs.stripe.com/connect/identity-verification).
- **Stripe webhooks:** Stripe may send the same event more than once, so record processed event IDs and verify `Stripe-Signature` on the raw body (https://stripe.dev/blog/building-solid-stripe-integrations-developers-guide-success; https://docs.stripe.com/events/manage-webhook-endpoints).
- **Why here:** Orders, refunds, and disputes between buyers and merchants are core flows, even though the platform does not hold funds.
- **Good looks like:**
  - The order state machine is documented (`docs/architecture/SEQUENCE_DIAGRAMS.md` / `ERD.md`), with legal transitions enforced server-side.
  - The refund and dispute policy (`docs/legal/REFUND_POLICY.md`) matches the code.
  - Seller onboarding steps are in `docs/product/SELLER_HANDBOOK.md` and `docs/legal/SELLER_AGREEMENT.md`.
  - Reviews are limited to verified purchasers (`docs/decisions/product-reviews-decisions.md`).
  - Order creation is idempotent.

### 4.2 Social / feed (fan-out on write vs read)
- **Twitter:** Raffi Krikorian's "Timelines at Scale" (QCon 2012) describes a write path and a read path (https://www.infoq.com/presentations/Twitter-Timeline-Scalability). Per-user Redis timeline lists (fan-out on write) are reported in secondary summaries (https://highscalability.com/the-architecture-twitter-uses-to-deal-with-150m-active-users/; https://learning-software-engineering.github.io/Topics/System_Design/Twitter_System_Design.html). The specific follower threshold for switching to fan-out on read is **unverified**.
- **LinkedIn FollowFeed:** builds the feed on request by pulling from followed entities, i.e. fan-out on read with a timeline store and ranking (https://engineering.linkedin.com/blog/2016/03/followfeed--linkedin-s-feed-made-faster-and-smarter; https://engineering.linkedin.com/teams/data/data-infrastructure/feed-infrastructure).
- **Instagram/Meta:** multi-stage retrieval → early-stage ranking → late-stage ranking (https://engineering.fb.com/2025/05/21/production-engineering/journey-to-1000-models-scaling-instagrams-recommendation-system/). There is a public explanation of feed ranking for users (https://transparency.meta.com/features/explaining-ranking/ig-feed).
- **Why here:** At small scale, fan-out on read with good indexes is simplest. The choice should be recorded, and so should how stories expire.
- **Good looks like:** There is an ADR stating the feed strategy and when to revisit it; feed queries have covering indexes and pagination by cursor; blocked/muted users and privacy settings are filtered server-side; story TTL cleanup is scheduled (`.github/workflows/scheduled-jobs.yml`).

### 4.3 Messaging (delivery guarantees, E2EE references)
- **Signal Protocol:** X3DH key agreement and the Double Ratchet, plus PQXDH, and Sesame for session management (https://signal.org/docs/; https://signal.org/docs/specifications/x3dh/; https://signal.org/docs/specifications/doubleratchet/; https://signal.org/docs/specifications/sesame/).
- **WhatsApp:** its encryption whitepaper describes a Signal-Protocol-based design (https://www.whatsapp.com/security/WhatsApp-Security-Whitepaper.pdf).
- **Telegram MTProto:** almost all messages must be acknowledged via `msgs_ack`; acks are batched, at most 8192 IDs each; resend and state requests are handled (https://core.telegram.org/mtproto/service_messages_about_messages; https://core.telegram.org/mtproto/description).
- **Why here:** The app's messaging is server-readable, not E2EE, which is a legitimate choice. It should be stated honestly in the privacy policy. Delivery semantics matter more: client message IDs for dedupe, server acks, ordering per conversation, and offline catch-up after a Socket.IO reconnect.
- **Good looks like:** `project-brain/MESSAGING_AUDIT.md` or a messaging doc states the guarantees (at-least-once plus client-ID dedupe, per-conversation ordering, read/delivered receipts); the privacy policy does not claim E2EE; e2e messaging tests (`.github/workflows/e2e-messaging.yml`) cover reconnect and duplicate send.

### 4.4 Super-app / mini-programs (brief)
- **WeChat Mini Programs:** a logic layer (App Service) and a view layer (WXML/WXSS) running inside the host client, with network requests routed through the host (https://developers.weixin.qq.com/miniprogram/en/dev/framework/MINA.html; https://developers.weixin.qq.com/miniprogram/en/dev/framework/quickstart/framework.html).
- **Telebirr (Ethiopia):** became a super app in 2023 with third-party mini-apps such as Zmall (https://shega.co/news/ethio-telecom-transforms-mobile-money-platform-telebirr-into-super-app). Public developer and SDK docs for Telebirr mini-apps were **not found** in this research (**not public** / NEEDS VERIFICATION).
- **Why here:** A "super-app" ambition implies a sandboxed host/guest boundary and a permissions model. Distribution inside Telebirr may matter more in Ethiopia than building an in-house mini-program platform.
- **Good looks like:** Any third-party embed or extension gets a scoped token and an explicit permission list, with no access to the host session; the strategy decision is recorded in `project-brain/DECISIONS.md`.

## 5. Comparison table

| Practice | Public example (company + source) | What to check in the repo | Status in this project | Gap |
|---|---|---|---|---|
| Diátaxis doc types | Canonical — https://ubuntu.com/blog/diataxis-a-new-foundation-for-canonical-documentation ; Cloudflare — https://blog.cloudflare.com/new-dev-docs/ | `docs/README.md` / `project-brain/README.md` index groups docs by tutorial, how-to, reference, explanation; no mixed-type pages | **Missing** | No declared doc model. Tutorials, how-tos, reference and explanation are mixed in the same folders; 86% of `docs/` is generated pages (NB-144, NB-145). |
| Writing style guide | Google — https://developers.google.com/style ; Microsoft — https://learn.microsoft.com/en-us/style-guide/welcome/ | `CONTRIBUTING.md` or `docs/ENGINEERING_STANDARDS.md` names a style guide; sample docs use sentence-case headings, active voice | **Missing** | No style guide named in CONTRIBUTING or ENGINEERING_STANDARDS. Recent docs are plain and use sentence case anyway. |
| Code review standard | Google — https://google.github.io/eng-practices/review/reviewer/standard.html | `CONTRIBUTING.md` review rules; `.github/` PR template with test/docs/security checklist; CODEOWNERS for payments/auth | **Partial** | CONTRIBUTING has review rules, but no PR template in `.github/`, no CODEOWNERS (NB-274) and no branch protection to enforce any of it (NB-002). |
| On-call + playbooks | Google SRE — https://sre.google/sre-book/being-on-call/ ; https://sre.google/resources/practices-and-processes/incident-management-guide/ | `docs/operations/ON_CALL.md` (rotation, escalation); `docs/operations/RUNBOOKS.md` has one entry per alert in `MONITORING.md` | **Partial** | ON_CALL.md and RUNBOOKS.md exist, but key runbook steps fail (payment kill switch NB-015, restore NB-020) and labels mix P0–P3 with SEV1–4 (NB-164). |
| Blameless postmortems | Google SRE — https://sre.google/sre-book/postmortem-culture/ ; Atlassian — https://www.atlassian.com/incident-management/handbook/postmortems | `docs/operations/POSTMORTEM_TEMPLATE.md` has timeline, contributing factors, no-blame wording, action items with owners/dates; past postmortems exist | **Partial** | `docs/operations/POSTMORTEM_TEMPLATE.md` exists alongside two other templates with different deadlines (NB-163); no completed postmortems found. |
| Incident command & severities | PagerDuty — https://response.pagerduty.com | `docs/operations/SEVERITY_LEVELS.md` defines SEV1–SEVn with examples; `INCIDENT_RESPONSE.md` names IC/comms roles; `docs/support/CRISIS_COMMUNICATION.md` | **Partial** | SEVERITY_LEVELS.md and INCIDENT_RESPONSE.md exist; the playbook has wrong table names and retired references (NB-161). |
| SLOs + error budget | Google SRE — https://sre.google/workbook/implementing-slos/ ; https://sre.google/workbook/error-budget-policy/ | `docs/infrastructure/SLO.md` and `docs/support/SLO.md` agree; each SLO has SLI source, window, target; an error budget policy exists; burn alerts are configured | **Partial** | `docs/infrastructure/SLO.md` is an unmeasured draft with a 99.9% target on a free host that sleeps (NB-191, NB-009). No error-budget policy, no burn alerts. |
| PR/FAQ for product bets | Amazon — https://www.aboutamazon.com/md/news/workplace/an-insider-look-at-amazons-culture-and-processes | `docs/product/PRD.md` / `ROADMAP.md` items start with a customer-facing PR + FAQ | **Missing** | No PR/FAQ for any product bet; PRDs cover 6 features, 2 of them stale (NB-133, NB-134). |
| C4 diagrams | Simon Brown — https://c4model.com/ | `docs/architecture/C4.md` has Context + Container diagrams covering Stripe, Chapa, Postgres, Redis, Socket server, storage; matches `render.yaml` / Vercel | **Partial** | C4 has all four levels with text alternatives, but omits the Vercel→Render rewrite (NB-100) and the Real/Demo databases (NB-023). |
| arc42 coverage | arc42 — https://arc42.org/overview | Architecture docs include quality goals, constraints, deployment view, crosscutting concepts, risks (`docs/operations/TECHNICAL_DEBT.md`) | **Partial** | Constraints, deployment view and risks exist across several docs; no quality-goals section; risks split between TECHNICAL_DEBT and the scorecard. |
| ADRs | GOV.UK — https://docs.publishing.service.gov.uk/repos/content-publisher/adr/0001-record-architecture-decisions.html ; MADR — https://adr.github.io/madr | `docs/architecture/ADR.md`, `docs/decisions/*.md`, `project-brain/DECISIONS.md` use Status/Context/Decision/Consequences + date; one canonical log; no contradictions | **Partial** | 17 ADRs with good status hygiene (`docs/architecture/ADR.md`), but three decision logs and key decisions not recorded as ADRs (NB-184). |
| RFC / design docs | Rust — https://rust-lang.github.io/rfcs/ ; Oxide — https://oxide.computer/blog/rfd-1-requests-for-discussion ; Google (Ubl) — https://www.industrialempathy.com/posts/design-docs-at-google/ | A design-doc template (goals/non-goals, alternatives, security, rollout); `implementation plan/` and `note/` docs carry a status and link to PRs | **Partial** | Specs live in `.kiro/specs/`, `implementation plan/`, `.agents/tasks` and `note/`, two of them conflicting (NB-149). No design-doc template with alternatives/rollout. |
| OpenAPI | OpenAPI Initiative — https://spec.openapis.org/oas/v3.1.1 ; Stripe API reference — https://docs.stripe.com/api/versioning | `docs/backend/openapi.json` is validated in CI against `backend/routes`; it has auth schemes, error schemas, examples | **Partial** | `docs/backend/openapi.json` (3.1) is generated and drift-tested in CI (`backend/__tests__/openapi.test.ts:21`), but has 0 request bodies, 0 response schemas, 0 examples (NB-182) and wrong auth on 7 routes (NB-032). |
| AsyncAPI for realtime | AsyncAPI — https://www.asyncapi.com/docs/reference/specification/v3.0.0 | Socket events in `backend/socket.ts` are documented with payload schemas (AsyncAPI or equivalent) | **Missing** | No AsyncAPI or event table for Socket.IO (`backend/socket.ts:297-516`) (NB-183). |
| API versioning policy | Stripe — https://docs.stripe.com/api/versioning ; LinkedIn — https://learn.microsoft.com/en-us/linkedin/marketing/versioning ; Meta — https://developers.facebook.com/docs/graph-api/guides/versioning/ | `docs/architecture/API_VERSIONING.md` states scheme + support window; Stripe client sets explicit `apiVersion`; any external/showroom API requires a version | **Partial** | `API_VERSIONING.md` exists; the code sends a constant `API-Version: 1` header only, with no support window (NB-087). |
| Deprecation headers | IETF — https://www.rfc-editor.org/rfc/rfc9745 ; https://www.rfc-editor.org/rfc/rfc8594 ; Amazon SP-API schedule — https://developer-docs.amazon.com/sp-api/docs/sp-api-deprecations | Middleware emits `Deprecation` / `Sunset` / `Link rel=deprecation` on deprecated routes; a deprecations table with dates exists | **Missing** | No `Deprecation`/`Sunset` headers; the doc example is not valid RFC 9745 syntax (NB-291). Retired routes answer 410 with a code (good). |
| Changelog | Keep a Changelog — https://keepachangelog.com/en/1.1.0/ ; Telegram — https://core.telegram.org/bots/api-changelog | One canonical CHANGELOG (vs `project-brain/CHANGELOG.md` and `docs/operations/CHANGE_LOG.md`) with Unreleased + dated sections | **Partial** | Two changelogs (`project-brain/CHANGELOG.md`, `docs/operations/CHANGE_LOG.md`) that point at each other; the latter plans a v1.0.0 that already shipped (NB-150, NB-151). |
| SemVer + Conventional Commits | https://semver.org/ ; https://en.wikipedia.org/wiki/Conventional_Commits_Specification | `package.json` versions / git tags follow SemVer; commitlint or a PR-title check in `.github/workflows/ci.yml` | **Partial** | 19 of the last 20 commit subjects follow Conventional Commits, but nothing enforces it; no git tags, versions stay `1.0.0` (NB-180). |
| Well-Architected review | AWS — https://docs.aws.amazon.com/wellarchitected/latest/framework/definitions.html | `docs/PRODUCTION_READINESS_SCORECARD.md` scores 6 pillars incl. DR (`docs/infrastructure/DISASTER_RECOVERY.md`, `docs/operations/BACKUPS.md`) and cost | **Partial** | `docs/PRODUCTION_READINESS_SCORECARD.md` scores readiness (marked historical); no pillar-by-pillar review; cost pillar implicit (free tiers, NB-009). |
| Twelve-Factor config | https://12factor.net/config | All config read from env + validated at boot; `.env.example` present; no secrets in `GITHUB_SECRETS_COPY_PASTE.md`, `DEPLOYMENT_VARIABLES.md`, or git history | **Partial** | Config comes from env and is validated at boot for key secrets (`backend/index.ts:113-158`), but real-format secrets remain in git history (NB-001) and env docs are duplicated four times (NB-159). |
| DORA metrics | Google DORA — https://dora.dev/guides/dora-metrics-four-keys | A doc/dashboard tracks deploy frequency, lead time, change failure rate, restore time from `.github/workflows/deploy.yml` + incidents | **Missing** | No deploy-frequency, lead-time, change-failure or restore-time tracking. |
| OpenTelemetry tracing | OpenTelemetry — https://opentelemetry.io/docs/instrumentation/js/getting-started/nodejs/ | Express + Next.js (`frontend-next/instrumentation.ts`) propagate W3C trace context; trace IDs in logs; no PII in spans | **Missing** | Sentry tracing at 20% only; no OpenTelemetry, no trace IDs in app logs (NB-054). |
| ASVS 5.0 L2/L3 | OWASP — https://owasp.org/www-project-application-security-verification-standard/ | An ASVS checklist with per-requirement status + evidence; payment/webhook paths assessed at L3 | **Partial** | The repo ships an ASVS 5.0 L2/L3 checklist skill (`.claude/skills/security-audit/`) and two prior audits used it; no standing per-requirement status file. |
| OWASP Top 10:2025 mapping | OWASP — https://owasp.org/Top10/2025/0x00_2025-Introduction/ | `docs/architecture/THREAT_MODEL.md` / `docs/backend/SECURITY.md` map A01–A10 to controls/tests; central error handler (A10); Dependabot (A03) | **Partial** | `docs/architecture/THREAT_MODEL.md` and `docs/backend/SECURITY.md` cover most controls with ✅/⚠️/❌; no explicit A01–A10 table. |
| BOLA / object-level authz | OWASP API Top 10 2023 — https://owasp.org/www-project-api-security/ | Every `/:id` route in `backend/routes` checks ownership/membership; negative tests in `backend/__tests__` use another user's IDs | **Present** | 30+ sampled `:id` handlers all check owner/admin server-side; `backend/__tests__/ownershipChecks.test.ts` and two-account tests in the prior audit. |
| LLM app risks (if AI live) | OWASP GenAI — https://genai.owasp.org/resource/owasp-top-10-for-llm-applications-2025/ | `docs/product/AI_ASSISTANT.md` threat notes: prompt injection, no secrets in prompts, tool calls authorised, rate/cost caps | **Partial** | AI_ASSISTANT.md exists; output is rendered without HTML and no tools are exposed, but `/api/ai/generate` is an open LLM proxy (NB-041) and quotas fail open without Redis (NB-040). |
| MASVS | OWASP MAS — https://owasp.org/mas | Recorded as N/A (web/PWA) unless `docs/architecture/MOBILE_STRATEGY.md` commits to a native app | **N/A** | Web/PWA only. Revisit if `docs/architecture/MOBILE_STRATEGY.md` commits to a native app. |
| STRIDE threat model | Microsoft — https://learn.microsoft.com/azure/security/develop/threat-modeling-tool-threats | `docs/architecture/THREAT_MODEL.md` has a DFD with trust boundaries; STRIDE per element; mitigation + status; last-reviewed date | **Partial** | The threat model lists threats with status and file references but is not organised by STRIDE or a data-flow diagram with trust boundaries. |
| Secrets management | OWASP — https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html | Secret scanning in CI; rotation runbook; per-env webhook secrets; root-level secrets docs contain placeholders only | **Partial** | gitleaks in CI with checksum-verified binary; but four real-format secrets remain in history with no recorded rotation (NB-001); no rotation runbook. |
| SBOM + provenance | CISA — https://www.cisa.gov/sites/default/files/2025-08/2025_CISA_SBOM_Minimum_Elements.pdf ; SLSA — https://slsa.dev/spec/v1/levels | CI produces a CycloneDX/SPDX SBOM for `backend` and `frontend-next`; Actions pinned by SHA; lockfiles committed | **Partial** | Actions pinned by SHA and lockfiles committed; no SBOM, no SAST, no image scan (NB-097); Dockerfile base pinned by tag (NB-238). |
| GDPR rights & records | EU GDPR (UK copy) — https://www.legislation.gov.uk/eur/2016/679/chapter/III/section/3/adopted/data.html ; Irish DPC RoPA — https://dataprotection.ie/en/dpc-guidance/records-of-processing-article-30-guidance | `docs/compliance/GDPR_AUDIT.md` maps Arts 5/15/17/20/25/28/30/32/33; export + delete endpoints tested; RoPA exists; DPAs listed (`docs/legal/DPA_TEMPLATE.md`) | **Partial** | Self-service export and delete (`backend/routes/auth.ts:1051,1086`); gaps in tables covered (NB-037), no DSR log (NB-132), no RoPA. |
| Ethiopia PDPP 1321/2024 | Gazette (DataGuidance mirror) — https://www.dataguidance.com/sites/default/files/personal_data_protection_proclamation_1321-2024.pdf ; status — https://www.lawlab.africa/analysis/ethiopia-enforcement-gap.html | `docs/compliance/ETHIOPIA_DATA_PROTECTION.md` cites gazette articles, tracks ECA registration/directives with dates, records the cross-border/hosting decision, 72h breach runbook | **Partial** | `docs/compliance/ETHIOPIA_DATA_PROTECTION.md` exists and is honest about gaps; law number and articles unresolved (NB-030), registration with the regulator not evidenced. NEEDS VERIFICATION by counsel. |
| Ethiopia Computer Crime 958/2016 | ARTICLE 19 analysis — https://www.article19.org/data/files/medialibrary/38450/Ethiopia-Computer-Crime-Proclamation-Legal-Analysis-July-(1).pdf | `docs/compliance/REGULATORY_MAP.md` states applicability; retention schedule reconciles with 1321/2024; law-enforcement request procedure | **Missing** | Not mapped. Whether its traffic-data retention applies to messaging needs a legal opinion (open item 2 below). |
| PCI DSS SAQ A | PCI SSC — https://blog.pcisecuritystandards.org/faq-clarifies-new-saq-a-eligibility-criteria-for-e-commerce-merchants ; Stripe — https://support.stripe.com/questions/pci-compliance-faq?locale=en-GB ; Chapa — https://developer.chapa.co/docs/webhooks/ | `docs/compliance/PCI_SAQ_A_EVIDENCE.md` states redirect vs embed; CSP on checkout-initiating pages; webhook HMAC verified on raw body; event-ID dedupe table; payment status from webhook/verify API only | **Partial** | `docs/compliance/PCI_SAQ_A_EVIDENCE.md` exists; Stripe Checkout and Chapa are hosted redirects. The v4.0.1 script-attack criterion needs confirmation (open item 3). |
| KYC/AML scope | Stripe Connect — https://docs.stripe.com/connect/identity-verification | `docs/compliance/AML_KYC_POLICY.md` + `project-brain/DECISIONS.md` record "platform never holds funds" and reopen triggers; no balance-crediting code | **Present** | `project-brain/DECISIONS.md:45-57` records "platform never holds customer funds"; wallet/commission routes answer 410. |
| Notice-and-action + statement of reasons | EU DSA — https://eur-lex.europa.eu/eli/reg/2022/2065/oj ; Meta CSER — https://transparency.meta.com/reports/community-standards-enforcement/ ; LinkedIn — https://about.linkedin.com/transparency/community-report | Report button on every UGC type (post, story, comment, DM, group, review, store); reason codes; user notified with reason; appeal flow; metrics in `docs/trust-safety/` | **Partial** | Report exists for posts, comments, messages and users only (NB-059); no statement of reasons, no appeal (NB-012), resolving does nothing (NB-010), no transparency report. |
| WCAG 2.2 AA | W3C — https://w3.org/WAI/standards-guidelines/wcag/new-in-22/ | `docs/compliance/ACCESSIBILITY_STATEMENT.md` says 2.2 AA; axe/Playwright in CI; checks for 2.4.11, 2.5.8 (24px), 3.3.8 on login/OTP | **Partial** | Axe WCAG 2.2 AA gate on 11 signed-in pages, skip link and landmarks tested; ~20 unnamed buttons (NB-071), no jsx-a11y lint (NB-070), endless animation (NB-073). |
| i18n: lang tags, Ethiopic, calendar | W3C — https://www.w3.org/international/articles/language-tags ; https://www.w3.org/TR/elreq/ ; CLDR — https://www.unicode.org/cldr/charts/48/delta/am.html | `<html lang>` per locale; Ethiopic font coverage; `Intl` for dates/numbers/ETB; Ethiopian-calendar decision in `docs/product/LOCALIZATION.md`; key parity `en.json` ↔ `am.json` in CI | **Partial** | `<html lang>` follows the language after hydration (NB-200), i18next with approval-gated workbooks; 25% of Amharic keys approved (NB-074); currency built by hand (NB-234); Ethiopian-calendar decision open. |
| RTL readiness | W3C — https://w3.org/International/questions/qa-html-dir | N/A today (no RTL locale); new CSS prefers logical properties; `dir` set at `<html>` if added | **N/A** | No RTL locale. 447 physical left/right utilities would need converting if one is added (NB-243, Later). |
| Orders, refunds, disputes | Shopify — https://help.shopify.com/en/manual/payments/chargebacks ; Amazon — https://sellercentral.amazon.com/gp/help/external/G27951 | Order state machine documented + enforced server-side; `docs/legal/REFUND_POLICY.md` matches code; idempotent order creation; dispute/contact-seller flow | **Partial** | Order states enforced server-side with atomic stock; no idempotency key (NB-047), no in-app refund policy tab (NB-127), disputes text contradicts the platform model (NB-027). |
| Seller onboarding | Stripe Connect — https://docs.stripe.com/connect/risk-management ; Amazon SP-API docs — https://developer-docs.amazon.com/sp-api/docs/sp-api-release-notes | `docs/product/SELLER_HANDBOOK.md` + `docs/legal/SELLER_AGREEMENT.md` match the onboarding UI; verification steps defined | **Partial** | Seller handbook and agreement exist; the in-app seller text and the draft disagree on currency and admin powers (NB-126). |
| Webhook idempotency | Stripe — https://stripe.dev/blog/building-solid-stripe-integrations-developers-guide-success | Webhook handlers store processed event IDs with a unique constraint; signature check before parse; tests for duplicate + out-of-order events | **Present** | `webhook_events` claim with `ON CONFLICT DO NOTHING` and release on failure (`backend/routes/orders.ts:660`, `backend/routes/subscriptions.ts:319`); Chapa HMAC timing-safe. |
| Feed strategy | Twitter — https://www.infoq.com/presentations/Twitter-Timeline-Scalability ; LinkedIn — https://engineering.linkedin.com/blog/2016/03/followfeed--linkedin-s-feed-made-faster-and-smarter | ADR records fan-out on read vs write + revisit trigger; cursor pagination; covering indexes in migrations; block/privacy filtering server-side | **Missing** | Fan-out-on-read with no ADR and no time window; the smart feed sorts the whole table per request (NB-013); OFFSET paging. |
| Messaging delivery semantics | Telegram MTProto — https://core.telegram.org/mtproto/service_messages_about_messages ; Signal — https://signal.org/docs/ ; WhatsApp — https://www.whatsapp.com/security/WhatsApp-Security-Whitepaper.pdf | Messaging doc states ack/dedupe/order/offline guarantees; client message IDs; reconnect tests in `.github/workflows/e2e-messaging.yml`; privacy policy accurate about (non-)E2EE | **Partial** | Socket.IO with `connectionStateRecovery` (`backend/socket.ts:217-247`), DB-backed history and read state; no client message IDs for dedupe on retry, guarantees not documented (NB-183). |
| Super-app / mini-program boundary | WeChat — https://developers.weixin.qq.com/miniprogram/en/dev/framework/MINA.html ; Telebirr — https://shega.co/news/ethio-telecom-transforms-mobile-money-platform-telebirr-into-super-app | Any embed/extension has scoped tokens + permission list; distribution strategy recorded in `project-brain/DECISIONS.md` | **N/A** | No mini-app or third-party embed platform. Business API keys and webhooks are the nearest thing and do not work yet (NB-034, NB-003). Later. |
| DB migration hygiene (supports A08/ops) | Twelve-Factor — https://12factor.net/ ; Google code review — https://google.github.io/eng-practices/review/ | `backend/db/migrate*.js` (numbered, ~96 files; note gap at 52) are ordered, idempotent, recorded in a migrations table; rollback/compat notes exist | **Partial** | Ordered numbered migrations with a checksum ledger and advisory lock (`backend/db/migrate-all.js:87-123,212`); only 32 of 95 document rollback (NB-181). |

## Open items for the lead (not resolved here)

1. **Ethiopia PDPP cross-border transfer and localisation vs offshore hosting.** This needs a legal/product decision (see 3.10). All transfer and registration details are NEEDS VERIFICATION against the gazette and any ECA directives.
2. **Applicability of Computer Crime Proclamation 958/2016 retention to messaging.** This needs a legal opinion (see 3.11).
3. **PCI SAQ A script-attack eligibility criterion.** Confirm whether the Stripe and Chapa integrations are redirect or embedded, and confirm the scope with the acquirer or a QSA (see 3.12).
4. **Alibaba.com Open Platform and Telebirr mini-app developer docs.** The primary sources were not found, so these entries are thin.

## Sources

- https://diataxis.fr/
- https://ubuntu.com/blog/diataxis-a-new-foundation-for-canonical-documentation
- https://blog.cloudflare.com/new-dev-docs/
- https://www.gatsbyjs.com/contributing/docs-templates
- https://developers.google.com/style
- https://developers.google.com/style/whats-new
- https://developers.googleblog.com/2017/09/making-google-developers-documentation.html
- https://learn.microsoft.com/en-us/style-guide/welcome/
- https://learn.microsoft.com/en-us/style-guide/welcome/whats-new
- https://google.github.io/eng-practices/review/
- https://google.github.io/eng-practices/review/reviewer/standard.html
- https://google.github.io/eng-practices/review/reviewer/looking-for.html
- https://abseil.io/resources/swe-book/html/ch09.html
- https://sre.google/sre-book/being-on-call/
- https://sre.google/workbook/on-call/
- https://sre.google/sre-book/postmortem-culture/
- https://sre.google/workbook/postmortem-culture/
- https://sre.google/sre-book/service-level-objectives?hl=id
- https://sre.google/workbook/implementing-slos/
- https://sre.google/workbook/error-budget-policy/
- https://sre.google/resources/practices-and-processes/incident-management-guide/
- https://cloud.google.com/blog/products/gcp/building-good-slos-cre-life-lessons/
- https://www.aboutamazon.com/md/news/workplace/an-insider-look-at-amazons-culture-and-processes
- https://aws.amazon.com/executive-insights/content/product-management-at-amazon/
- https://coda.io/@colin-bryar/working-backwards-how-write-an-amazon-pr-faq
- https://commoncog.com/working-backwards/
- https://a16z.com/podcast/amazon-narratives-memos-working-backwards-from-release-more/
- https://c4model.com/
- https://c4model.com/faq
- https://arc42.org/overview
- https://arc42.org/contact/
- https://docs.arc42.org/home/
- https://faq.arc42.org/questions/C-9-3/
- https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html
- https://adr.github.io
- https://adr.github.io/madr
- https://github.com/adr/madr
- https://docs.publishing.service.gov.uk/repos/content-publisher/adr/0001-record-architecture-decisions.html
- https://playbook.microsoft.com/code-with-engineering/design/design-reviews/decision-log/doc/adr/0001-record-architecture-decisions/
- https://www.industrialempathy.com/posts/design-docs-at-google/
- https://rust-lang.github.io/rfcs/
- https://rust-lang.github.io/rfcs/0002-rfc-process.html
- https://oxide.computer/blog/rfd-1-requests-for-discussion
- https://rfd.shared.oxide.computer/rfd/0001
- https://blog.pragmaticengineer.com/scaling-engineering-teams-via-writing-things-down-rfcs/
- https://spec.openapis.org/oas/v3.1.1
- https://www.asyncapi.com/docs/reference/specification/v3.0.0
- https://www.asyncapi.com/blog/release-notes-3.0.0
- https://docs.stripe.com/api/versioning
- https://docs.stripe.com/upgrades
- https://docs.stripe.com/api-versions
- https://developers.facebook.com/docs/graph-api/guides/versioning/
- https://developers.facebook.com/docs/graph-api/changelog/versions
- https://core.telegram.org/bots/api-changelog
- https://learn.microsoft.com/en-us/linkedin/marketing/versioning
- https://engineering.linkedin.com/blog/2022/-under-the-hood--how-we-built-api-versioning-for-linkedin-market
- https://developer-docs.amazon.com/sp-api/docs/sp-api-deprecations
- https://developer-docs.amazon.com/sp-api/docs/sp-api-release-notes
- https://www.alibabacloud.com/help/en/openapi/api-overview
- https://apps.odoo.com/apps/modules/18.0/alibaba_store_management
- https://semver.org/
- https://keepachangelog.com/en/1.1.0/
- https://raw.githubusercontent.com/conventional-commits/conventionalcommits.org/refs/heads/master/content/v1.0.0/index.md
- https://en.wikipedia.org/wiki/Conventional_Commits_Specification
- https://www.rfc-editor.org/rfc/rfc8594
- https://www.rfc-editor.org/rfc/rfc9745
- https://datatracker.ietf.org/doc/rfc9745/
- https://aws.amazon.com/blogs/apn/the-6-pillars-of-the-aws-well-architected-framework/
- https://docs.aws.amazon.com/wellarchitected/latest/sustainability-pillar/sustainability-pillar.html
- https://docs.aws.amazon.com/wellarchitected/latest/framework/definitions.html
- https://12factor.net/
- https://12factor.net/config
- https://12factor.net/backing-services
- https://dora.dev/guides/dora-metrics-four-keys
- https://www.ibm.com/think/topics/dora-metrics
- https://response.pagerduty.com
- https://response.pagerduty.com/about/
- https://www.atlassian.com/incident-management/handbook/postmortems
- https://www.atlassian.com/incident-management/postmortem/blameless
- https://support.atlassian.com/jira-service-management-cloud/docs/post-incident-review-best-practices/
- https://opentelemetry.io/docs/instrumentation/js/getting-started/nodejs/
- https://docs.cloud.google.com/trace/docs/setup/nodejs
- https://docs.dynatrace.com/docs/ingest-from/opentelemetry/walkthroughs/nodejs
- https://owasp.org/www-project-application-security-verification-standard/
- https://owasp.org/projects/asvs?tab=asvs-users
- https://github.com/OWASP/ASVS
- https://softwaremill.com/whats-new-in-asvs-5-0/
- https://owasp.org/Top10/2025/0x00_2025-Introduction/
- https://www.theregister.com/2025/11/11/new_owasp_top_ten_broken/
- https://orca.security/resources/blog/owasp-top-10/
- https://owasp.org/www-project-api-security/
- https://www.imperva.com/blog/understanding-the-owasp-api-security-top-10-why-bola-is-the-number-one-risk-for-apis/
- https://akamai.com/blog/security/owasp-top-10-api-security-risks-2023-edition
- https://genai.owasp.org/resource/owasp-top-10-for-llm-applications-2025/
- https://genai.owasp.org/2024/11/17/owasp-reveals-2025-top-10-risks-for-llms-new-sponsorship-program/
- https://owasp.org/mas
- https://github.com/OWASP/masvs
- https://learn.microsoft.com/azure/security/develop/threat-modeling-tool-threats
- https://www.microsoft.com/en-us/securityengineering/sdl/practices/secure-by-design
- https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
- https://www.cisa.gov/sites/default/files/2025-08/2025_CISA_SBOM_Minimum_Elements.pdf
- https://www.ntia.doc.gov/files/ntia/publications/sbom_minimum_elements_report.pdf
- https://fossa.com/blog/cisa-releases-2026-minimum-sbom-elements/
- https://slsa.dev/spec/v1.0/onepage
- https://slsa.dev/spec/v1/levels
- https://www.legislation.gov.uk/eur/2016/679/article/5/adopted/data.html
- https://www.legislation.gov.uk/eur/2016/679/chapter/III/section/3/adopted/data.html
- https://www.legislation.gov.uk/eur/2016/679/article/25/adopted/data.html
- https://edpb.europa.eu/sites/default/files/consultation/edpb_guidelines_201904_dataprotection_by_design_and_by_default.pdf
- https://www.legislation.gov.uk/eur/2016/679/chapter/IV/section/1/adopted/data.html
- https://www.legislation.gov.uk/eur/2016/679/article/30/data.html
- https://dataprotection.ie/en/dpc-guidance/records-of-processing-article-30-guidance
- https://www.legislation.gov.uk/eur/2016/679/article/32/data.htm?view=plain
- https://www.ncsc.gov.uk/guidance/gdpr-security-outcomes
- https://www.legislation.gov.uk/eur/2016/679/article/33/adopted/data.html
- https://www.dataguidance.com/sites/default/files/personal_data_protection_proclamation_1321-2024.pdf
- https://www.michalsons.com/blog/the-ethiopian-data-protection-law/75488
- https://cipit.strathmore.edu/?p=4868
- https://tazalegal.com/ethiopias-new-personal-data-protection-proclamation-no-1321-2024/
- https://www.mondaq.com/privacy-protection/1766200/ethiopian-personal-data-protection-law-proclamation-13212024-business-compliance-guide
- https://www.kiyalaw.com/insights/data-protection-proclamation-1321-2024-legal-update/
- https://mehrteableul.com/insight/legal-update-on-personal-data-protection-under-the-ethiopian-regime/
- https://www.lawlab.africa/analysis/ethiopia-enforcement-gap.html
- https://www.article19.org/data/files/medialibrary/38450/Ethiopia-Computer-Crime-Proclamation-Legal-Analysis-July-(1).pdf
- https://rm.coe.int/octocom-legal-profile-ethiopia-version-1apr2020/16809e9270
- https://dlapiperdataprotection.com/?c=ET&t=law
- https://blog.pcisecuritystandards.org/faq-clarifies-new-saq-a-eligibility-criteria-for-e-commerce-merchants
- https://www.pcisecuritystandards.org/faqs/1588/
- https://support.stripe.com/questions/pci-compliance-faq?locale=en-GB
- https://stripe.com/guides/pci-compliance
- https://developer.chapa.co/docs/html-checkout
- https://developer.chapa.co/docs/verify-payments
- https://developer.chapa.co/docs/webhooks/
- https://developer.chapa.co/chapa-merchant-handbook
- https://docs.stripe.com/connect/identity-verification
- https://docs.stripe.com/connect/risk-management
- https://docs.stripe.com/docs/connect/best-practices
- https://transparency.meta.com/reports/community-standards-enforcement/
- https://transparency.meta.com/policies/improving/sharing-results-enforcement-report/
- https://about.linkedin.com/transparency/community-report
- https://content.linkedin.com/content/dam/help/tns/en/August-2025-Digital-Services-Act-Transparency-Report.pdf
- https://mtch.com/trust-safety/
- https://www.engadget.com/big-tech/investigation-finds-match-group-failed-to-act-on-reports-of-sexual-assault-151556608.html
- https://eur-lex.europa.eu/eli/reg/2022/2065/oj
- https://www.crowell.com/en/insights/client-alerts/notice-and-action-mechanisms-in-the-dsa-balancing-the-removal-of-illegal-content-and-the-freedom-of-expression
- https://digital-strategy.ec.europa.eu/en/faqs/dsa-transparency-database-questions-and-answers
- https://w3.org/WAI/standards-guidelines/wcag/new-in-22/
- https://webaim.org/standards/wcag/wcag22
- https://www.w3.org/international/articles/language-tags
- https://www.w3.org/International/questions/qa-html-language-declarations
- https://www.w3.org/TR/elreq/
- https://www.w3.org/TR/2024/DNOTE-elreq-gap-20240704/
- https://www.unicode.org/cldr/charts/48/delta/am.html
- https://tc39.es/proposal-intl-era-monthcode/
- https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/DateTimeFormat
- https://w3.org/International/questions/qa-html-dir
- https://help.shopify.com/manual/orders/refund-cancel-order
- https://help.shopify.com/en/manual/payments/chargebacks
- https://help.shopify.com/en/manual/payments/chargebacks/chargeback-process
- https://sellercentral.amazon.com/gp/help/external/G27951
- https://sellercentral.amazon.com/help/hub/reference/external/1781
- https://stripe.dev/blog/building-solid-stripe-integrations-developers-guide-success
- https://docs.stripe.com/events/manage-webhook-endpoints
- https://www.infoq.com/presentations/Twitter-Timeline-Scalability
- https://highscalability.com/the-architecture-twitter-uses-to-deal-with-150m-active-users/
- https://learning-software-engineering.github.io/Topics/System_Design/Twitter_System_Design.html
- https://engineering.linkedin.com/blog/2016/03/followfeed--linkedin-s-feed-made-faster-and-smarter
- https://engineering.linkedin.com/teams/data/data-infrastructure/feed-infrastructure
- https://engineering.fb.com/2025/05/21/production-engineering/journey-to-1000-models-scaling-instagrams-recommendation-system/
- https://transparency.meta.com/features/explaining-ranking/ig-feed
- https://signal.org/docs/
- https://signal.org/docs/specifications/x3dh/
- https://signal.org/docs/specifications/doubleratchet/
- https://signal.org/docs/specifications/sesame/
- https://www.whatsapp.com/security/WhatsApp-Security-Whitepaper.pdf
- https://core.telegram.org/mtproto/service_messages_about_messages
- https://core.telegram.org/mtproto/description
- https://developers.weixin.qq.com/miniprogram/en/dev/framework/MINA.html
- https://developers.weixin.qq.com/miniprogram/en/dev/framework/quickstart/framework.html
- https://shega.co/news/ethio-telecom-transforms-mobile-money-platform-telebirr-into-super-app

