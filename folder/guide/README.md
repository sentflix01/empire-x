# nodbusiness.com production guide: start here

## Acronyms on this page

Every acronym used on this page, A to Z. The full list for the whole guide is in [09 – Glossary](09-glossary.md).

| Acronym | Stands for | What it means here |
|---|---|---|
| **ADR** | Architecture Decision Record | A numbered decision written in the repo, e.g. ADR-016 on paying foreign providers |
| **AWS** | Amazon Web Services | Amazon's cloud; used in the Level 3 (High) design |
| **EU** | European Union | Also the region where the servers run (Frankfurt) |
| **FXD** | Foreign Exchange Directive (NBE) | The NBE directive series; FXD/04/2026 allows international virtual cards |
| **ID** | Identifier / Identity document | A unique code, or a national ID / Fayda card in verification |
| **NBE** | National Bank of Ethiopia | Ethiopia's central bank and payments regulator |
| **PITR** | Point-In-Time Recovery | Restoring the database to any minute in the past days, not just last night's backup |
| **SLO** | Service Level Objective | Your own target, e.g. "99.5% of requests succeed" |
| **SMS** | Short Message Service | Text messages, used for OTP codes |
| **SRE** | Site Reliability Engineering | Google's discipline for running reliable production services |
| **USD** | United States Dollar | Currency used for all prices in this guide |
| **WAF** | Web Application Firewall | A filter in front of the site that blocks attacks and bad bots |

> **Written:** 2026-12-15 · **Status:** Proposed (owner to read and confirm) · **Type:** documentation only, nothing has been built or bought.
> All prices are indicative USD list prices checked in December 2026. Verify each one on the provider's pricing page before you pay.

## What this guide answers

You own `nodbusiness.com` (bought through Cloudflare). Today the app runs at `nodbusiness.vercel.app` on free tiers. You want:

1. `nodbusiness.vercel.app` to become the **development and experiment environment** (staging).
2. `nodbusiness.com` to become the **real production app**: real users, real money, real data, professional standard.
3. A setup that grows from **1,000 users to millions**, across four **budget levels** (Zero, Low, Middle, High), for **Ethiopia, Africa and global**.
4. A clear **recommendation**, and a **step-by-step course** for going from the development app to the production app.

User satisfaction, safety, privacy and performance come first. Free or cheap options win only when they are good enough for those.

## How to read it

| # | Document | Read it when |
|---|---|---|
| 1 | [01 – Principles and non-negotiables](01-principles-and-non-negotiables.md) | First. What "production" means and what must be true at every budget. |
| 2 | [02 – The four budget levels](02-budget-levels.md) | To see each level's full stack, cost, pros and cons, and what users experience. |
| 3 | [03 – Markets and scale](03-markets-and-scale.md) | To find your exact situation: Ethiopia / Africa / global × 1k / 10k / 100k / 1M+ users. |
| 4 | [04 – Recommendation and roadmap](04-recommendation-roadmap.md) | To see the path I recommend and the signals that say "move up a level". |
| 5 | [05 – Course: from nodbusiness.vercel.app to nodbusiness.com](05-dev-to-production-course.md) | When you are ready to set up production, lesson by lesson. |
| 6 | [06 – Owner checklist and open decisions](06-owner-checklist.md) | To see what only you can do (accounts, payments, legal) and what you must decide. |
| 7 | [07 – Sources](07-sources.md) | To check a price or a claim. |
| 8 | [08 – Learning resources](08-learning-resources.md) | To learn the five topics: migration, process, management, system and monitoring, with resources mapped to each lesson. |
| 9 | [09 – Glossary](09-glossary.md) | To look up any acronym (PITR, WAF, SLO…). Each page also has its own acronym table at the top. |

## The answer in one page

**Do not copy-paste the code.** Keep **one codebase** (this repository) and deploy it twice, as two separate environments that share nothing but the code:

```
              one Git repository (empire-x)
                         │
     push to main ───────┼──────── release tag v1.2.3 + your approval
                         ▼                              ▼
   STAGING  nodbusiness.vercel.app          PRODUCTION  nodbusiness.com
   test database, test payment keys         own database, live payment keys
   "demo" banner, not indexed               real users, backups, monitoring
```

**The four budget levels at a glance**

| Level | Monthly cost | Good for | Main risk |
|---|--:|---|---|
| **0. Zero** | $0 (+ ~$10/yr domain) | Closed beta, about 1,000 invited users, no or very small real payments | No uptime guarantee, no proper backups, Vercel Hobby forbids commercial use. Not a real production setup. |
| **1. Low** | about **$110–200** | Public launch in Ethiopia, about 1,000–30,000 registered users | One server and one database. A failure means minutes of downtime. Daily backups (and Point-In-Time Recovery, PITR, once payments run daily) keep data loss small. |
| **2. Middle** | about **$800–2,500** | Ethiopia plus Africa, about 30,000–500,000 users | Needs the scale-out code changes and some on-call discipline. |
| **3. High** | about **$5k–25k** (lean) to **$40k–270k** (full blueprint) | Millions of users, Africa plus global | Cost and team size. Needs 2–3 dedicated infrastructure engineers. |

**My recommendation:** launch `nodbusiness.com` on **Level 1 (Low)**, in the **EU Frankfurt** region (the same region as today's backend), with Cloudflare in front. Use Level 0 only for a short invite-only beta. Move to Level 2 when the triggers in [04](04-recommendation-roadmap.md) fire, and to Level 3 only when traffic and revenue justify it. The existing detailed blueprint in [`../real/`](../real/) is the Level 3 (High) design.

**Why Low instead of Zero for real users:** for roughly $4–6 a day you get a server that never sleeps, daily database backups, a business-use licence for the frontend host, and an uptime level users can trust. Your earlier blocker (paying foreign providers from Ethiopia, ADR-016) has eased: since NBE (National Bank of Ethiopia) Directive FXD/04/2026 (12 February 2026), Ethiopian banks issue international virtual cards (for example Dashen, Abay, Awash and Nib). See [06](06-owner-checklist.md).

## My recommendation for each part

| Part | My recommendation |
|---|---|
| 01 Principles | Treat the 12 non-negotiables as **launch gates**: if one is not met, the launch waits. Do the seven Level 1 "Required" code fixes in one 1–2 week sprint before any real user. |
| 02 Budget levels | **Level 1 (Low)** for the launch. Level 0 only for at most 4 weeks, invite-only, without live payments. Start the Level 2 code work when daily users pass about 3,000. |
| 03 Markets and scale | **Ethiopia only for the first 6–12 months.** Serve the Ethiopian diaspora (global) through Stripe before entering a second African country. Choose that country from data. |
| 04 Roadmap | Phases A–D in **about 8–12 weeks**. Open public sign-up only after the go/no-go checklist passes. Review the upgrade triggers on the first Monday of every month. |
| 05 Course | Do the lessons in order. **Never skip** the restore test (lesson 5) and the rollback rehearsal (lesson 9). |
| 06 Owner checklist | **This week:** decide D5 (D1, D2, D6, D10 and D11 are confirmed), and start the long-lead items (bank card, Chapa verification, SMS sender ID, lawyer). |
| 07 Sources | Re-check every price on the day you pay, and save a dated copy of the pricing page. |
| 08 Learning resources | Use only the topic-focused resources: the course and the official production checklists first, then the Google SRE (Site Reliability Engineering) chapters. Buy *Release It!* first if you buy one paid item. Follow the 4-week plan, one topic per week. |
| 09 Glossary | Keep it open in a second tab while you read. When a provider's docs use an acronym that isn't listed, look it up once and add it here. |

## How this guide relates to the rest of `folder/`

| Part | What it is | Status |
|---|---|---|
| [`guide/`](./) (this) | The staged plan: four budget levels, three markets, the migration course | **Current. Start here.** |
| [`real/`](../real/) | The full quality-first blueprint for a million-user launch on AWS (Amazon Web Services) + Cloudflare Enterprise + Vercel Enterprise | Kept. It is the detailed design of **Level 3 (High)**. |
| [`recommendation/`](../recommendation/) | Suggestions, cautions and forbidden practices per layer | Kept. Many apply at every level. This guide links to them. |
| [`research-notes/`](../research-notes/) | Evidence behind `real/` | Kept as evidence. |

Nothing in `folder/` was deleted. Everything there is still accurate as the High-level design, and the evidence and cautions apply at every level.
