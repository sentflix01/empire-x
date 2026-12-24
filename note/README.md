# Notes

This folder is for non-authoritative product research and exploratory reference material.

Authoritative project documentation lives in `docs/`:

- Setup: `docs/ONBOARDING.md`
- Architecture: `docs/architecture/`
- API and database: `docs/backend/`
- Deployment and operations: `docs/operations/`

Do not add deployment, setup, architecture, or API instructions here. Keeping those in `docs/` avoids duplicated, conflicting guidance.

## Index

Last reviewed: 2026-12-21 (audit NB-154). **Historical** = the work is finished; read it only for the background.
**Reference** = still used as material. Nothing here is a requirement. Add a row when you add a note.

| Note | What it is | Status | Where to look now |
|---|---|---|---|
| [`2026-10-15-codebase-audit.md`](2026-10-15-codebase-audit.md) | Code audit before the launch-scope change | Historical | Later audits below |
| [`2026-10-15-phase1-summary.md`](2026-10-15-phase1-summary.md) | What the project was, October 2026 | Historical | `project-brain/README.md` |
| [`2026-10-15-phase3-report.md`](2026-10-15-phase3-report.md) | Fixes that followed the October audit | Historical | Git history |
| [`2026-10-19-ai-tour-guide-discovery.md`](2026-10-19-ai-tour-guide-discovery.md) | Research for the assistant and page guide | Historical | `docs/product/AI_ASSISTANT.md`, `docs/product/PAGE_GUIDED_TOURS.md` |
| [`2026-11-05-international-audit`](2026-11-05-international-audit/) | First full audit (73 findings, `F-…`) | **Partly open** | Its `SUMMARY.md` lists what is still open |
| [`2026-11-12-devops-versions-flake.md`](2026-11-12-devops-versions-flake.md) | Why one database test failed now and then | Historical | — |
| [`2026-11-14-showroom-audit`](2026-11-14-showroom-audit/) | Website builder audit | Historical | `project-brain/DECISIONS.md` |
| [`2026-11-15-new-user-audit`](2026-11-15-new-user-audit/) | Scripts and images: sign-up to first success | Historical | `project-brain/DECISIONS.md` |
| [`2026-11-15-spotlight-fuzz`](2026-11-15-spotlight-fuzz/) | Test material for Spotlight settings | Historical | — |
| [`2026-11-16-spotlight-empty`](2026-11-16-spotlight-empty/) | Why ticked Spotlight sections did not show | Historical | `project-brain/DECISIONS.md` (2026-11-16) |
| [`2026-11-22-qa-audit-fixes.md`](2026-11-22-qa-audit-fixes.md) | Fixes after the November QA audit | Historical | Git history |
| [`2026-11-27-business-commerce-audit`](2026-11-27-business-commerce-audit/) | Category audit: Business and Commerce | Historical | `project-brain/DECISIONS.md` (2026-11-28) |
| [`2026-11-28-beauty-personal-care-audit`](2026-11-28-beauty-personal-care-audit/) | Category audit: Beauty and Personal Care | Historical | `project-brain/DECISIONS.md` (2026-11-28) |
| [`2026-11-28-health-medical-audit`](2026-11-28-health-medical-audit/) | Category audit: Health and Medical | Historical | `project-brain/DECISIONS.md` (2026-11-28) |
| [`2026-11-29-category-batches-review.md`](2026-11-29-category-batches-review.md) | Second look at the first three categories | Historical | `project-brain/DECISIONS.md` |
| [`2026-11-29-food-beverage-audit`](2026-11-29-food-beverage-audit/) | Category audit: Food and Beverage | Historical | `project-brain/DECISIONS.md` (2026-11-29) |
| [`2026-11-30-publish-acknowledgements`](2026-11-30-publish-acknowledgements/) | "Before you publish" research | Historical | `project-brain/DECISIONS.md` (2026-11-30) |
| [`2026-12-04-docs-review.md`](2026-12-04-docs-review.md) | Documents checked against the code | Historical | `docs/DOCUMENTATION_AUDIT.md` |
| [`2026-12-04-hospitality-tourism-audit`](2026-12-04-hospitality-tourism-audit/) | Category audit: Hospitality and Tourism | Historical | `project-brain/DECISIONS.md` (2026-12-04) |
| [`2026-12-05-professional-services-audit`](2026-12-05-professional-services-audit/) | Category audit: Professional Services | Historical | `project-brain/DECISIONS.md` (2026-12-05) |
| [`2026-12-09-education-audit`](2026-12-09-education-audit/) | Category audit: Education | Historical | `project-brain/DECISIONS.md` (2026-12-09) |
| [`2026-12-09-transport-logistics-audit`](2026-12-09-transport-logistics-audit/) | Category audit: Transport and Logistics | Historical | `project-brain/DECISIONS.md` (2026-12-10) |
| [`2026-12-10-agriculture-farming-audit`](2026-12-10-agriculture-farming-audit/) | Category audit: Agriculture and Farming | Historical | `project-brain/DECISIONS.md` (2026-12-10) |
| [`2026-12-10-construction-trade-audit`](2026-12-10-construction-trade-audit/) | Category audit: Construction and Trade | Historical | `project-brain/DECISIONS.md` (2026-12-10) |
| [`2026-12-10-promo-ai-people`](2026-12-10-promo-ai-people/) | Promo video kit | Reference | Its `README.md` |
| [`2026-12-10-reactions`](2026-12-10-reactions/) | Browser check of the reaction button | Historical | — |
| [`2026-12-10-reference-sites-review`](2026-12-10-reference-sites-review/) | Reference websites compared with the builder | Reference | Its `README.md` |
| [`2026-12-11-300-type-build-run`](2026-12-11-300-type-build-run/) | Can an owner build a site for each of 300 types | Historical | Its `README.md` |
| [`2026-12-11-sample-photos`](2026-12-11-sample-photos/) | Sample photo batches | Reference | Its `README.md` |
| [`2026-12-14-unsplash-production`](2026-12-14-unsplash-production/) | Unsplash production access application | Reference | Owner step; its `README.md` |
| [`2026-12-18-global-audit-prompt`](2026-12-18-global-audit-prompt/) | The prompt used for the read-only audits | Reference | Reused for each audit |
| [`2026-12-18-nb472-verification-retention`](2026-12-18-nb472-verification-retention/) | Advice: how long to keep identity documents | Historical | Decided: `docs/legal/PRIVACY_POLICY.md` §9 |
| [`FEATURE_ROADMAP.md`](FEATURE_ROADMAP.md) | Feature list, August 2026 | Historical | `docs/product/ROADMAP.md` |
| [`FUTURE_FEATURES.md`](FUTURE_FEATURES.md) | Feature list, August 2026 | Historical | `docs/product/ROADMAP.md` |
| [`SHOWROOM_TEMPLATE_RECOMMENDATIONS.md`](SHOWROOM_TEMPLATE_RECOMMENDATIONS.md) | Ideas for website templates | Historical | Showroom Studio templates in the code |
| [`template-reference-sites`](template-reference-sites/) | Two reference websites for each of 300 types | Reference | Its `README.md` |
