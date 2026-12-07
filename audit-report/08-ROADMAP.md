# 08 — Roadmap

Second, independent pass, 2026-12-06, commit `cdcab33`. Every item names its register IDs (`06-FINDINGS-REGISTER.md`), its effort (S under an hour, M up to a day, L more than a day) and what it depends on.

Stages:
- **Now**: before inviting real users or building more on top.
- **Next**: growth, from thousands to hundreds of thousands of users.
- **Later**: scale, with millions of users and several regions.

## Owner decisions needed first

These are product, legal or policy choices, not engineering ones. The audit flags them and does not decide them (per `AGENTS.md`).

| # | Decision | Why it blocks | IDs |
|---|---|---|---|
| D1 | Withdraw or build the Pro features (custom domain, white-label, priority support, API keys, webhooks) | Plan copy and Terms of Service sell them today | F-004, F-023, F-033, F-059 |
| D2 | How precise may a person's location be? The decision log says about 0.5 km | Sets the fix for location pinpointing | F-022 |
| D3 | Should stories follow "who sees my posts"? | Sets the fix for story visibility and story replies | F-018, F-087 |
| D4 | Withdraw the unfiled-patent claims and impossible revenue figures from investor material, or file and re-price | Misstatement risk with investors | F-005, F-006, F-007, F-008, F-042, F-048 |
| D5 | Retire the wallet withdrawal route, or define a payout process with a ledger | It is the one live money path in a no-funds model | F-030 |
| D6 | "My followers": add follow approval (private accounts), or rename and explain the setting | The setting protects nothing while following is instant | F-017 |
| D7 | How long to keep paid receipts and order records after a business or user is deleted | Today they cascade-delete; tax and dispute needs decide the period | F-009, F-027 |
| D8 | May admins read private chats, and if so under what logged, MFA-protected process? | Today an inline role check lets any admin session read them | F-011, F-010 |
| D9 | May the platform take plan payments before business registration completes? (NEEDS VERIFICATION with counsel) | Legal identity says "registration pending" while checkout is live | F-032 |
| D10 | One trust & safety policy: suspension lengths, appeal path and response times | Four policy docs disagree; no appeal route exists in code | F-060, F-020 |

## Quick wins (each under an hour; do this week)

| Item | Scope | IDs | Effort | Depends on |
|---|---|---|---|---|
| Apply `guestPostSql` / `feedFilterSql` to `GET /api/hashtags/:name` and to every post query in search; add a database test with a private post | APP | F-001, F-002 | S | — |
| Never select email in suggestions; use a neutral label and exclude non-searchable, blocked and banned users | APP | F-003 | S | — |
| Remove unbuilt items from the Pro feature list and ToS 4.1, or mark them "coming soon" at no charge | APP/DOCS | F-004, F-033, F-059 | S | D1 |
| Membership check on save-a-message; visibility check on bookmarks; stories through the shared filter | APP | F-015, F-016, F-018 | S | D3 |
| Pass `target_id` in auto-flag reports | APP | F-019 | S | — |
| Explicit allowlist of writable business fields (blocks ratings and other server-owned columns) | APP | F-028 | S | — |
| Stripe webhook: require subscription mode and a paid status, validate `tier`; key dedupe by endpoint + event id | APP | F-232, F-233 | S | — |
| Cancel the Stripe subscription when a business is deleted | APP | F-026 | S | — |
| Set `API_PROXY_SECRET`, storage, `API_URL` and the other required vars in `render.yaml` | APP | F-013, F-031, F-105 | S | — |
| Fix the backend `npm test` smoke test (`../db/pool`) | APP | F-034 | S | — |
| Fix the moderation status update (`resolution_note` column) | APP | F-078 | S | — |
| Cap `max_tokens` on `/api/ai/generate` | APP | F-099 | S | — |
| Remove the patent claims; mark the AI strategy as archived | DOCS | F-005, F-006 | S | D4 |
| Replace the README status line with an honest one | DOCS | F-057 | S | — |
| Docker frontend port; migration template; seed commands; `JOBS_SECRET` and `DEMO_DATABASE_URL` on the secrets page; `DATABASE_URL` export for `test:db` | DOCS | F-051, F-052, F-053, F-055, F-056, F-133 | S | — |
| Correct `FEATURE_FLAGS.md` (2FA on), Redux to Zustand, "built" claims in strategy, and the `X-User-Role` guideline | DOCS | F-038, F-039, F-040, F-043, F-050 | S | — |
| Fix the two broken links in `.github/copilot-instructions.md` | DOCS | `03-DOCS-AUDIT.md` link check | S | — |

## This sprint (two weeks)

| Item | Scope | IDs | Effort | Depends on |
|---|---|---|---|---|
| Send every admin action through `requireAdmin` (so admin MFA applies); remove the 63 inline role checks | APP | F-011 | M | D8 |
| Soft-delete users (anonymise, keep orders) instead of hard delete; keep receipts when a business is deleted | APP | F-009, F-027 | M | D7 |
| Audit log for admin, security and payment actions (one helper, called in the same transaction) | APP | F-010 | M | — |
| Atomic refresh-token rotation that fails closed; reuse detection | APP | F-012 | M | — |
| Trending, suggested users, profiles and mutual friends through the shared visibility and block filters | APP | F-014, F-081, F-082, F-092 | M | — |
| Location: round or snap coordinates before filtering; minimum radius | APP | F-022 | M | D2 |
| "My followers": follow approval or renamed setting | APP | F-017 | L | D6 |
| Moderation queue that can act: show the target, take down, ban, de-duplicate reports, per-user report limit; bans hide content; classifier runs on edits | APP | F-020, F-021, F-079, F-080 | L | D10 |
| Stripe: one pending checkout per business with an idempotency key; ask Stripe before day-10 removal; handle refunds and disputes | APP | F-024, F-025, F-101 | M | — |
| Enforce plan count limits (products, showrooms, storage); pick the business deterministically | APP | F-029, F-100 | M | D1 |
| Wallet withdrawal: retire it, or add a payout ledger | APP | F-030 | M | D5 |
| Business API keys and webhooks: hide them, or wire them up | APP | F-023 | L | D1 |
| Rewrite the investor FAQ, projections, manifesto, GTM and monetization pages from live prices; correct cap table and entity name | DOCS | F-007, F-008, F-041, F-042, F-045, F-046, F-047, F-048 | L | D4 |
| Bring the ToS, seller handbook and financial controls in line with the code | DOCS | F-035, F-036, F-037, F-044 | M | D7 |
| One secrets page; archive `DEPLOYMENT_VARIABLES.md`; settle the `DATABASE_URL` rule | DOCS | F-054, F-058, F-196 | M | — |
| One trust & safety policy with appeals | DOCS | F-060 | M | D10 |
| PRDs for direct orders and plan billing | DOCS | F-063 | M | — |

## This quarter

| Item | Scope | IDs | Effort | Depends on |
|---|---|---|---|---|
| Restructure `docs/` per `07-TARGET-DOCS-STRUCTURE.md`: one entry point, one decision log, owner and type front-matter, extend the freshness check, archive about 100 files | DOCS | F-122, F-123, F-161, F-065 + inventory | L | Sprint docs fixes |
| OpenAPI request and response schemas for auth, direct orders, subscriptions and showrooms; CI fails on a public route without a schema; narrative API guide for billing | DOCS/APP | F-061, F-168 | L | — |
| Auth hardening: lockout keyed by email + IP, no enumeration, MFA attempt limits and atomic challenge use, fresh auth for export and delete, socket revocation fallback | APP | F-066–F-071, F-073, F-074 | M | — |
| Messaging and media: restrict message images to own storage, push endpoint checks, strip EXIF, close the image optimizer to known hosts | APP | F-083, F-086, F-136, F-137 | M | — |
| Direct-order robustness: atomic expiry, reported-payment orders do not expire, guest delivery notices, compare-and-set status, returns after shipping | APP | F-094, F-095, F-096, F-097, F-209 | M | — |
| Operations: job lock that works through the pooler, backups that work on Render, a post-deploy check that fails the deploy | APP | F-093, F-103, F-104 | M | — |
| Proxy: response size cap, pinned DNS, only published showrooms | APP | F-098, F-141 | M | — |
| Tests for every leak and billing race above | APP | F-001–F-030 | M | Fixes above |
| Correct the security architecture doc; a root `CHANGELOG.md`, CODEOWNERS and tagged releases | DOCS | F-062, F-218 | M | — |

## Next (growth)

| Item | Scope | IDs | Effort |
|---|---|---|---|
| Keyset pagination for the feed and comments; distance-first "nearby" query | APP | F-138, F-139, F-140 | L |
| Retention job for health, webhook, telemetry and error tables | APP | F-142 | S |
| Admin role and ban changes take effect at once (cache invalidation, revocation in Postgres) | APP | F-197, F-201 | M |
| Split large route and view files into services and components; one error envelope | APP/DOCS | `04-APP-AUDIT.md` area 1, F-151 | L |
| AsyncAPI for socket events and webhooks | DOCS | F-061 | M |
| DORA metrics from Git tags and deploys; SBOM per release | APP | Benchmark §5, §3 | M |
| Move off free tiers before taking payments at volume | APP | Threat T5 | M |

## Later (scale)

| Item | Scope | IDs | Effort |
|---|---|---|---|
| OpenTelemetry tracing across Next.js, Express and Postgres | APP | Benchmark §5 | L |
| Transparency report from logged moderation data | DOCS | Benchmark §4, F-010 | M |
| Infrastructure plan from `folder/` (reference only today), once metrics justify it | APP | F-065 | L |
| ASVS 5.0 Level 2 self-assessment (Level 3 for billing) | APP | Benchmark §3 | L |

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
