# 00 — Executive summary

**Nodbusiness global-standard project and documentation audit** · 2026-12-06 · commit `cdcab33` (`main`) · read-only (no project file was changed; only this `audit-report/` folder was added).

Review board: Principal Engineer, Staff Technical Writer, Security & Privacy Lead, Product & Platform Strategist.

## Verdict

1. Nodbusiness is a well-engineered prototype with a sound business model choice: buyers pay sellers directly, so the platform never holds order money.
2. The order engine, Chapa billing, auth core and delivery pipeline are better than most early-stage products.
3. It is **not ready for real users' private content**: one Critical privacy leak lets signed-out visitors read private posts through hashtags.
4. Privacy and trust & safety are the weakest areas: rules exist but several routes skip them, and moderators cannot act on reports.
5. The Stripe billing path can double-bill or delete a business that is still paying.
6. The Pro plan sells features that do not exist (webhooks, API keys, custom domain, white-label).
7. Documentation is broad and its links are clean, but some documents overclaim, most critically "protected by 4 provisional patents" (none filed).
8. The docs are far too many for a team of one: 272 hand-written files, 75% with no owner.
9. Every Critical and High finding is fixable in days, not months. Most quick wins take under an hour.
10. Recommendation: fix the 11 APP Critical and High items (all "Now") and the false outward-facing claims before inviting any real business.

## Scores

| | Score | Basis |
|---|---|---|
| **Documentation** | **52 / 100** | Mean of 13 criteria (`03-DOCS-AUDIT.md`) |
| **App readiness** | **54 / 100** | 12 areas, security, privacy and payments weighted double (`04-APP-AUDIT.md`) |

**Findings:** 207 total, of which 2 are Critical, 37 High, 112 Medium and 56 Low. By scope, 84 are APP and 123 are DOCS (`06-FINDINGS-REGISTER.md`). Each Critical and High was checked against the code twice. One was lowered to Medium; none was removed.

**Files reviewed:**

| Set | Files | How |
|---|---|---|
| Hand-written docs (`docs/`, root guides, `project-brain/`) | 272 | Opened and classified |
| All Markdown in the repo | 468 | Checked by script |
| Generated doc pages, plus the OpenAPI spec | 1,641 + 1 | Checked by script |
| `folder/` blueprint pages | 136 | Classified |
| Source files | about 150 | Read in depth |
| All tracked source files | 1,125 | Scanned by script |
| CI workflows | 7 | Read |
| Migrations | 93 | Scanned |

**Secrets:** none found. Committed env templates and setup guides hold only placeholders, so no Critical was raised for credentials.

## App — top 5 strengths

1. **No-funds-held direct orders.** All platform money-in routes return 410 (`backend/middleware/platformCollectionRetired.ts:12-16`).
2. **Careful order engine.** Hashed guest tokens, stock reservations, room locking, and private receipts with magic-byte checks (`backend/routes/directOrders.ts:64,354-359,453-470`).
3. **Exemplary Chapa billing.** Every payment is re-verified, rows are locked, amount and currency are checked, and confirmation is idempotent (`backend/lib/subscriptionPayments.ts:126-169`).
4. **Strong auth core.** Access token in memory, a scoped HttpOnly refresh cookie with Origin checks, MFA with a replay guard, and pre-hijack defence (`backend/routes/auth.ts`, `backend/lib/mfa.ts`).
5. **Disciplined delivery.** Deploys only the CI-tested commit, actions are pinned by SHA, gitleaks and `npm audit` block merges, and backups go to a private bucket (`.github/workflows/deploy.yml`, `ci.yml`).

## App — top 5 weaknesses

1. **Privacy filters skipped on some routes.** Hashtag (F-001, Critical), post search (F-003), stories and profiles.
2. **Moderation cannot act.** The queue has no takedown or ban action (F-006), auto-flags never land (F-005), and bans do not hide content (F-043).
3. **Stripe billing gaps.** Double subscriptions (F-010), shared webhook dedupe (F-008), session type not checked (F-011), and deletion of businesses still paying (F-007).
4. **Sold-but-unbuilt features.** Pro webhooks and API keys do nothing (F-012), and plan limits are not enforced (F-065).
5. **No audit trail** for admin and payment actions (F-042).

## Docs — top 5 strengths

1. 0 broken links or anchors across 468 Markdown files.
2. The ERD matches all 97 tables, and the generated API reference matches the routes.
3. C4 diagrams, sequence diagrams and ADRs exist and are accurate.
4. Honest "built vs planned" banners and a corrected threat model.
5. Freshness CI and a generated API reference already exist.

## Docs — top 5 weaknesses

1. **False outward-facing claims:**
   - unfiled patents (F-002, Critical);
   - "Production-ready" (F-020);
   - built features that aren't built (F-024);
   - impossible revenue targets (F-028);
   - an unregistered company (F-036, F-037).
2. **The onboarding "recommended" path stalls:**
   - the Docker frontend port is wrong (F-013);
   - the migration template is broken (F-014);
   - the seed commands fail (F-019);
   - the Day-1 task is impossible with the template settings (F-018).
3. **Sprawl:**
   - 272 hand-written files, 195 of the 259 in `docs/` with no owner (F-112);
   - three entry points;
   - three decision logs.
4. **No PRDs for the core revenue flows** (F-032), and no PR/FAQ.
5. **OpenAPI has no request or response schemas** (F-039).

## Top 10 risks

| # | Risk | Severity | IDs |
|---|---|---|---|
| 1 | Signed-out visitors read private and followers-only posts through hashtag pages | Critical | F-001 |
| 2 | Investors rely on a patent protection claim that is false | Critical | F-002 |
| 3 | Logged-in users find private posts and posts of people who blocked them | High | F-003 |
| 4 | A person's location can be narrowed to metres by repeated radius searches | High | F-004 |
| 5 | A business still paying through Stripe is permanently deleted on day 10 | High | F-007 |
| 6 | Customers are billed twice, or a paid plan never activates | High | F-008, F-010, F-011 |
| 7 | Harmful content is never reviewed: auto-flags fail and the queue cannot act | High | F-005, F-006 |
| 8 | Customers pay for Pro features that do not exist (consumer-protection exposure) | High | F-012, F-022 |
| 9 | Sellers inflate their own star ratings | High | F-009 |
| 10 | Scheduled expiry jobs silently never run (`JOBS_SECRET` missing from setup; lock leaks through the pooler) | High / Medium | F-017, F-069 |

## Top 10 actions

| # | Action | IDs | Effort |
|---|---|---|---|
| 1 | Apply the shared visibility and block filter to hashtag pages and post search; add tests | F-001, F-003 | S |
| 2 | Remove the patent claim and correct the investor and README status claims | F-002, F-020, F-028 | S |
| 3 | Add an explicit writable-field allowlist for businesses | F-009 | S |
| 4 | Harden the Stripe webhook: check session mode and status, dedupe per endpoint | F-008, F-011 | S |
| 5 | Ask Stripe before day-10 removal, and soft-delete instead | F-007 | M |
| 6 | Make moderation work: target view, takedown, ban, `target_id` on auto-flags | F-005, F-006 | M |
| 7 | Fix location precision (decision D2 in the roadmap) | F-004 | M |
| 8 | Withdraw unbuilt Pro features from plan copy and the ToS, or build them (decision D1) | F-012, F-022, F-077 | S |
| 9 | Fix onboarding: Docker port, migration template, seed variables, `JOBS_SECRET` | F-013, F-014, F-017, F-019 | S |
| 10 | Add an audit log for admin and payment actions | F-042 | M |

## How to read the rest

| File | What it holds |
|---|---|
| `01-PROJECT-UNDERSTANDING.md` | What the app is, its stack, an architecture diagram, domain status, and conflicts between docs and code |
| `02-BEST-PRACTICE-BENCHMARK.md` | Published practices with URLs, and the gap for each |
| `03-DOCS-AUDIT.md` | Scorecard, per-file inventory, docs-vs-code mismatches, onboarding walkthrough |
| `04-APP-AUDIT.md` | 12-area scorecard and findings by area |
| `05-STRENGTHS-AND-WEAKNESSES.md` | SWOT and a per-domain table |
| `06-FINDINGS-REGISTER.md` | All 207 findings with evidence |
| `07-TARGET-DOCS-STRUCTURE.md` | Recommended docs tree, a plan for every file, and templates |
| `08-ROADMAP.md` | Owner decisions, quick wins, sprint and quarter plan, workflow, Definition of Done |

**Limits.** This was a static review: nothing was load-tested or attacked live. External sources were gathered through search only, because pages could not be opened from the audit environment. Items marked NEEDS VERIFICATION say what would confirm them.
