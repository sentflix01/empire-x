# 00 — Executive summary

**Nodbusiness global-standard project and documentation audit, second independent pass** · 2026-12-06 · commit `cdcab33` (`main`, unchanged since the first pass) · read-only: no project file was changed; only this `audit-report/` folder was rewritten.

Review board: Principal Engineer, Staff Technical Writer, Security & Privacy Lead, Product & Platform Strategist.

## Verdict

1. Nodbusiness is a well-built prototype with a sound model: buyers pay sellers directly, so the platform never holds order money.
2. Chapa billing, the direct-order engine, the auth core and the delivery pipeline are better than most early-stage products.
3. It is **not ready for real users' private content.** Three Critical leaks: private posts through hashtags and post search, and account emails in people suggestions.
4. Privacy settings promise more than they deliver: "My followers" protects nothing while following is instant, and stories, trending and bookmarks skip the shared filters.
5. Admin power is under-protected: 63 inline role checks skip admin MFA, a hard delete cascades into other people's orders, and nothing is audit-logged.
6. Trust & safety stops at intake: auto-flags are never saved, the queue cannot act, and bans hide nothing.
7. The Pro plan is sold with features that do not exist (Critical), and the Stripe path can double-bill, miss activations or delete paying customers.
8. Four investor-facing documents make false or impossible claims (patents that were never filed, USD 29–99 prices, USD 35 ARPU). All four are Critical.
9. Almost every fix is days of work, not months. The 30 APP Critical and High items are listed in `08-ROADMAP.md`.
10. Recommendation: fix the 4 Critical APP leaks and sold-but-unbuilt items, and withdraw the 4 false investor documents, before inviting any real business or investor.

## Scores

| | Pass 1 | Pass 2 | Basis |
|---|---|---|---|
| **Documentation** | 52 | **49 / 100** | Mean of 13 criteria (`03-DOCS-AUDIT.md`) |
| **App readiness** | 54 | **48 / 100** | 12 areas; security, privacy and payments weighted double (`04-APP-AUDIT.md`) |

**Findings: 233 in total.**
- By severity: 8 Critical, 59 High, 113 Medium, 53 Low.
- By scope: 113 APP and 120 DOCS.
- The full list is in `06-FINDINGS-REGISTER.md`.

| | Critical | High | Medium | Low |
|---|---|---|---|---|
| APP | 4 | 28 | 50 | 31 |
| DOCS | 4 | 31 | 63 | 22 |

**How the Critical and High findings were checked:**
- The reviewer who found each one checked it in the code, and the lead checked it again.
- Two were lowered:
  - taking payments before company registration is now High, marked NEEDS VERIFICATION, because it is a question for counsel;
  - the Day-1 onboarding task is now Medium.
- None was removed.

**Files reviewed:**

| Set | Files | How |
|---|---|---|
| Hand-written docs (`docs/`, root guides, `project-brain/`) | 272 | Classified; the 156 business, strategy, investor, legal and product docs were read in full in this pass |
| All Markdown in the repo | 513 | Links, anchors, owners and dates checked by script |
| Generated doc pages, plus the OpenAPI spec | 1,642 + 1 | Checked by script |
| `folder/` blueprint pages | 136 | Classified (reference only) |
| Source files read in depth | about 150 (57 identity, 59 social, 54 commerce; some overlap) | Read by three independent reviewers |
| All tracked source files | 1,125 | Scanned by script (routes, env vars, secrets, dependencies) |
| CI workflows, migrations | 7, 93 | Read / scanned |

**Live run.** The app was installed and run from a fresh copy:
- All 91 migrations applied, and the backend and frontend both started.
- Sign-up with an emailed code worked.
- 2,397 automated tests passed: 1,005 backend unit, 444 database and 948 frontend unit.
- The documented backend `npm test` crashed, and both seed commands refused to run.
- It took about 15 minutes to reach a running app, plus about 10 more minutes lost to steps the docs leave out.

**Secrets.**
- None found.
- The secret scan matched 2 values, both placeholders ending in `abc123`.
- No Critical was raised for credentials.

## What changed from pass 1

| | Pass 1 | Pass 2 |
|---|---|---|
| Method | One lead plus helpers | Five reviewers (three code, two docs) who did not see the pass-1 report; then the lead merged and re-verified their results |
| Findings | 207 (2 Critical, 37 High) | 233 (8 Critical, 59 High) |
| New Critical findings | — | Post search leak and emails in suggestions, both raised from High; Pro plan sells unbuilt features, raised from High; three more false investor documents (AI "patented systems", investor FAQ, financial projections) |
| New High findings (selection) | — | Admin MFA bypass (F-011); admin hard delete cascades into orders (F-009); refresh-token race (F-012); `API_PROXY_SECRET` missing from the blueprint (F-013); saved-message and bookmark access (F-015, F-016); "My followers" (F-017); receipts cascade-deleted (F-027); wallet withdrawal without a ledger (F-030); backend `npm test` crashes (F-034) |
| Carried over | — | Two pass-1 Stripe findings the pass-2 reviewers missed still hold in the code: F-232 (shared webhook dedupe) and F-233 (session not checked) |
| Onboarding | Static walkthrough | Live run on a fresh copy (see `03-DOCS-AUDIT.md`) |
| Limits | — | The second docs reviewer (root and technical docs) hit a usage limit. Its part was rebuilt from the pass-1 inventory, which is still valid because `main` has not changed. The lead re-checked every High in it and added the live-run findings. |

The scores fell because the second pass read more deeply, not because the code changed.

## App — top 5 strengths

1. **No-funds-held direct orders.** All platform money-in routes return 410 before auth runs (`backend/middleware/platformCollectionRetired.ts:12-16`).
2. **Careful order engine.** Guest tokens are stored hashed, stock is reserved, room bookings are locked, and receipts are private with magic-byte checks (`backend/routes/directOrders.ts:64,354-359,453-470`).
3. **Exemplary Chapa billing.** Every payment is re-verified with Chapa, rows are locked, amount and currency are checked, and confirmation is idempotent (`backend/lib/subscriptionPayments.ts:126-169`).
4. **Strong auth core.**
   - The access token is kept in memory only.
   - The refresh cookie is HttpOnly and scoped, with Origin checks.
   - One-time codes are salted and compared in constant time.
   - MFA secrets are encrypted and protected against code replay.
   - Account pre-hijacking is blocked.
   - See `backend/routes/auth.ts` and `backend/lib/mfa.ts`.
5. **Disciplined delivery.**
   - Only the commit that passed CI is deployed.
   - Actions are pinned by SHA.
   - gitleaks and `npm audit` block merges.
   - Backups go to a private bucket.
   - See `.github/workflows/deploy.yml` and `ci.yml`.

## App — top 5 weaknesses

1. **Privacy filters are skipped on many routes.**
   - Hashtags, post search and suggestions (F-001, F-002, F-003; all Critical).
   - Trending, stories, bookmarks and saved messages (F-014, F-015, F-016, F-018).
   - Location can be pinpointed (F-022).
2. **Admin power is under-protected.**
   - Admin MFA is bypassed (F-011).
   - A hard delete cascades into other people's orders (F-009).
   - There is no audit trail (F-010).
3. **Trust & safety stops at intake.**
   - Auto-flags are never saved (F-019).
   - The queue cannot act (F-020).
   - Bans hide nothing (F-021).
4. **Sold but not built.**
   - Pro custom domain, white-label and priority support (F-004).
   - API keys and webhooks (F-023).
   - Plan limits are not enforced (F-029).
5. **Stripe billing gaps.**
   - Paying customers can be deleted (F-024).
   - Checkout can run twice (F-025).
   - Deleting a business does not cancel Stripe (F-026).
   - Receipts are cascade-deleted (F-027).
   - Webhook gaps (F-232, F-233).

## Docs — top 5 strengths

1. Only 2 broken links in 513 Markdown files, both in `.github/copilot-instructions.md`, and 0 broken anchors.
2. The ERD matches all 97 tables, and the generated API reference lists all 392 operations.
3. C4 and sequence diagrams, ADRs and a corrected threat model exist and are accurate.
4. Honest "built vs planned" banners on many strategy pages, and a docs freshness check in CI.
5. Strong engineering guides: `CONTRIBUTING.md`, `docs/ENGINEERING_STANDARDS.md` and `AGENTS.md`.

## Docs — top 5 weaknesses

1. **False claims in documents meant for outsiders.**
   - Patents that were never filed (F-005, F-006).
   - Retired prices and a free tier in the investor FAQ (F-007).
   - Impossible revenue figures (F-008, F-042, F-047).
   - "Production-ready" (F-057).
   - Features described as built that are not (F-040, F-050).
2. **Terms of Service and seller promises contradict the code.**
   - Export window, notice period and auto-renewal (F-035).
   - Pro features (F-059).
   - Points and global payments (F-036, F-037).
3. **The onboarding "recommended" path stalls.**
   - The Docker port is wrong (F-051).
   - The migration template is broken (F-052, F-053).
   - The seed commands fail (F-056).
   - `npm test` crashes (F-034).
   - `JOBS_SECRET` is missing (F-055).
4. **Sprawl with no owners.**
   - 272 hand-written docs, and 248 of the 259 in `docs/` name no owner (F-123).
   - Three entry points (F-122) and three decision logs (F-161).
5. **No contract docs.**
   - The OpenAPI spec has no request or response schemas (F-061).
   - There is no PRD or PR/FAQ for direct orders and plan billing (F-063).

## Top 10 risks

| # | Risk | Severity | IDs |
|---|---|---|---|
| 1 | Signed-out visitors and any member can read "Only me" and followers-only posts through hashtags and search | Critical | F-001, F-002 |
| 2 | Any member can collect other members' email addresses from people suggestions | Critical | F-003 |
| 3 | Customers pay for Pro features that do not exist (consumer-protection exposure) | Critical | F-004, F-023, F-059 |
| 4 | Investors rely on false patent, price and revenue statements | Critical | F-005, F-006, F-007, F-008 |
| 5 | A stolen or shared admin session acts without MFA; an admin delete wipes other people's orders, with no record | High | F-009, F-010, F-011 |
| 6 | Users rely on privacy settings that do not protect them ("My followers", stories, location) | High | F-017, F-018, F-022 |
| 7 | Harmful content is never acted on: auto-flags fail, the queue cannot act, bans hide nothing | High | F-019, F-020, F-021 |
| 8 | Stripe customers are double-billed, never activated, or deleted while still paying | High | F-024, F-025, F-026, F-232, F-233 |
| 9 | Paid receipts and order history disappear when a business or user is deleted | High | F-009, F-027 |
| 10 | Production misconfiguration: blueprint missing required vars and `API_PROXY_SECRET`; scheduled jobs silently skipped without `JOBS_SECRET` | High | F-013, F-031, F-055 |

## Top 10 actions

| # | Action | IDs | Effort |
|---|---|---|---|
| 1 | Apply the shared visibility and block filters to hashtags, post search, trending, stories, bookmarks and saved messages; never select email in suggestions; add a database test for each | F-001, F-002, F-003, F-014, F-015, F-016, F-018 | M |
| 2 | Remove unbuilt features from the Pro plan copy and Terms of Service, or hide them until they are built (decision D1) | F-004, F-023, F-059 | S |
| 3 | Withdraw or correct the four Critical investor documents and the README status line (decision D4) | F-005, F-006, F-007, F-008, F-057 | M |
| 4 | Route every admin check through `requireAdmin` (so MFA applies), soft-delete users instead of hard delete, and add an audit log | F-009, F-010, F-011 | M |
| 5 | Fix the Stripe path: per-endpoint dedupe, session checks, single pending checkout, ask Stripe before day-10 removal, cancel on business delete | F-024, F-025, F-026, F-232, F-233 | M |
| 6 | Make moderation work: save auto-flags with `target_id`, a queue that can take down and ban, bans that hide content | F-019, F-020, F-021 | M |
| 7 | Make the privacy promises true: follow approval or rename "My followers"; coarse location before filtering (decisions D2, D6) | F-017, F-022 | M |
| 8 | Make refresh-token rotation atomic and fail closed; set `API_PROXY_SECRET` and the missing vars in `render.yaml` | F-012, F-013, F-031 | S |
| 9 | Keep receipts when a business is deleted; close or ledger the wallet withdrawal (decisions D5, D7) | F-027, F-030 | M |
| 10 | Fix onboarding: Docker port, migration template, seed and test commands, `JOBS_SECRET` | F-034, F-051, F-052, F-053, F-055, F-056 | S |

## How to read the rest

| File | What it holds |
|---|---|
| `01-PROJECT-UNDERSTANDING.md` | What the app is, its stack, an architecture diagram, domain status, and conflicts between docs and code |
| `02-BEST-PRACTICE-BENCHMARK.md` | Published practices with URLs, and the gap for each |
| `03-DOCS-AUDIT.md` | Scorecard, per-file inventory, docs-vs-code mismatches, live onboarding run |
| `04-APP-AUDIT.md` | 12-area scorecard and findings by area |
| `05-STRENGTHS-AND-WEAKNESSES.md` | SWOT and a per-domain table |
| `06-FINDINGS-REGISTER.md` | All 233 findings with evidence |
| `07-TARGET-DOCS-STRUCTURE.md` | Recommended docs tree, a plan for every file, and templates |
| `08-ROADMAP.md` | Owner decisions, quick wins, sprint and quarter plan, workflow, Definition of Done |

**Limits.**
- This was a static review plus a local live run. Nothing was load-tested, and the live site was not attacked.
- External sources were gathered through web search, and pages were opened only where the audit environment allowed it.
- Items marked NEEDS VERIFICATION say what would confirm them.
