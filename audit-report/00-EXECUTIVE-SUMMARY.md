# 00 — Executive summary

> **Global-standard project and documentation audit of Nodbusiness (`sentflix01/empire-x`)**
> Date 2026-12-09 · commit `e8bb684` · read-only audit (only this `audit-report/` folder was added) · method: 8 parallel reviewers (4 docs, 3 app, 1 research), merged and re-verified by a lead reviewer.

## Verdict

1. Nodbusiness is a **live merchant-storefront and direct-ordering platform for Ethiopia, with a social and messaging layer**. Its engineering core is **better than most products at this stage**: session security, object-level authorization, race-safe money paths and a strict CI gate are near the global bar. 2,000+ tests pass.
2. It is **not ready to scale publicly yet**:
   - real-format signing secrets sit in git history with no recorded rotation (**Critical**);
   - nothing enforces code review on `main`;
   - the trust-and-safety loop is broken end to end;
   - production runs on free tiers whose terms or limits don't fit a paid service.
3. The **docs are large but unreliable where it matters**: the incident, restore and payment-kill-switch steps don't work; the user-facing privacy and seller texts contradict the code; investor claims are unsupported; 86% of `docs/` is generated pages.
4. Almost every Critical/High item is **small (S effort)**. About **two focused weeks** close the "Now" list (`08-ROADMAP.md` §1–2).

**Scores:**
- **Documentation 46 / 100.** Mean of 13 criteria; strongest on engineering process (6/10), weakest on trust & safety docs (3/10).
- **App readiness 54 / 100.** Mean of 12 areas; strongest on testing (8/10), weakest on scalability (4/10) and trust & safety (4/10). This rises to about 60 when the Critical and branch-protection findings close, and to about 68 once all "Now" Highs are done.

**Findings:** 293 in total.

| Severity | Count | APP | DOCS |
|---|---|---|---|
| Critical | 1 | 1 | 0 |
| High | 32 | 13 | 19 |
| Medium | 159 | 65 | 94 |
| Low | 101 | 51 | 50 |

By stage: 164 Now, 104 Next, 25 Later. Full list: `06-FINDINGS-REGISTER.md`.

## How the scores were calculated

- **Documentation (46):** accuracy 4, completeness 5, information architecture 4, product 4, architecture 5, API 5, data 5, security & privacy 4, trust & safety 3, engineering process 6, operations 5, writing 5, maintainability 5. The docs are honest in places, with "not evidenced" banners and dated pages. But they are wrong exactly where a reader acts on them: during an incident, at a restore, in legal text and in investor numbers. Details: `03-DOCS-AUDIT.md` §2.
- **App readiness (54):** architecture 5, code quality 6, security 6, privacy 6, scalability 4, reliability 5, observability 5, testing 8, API design 5, trust & safety 4, accessibility & i18n 6, DevOps 5. Security would score 7 without the leaked-secret and branch-protection findings. Details: `04-APP-AUDIT.md`.

## Strengths and weaknesses at a glance

### App

| Top 5 strengths | Top 5 weaknesses |
|---|---|
| 1. Session design: 15-min in-memory access token, rotating HttpOnly refresh cookie, revocation that survives a Redis outage (`backend/routes/auth.ts:133-168`) | 1. Real-format `JWT_SECRET`, `OTP_SALT`, encryption and VAPID keys in git history, rotation not recorded (NB-001) |
| 2. Object-level authorization on 30+ sampled `:id` routes; prices never taken from the client | 2. Trust & safety loop broken: auto-flags never saved, resolving reports does nothing, removals destroy evidence, no appeals, no age gate (NB-005, NB-008, NB-010–NB-012) |
| 3. Race-safe money paths: atomic stock, `FOR UPDATE` settlement, webhook dedupe ledger, constant-time HMAC (`services/orderInventory.ts:24-31`) | 3. No enforced review: `main` unprotected and the plan can't enable it (NB-002) |
| 4. CI as a real gate: typecheck, migrations + 61 DB suites, 1,007 Jest + 972 Vitest tests, Playwright, gitleaks, npm audit; SHA-pinned actions; deploy only for the green SHA | 4. Privacy leaks at the edges: exact-distance location oracle, ID documents public until an owner step, admin delete cascades other users' orders (NB-004, NB-006, NB-007) |
| 5. MFA and password policy done properly; admin MFA enforced (`lib/mfa.ts`, `middleware/auth.ts:339-350`) | 5. Production on free tiers (Vercel Hobby is non-commercial; Render sleeps; no PITR) and single-instance assumptions throughout (NB-009, NB-081–NB-085) |

### Documentation

| Top 5 strengths | Top 5 weaknesses |
|---|---|
| 1. Clear governance entry point with source precedence (`project-brain/README.md`) | 1. Incident and recovery steps fail when run: kill switch, restore, storage backups (NB-015, NB-017, NB-020) |
| 2. API reference and OpenAPI generated from routes with a CI drift test (400/400 match) | 2. In-app privacy, retention, cookie and seller texts contradict the code and each other (NB-024, NB-025, NB-027) |
| 3. Honest "not evidenced" and "not built" banners in compliance and T&S docs | 3. Investor and strategy claims not supported (impossible MRR, "3 engineers hired") (NB-028, NB-029) |
| 4. Docs-as-code freshness gate; 237 of 257 hand-written docs dated; broken links down from 155 to 5 | 4. Volume and duplication: 1,641 generated pages, env vars in 4 files, deploy in 3, specs in 4 places (NB-144, NB-145, NB-159, NB-149) |
| 5. Diagrams have text descriptions; evidence-grade audit notes with a schema | 5. API docs are a skeleton (0 request/response schemas), auth labels wrong on payment routes, no event catalogue (NB-032, NB-182, NB-183) |

## Top 10 risks

| # | Risk | Likelihood × impact | Findings |
|---|---|---|---|
| 1 | Session forgery if the leaked `JWT_SECRET` is still in use. Anyone with repo access (collaborators, CI, integrations, AI tools) could sign in as any user, including an admin. | Unknown × Critical | NB-001 |
| 2 | Abuse or child-safety incident with no working report path, no alert, no evidence and no age gate | Medium × Critical | NB-008, NB-010, NB-026, NB-005, NB-011 |
| 3 | Identity documents and selfies still at public URLs if the production bucket variable is unset | Unknown × High | NB-007 |
| 4 | Unreviewed or force-pushed code reaching production, with no enforced review on `main` | Medium × High | NB-002 |
| 5 | Stalking: someone can find where a person is to about 100 m, or locate a hidden business, through the radius filter | Medium × High | NB-006 |
| 6 | Hosting suspension or outage: Vercel Hobby terms, Render sleep, no point-in-time recovery, no storage backup | Medium × High | NB-009, NB-017 |
| 7 | Regulatory exposure under Ethiopia's data protection law: unverified citation, incomplete processor list, offshore transfers | Medium × High | NB-030, NB-031, NB-024 |
| 8 | Customer data loss from admin hard-delete, which cascades to other users' orders | Low × High | NB-004 |
| 9 | Paid features that don't work (webhooks, API keys), leading to refunds or consumer complaints | Medium × Medium | NB-003, NB-034 |
| 10 | Failed recovery during an incident because the runbook steps don't work | Medium × High | NB-015, NB-020, NB-099 |

## Top 10 highest-impact actions

| # | Action | Effort | Closes |
|---|---|---|---|
| 1 | Rotate the four leaked secrets today and record it in `DECISIONS.md`; run a full-history gitleaks scan | S (30 min) | NB-001 |
| 2 | Upgrade the GitHub plan and protect `main` (PR, required checks, no force push) | S | NB-002 |
| 3 | Set `PRIVATE_SUPABASE_BUCKET`, `API_PROXY_SECRET`, `REDIS_URL` in production, declare them in `render.yaml`, and move legacy ID documents | S | NB-007, NB-039, NB-040 |
| 4 | Make moderation work end to end: fix the auto-flag insert; actions that resolve, audit-log and notify; soft-remove; child-safety reason with an immediate alert; 18+ attestation; a minimal appeal | M | NB-005, NB-008, NB-010–NB-012, NB-026 |
| 5 | Close the privacy edges: rounded-distance radius filter, private chat photos, admin delete through the anonymisation path | S | NB-004, NB-006, NB-077 |
| 6 | Move to paid hosting tiers (Vercel Pro now; Render and Supabase before paid marketing), add uptime monitoring and a storage backup | S + cost | NB-009, NB-017 |
| 7 | Make the ops docs runnable: one env reference, one deploy/rollback procedure, restore steps that work, a kill switch that works, plus a weekly restore drill | M | NB-015–NB-020, NB-159, NB-066 |
| 8 | Align the in-app legal texts with the code (categories, processors, one retention schedule, cookies, refunds, seller terms); counsel confirms the law | M | NB-024, NB-025, NB-027, NB-030, NB-031 |
| 9 | Hide webhooks and API keys from the plans until they work; add order idempotency keys and Chapa timeouts | S | NB-003, NB-034, NB-046, NB-047 |
| 10 | Cut the docs to what one person can maintain: delete `log-report/`, trim `Production/`, move confidential business docs out of the repo, add CODEOWNERS and a CI link check | M | NB-142, NB-144, NB-145, NB-156, NB-274 |

## Scope and limits of this audit

- **Files reviewed:**
  - about **430 documentation files** read, out of about 2,155 Markdown files in the repo;
  - all 2,155 Markdown files scanned by script (link check);
  - the 1,641 generated pages checked at their generators, with **82 sampled and 30 verified**;
  - about **720 source files** scanned, with about **250 read in depth**;
  - 7 workflows and all infrastructure config.
- **Commands run:**
  - typecheck (backend 0 errors, frontend 0 errors, also 0 under strict mode) and lint (0 errors, 3 warnings);
  - backend Jest (125 suites / 1,007 tests pass) and frontend Vitest (144 files / 972 tests pass);
  - `npm audit` (backend 1 low, frontend 0);
  - a full-history secret scan (the clone was fetched in full for this; no project file changed);
  - read-only GitHub API calls for repo visibility and branch protection.
- **Not done:** load tests, `test:db`, Playwright, runtime accessibility scans, and anything against production or hosted dashboards. Every finding that depends on a production setting is marked **NEEDS VERIFICATION** and says what would confirm it.
- **Second check:** the lead reviewer re-checked every Critical and High finding against the code. One High was corrected: the rollback steps were said to fail on a protected `main`, but `main` turned out to be unprotected, which became a new High (NB-002). Nine duplicate findings from different reviewers were merged.
- **Context conflict:** the prompt's example context (Pakistan; Urdu and Arabic; PECA) doesn't match the code. The app targets Ethiopia in English and Amharic, and the audit uses Ethiopian law. See `01-PROJECT-UNDERSTANDING.md` §6.
- **Repo convention:** this repo keeps audits in `note/<date>-*/`. This report is in `audit-report/` because the prompt asked for that. Move it to `note/2026-12-09-global-audit/` after review if you want it to follow the convention.

## Files in this report

| File | Contents |
|---|---|
| `00-EXECUTIVE-SUMMARY.md` | This page |
| `01-PROJECT-UNDERSTANDING.md` | What the app is, stack, Mermaid architecture, domain map with state, context conflicts |
| `02-BEST-PRACTICE-BENCHMARK.md` | 46 practices with public sources (~170 URLs) and Present/Partial/Missing status here |
| `03-DOCS-AUDIT.md` | 13-criterion scorecard, inventory of every doc, docs-vs-code mismatches, onboarding walkthrough, link check |
| `04-APP-AUDIT.md` | 12-area scorecard and every APP finding by area |
| `05-STRENGTHS-AND-WEAKNESSES.md` | SWOT for app and docs, plus a per-domain comparison |
| `06-FINDINGS-REGISTER.md` | All 293 findings, with evidence, recommendation, effort and reference |
| `07-TARGET-DOCS-STRUCTURE.md` | Target `docs/` tree, where every existing doc goes, new docs, 6 templates |
| `08-ROADMAP.md` | Quick wins, this sprint, this quarter, Next and Later, owner decisions, documentation workflow and Definition of Done |
