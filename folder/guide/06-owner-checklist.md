# 06 – Owner checklist and open decisions

[← Guide home](README.md)

## Acronyms on this page

Every acronym used on this page, A to Z. The full list for the whole guide is in [09 – Glossary](09-glossary.md).

| Acronym | Stands for | What it means here |
|---|---|---|
| **API** | Application Programming Interface | The backend that the website and apps call: `api.nodbusiness.com` |
| **COP32** | 32nd Conference of the Parties | The UN climate summit in Addis Ababa, reported for 8–19 Nov 2027 |
| **DNS** | Domain Name System | The internet's address book: turns nodbusiness.com into server addresses |
| **FX** | Foreign Exchange | Converting birr to dollars and back; regulated by the NBE |
| **FXD** | Foreign Exchange Directive (NBE) | The NBE directive series; FXD/04/2026 allows international virtual cards |
| **ID** | Identifier / Identity document | A unique code, or a national ID / Fayda card in verification |
| **NBE** | National Bank of Ethiopia | Ethiopia's central bank and payments regulator |
| **OAuth** | Open Authorization | The standard behind "Sign in with Google" |
| **R2** | Cloudflare R2 | Cloudflare's file storage for uploads and images (free up to 10 GB) |
| **SLO** | Service Level Objective | Your own target, e.g. "99.5% of requests succeed" |
| **SMS** | Short Message Service | Text messages, used for OTP codes |
| **TIN** | Taxpayer Identification Number | The business tax number needed for payments and invoices |
| **UN** | United Nations | The organisation that hosts the COP climate summits |
| **USD** | United States Dollar | Currency used for all prices in this guide |
| **VAPID** | Voluntary Application Server Identification | The key pair that lets the server send web push notifications |
| **VAT** | Value Added Tax | Sales tax on goods and services; 15% in Ethiopia |

Things only you can do or decide. I can prepare everything around them: record lists, environment-variable lists, drafts and audits.

## A. Decisions you need to make

| # | Decision | My recommendation | Why it matters | Who else |
|---|---|---|---|---|
| D1 | **Launch budget level** (**Accepted**, owner confirmed 2026-12-30) | Level 1 (Low), ≈ $110–200/month | Sets the whole stack ([02](02-budget-levels.md)) | — |
| D2 | **Existing prototype data**: start production empty, or move some of it (**Accepted**: start empty, owner confirmed 2026-12-30) | Start empty. Move merchants' data only with their consent. | Prototype data mixes tests and real people. Privacy. | — |
| D3 | **Primary region**: Frankfurt now, re-check with measurements | Frankfurt for API **and** database (fixes today's Ireland/Frankfurt split) | Speed for every request | — |
| D4 | **Ethiopian data residency** (Proclamation 1321/2024: is in-country storage required?) | Get a written opinion before the public launch. Contingency: an Addis Ababa data store. | May force where personal data lives | **Ethiopian lawyer** |
| D5 | **Public or private repository** (confidential folders are publicly visible today) | Decide soon. Options: (a) keep public, (b) make private (approval gates then need a paid GitHub plan, and Actions minutes become limited), (c) keep the code public and move confidential documents elsewhere. Nothing moves without your explicit instruction. | Investor, patent, people and finance documents are readable by anyone | — |
| D6 | **Release model**: production only by tag + your approval (**Accepted**, owner confirmed 2026-12-30) | Yes | Stops untested code reaching real users | — |
| D7 | **Stripe eligibility** for USD subscriptions (needs a supported-country business entity) | Ask a lawyer/accountant. Use Chapa for Ethiopia regardless. | Global payments | Lawyer / accountant |
| D8 | **Escrow, payouts and FX (Foreign Exchange) for merchants** | Keep the rule "the platform never holds customer funds" until licensed advice | NBE (National Bank of Ethiopia) licensing | Lawyer |
| D9 | **Zero-budget beta first or straight to Level 1** | Straight to Level 1 for `nodbusiness.com`. Do any beta on it with invited users. | Users' first impression | — |
| D10 | **How you pay foreign providers** (**Accepted**, owner confirmed 2026-12-26) | Test the new **telebirr virtual Mastercard** (Ethio telecom + Dashen Bank, launched 15 Dec 2026) on one small monthly bill first. Keep a **second card from another bank** as backup, turn on billing alerts with every provider, and pay yearly where offered | A declined card on a monthly bill can suspend hosting and take production down. Early reports mention travel-document rules, FX fees and a $500 limit | Your bank |
| D11 | **COP32 (Conference of the Parties, UN climate summit) in Addis Ababa, 8–19 Nov 2027, as the hard deadline** (**Accepted**, owner confirmed 2026-12-26) | Live on Level 1 by **end of May 2027**. Level 2 code done, load-tested and scam reporting ready by **30 Sep 2027**. **Change freeze** from 1 Nov to 20 Nov 2027 | 100,000+ visitors: demand, foreign payers and visibility, but also traffic spikes, scams and network congestion | — |

> **✅ My recommendation:** **D1, D2 and D6 are confirmed** (2026-12-30). Decide **D5 this week**: it is the last decision that blocks building. **D10 and D11 are confirmed** (2026-12-26): D11 sets every date in the roadmap. D3 is settled for now (Frankfurt). Book the lawyer now for **D4, D7 and D8**. D9 follows from D1.

## B. Actions only you can take

### Before building (Phase A)
- [ ] Create the business email aliases with Cloudflare Email Routing (`admin@`, `support@`, `security@`, `privacy@`, `billing@`).
- [ ] Get an international virtual card from an Ethiopian bank (after NBE Directive FXD/04/2026: for example Dashen, Abay, Awash, Nib). Check limits and fees.
- [ ] Try the telebirr virtual Mastercard (in the telebirr app): check whether it allows online subscriptions without travel documents, its limit and its fees, then pay one small bill with it (for example Render Starter, $7). Keep a card from a second bank as backup (D10).
- [ ] Set up a password manager. Turn on 2FA on every account. Store recovery codes offline.
- [ ] Business registration, trade licence, TIN (Taxpayer Identification Number). Ask an accountant about VAT.
- [ ] Start **Chapa live-account verification** (takes time).
- [ ] Start **SMS sender-ID registration** with a local aggregator (takes time).
- [ ] Engage a **lawyer** for the legal pages and decision D4.
- [ ] Decide D1–D9.
- [ ] Start the 4-week study plan (migration → process → monitoring → management) in [08 – Learning resources](08-learning-resources.md).

### During building (Phase B), from my exact click-lists
- [ ] Upgrade Vercel to Pro. Create the `nodbusiness-prod` project. Move staging into the team.
- [ ] Create the Render production service (Standard, Frankfurt).
- [ ] Upgrade Supabase to Pro. Create the production project in `eu-central-1`.
- [ ] Create the production Upstash database (Frankfurt, budget cap).
- [ ] Add the Cloudflare DNS records and zone settings from [lesson 4](05-dev-to-production-course.md).
- [ ] Generate and enter the production secrets (never through chat).
- [ ] Create the production OAuth client, Resend domain, live Chapa/Stripe webhooks, VAPID (Voluntary Application Server Identification) keys.
- [ ] Create the GitHub `production` and `staging` environments, add yourself as required reviewer, add the secrets.
- [ ] Turn on billing alerts and spend limits on every provider.

### Before public launch
- [ ] Lawyer sign-off on the terms, privacy policy, cookie notice, merchant agreement and refund policy.
- [ ] Go/no-go checklist ([lesson 12](05-dev-to-production-course.md)).

> **✅ My recommendation:** do the Phase A items in this order:
> 1. Business email aliases
> 2. Password manager + 2FA
> 3. International bank card
> 4. In parallel: **Chapa verification, SMS sender ID and lawyer** (the slowest items)
> 5. Business registration, if it isn't done yet

## C. What I can do when you say "build it"

1. The code basics from [01](01-principles-and-non-negotiables.md), as focused, tested pull requests.
2. Split the deploy workflow into staging and production, with approval and rollback.
3. The production `render.yaml` service definition and environment-variable templates (names only).
4. The exact Cloudflare record list and settings for your provider values.
5. A staging banner and `noindex`.
6. Backup-to-R2 and restore-drill workflows for production.
7. Security, privacy and accessibility audits before launch.
8. Update `docs/` (deployment, environment variables, current state, SLO (Service Level Objective)) and record the accepted decisions in `project-brain/DECISIONS.md`.

> **✅ My recommendation:** when you say "build it", let me start with **items 1 and 2** (code basics and the staging/production pipeline). They need no accounts or money, and everything else depends on them.

## D. Known gaps in this guide

- No measured latency from Addis Ababa to Frankfurt or Cape Town exists yet. Measure after launch with real-user monitoring.
- Several prices come from secondary sources ([07](07-sources.md)). Verify each before paying.
- Capacity numbers per level are estimates for this app and must be confirmed by load tests.
- Legal points are research, not legal advice. A lawyer must review them before the production launch.

> **✅ My recommendation:** close the first gap soon after launch by adding real-user monitoring by country and network. Real latency numbers from Ethio Telecom and Safaricom users will settle the region question with evidence instead of guesses.
