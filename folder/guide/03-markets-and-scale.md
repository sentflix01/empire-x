# 03 – Markets and scale: Ethiopia, Africa, global × 1,000 to millions

[← Guide home](README.md)

"Users" below means **registered users**. For a social marketplace, roughly 10–30% are active on a given day. All capacity figures are estimates to confirm with a load test on staging.

## The matrix: find your situation

| Registered users | **Ethiopia** | **Africa** (Ethiopia + Kenya, Nigeria, …) | **Global** (Africa + EU/UK/US) |
|---|---|---|---|
| **~1,000** | **Level 1 (Low)**. Level 0 only for an invite-only beta. | Level 1 + the second country's payment provider | Level 1 + Stripe + GDPR basics (cookie consent, data export/delete) |
| **~10,000** | **Level 1**, PITR on, Cloudflare Pro | Level 1 at its upper end (bigger API instance); plan Level 2 | Level 1 → 2; status page; EU/UK privacy work done |
| **~100,000** | **Level 2** (2–4 API instances, read replica) | **Level 2**, Cloudflare Business, per-country payment and SMS routes | **Level 2** at its upper end; consider a second region for reads |
| **~1,000,000** | **Level 2 (top) or 3a (lean High)** | **Level 3a** (AWS multi-AZ), latency probe decides EU vs Cape Town | **Level 3a → 3b**, multi-region, 24/7 on-call |
| **10,000,000+** | **Level 3b** (full blueprint) | **Level 3b** | **Level 3b**, with jurisdiction "cells" ([idea](../recommendation/02-deployment-topology/deployment-topology-new-idea/jurisdiction-cells.md)) |

**Rule of thumb:** move up a level when you reach about **50–70% of the current level's capacity**, not at 100%. A migration under pressure is how outages and data loss happen.

> **✅ My recommendation:** start in the **Ethiopia column, ~1,000 row: Level 1**. Re-read this table every month against your real numbers (registered users, daily users, peak sockets) and move one row at a time.

---

## Ethiopia (first market)

### What is special
| Topic | Reality | What the setup does about it |
|---|---|---|
| **Network** | Mostly mobile. Fixed broadband median about 9 Mbps, 4G coverage partial (Safaricom about 59% population coverage), data is expensive | Light pages (≤ 1 MB first load, ≤ 170 KB critical JS), Brotli and HTTP/3 via Cloudflare, AVIF images, data-saver mode, offline-capable PWA ([performance budgets](../recommendation/04-frontend-platform/frontend-platform-improvement/ethiopia-performance-budgets.md), [data saver](../recommendation/04-frontend-platform/frontend-platform-new-idea/data-saver-mode.md), [offline PWA](../recommendation/04-frontend-platform/frontend-platform-new-idea/offline-first-pwa.md)) |
| **Distance to servers** | No global cloud region in East Africa. Traffic leaves through Djibouti towards Europe and the Middle East | Servers in **EU Frankfurt** now. Static files from Cloudflare's nearest location. Measure real latency from Ethio Telecom and Safaricom users before any region change ([latency probe](../recommendation/03-cloud-and-regions/cloud-and-regions-caution/latency-probe-before-region.md)) |
| **Shutdowns** | Ethiopia has had more internet shutdowns than any other African country (regional and national) | Clear offline messages, queued drafts, retry-safe payment and order actions, an SMS fallback for critical notices ([USSD/SMS idea](../recommendation/04-frontend-platform/frontend-platform-new-idea/ussd-sms-fallback.md)) |
| **Shared IP addresses** | Many mobile users share one public IP (carrier NAT) | Rate limits per account and device, not just per IP ([caution](../recommendation/13-security/security-caution/per-ip-limits-behind-carrier-nat.md)) |
| **Payments** | Telebirr dominates. CBE Birr, M-Pesa Ethiopia growing. Cards are rare | **Chapa** first (Telebirr, CBE Birr, cards via one integration, already in the code). **Telebirr direct** later for about 0.5% fees. Cash on delivery as a tracked payment method. Crypto is banned (NBE notice, July 2026). |
| **OTP / SMS** | Global SMS providers charge about $0.34 per SMS to Ethiopia | Local aggregator at about $0.03, WhatsApp authentication at about $0.004 where users have WhatsApp, and email/Google sign-in as free options |
| **Language** | Amharic and English (others later: Afaan Oromo, Tigrinya) | Already in the app (en + am). Ethiopic font subset. Amharic-capable search is a known gap ([fix](../recommendation/09-search/search-improvement/fix-english-only-fts-and-ilike.md)) |
| **Law** | Personal Data Protection Proclamation **1321/2024**. Possible in-country storage requirement (sources conflict). NBE payment rules. Trade licence. E-commerce and consumer protection rules | **Owner decision with an Ethiopian lawyer** ([06](06-owner-checklist.md)). Contingency if in-country storage is required: an Ethiopian personal-data store in an Addis Ababa Tier III data centre (Wingu Africa ETH1 or Raxio) |

### Ethiopia by scale
- **1k–30k users: Level 1.** Frankfurt API + Supabase Frankfurt, Cloudflare in front, Chapa live, local SMS route, WhatsApp OTP when ready.
- **30k–500k: Level 2.** Add read replicas, separate realtime and worker, PITR, Cloudflare Pro/Business, Telebirr direct.
- **500k+: Level 2 top → 3a.** Decide the region with measured data. If the lawyer requires in-country storage, add the Addis Ababa data store at this point at the latest.

> **✅ My recommendation for Ethiopia:** launch **Ethiopia-only for the first 6–12 months**.
> - Make **Telebirr through Chapa** the default payment.
> - Offer **Google and email sign-in first and WhatsApp OTP second**, so SMS (the most expensive channel) is a fallback only.
> - Put real effort into **light pages**: in Ethiopia, speed on a cheap Android phone on 3G/4G matters more than any server upgrade.

---

## Africa (Ethiopia + other African markets)

### What changes from Ethiopia-only
| Topic | What to add |
|---|---|
| **Payments** | Nigeria: **Paystack** (about 1.5% + ₦100, capped). Kenya: **M-Pesa Daraja**. Pan-African: **Flutterwave**. South Africa: Paystack or Peach (verify). Build a thin internal "payment provider" interface so each market plugs in. |
| **SMS / OTP** | Africa's Talking or Infobip as a second route, with failover. WhatsApp authentication first where WhatsApp is common. |
| **Law** | Kenya **Data Protection Act** (register with the ODPC), Nigeria **NDPA 2023** (NDPC registration if thresholds are met), South Africa **POPIA** (information officer), Egypt **PDPL** (cross-border transfer licence). A local lawyer per country before launch. |
| **Region** | Frankfurt still serves North and East Africa well. For Southern and West Africa, AWS **Cape Town (af-south-1)** can be closer. A real latency probe decides. At Level 3, a second region becomes realistic. |
| **Edge** | Cloudflare has many African locations (Lagos, Nairobi, Mombasa, Johannesburg, Cape Town, Cairo, Djibouti). Cloudflare Business at this stage. |
| **Currency** | Each market settles in its own currency through local providers. Keep separate ledgers per currency. The platform never holds customer funds. |

### Africa by scale
- **1k–30k:** Level 1 + one extra payment provider per market. The same servers are fine.
- **30k–500k:** Level 2, Cloudflare Business, per-country SMS routes, a status page, and an incident process.
- **500k+:** Level 3a with the region chosen by measurement. Consider Cape Town for Southern Africa.

> **✅ My recommendation for Africa:** expand only after Ethiopia has met its targets (availability, speed, error rate) for **3 months in a row** and the economics per order work.
> - Choose the next country from your data: where your merchants' buyers already are.
> - With no data, **Kenya** is my default suggestion (M-Pesa, Safaricom's link to Ethiopia, English, East Africa). It is your decision to confirm.
> - Build the internal payment-provider interface **before** adding the second provider.

---

## Global (Africa + EU/UK + US + rest of world)

### What changes for global
| Topic | What to add |
|---|---|
| **Payments** | **Stripe** (already in the code for subscriptions). **Stripe Connect** for marketplace payouts outside Africa. Hosted checkout keeps you at PCI SAQ A. |
| **Law** | **GDPR / UK GDPR** (lawful basis, DPA with every vendor, data export and delete, EU representative if no EU entity), **EU Digital Services Act** (trader traceability, notice-and-action for illegal content), **EU AI Act** transparency for the AI assistant, **European Accessibility Act** (WCAG 2.2 AA), **CCPA/CPRA** (US-California), **COPPA** (no under-13s in the US). Lawyer review. |
| **Region** | EU Frankfurt already serves Europe well. Add a **US region** for reads, or a full second region at Level 3. Keep EU personal data in the EU where required. |
| **Support** | 24/7 support and on-call across time zones (Ethiopia + Americas = "follow the sun"). |
| **Trust** | SOC 2 Type II and/or ISO 27001 when enterprises or banks ask (Level 3). |

### Global by scale
- **1k–30k:** Level 1 + Stripe + the GDPR basics (consent banner, privacy rights flows, vendor DPAs). Same servers.
- **30k–500k:** Level 2, status page, EU representative, formal incident response.
- **500k–millions:** Level 3a → 3b (the [`../real/`](../real/) blueprint), multi-region, compliance certifications.

> **✅ My recommendation for global:** don't market to global users before Level 2. The exception is the **Ethiopian diaspora** (Ethiopians abroad buying for family at home), probably the cheapest global growth, served through **Stripe**.
>
> Still, apply the **GDPR basics from day one** (consent, data export and delete, vendor agreements): EU residents can sign up at any time.

---

## Capacity cheat sheet (estimates for this app)

| Level | API | Database | Concurrent sockets | Sign-ups per second (spike) |
|---|---|---|---|---|
| 0 | 0.1 CPU, sleeps | 500 MB, shared | < 100 | < 1 |
| 1 | 1 CPU / 2 GB | Small (2 GB RAM) | ~1,000 | ~5–10 |
| 2 | 2–4 × 2 CPU / 4 GB | Large–XL + replica | ~10,000–20,000 | ~50 |
| 3 | autoscaling fleet, multi-AZ | Aurora/RDS cluster + replicas | 50,000–100,000+ | 250 sustained, 500 burst (blueprint) |

The local benchmark recorded about 1,100–1,400 requests a second for product lists on a 4-vCPU machine with a tiny dataset (F-050). Real numbers with real data will be lower. **Load-test before each move.**

> **✅ My recommendation:** before every move to a higher level, run a **k6 load test on staging at 3× the expected peak**, and move only if the current level fails it or is above 60–70% of capacity.
