# 02 — Best-practice benchmark

Second, independent pass, 2026-12-06. This file compares Nodbusiness with practices that companies and standards bodies **publish**. It does not guess what any company does internally.

**How sources were gathered.** Web search only. External pages could not be opened from the audit environment (outbound fetches were blocked), so each URL below is one that search returned, and each claim rests on the search summary, not a full page read. Items marked NEEDS VERIFICATION rest on secondary or conflicting sources. Before quoting any legal point externally, open the primary text.

**Status:** Present = in place and working; Partial = started or inconsistent; Missing = not found in the repo.

## 1. Documentation

| Practice | Public example (URL) | Status here | Gap for Nodbusiness |
|---|---|---|---|
| Split docs by user need: tutorials, how-to, reference, explanation (Diátaxis) | Diátaxis — https://diataxis.fr/ ; Canonical adopting it — https://ubuntu.com/blog/diataxis-a-new-foundation-for-canonical-documentation | Missing | 272 hand-written docs with no type labels; how-to and reference mixed in one page (`docs/ONBOARDING.md`, `docs/backend/API.md`). See `07-TARGET-DOCS-STRUCTURE.md`. |
| Public writing style guide | Google — https://developers.google.com/style ; Microsoft — https://learn.microsoft.com/en-us/style-guide/welcome/ | Partial | Plain English is used and the house rules live in `docs/ENGINEERING_STANDARDS.md`, but long policy pages are padded and banners contradict body text. |
| One entry point, owners and review dates | Google SWE book, documentation chapter — https://abseil.io/resources/swe-book/html/ch09.html (search summary; NEEDS VERIFICATION of chapter number) | Partial | Three competing start pages; 195 of 259 docs have no owner (F-123). |
| Working Backwards PR/FAQ before building | Amazon (public accounts) — https://coda.io/@colin-bryar/working-backwards-how-write-an-amazon-pr-faq ; https://commoncog.com/working-backwards/ | Missing | No PR/FAQ; PRDs miss direct orders and plan billing (F-063). |
| Architecture as C4 + arc42 | C4 — https://c4model.com/ ; arc42 — https://arc42.org/overview | Present | `docs/architecture/` has C4 levels, ERD and sequence diagrams that match the code. |
| Architecture Decision Records | Michael Nygard — https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions | Partial | ADRs exist, but there are three decision logs and the "no funds held" model change has no ADR. |
| RFC / design-doc process for big changes | Rust FCP — https://lang-team.rust-lang.org/fcp-decisions.html ; Google AIP — https://google.aip.dev/ | Missing | No RFC template; large changes go straight to PR. Template in `07-TARGET-DOCS-STRUCTURE.md`. |
| Changelog people can read | Keep a Changelog — https://keepachangelog.com/en/1.1.0/ ; SemVer — https://semver.org/ | Partial | Only `project-brain/CHANGELOG.md`; no root changelog, no tags. |

## 2. API

| Practice | Public example (URL) | Status here | Gap |
|---|---|---|---|
| Machine-readable API description with request/response schemas | OpenAPI 3.2 (Sept 2025) — https://nordicapis.com/whats-new-in-openapi-specification-v3-2-0/ ; AsyncAPI 3 for events — https://community.ibm.com/community/user/integration/blogs/dale-lane1/2023/12/06/asyncapi-v3-is-here | Partial | `docs/backend/openapi.json` (3.1) lists all 392 operations but has zero body or response schemas (F-061). No AsyncAPI for Socket.IO events or outbound webhooks. |
| Dated API versions with a public changelog and upgrade guide | Stripe — https://docs.stripe.com/api/versioning , https://docs.stripe.com/upgrades ; Meta Graph API — https://developers.facebook.com/docs/graph-api/changelog/versions ; LinkedIn — https://learn.microsoft.com/en-us/linkedin/marketing/versioning ; Amazon SP-API deprecations — https://developer-docs.amazon.com/sp-api/docs/sp-api-deprecations | Partial | Header `API-Version: 1` exists (`backend/middleware/apiVersion.ts`); `docs/architecture/API_VERSIONING.md` plans "/api/v1", the same number as today. |
| Deprecation and Sunset headers for retired routes | IETF RFC 9745 — https://datatracker.ietf.org/doc/rfc9745/ ; RFC 8594 — https://www.rfc-editor.org/rfc/rfc8594 | Partial | Retired money routes return a clear 410 code but no `Deprecation`/`Sunset` header. |
| One error envelope everywhere | Google AIP-193 style (search-sourced) — https://google.aip.dev/ ; Stripe errors — https://docs.stripe.com/api/versioning | Partial | Three error shapes in use; the standards doc names yet another envelope (F-151). |
| Signed, de-duplicated, server-verified payment webhooks | Stripe — https://docs.stripe.com/webhooks ; Chapa — https://developer.chapa.co/integrations/webhooks , https://developer.chapa.co/integrations/verify-payments | Partial | Chapa path is exemplary (HMAC, re-verify, idempotent). Stripe path shares one dedupe table across two endpoints and skips `mode`/`payment_status` checks (F-232, F-233). |
| Business API keys and outbound webhooks that work | Telegram Bot API webhooks — https://core.telegram.org/bots/api | Missing (sold as Pro) | Neither is wired (F-023). |

## 3. Security, privacy, supply chain

| Practice | Public example (URL) | Status here | Gap |
|---|---|---|---|
| OWASP Top 10:2025 awareness (A01 access control first; A03 supply chain new) | OWASP — https://owasp.org/Top10/2025/0x00_2025-Introduction/ | Partial | Strong auth core, but broken object-level access in hashtag, search, saved messages and stories (F-001, F-002, F-015, F-018). |
| ASVS 5.0 L2 baseline, L3 on payment paths | OWASP — https://github.com/OWASP/ASVS ; https://owasp.org/www-project-application-security-verification-standard/ | Partial | Repo has a `security-audit` skill mapped to ASVS 5.0; no recorded ASVS self-assessment. |
| OWASP API Top 10 (BOLA, mass assignment, business-flow abuse) | OWASP — https://owasp.org/www-project-api-security/ | Partial | Mass assignment of ratings (F-028); no per-user write limits (F-080). |
| STRIDE threat model per trust boundary | Microsoft — https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool | Present | `docs/compliance/THREAT_MODEL.md` exists and was corrected in PR #329. |
| Secrets in env only, scanning, rotation runbook | OWASP cheat sheet — https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html | Present | gitleaks in CI; templates hold placeholders only; rotation runbook exists. `JOBS_SECRET` missing from setup docs (F-055). |
| SBOM, SLSA build provenance, npm signatures | CycloneDX (ECMA-424) — https://ecma-international.org/publications-and-standards/standards/ecma-424/ ; SLSA — https://slsa.dev/spec/v1.0/levels ; npm provenance — https://docs.npmjs.com/generating-provenance-statements | Partial | Actions pinned by SHA, `npm audit` blocking; no SBOM per release, no `npm audit signatures`. |
| Audit log of privileged actions | OWASP Top 10:2025 A09 logging — https://owasp.org/Top10/2025/0x00_2025-Introduction/ | Missing | Admin bans, deletes, role changes and moderation write no audit record (F-010). |
| GDPR basics: export, delete, records, privacy by design, 72-hour breach notice | EDPB SME guide — https://www.edpb.europa.eu/sme/be-compliant/be-compliant_en ; ICO — https://ico.org.uk/for-organisations/guide-to-the-general-data-protection-regulation-gdpr/ | Partial | Export and delete exist, but neither asks for fresh authentication on Google-only or MFA accounts (F-073); EXIF location kept on uploads (F-136). |
| Ethiopia Personal Data Protection Proclamation No. 1321/2024 (in force 24 July 2024; regulator: Ethiopian Communications Authority) | Summary — https://www.kiyalaw.com/insights/data-protection-proclamation-1321-2024-legal-update/ ; https://digitalpolicyalert.org/event/24905-adopted-personal-data-protection-proclamation-proclamation-no-13212024-including-cybersecurity-regulation | Partial | Compliance docs reference it; 72-hour breach notice to the regulator is reported by secondary sources only (NEEDS VERIFICATION of article text). |
| Kenya Data Protection Act 2019 (for Swahili-market expansion) | ODPC — https://www.odpc.go.ke/wp-content/uploads/2024/02/TheDataProtectionAct__No24of2019.pdf | Partial | Mentioned; registration tier not assessed. |
| Never hold order funds without a payment licence | National Bank of Ethiopia, Proclamation 1282/2023 — https://nbe.gov.et/proclamations/national-payment-system/ | Present | Direct-order model keeps the platform out of the money flow (inference; confirm with counsel). Live wallet withdraw route is a leftover (F-030). |
| PCI DSS 4.0.1 SAQ A via hosted checkout | PCI SSC — https://blog.pcisecuritystandards.org/faq-clarifies-new-saq-a-eligibility-criteria-for-e-commerce-merchants ; Stripe — https://support.stripe.com/questions/pci-compliance-faq | Present | Stripe Checkout and Chapa hosted pages; no card data touches the app. |

## 4. Trust & safety and marketplace integrity

| Practice | Public example (URL) | Status here | Gap |
|---|---|---|---|
| Notice-and-action, statements of reasons, appeals | EU DSA transparency database — https://transparency.dsa.ec.europa.eu/ ; templates — https://digital-strategy.ec.europa.eu/en/library/implementing-regulation-laying-down-templates-concerning-transparency-reporting-obligations | Partial | Report button exists; queue cannot act on reports (F-020); auto-flags never land (F-019); no appeal route (F-060). |
| Transparency report | Meta — https://transparency.meta.com/reports/community-standards-enforcement/ ; LinkedIn — https://about.linkedin.com/transparency/community-report | Missing | Fine to defer (Later), but log the data now. |
| Safety features: verification badge, block, report, pre-send nudges | Match Group — https://mtch.com/safety | Present | Block, mute, restrict, ID verification exist; ban does not hide content (F-021). |
| Genuine reviews only | US FTC final rule on fake reviews — https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials ; Amazon — https://aboutamazon.com/news/how-amazon-works/creating-a-trustworthy-reviews-experience | Partial | Business owners can write their own rating and count (F-028). No verified-purchase badge. |
| Buyer protection | Amazon A-to-z — https://pay.amazon.com/help/201212340 ; Etsy — https://help.etsy.com/hc/articles/7471925990807 | Missing (by design) | These depend on the platform holding the money; with direct pay, the substitute is dispute tooling, receipts and seller reputation. |
| Trust before low fees | Taobao vs eBay China (case study) — https://d3.harvard.edu/platform-digit/submission/digital-winner-in-chinas-online-c2c-marketplace-taobao-com/ | Partial | 0% commission alone is not the moat; trust signals (verified sellers, honest reviews, dispute help) are. |

## 5. Reliability, operations, delivery

| Practice | Public example (URL) | Status here | Gap |
|---|---|---|---|
| SLOs, error budgets, blameless postmortems | Google SRE books — https://sre.google/books/ (search-sourced) | Partial | Runbooks and severity docs exist; on-call promises 24/7 that one person cannot keep; two severity scales. |
| DORA five metrics (incl. rework rate, 2024) | DORA — https://dora.dev/guides/dora-metrics/history/ ; GitLab — https://docs.gitlab.com/user/analytics/dora_metrics | Missing | Deploy pipeline exists; nothing measures lead time, failure rate or rework. |
| Distributed tracing | OpenTelemetry JS SDK 3.0 — https://opentelemetry.io/blog/2026/otel-js-sdk-3-0/ | Missing | Request ids and Sentry only. |
| Well-Architected review / Twelve-Factor config | AWS — https://docs.aws.amazon.com/wellarchitected/latest/framework/definitions.html ; Twelve-Factor — https://www.12factor.net/blog/open-source-announcement | Partial | Config in env, stateless app; `render.yaml` omits required variables (F-031). |
| Feed built fan-out-on-read first | LinkedIn FollowFeed — https://engineering.linkedin.com/blog/2016/03/followfeed--linkedin-s-feed-made-faster-and-smarter ; Twitter timelines — https://www.infoq.com/presentations/Twitter-Timeline-Scalability | Present | Postgres queries with indexes; fine for this stage. |
| Small team, boring stack | Instagram early architecture — https://highscalability.com/instagram-architecture-14-million-users-terabytes-of-photos/ ; WhatsApp — https://highscalability.com/the-whatsapp-architecture-facebook-bought-for-19-billion/ | Present | Express + Postgres + Redis is the right size. The risk is doc and feature sprawl, not the stack. |

## 6. Accessibility and localisation

| Practice | Public example (URL) | Status here | Gap |
|---|---|---|---|
| WCAG 2.2 AA (9 new criteria) and EN 301 549 | W3C — https://w3.org/WAI/standards-guidelines/wcag/new-in-22/ ; EN 301 549 V4.1.1 — https://www.deque.com/blog/en-301-549-v4-1-1-is-final-what-changed-what-it-means-and-what-you-should-do/ | Partial | a11y e2e specs and an `a11y-audit` skill exist; amounts and dates ignore the chosen language (register Low rows). |
| CLDR plural rules (Amharic treats 0 as singular) and BCP 47 tags | Unicode CLDR — https://www.unicode.org/cldr/charts/46/supplemental/language_plural_rules.html ; W3C — https://www.w3.org/International/articles/language-tags/ | Partial | i18next with ICU-style keys; Amharic about 26% approved in `language/am.xlsx`. |
| Ethiopic layout requirements | W3C — https://www.w3.org/TR/elreq/ | Partial | Fonts set; line breaking not reviewed. |

## 7. Added in the second pass

Sources found by the pass-2 researcher, who did not see the pass-1 list. Each one is a published standard or vendor document.

| Practice | Public example (URL) | Status here | Gap for Nodbusiness |
|---|---|---|---|
| One machine-readable error format | IETF RFC 9457 Problem Details (Jul 2023) — https://www.rfc-editor.org/info/rfc9457 | Missing | Three error shapes; adopt `application/problem+json` when the envelope is unified (F-151). |
| Refresh tokens rotated on every use; replay revokes the family | IETF RFC 9700, OAuth 2.0 Security BCP §4.14 — https://www.rfc-editor.org/rfc/rfc9700.html | Partial | Rotation exists, but it is check-then-revoke and fails open; no family revocation on reuse (F-012). |
| Idempotency keys on payment-creating requests | Stripe — https://docs.stripe.com/api/idempotent_requests ; IETF draft — https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/ | Missing (Stripe path) | Double checkout creates an orphan subscription (F-025). Chapa path is already idempotent. |
| Deprecation and Sunset headers for retired endpoints | IETF RFC 9745 — https://www.rfc-editor.org/info/rfc9745 ; RFC 8594 — https://www.rfc-editor.org/info/rfc8594 | Partial | Retired money routes answer 410 with a clear code; no `Deprecation`/`Sunset` headers or dated changelog. |
| OpenAPI version choice | OpenAPI 3.2 upgrade guide — https://learn.openapis.org/upgrading/v3.1-to-v3.2.html ; Swagger lists 3.2 as beta — https://support.smartbear.com/swagger/studio/docs/en/openapi-3-2-support.html | Partial | The spec has no schemas (F-061). Target 3.1 until tools support 3.2. |
| Verify payment webhooks with the provider's documented header | Chapa webhooks — https://developer.chapa.co/docs/webhooks/ ; merchant handbook — https://developer.chapa.co/chapa-merchant-handbook | Present, with a caveat | Chapa's own pages disagree on which header carries the HMAC. The code verifies a signature and then re-verifies every payment with Chapa, so it is safe either way. Ask Chapa which header is canonical (NEEDS VERIFICATION). |
| PCI DSS SAQ A eligibility after the Jan 2025 revision | PCI SSC — https://blog.pcisecuritystandards.org/faq-clarifies-new-saq-a-eligibility-criteria-for-e-commerce-merchants | Partial | Card capture is fully outsourced to Stripe Checkout, which is SAQ A territory. `PCI_SAQ_A_EVIDENCE.md` cites hosts the app does not use (F-166). |
| Location shown only coarsely | PANELFIT geolocation guidelines — https://guidelines.panelfit.eu/wp-content/uploads/2022/06/Guidelines-Geolocation.pdf | Partial | Locations are rounded, but any radius and any origin can be chosen, so repeated searches pinpoint a person (F-022). |
| Transparency reporting from moderation data | Meta Community Standards Enforcement Report — https://transparency.meta.com/reports/community-standards-enforcement/ ; LinkedIn community report — https://about.linkedin.com/transparency/community-report | Missing | No moderation actions are recorded yet (F-010, F-020). |

## Not found or not verifiable

No public source was found for: Alibaba Open Platform API docs (Taobao/1688), Instagram feed-ranking internals, Tinder's own verification help pages, FATF guidance specific to marketplaces that hold no funds, Chapa's PCI guidance. Nothing in this report relies on them.
