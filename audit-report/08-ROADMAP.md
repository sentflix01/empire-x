# 08 — Roadmap

Audit date 2026-12-06. Every item names its register IDs (`06-FINDINGS-REGISTER.md`), effort (S under an hour, M up to a day, L more than a day) and dependencies. Stages: **Now** = before inviting real users or building more on top; **Next** = growth (thousands to hundreds of thousands of users); **Later** = scale (millions, multi-region).

## Owner decisions needed first

These are product or legal choices, not engineering ones. The audit flags them and does not decide them.

| # | Decision | Why it blocks | IDs |
|---|---|---|---|
| D1 | Withdraw or build the Pro features (webhooks, API keys, custom domain, white-label, priority support) | Plan copy and Terms of Service sell them today | F-012, F-022, F-077 |
| D2 | How precise may people's location be (the decision log says about 0.5 km) | Sets the fix for the pinpointing finding | F-004 |
| D3 | Should stories follow "who sees my posts"? | Sets the fix for story visibility | F-044 |
| D4 | Remove the unfiled-patent claim and the impossible revenue targets from investor material, or file and re-price | Misstatement risk with investors | F-002, F-028, F-038 |
| D5 | Retire the wallet withdraw route (or define a payout process) | Leftover money path in a no-funds model | F-074 |

## Quick wins (each under an hour; do this week)

| Item | Scope | IDs | Effort | Depends on |
|---|---|---|---|---|
| Add the shared visibility + block filter to `GET /api/hashtags/:name` and add a test | APP | F-001 | S | — |
| Add the same filter to post search | APP | F-003 | S | — |
| Explicit allowlist of writable business fields (blocks `average_rating`, `review_count`) | APP | F-009 | S | — |
| Require `mode === 'subscription'` and a paid status in the Stripe subscription webhook; validate `tier` | APP | F-011 | S | — |
| Key webhook dedupe by endpoint + event id | APP | F-008 | S | — |
| Pass `target_id` in auto-flag reports | APP | F-005 | S | — |
| Cap `max_tokens` on `/api/ai/generate` | APP | F-063 | S | — |
| Fix the Docker frontend port mapping in `docker-compose.yml` (or document the right URL) | DOCS/APP | F-013 | S | — |
| Fix the migration template (`poolJsShim.cjs`, or the `module.exports = async (pool)` style) in both guides | DOCS | F-014, F-015 | S | — |
| Add `JOBS_SECRET` and `DEMO_DATABASE_URL` to the secrets pages; add the E2E and seed password vars to README and ONBOARDING | DOCS | F-017, F-019 | S | — |
| Replace the README status line with an honest one | DOCS | F-020 | S | — |
| Remove the "protected by 4 provisional patents" sentence | DOCS | F-002 | S | D4 |
| Correct `FEATURE_FLAGS.md` (2FA on), `PLATFORM_VISION.md` (not built), Redux → Zustand | DOCS | F-024, F-026, F-027 | S | — |

## This sprint (two weeks)

| Item | Scope | IDs | Effort | Depends on |
|---|---|---|---|---|
| Before day-10 removal, ask Stripe for the subscription status; soft-delete (hide + 30-day restore) instead of hard delete | APP | F-007 | M | — |
| Prevent double Stripe subscriptions (pending checkout per business, idempotency key; cancel duplicates in webhook) | APP | F-010 | M | — |
| Location: round or snap coordinates before filtering; minimum radius | APP | F-004 | M | D2 |
| Moderation queue that can act: show target, takedown/hide, ban, dedupe reports, per-user report limit | APP | F-006, F-057 | M | — |
| Bans hide content; stories respect visibility; story replies private | APP | F-043, F-044, F-045 | M | D3 |
| Saved-messages membership check; socket revocation fallback to Postgres | APP | F-040, F-041 | S | — |
| Audit log for admin and payment actions (one helper, called in the same transaction) | APP | F-042, F-068 | M | — |
| Withdraw unbuilt Pro features from plan copy and ToS, or hide their UI | APP/DOCS | F-012, F-022, F-077 | S | D1 |
| Enforce plan count limits (products, showrooms) | APP | F-065 | M | D1 |
| Job lock that works through the pooler (row claim with TTL, like backups) | APP | F-069 | S | — |
| Complete `render.yaml` env list | APP | F-075 | S | — |
| One secrets page; archive `DEPLOYMENT_VARIABLES.md` and the copy-paste duplicate | DOCS | F-016, F-021 | M | — |
| Write PRDs for direct orders and plan billing; `FIRST_SALE_WALKTHROUGH.md` | DOCS | F-032, F-018 | M | — |
| One trust & safety policy with appeals | DOCS | F-023 | M | — |
| Correct investor and seller documents (revenue, free tier, unbuilt features, entity name, cap table) | DOCS | F-028, F-029, F-033, F-034, F-035, F-036, F-037 | M | D4 |

## This quarter

| Item | Scope | IDs | Effort | Depends on |
|---|---|---|---|---|
| Restructure `docs/` per `07-TARGET-DOCS-STRUCTURE.md`; archive about 130 files; add owner/type front-matter; extend the freshness check | DOCS | F-112 + inventory | L | Sprint docs fixes |
| OpenAPI request/response schemas for auth, direct orders, subscriptions, showrooms; CI fails on a public route without schema | DOCS/APP | F-039 | L | — |
| One error envelope through `lib/apiError.ts` + lint rule | APP | F-061, F-122 | M | — |
| Refresh-token reuse detection; lockout keyed by email + IP | APP | F-046, F-047 | M | — |
| Export/delete cover all personal tables; strip EXIF; proxy chat images or restrict to own storage | APP | F-048, F-049, F-050 | M | — |
| Direct-order robustness: atomic expiry, guest delivery notice, returns after shipping, buyer-only contact edits | APP | F-066, F-070, F-071, F-120 | M | — |
| Proxy response size cap and pinned DNS | APP | F-067 | M | — |
| Tests for every leak and billing race above | APP | F-062 | M | Fixes above |
| Root `CHANGELOG.md` and tagged releases | DOCS | Lead finding | S | — |

## Next (growth)

| Item | Scope | IDs | Effort |
|---|---|---|---|
| Keyset pagination for feed, comments and chat list; distance-first "nearby" query | APP | F-113, F-114, F-115, F-059 | L |
| Retention job for health, webhook, telemetry and error tables | APP | F-118 | S |
| Split large route and view files into services and components | APP | F-119, F-124 | L |
| Coupons, variants and points: finish or remove | APP | F-116, F-117, F-123 | M each |
| Build business webhooks and API keys properly (if D1 says build) | APP | F-012, F-179 | L |
| AsyncAPI for socket events and webhooks | DOCS | F-039 | M |
| DORA metrics from Git tags and deploys; SBOM per release | APP | Benchmark §5, §3 | M |
| Move off free tiers before taking payments at volume | APP | Threat T5 | M |

## Later (scale)

| Item | Scope | IDs | Effort |
|---|---|---|---|
| OpenTelemetry tracing across Next.js, Express and Postgres | APP | Benchmark §5 | L |
| Transparency report from logged moderation data | DOCS | Benchmark §4 | M |
| Infrastructure plan from `folder/` (reference only today) once metrics justify it | APP | — | L |
| ASVS 5.0 L2 self-assessment (L3 for billing) | APP | Benchmark §3 | L |

## Documentation workflow

1. **Docs change with code.** A PR that changes behaviour updates the doc named in that doc's `source_of_truth` front-matter, in the same PR (already a rule in `AGENTS.md`; make it a PR-template checkbox).
2. **Facts have one home.** Prices, flags, env vars and endpoints are referenced from code or generated files, never re-typed.
3. **Decisions go to ADRs; investigations go to `note/`.** Big changes start as an RFC (`docs/templates/RFC.md`).
4. **Monthly 30-minute review.** The freshness check lists pages past their review date; the owner either confirms, fixes, or archives them.
5. **Claims to outsiders are checked.** Anything in `docs/business/` or `docs/legal/` that states a fact about the product links to the code or PRD that proves it, or is labelled "plan".
6. **CI gates:** link check (exists), freshness and owner check (extend to root and `project-brain/`), OpenAPI schema coverage (new), and a grep for banned claims (for example "production-ready", unregistered entity names).

## Definition of Done (for any change)

A change is done when all of these are true:

- [ ] Behaviour works and is covered by a focused test (unit, integration, or DB test as the area requires).
- [ ] Authorization, privacy (visibility, blocks) and rate limits are applied server-side and tested for the new route or query.
- [ ] Errors use the shared envelope; privileged actions write an audit record.
- [ ] Migrations are ordered, idempotent and run through `db/migrate-all.js`; rollback or compatibility is stated.
- [ ] New env vars are in `backend/.env.example`, the secrets reference and `render.yaml`.
- [ ] OpenAPI schema and the human doc (owner, type, review date) are updated in the same PR; links pass.
- [ ] Plan copy, Terms and seller/investor docs make no claim the code does not support.
- [ ] Lint, typecheck, tests and build pass in CI; deploy check confirms the new commit is live.
- [ ] A changelog line is added; a durable decision has an ADR.
