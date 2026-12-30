# 04 – Recommendation and roadmap

[← Guide home](README.md)

## Acronyms on this page

Every acronym used on this page, A to Z. The full list for the whole guide is in [09 – Glossary](09-glossary.md).

| Acronym | Stands for | What it means here |
|---|---|---|
| **AI** | Artificial Intelligence | The app's AI assistant, paid per use |
| **API** | Application Programming Interface | The backend that the website and apps call: `api.nodbusiness.com` |
| **AWS** | Amazon Web Services | Amazon's cloud; used in the Level 3 (High) design |
| **COP32** | 32nd Conference of the Parties | The UN climate summit in Addis Ababa, reported for 8–19 Nov 2027 |
| **CPU** | Central Processing Unit | The processor; server sizes are given as CPUs and GB of memory |
| **DAU** | Daily Active Users | How many different people use the app on a given day |
| **DB** | Database | Where the app's data is stored (Postgres) |
| **DR** | Disaster Recovery | How the service comes back after a major failure (e.g. a whole region down) |
| **EU** | European Union | Also the region where the servers run (Frankfurt) |
| **ID** | Identifier / Identity document | A unique code, or a national ID / Fayda card in verification |
| **ISO** | International Organization for Standardization | ISO 27001 is the information-security certificate enterprises ask for |
| **PITR** | Point-In-Time Recovery | Restoring the database to any minute in the past days, not just last night's backup |
| **QR** | Quick Response (code) | The square barcode you scan with a phone to pay |
| **SMS** | Short Message Service | Text messages, used for OTP codes |
| **SOC** | System and Organization Controls (SOC 2) | An audit report on security controls; Type II covers a period of time |
| **UN** | United Nations | The organisation that hosts the COP climate summits |
| **USD** | United States Dollar | Currency used for all prices in this guide |
| **VPS** | Virtual Private Server | A rented virtual machine you manage yourself (e.g. Hetzner) |

## My recommendation in five sentences

1. **Launch `nodbusiness.com` on Level 1 (Low, ≈ $110–200/month)** in **EU Frankfurt**, with Cloudflare in front. It is the cheapest setup that meets every non-negotiable in [01](01-principles-and-non-negotiables.md).
2. **Make `nodbusiness.vercel.app` the staging environment** of the same codebase, with its own database and test keys. Never copy the code into a second repository.
3. **Use Level 0 (Zero) only for a short invite-only beta**, if at all. Cold starts, pauses and missing backups break user trust, which a marketplace can't afford.
4. **Move up a level by measured signals, not by guesses or excitement.** Upgrade at about 50–70% of a level's capacity.
5. **The existing [`../real/`](../real/) blueprint is the destination (Level 3)**, not the starting point. Don't buy enterprise contracts before traffic and revenue need them.

### Why this and not something else

| Option | Why not (for launch) |
|---|---|
| Stay on free tiers for real users | Vercel Hobby forbids commercial use. Render Free sleeps. Supabase Free has no backups and pauses. Fails non-negotiables 4, 8 and "it is up". |
| A single cheap VPS (Hetzner, Oracle Always Free) running everything | Cheap, but you become the database administrator, backup operator and security patcher. One mistake loses data. Hetzner raised prices twice in 2026, and its cost-optimised plans were temporarily unavailable. Oracle Always Free can reclaim idle instances. Good for experiments, weak for a trusted marketplace with one engineer. |
| Jump straight to AWS (Amazon Web Services) / the full blueprint | $40k+/month before the first user, and it needs an infrastructure team. Money is better spent on product and growth until the signals below fire. |
| Self-host Next.js to avoid Vercel | Possible later (OpenNext). At launch, Vercel Pro at $20/month is cheaper than your time spent running it. |

### Region: why Frankfurt (for now)
- The current backend is already in Frankfurt. Keeping it there means the code and settings are proven.
- **Put the production database in the same region** (Supabase `eu-central-1`). Today's prototype database is in Ireland (`eu-west-1`) while the API is in Frankfurt, which adds roughly 20–25 ms to *every* query. The fresh production database is the moment to fix that.
- Ethiopian traffic leaves the country through Djibouti cables that also run north to Europe. Until real measurements exist, Frankfurt is a sound default. Measure with real-user monitoring after launch, then decide (an open decision in [06](06-owner-checklist.md)).

## The roadmap

```
 Phase A  Prepare (2–4 weeks)        decisions, accounts, legal, code basics
 Phase B  Build production (1–2 wk)  Level 1 stack, staging/production split, pipeline
 Phase C  Closed beta (2–4 weeks)    invited users on nodbusiness.com, real payments small
 Phase D  Public launch (Ethiopia)   Level 1, PITR on when money flows daily
 Phase E  Grow (Level 2)             triggers fire → scale-out code + Middle stack
 Phase F  Expand (Africa, global)    per-country payments, law, Cloudflare Business
 Phase G  Scale (Level 3)            the real/ blueprint, lean variant first
```

| Phase | What happens | Exit gate |
|---|---|---|
| **A. Prepare** | Owner decisions ([06](06-owner-checklist.md)), business registration and trade licence, Chapa live-account approval, international virtual card, lawyer review of the legal pages, code basics from [01](01-principles-and-non-negotiables.md) | All "before launch" items in 06 ticked |
| **B. Build** | Lessons 3–10 of the [course](05-dev-to-production-course.md) | Production stack green: health checks, a restore test, staging → production release rehearsed |
| **C. Closed beta** | 50–500 invited users and merchants on `nodbusiness.com`. Real but small payments. Watch errors, speed and support requests daily | 2 weeks with no P1 incident, error rate < 1%, p95 API < 500 ms |
| **D. Public launch** | Open sign-up in Ethiopia. Marketing. PITR (Point-In-Time Recovery) on. | Go/no-go checklist in lesson 12 |
| **E. Grow** | Middle stack ([02, Level 2](02-budget-levels.md)) after the scale-out code changes | Triggers below |
| **F. Expand** | Payment providers and lawyers per new country ([03](03-markets-and-scale.md)) | Country checklist done |
| **G. Scale** | Level 3a, then 3b, following [`../real/`](../real/) | Triggers below |

> **✅ My recommended timeline:**
>
> | Weeks | Phase |
> |---|---|
> | 1–4 | **A. Prepare.** The lawyer, Chapa verification and SMS sender ID start in week 1. |
> | 3–6 | **B. Build**, overlapping with A. |
> | 6–9 | **C. Closed beta.** |
> | 10–12 | **D. Public launch.** |
>
> If legal or Chapa approval is late, **move the launch date**. Don't launch without them.

## COP32 milestone (November 2027)

**Status: Accepted (owner confirmed 2026-12-26).** Ethiopia hosts COP32 (the UN climate conference) in Addis Ababa, reported for **8–19 November 2027**, with **more than 100,000 visitors** expected. That is a fixed date with a lot of demand, so it becomes the deadline the roadmap works back from.

| By | What must be true | Why |
|---|---|---|
| **End of May 2027** | `nodbusiness.com` live on Level 1, public in Ethiopia (Phases A–D done) | Months of real use and fixes before the event |
| **31 Jul 2027** | English listings and profiles complete, foreign-card checkout tested (Stripe if D7 allows it; Chapa cards otherwise) | Visitors pay with foreign cards and read English |
| **30 Sep 2027** | Level 2 scale-out code (fixes #1, #2, #3, #5, #6 in [01](01-principles-and-non-negotiables.md)) done; staging load test at 5× normal peak passes; seller verification, scam reporting and a moderation rota ready | Traffic spikes, fake listings and fraud aimed at foreigners |
| **October 2027** | Move to Level 2 if the load test or real traffic says so; rehearse the rollback and the incident process | Calm, tested systems |
| **1–20 Nov 2027** | **Change freeze**: fixes only, no new features; someone on call every day | Launching new things during a big event is the most common way to fail in public |

What it brings: hotels, transport, food, guides, translators, event services and local products for visitors; foreign payers; and visibility for the platform and investors.

What to watch: the telebirr virtual Mastercard's **Pay Local** (foreign Mastercards paying Ethiopian merchants by QR, Quick Response, code) is for in-person shops; for online payments use the payment provider. Ask Chapa whether it will support Pay Local before building anything for it.

How to reverse: if the owner changes it, keep the 12-week timeline above and drop the dated targets in this section.

> **✅ My recommendation:** treat COP32 as the **hard deadline, not the launch day**. Launch about six months earlier so the event finds a stable, tested platform.

## Upgrade triggers (measure, then move)

| Signal (sustained for about a week at peak) | Action |
|---|---|
| API CPU > 60–70%, or p95 API latency > 500 ms | Bigger Render instance (Level 1), or more instances (needs Level 2 code) |
| Database CPU > 60%, slow queries, connections near the pooler limit | Bigger Supabase compute → read replica → Level 2 |
| > 5,000 daily active users or > 1,000 concurrent sockets | Start Level 2 code work |
| Daily real-money transactions | Turn on PITR now (Level 1 add-on) |
| A second country, or a partner asking for an uptime commitment | Level 2 + Cloudflare Business + status page |
| > 100,000 DAU, > 20,000 concurrent sockets, the largest DB size reached, or SOC (System and Organization Controls) 2/ISO asked for | Level 3a |
| A national-scale launch, regulators requiring multi-region DR (Disaster Recovery), > 1M DAU | Level 3b (full blueprint) |

> **✅ My recommendation:** review these triggers on the **first Monday of every month** (15 minutes, using Render, Supabase, Sentry and analytics numbers). Act when one has held for a week. Never upgrade because of a single spike.

## Monthly cost path (infrastructure only, indicative)

| Stage | Users (registered) | ≈ USD/month |
|---|---|--:|
| Closed beta (Level 0 or Level 1) | < 1,000 | 0–150 |
| Launch, Ethiopia (Level 1) | 1k–30k | 110–200, +100 for PITR |
| Growth (Level 2) | 30k–500k | 800–2,500 |
| Scale (Level 3a) | 500k–millions | 5,000–25,000 |
| Full blueprint (Level 3b) | millions, multi-region | 40,000–270,000 |

Add pay-per-use: payment fees, SMS/WhatsApp, email above free tiers, AI usage. Add one-offs: lawyer, penetration test (from Level 2), certifications (Level 3).

> **✅ My recommendation:** keep **3 months of infrastructure cost** in reserve, and set a **spend cap or alert** on every provider at 1.5× the expected bill. Pay annually only for things you're sure to keep (for example, Cloudflare Pro), never for things you may outgrow.

## Decisions recorded with this guide

| Proposal | Status | How to reverse |
|---|---|---|
| D1: launch production on Level 1 (the Frankfurt region, D3, is still Proposed) | **Accepted (owner, 2026-12-30)** | Choose another level in this guide; nothing is built yet |
| One codebase; `nodbusiness.vercel.app` becomes staging | **Proposed (owner to confirm)** | Keep it as a demo instead. It still needs its own data and keys. |
| D2: production database starts empty, no prototype data copied (its region, `eu-central-1`, follows D3) | **Accepted (owner, 2026-12-30)** | Copy selected merchant data with consent, using the migration steps in [`../real/19`](../real/19-migration-from-prototype/README.md) |
| D6: production releases by tag + owner approval | **Accepted (owner, 2026-12-30)** | Keep "every push to main deploys" (not recommended for real users) |
| D10: pay providers with the telebirr virtual Mastercard, tested on one small bill, with a backup card from a second bank | **Accepted (owner, 2026-12-26)** | Use only a bank's international virtual card |
| D11: COP32 (8–19 Nov 2027) is the hard deadline; live by end of May 2027, ready by 30 Sep 2027, change freeze 1–20 Nov 2027 | **Accepted (owner, 2026-12-26)** | Go back to the 12-week timeline without dated targets |
