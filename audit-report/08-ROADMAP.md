# 08 — Roadmap

> Audit date 2026-12-09. A prioritised plan built from `06-FINDINGS-REGISTER.md`. Each item names its findings, effort (S < 1 day · M 1–5 days · L > 1 week) and dependencies. The plan assumes **one developer**: items are ordered so the riskiest problems close first and each week ends in a shippable state.

## 0. The order of work in one picture

```mermaid
flowchart LR
  A["Day 0 (≈3 h)<br/>Rotate leaked secrets<br/>Protect main<br/>Set prod env vars"] --> B["Week 1<br/>Moderation loop works<br/>Privacy leaks closed<br/>Ops docs that run"]
  B --> C["Weeks 2–3<br/>Paid tiers<br/>Legal texts aligned<br/>Reliability on money paths"]
  C --> D["This quarter<br/>Docs restructure<br/>API contract<br/>Alerts + restore drill"]
  D --> E["Next (growth)<br/>Feed + search at scale<br/>2-instance readiness<br/>Staging"]
  E --> F["Later (scale)<br/>Regions, fan-out,<br/>developer platform"]
```

## 1. Quick wins (each under 1 hour)

| # | Action | Findings | Effort | Depends on |
|---|---|---|---|---|
| Q1 | Rotate `JWT_SECRET`, `OTP_SALT`, `EXTERNAL_API_ENCRYPTION_KEY`, VAPID keys in Render unless confirmed different from the leaked prefixes; record the rotation date in `DECISIONS.md` | NB-001 | S (30 min) | Tell users they will be signed out once |
| Q2 | Upgrade GitHub plan and protect `main` (PR required, required checks, no force push) | NB-002 | S (30 min + plan cost) | Owner budget |
| Q3 | Set `PRIVATE_SUPABASE_BUCKET`, `API_PROXY_SECRET`, `REDIS_URL` in production and add them to `render.yaml` as `sync: false`; run `migrate:verification-docs` | NB-007, NB-039, NB-040 | S | — |
| Q4 | Fix the auto-flag insert (`target_id` + system reporter) | NB-008 | S | — |
| Q5 | Make admin "delete user" call the same anonymise + file-delete path as self-delete | NB-004 | S | — |
| Q6 | Remove or admin-gate `POST /api/ai/generate` | NB-041 | S | — |
| Q7 | Hide "API access" and "webhooks" from plan copy until they work | NB-003, NB-034 | S | Owner decision |
| Q8 | Remove the author-name CI skip rule; pin the Vercel CLI version | NB-063, NB-064 | S | — |
| Q9 | Fix the runbook kill-switch text, the `pg_restore` commands, "auto-deploys", the Google callback URL, and add `invoice.paid` to the Stripe event list | NB-015, NB-020, NB-018, NB-033, NB-021 | S | — |
| Q10 | Remove the payout-hold and "admin decision is final" sentences from the in-app Seller Agreement | NB-027 | S | Counsel glance |
| Q11 | Delete or strike the "3 engineers, 1 designer" and impossible MRR claims | NB-028, NB-029 | S | — |
| Q12 | Fix the API docs generator for `...ownerOnly` and array paths; regenerate | NB-032, NB-108 | S | — |
| Q13 | Delete `utils/mailer.js` and `db/cleanupStories.js` twins | NB-053 | S | — |
| Q14 | Add `aria-label`s to the ~20 icon-only buttons | NB-071 | S | — |

## 2. Now (MVP / before scaling marketing) — this sprint (≈ 2 weeks)

**Why "Now":** each item is a security, privacy, legal or data-loss risk that exists at today's user count, or something other work will be built on.

### 2.1 APP

| # | Item | Findings | Effort | Depends on |
|---|---|---|---|---|
| N1 | **Moderation loop that works end to end:** report queue shows the target with a link and preview; actions (remove, warn, ban) resolve the report, write `audit_logs`, notify both sides with a reason; soft-remove instead of hard delete; one moderation API | NB-005, NB-010, NB-036, NB-060, NB-056 | M | Q4 |
| N2 | **Child-safety and age:** "Child safety" report reason that alerts admins immediately; 18+ attestation at signup stored with consent version | NB-026, NB-201, NB-011 | S | Owner age-policy decision |
| N3 | **Appeals (minimal):** removal/ban email with reason and appeal address; `appeals` table; banned-user message points to it | NB-012 | M | N1 |
| N4 | **Location privacy:** minimum radius and filter on rounded distance for people and hidden-address businesses | NB-006, NB-207 | S | Owner decision (reverses DECISIONS 2026-11-12) |
| N5 | **Private chat photos** go to the private bucket with signed URLs | NB-077 | S | Q3 |
| N6 | **Mass-assignment allow-list** on business create/update | NB-038 | S | — |
| N7 | **OTP brute force:** count failed codes per account across re-issues | NB-042 | S | — |
| N8 | **Money-path reliability:** Chapa timeouts + retry; `Idempotency-Key` on order creation; COD insert inside the inventory transaction | NB-046, NB-047, NB-048 | S–M | — |
| N9 | **Jobs that actually run:** backups and alerts evaluated from the 15-min cron, transaction-scoped job lock | NB-035, NB-055, NB-045 | S | — |
| N10 | **Request ID in all logs; `/livez` + `/readyz`; Sentry release = commit SHA** | NB-054, NB-049, NB-196 | S | — |
| N11 | **T&S and export tests:** ban → 403, report → resolve, flag → row, export against real Postgres | NB-061, NB-062 | S | N1 |
| N12 | **Backup verifier safety + weekly restore drill workflow** | NB-067, NB-066 | S | — |
| N13 | Report buttons on products, showrooms, business profiles, reviews | NB-059 | S | N1 |
| N14 | Gemini key in header; restrict `next/image` hosts; AI quota fallback without Redis | NB-043, NB-058, NB-040 | S | — |

### 2.2 DOCS

| # | Item | Findings | Effort | Depends on |
|---|---|---|---|---|
| D1 | **One env-var reference** (merge 4 files), diff-tested against `process.env` reads; fix `.env*.example` | NB-159, NB-158, NB-168, NB-016 | M | — |
| D2 | **One deploy-and-rollback procedure** using Vercel promote and Render "previous deploy", no pushes to `main` | NB-099, NB-018, NB-171 | S | Q2 |
| D3 | **Backup-and-restore doc that matches reality**, including the storage-backup gap as an open risk | NB-017, NB-020, NB-170 | S | N12 |
| D4 | **Legal texts aligned to code:** privacy notice categories and processors, one retention schedule, cookie tab, refund tab, governing law | NB-024, NB-025, NB-031, NB-123, NB-127, NB-124 | M | Counsel (law citation NB-030) |
| D5 | **Publish community guidelines** in the app; remove unowned domains and developer placeholders | NB-117, NB-118, NB-119 | S | N1 |
| D6 | **Fix the onboarding path** (DB user, Linux `dev`, Docker port, E2E passwords) and test it in CI | NB-075, NB-076, NB-165, NB-175 | S | — |
| D7 | **Architecture truth:** add the Vercel rewrite, the Real/Demo databases, the BullMQ-off reality, and the background jobs table | NB-100, NB-023, NB-103, NB-102 | S | — |
| D8 | **Fix staging email instructions** | NB-019 | S | — |
| D9 | **Move confidential investor/patent/people docs out of the repo** | NB-142, NB-188 | S | Owner decision |
| D10 | **Unblock generated docs or delete them:** delete `docs/log-report/`; cut `docs/Production/` to curated pages; fix the docs-sync flow | NB-144, NB-145, NB-143 | S | Owner decision |
| D11 | **Link check in CI** next to the freshness gate | NB-156 | S | — |

## 3. This quarter (Q1 2027)

| # | Scope | Item | Findings | Effort | Depends on |
|---|---|---|---|---|---|
| T1 | APP | **Paid hosting tiers:** Vercel Pro now; Render Starter and Supabase Pro (PITR) before paid marketing; external uptime monitor | NB-009 | S + cost | Owner budget |
| T2 | APP | **Storage backup** (bucket sync to R2) for identity documents and receipts | NB-017 | M | T1 |
| T3 | APP | **Build or drop business webhooks and API keys** | NB-003, NB-034, NB-112 | M | Owner decision (Q7) |
| T4 | APP | **Error envelope and pagination convention**; migrate route files gradually | NB-050, NB-226, NB-109 | M (rolling) | D-docs 02-api README |
| T5 | APP | **Service layer for the three largest domains** (messages, auth, orders), extracting SQL from route handlers; remove route-to-route imports | NB-051, NB-052 | L (rolling) | Tests (N11) |
| T6 | APP | **Accessibility lint + remaining labels + animation fix**; extend axe to public pages | NB-070, NB-072, NB-073, NB-235 | S–M | — |
| T7 | APP | **Amharic approval drive** for core journeys; `Intl.NumberFormat` for ETB/USD | NB-074, NB-098, NB-234 | M | Translator |
| T8 | APP | **Retention jobs** for telemetry, errors, notifications, webhook events; audit logs per policy | NB-089, NB-218 | S | D4 (retention schedule) |
| T9 | APP | **SAST (CodeQL) + SBOM + image scan; coverage reporting with a floor** | NB-097, NB-094 | S | — |
| T10 | DOCS | **Restructure `docs/`** to the target tree in `07-TARGET-DOCS-STRUCTURE.md`, one PR per folder; update the project-brain register in the same PR | NB-152, NB-149, NB-190, NB-140, NB-141 | M | D1, D2, D10 |
| T11 | DOCS | **API contract:** OpenAPI with request/response schemas from the validators; Socket.IO event table; conventions page | NB-182, NB-183, NB-111, NB-110 | M | T4 |
| T12 | DOCS | **Data docs:** PII map, data dictionary, migration rollback convention | NB-107, NB-181 | M | D4 |
| T13 | DOCS | **Product docs:** PRDs for shipped flows; roadmap from code; North Star instrumentation plan | NB-134, NB-133, NB-135, NB-187 | M | — |
| T14 | DOCS | **Ownership:** CODEOWNERS, owner/type/status headers, single changelog with SemVer tags | NB-274, NB-180, NB-150, NB-151 | S | Q2 |
| T15 | DOCS | **SLOs measured** from uptime + logs, with targets that suit the hosting plan; single postmortem template | NB-191, NB-163 | S | T1, N10 |

## 4. Next (growth: thousands → 100k users)

**Why "Next":** these matter once traffic or the team grows. Doing them now would cost more than it returns, except where noted.

| # | Scope | Item | Findings | Effort | Reasoning |
|---|---|---|---|---|---|
| X1 | APP | **Feed with a time window + index**; nearest-business query in SQL with a bounding box | NB-013, NB-014 | M | Correctness of "nearest" is already wrong beyond 300 businesses, so NB-014 should be pulled forward as soon as there are 300 businesses |
| X2 | APP | **Two-instance readiness:** job leases, shared cache invalidation, Redis presence and limiters, Socket.IO Redis adapter on, durable queue for emails | NB-081, NB-082, NB-085, NB-086, NB-225 | M | Needed the day a second instance is added; not before |
| X3 | APP | **Staging environment** separate from production | NB-096 | M | Cheap once on paid tiers (T1) |
| X4 | APP | **Search indexes** for showrooms and businesses; Amharic tokenisation | NB-084 | S–M | When search latency shows in metrics |
| X5 | APP | **Refresh-token reuse detection, session list UI, registration enumeration fix** | NB-079, NB-078, NB-211, NB-212 | S–M | Higher value as accounts get more valuable |
| X6 | APP | **Media safety scanning** (hash matching via a provider) and per-user posting limits | NB-093, NB-092 | M | Becomes urgent with user-generated media volume; reconsider sooner if any incident occurs |
| X7 | APP | **API versioning with Deprecation/Sunset headers** | NB-087, NB-291 | S | Only when there are external API clients (after T3) |
| X8 | DOCS | **PR/FAQ for each major bet** (Amharic-first, mobile-money links, developer platform) | — | S each | Useful before committing weeks of work |
| X9 | DOCS | **DORA metrics** from deploy workflow | — | S | Once more than one person ships |

## 5. Later (scale: millions / multiple regions)

| # | Item | Reasoning |
|---|---|---|
| L1 | Fan-out-on-write feed or hybrid, with a ranking service | Only when post volume makes the read-time query expensive even with a window. **Expensive and adds nothing today.** |
| L2 | Domain services split out of the monolith (messaging first) | Only after a service layer (T5) exists and one domain has different scaling needs. **Do not split now.** |
| L3 | Multi-region and data residency (Ethiopia localisation if counsel requires it) | Depends on the PDPP cross-border decision (NB-030) and on a local hosting option. |
| L4 | RTL support | Only if an RTL language is added (NB-243). Use logical CSS properties in new code meanwhile. |
| L5 | Mini-app / partner platform | Only after webhooks and API keys work and partners ask (super-app ambition). |
| L6 | AWS target architecture in `folder/` (~$40k/month) | **Premature.** Keep it as a Proposed RFC; revisit with real load data (NB-148). |

## 6. Dependencies and owner decisions that unblock the plan

| Decision | Blocks | Recommended default |
|---|---|---|
| Rotate secrets (sign everyone out once) | Q1 | Yes, today |
| GitHub plan upgrade | Q2, T14 | Yes (Pro or Team) |
| Hosting plan upgrades and budget | T1, T2, X3 | Vercel Pro now; others before paid marketing |
| Location filter on rounded distance (reverses DECISIONS 2026-11-12) | N4 | Yes |
| Age policy (attestation vs date of birth) | N2 | Attestation now |
| One moderation ladder, SLA and appeal path | N1, N3, D5 | One three-step ladder; 48 h appeal response |
| Build or hide webhooks/API keys | Q7, T3 | Hide now, build in Q1 if a merchant asks |
| Keep or delete generated doc trees | D10 | Delete log-report; keep curated Production pages only |
| Confidential business docs out of repo | D9 | Yes |
| Counsel: Ethiopian law citation, cross-border transfer, Computer Crime Proclamation retention, governing law | D4 | Engage counsel this sprint |
| Frontend data-fetching convention (TanStack Query or not) | T11, NB-101 | Document the current pattern; adopt TanStack only for new screens |

## 7. Documentation workflow going forward

Every feature follows the same path. Small fixes skip the steps marked *(feature only)*.

```mermaid
flowchart LR
  P["1. PRD or issue<br/>(feature only)"] --> R["2. RFC if design is non-obvious<br/>(feature only)"]
  R --> A["3. ADR for each lasting decision"]
  A --> S["4. API/event contract<br/>(OpenAPI / event table)"]
  S --> C["5. Code + migration<br/>(expand → contract)"]
  C --> T["6. Tests<br/>(unit, DB, E2E, axe)"]
  T --> D["7. Docs updated in the same PR<br/>(how-to, reference, runbook)"]
  D --> L["8. CHANGELOG entry + release tag"]
```

1. **PRD** in `docs/00-product/prd/` with problem, goals, metrics, abuse cases, privacy notes. Status: Draft → Approved.
2. **RFC** in `docs/01-architecture/rfcs/` when there is more than one reasonable design, a new dependency, a new data store, or money/PII is involved.
3. **ADR** for each decision that future readers will ask "why?" about. Link it from `project-brain/DECISIONS.md`.
4. **Contract first:** update the OpenAPI/validator schema or the Socket.IO event table before writing the handler. The CI drift test keeps them honest.
5. **Code and migration:** additive (expand) migration first; destructive (contract) migration in a later release; rollback or forward-fix note in the migration header.
6. **Tests** at the right layer, including at least one negative authorization test for any `:id` route and an axe check for any new page.
7. **Docs in the same PR:** user help, how-to, reference, env vars, runbook for any new alert, retention entry for any new personal data.
8. **Changelog and tag:** a Keep-a-Changelog entry; SemVer tag on deploy.

### Definition of Done (copy into the PR template)

```markdown
- [ ] Linked PRD/issue; RFC/ADR linked if a design decision was made
- [ ] API/event contract updated (OpenAPI or event table) and drift test passes
- [ ] Server-side validation, authN and authZ (owner check) for every new endpoint
- [ ] Negative tests: other user's id → 403/404; bad input → 4xx (not 500)
- [ ] New personal data? PII map + retention entry + privacy notice updated
- [ ] New user-generated content? Reportable, moderatable, audit-logged
- [ ] New page/component? Labels, names, keyboard, axe clean, strings in `en.json` (and Amharic row requested)
- [ ] Migration is additive or has an expand/contract plan and a rollback note
- [ ] Logs carry request ID; no secrets/PII in logs or Sentry; alert + runbook for new failure modes
- [ ] Env vars added to the single env reference and `.env*.example` (no values)
- [ ] Docs updated in this PR (how-to/reference/runbook), dated; links pass the link check
- [ ] CHANGELOG entry under "Unreleased"
- [ ] CI green on the exact commit; reviewed by CODEOWNER for money/auth paths
```
