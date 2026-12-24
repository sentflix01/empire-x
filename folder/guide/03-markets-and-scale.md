# 03 – Markets and scale: Ethiopia, Africa, global × 1,000 to millions

[← Guide home](README.md)

## Acronyms on this page

Every acronym used on this page, A to Z. The full list for the whole guide is in [09 – Glossary](09-glossary.md).

| Acronym | Stands for | What it means here |
|---|---|---|
| **AA** | Level AA (of WCAG) | The middle accessibility level that laws such as the European Accessibility Act require |
| **AI** | Artificial Intelligence | The app's AI assistant, paid per use |
| **API** | Application Programming Interface | The backend that the website and apps call: `api.nodbusiness.com` |
| **AVIF** | AV1 Image File Format | A modern image format that is much smaller than JPEG, good for slow networks |
| **AWS** | Amazon Web Services | Amazon's cloud; used in the Level 3 (High) design |
| **AZ** | Availability Zone | A separate data centre inside one cloud region; "Multi-AZ" keeps running if one fails |
| **CBE** | Commercial Bank of Ethiopia | The largest Ethiopian bank; "CBE Birr" is its mobile money |
| **CCPA/CPRA** | California Consumer Privacy Act / California Privacy Rights Act | California's privacy laws, relevant if you serve US users |
| **COP32** | 32nd Conference of the Parties | The UN climate summit in Addis Ababa, reported for 8–19 Nov 2027 |
| **COPPA** | Children's Online Privacy Protection Act | US law on data of children under 13 |
| **CPU** | Central Processing Unit | The processor; server sizes are given as CPUs and GB of memory |
| **DPA** | Data Processing Agreement | The contract with each provider that handles personal data for you |
| **ETH1** | Wingu Africa's Addis Ababa data centre | A local data centre option for data that must stay in Ethiopia |
| **EU** | European Union | Also the region where the servers run (Frankfurt) |
| **FX** | Foreign Exchange | Converting birr to dollars and back; regulated by the NBE |
| **GB** | Gigabyte | Unit of memory or storage |
| **GDPR** | General Data Protection Regulation | The EU privacy law; the strictest common standard, used as the baseline |
| **HTTP** | HyperText Transfer Protocol | How browsers and servers talk; HTTP/3 is the newest, faster version |
| **IP** | Internet Protocol (address) | The numeric address of a computer on the internet |
| **ISO** | International Organization for Standardization | ISO 27001 is the information-security certificate enterprises ask for |
| **JS** | JavaScript | The language the frontend and backend are written in |
| **KB** | Kilobyte | 1,000 bytes; used for page-size budgets |
| **MB** | Megabyte | 1,000 KB |
| **NAT** | Network Address Translation | A cloud gateway that lets private servers reach the internet (charged per GB on AWS) |
| **NBE** | National Bank of Ethiopia | Ethiopia's central bank and payments regulator |
| **NDPA** | Nigeria Data Protection Act (2023) | Nigeria's privacy law |
| **NDPC** | Nigeria Data Protection Commission | The regulator under the NDPA |
| **ODPC** | Office of the Data Protection Commissioner (Kenya) | Kenya's privacy regulator |
| **OTP** | One-Time Password | The 6-digit code sent by SMS or email to log in or verify |
| **PCI** | Payment Card Industry | The card networks' security body (PCI DSS) |
| **PDPL** | Personal Data Protection Law (Egypt) | Egypt's privacy law |
| **PITR** | Point-In-Time Recovery | Restoring the database to any minute in the past days, not just last night's backup |
| **POPIA** | Protection of Personal Information Act (South Africa) | South Africa's privacy law |
| **PWA** | Progressive Web App | A website that installs like an app and works offline |
| **QR** | Quick Response (code) | The square barcode you scan with a phone to pay |
| **RAM** | Random Access Memory | Server memory |
| **RDS** | Relational Database Service (AWS) | AWS managed Postgres |
| **SAQ** | Self-Assessment Questionnaire (PCI) | SAQ A is the simplest level, possible because Chapa/Stripe host the checkout |
| **SMS** | Short Message Service | Text messages, used for OTP codes |
| **SOC** | System and Organization Controls (SOC 2) | An audit report on security controls; Type II covers a period of time |
| **UK** | United Kingdom | Part of the "global" market (UK privacy law follows GDPR) |
| **UN** | United Nations | The organisation that hosts the COP climate summits |
| **US** | United States | Part of the "global" market (state privacy laws such as CCPA) |
| **USSD** | Unstructured Supplementary Service Data | The \*123# phone menus used for mobile money on basic phones |
| **WCAG** | Web Content Accessibility Guidelines | The accessibility standard; WCAG 2.2 AA is the target |
| **XL** | Extra Large | A database compute size on Supabase |

"Users" below means **registered users**. For a social marketplace, roughly 10–30% are active on a given day. All capacity figures are estimates to confirm with a load test on staging.

## The matrix: find your situation

| Registered users | **Ethiopia** | **Africa** (Ethiopia + Kenya, Nigeria, …) | **Global** (Africa + EU/UK/US) |
|---|---|---|---|
| **~1,000** | **Level 1 (Low)**. Level 0 only for an invite-only beta. | Level 1 + the second country's payment provider | Level 1 + Stripe + GDPR (General Data Protection Regulation) basics (cookie consent, data export/delete) |
| **~10,000** | **Level 1**, PITR (Point-In-Time Recovery) on, Cloudflare Pro | Level 1 at its upper end (bigger API instance); plan Level 2 | Level 1 → 2; status page; EU/UK privacy work done |
| **~100,000** | **Level 2** (2–4 API instances, read replica) | **Level 2**, Cloudflare Business, per-country payment and SMS routes | **Level 2** at its upper end; consider a second region for reads |
| **~1,000,000** | **Level 2 (top) or 3a (lean High)** | **Level 3a** (AWS (Amazon Web Services) multi-AZ), latency probe decides EU vs Cape Town | **Level 3a → 3b**, multi-region, 24/7 on-call |
| **10,000,000+** | **Level 3b** (full blueprint) | **Level 3b** | **Level 3b**, with jurisdiction "cells" ([idea](../recommendation/02-deployment-topology/deployment-topology-new-idea/jurisdiction-cells.md)) |

**Rule of thumb:** move up a level when you reach about **50–70% of the current level's capacity**, not at 100%. A migration under pressure is how outages and data loss happen.

> **✅ My recommendation:** start in the **Ethiopia column, ~1,000 row: Level 1**. Re-read this table every month against your real numbers (registered users, daily users, peak sockets) and move one row at a time.

---

## Ethiopia (first market)

### What is special
| Topic | Reality | What the setup does about it |
|---|---|---|
| **Network** | Mostly mobile. Fixed broadband median about 9 Mbps, 4G coverage partial (Safaricom about 59% population coverage), data is expensive | Light pages (≤ 1 MB first load, ≤ 170 KB critical JS), Brotli and HTTP/3 via Cloudflare, AVIF (AV1 Image File Format) images, data-saver mode, offline-capable PWA ([performance budgets](../recommendation/04-frontend-platform/frontend-platform-improvement/ethiopia-performance-budgets.md), [data saver](../recommendation/04-frontend-platform/frontend-platform-new-idea/data-saver-mode.md), [offline PWA](../recommendation/04-frontend-platform/frontend-platform-new-idea/offline-first-pwa.md)) |
| **Distance to servers** | No global cloud region in East Africa. Traffic leaves through Djibouti towards Europe and the Middle East | Servers in **EU Frankfurt** now. Static files from Cloudflare's nearest location. Measure real latency from Ethio Telecom and Safaricom users before any region change ([latency probe](../recommendation/03-cloud-and-regions/cloud-and-regions-caution/latency-probe-before-region.md)) |
| **Shutdowns** | Ethiopia has had more internet shutdowns than any other African country (regional and national) | Clear offline messages, queued drafts, retry-safe payment and order actions, an SMS fallback for critical notices ([USSD (Unstructured Supplementary Service Data)/SMS idea](../recommendation/04-frontend-platform/frontend-platform-new-idea/ussd-sms-fallback.md)) |
| **Shared IP addresses** | Many mobile users share one public IP (carrier NAT (Network Address Translation)) | Rate limits per account and device, not just per IP ([caution](../recommendation/13-security/security-caution/per-ip-limits-behind-carrier-nat.md)) |
| **Payments** | Telebirr dominates. CBE (Commercial Bank of Ethiopia) Birr, M-Pesa Ethiopia growing. Cards are rare | **Chapa** first (Telebirr, CBE Birr, cards via one integration, already in the code). **Telebirr direct** later for about 0.5% fees. Cash on delivery as a tracked payment method. Crypto is banned (NBE (National Bank of Ethiopia) notice, July 2026). |
| **International cards** | Since 15 Dec 2026, telebirr users can get a virtual Mastercard (Ethio telecom + Dashen Bank), and **Pay Local** lets foreign Mastercards pay Ethiopian merchants by QR (Quick Response) code. Early reports: travel-document rules, FX fees, a $500 limit | Owner: test it for paying providers (D10 in [06](06-owner-checklist.md)). Users: online payments still go through Chapa (and Stripe abroad) |
| **Big events** | COP32 (UN climate conference) in Addis Ababa, 8–19 Nov 2027, 100,000+ visitors | Hard deadline and demand peak: live by May 2027, load-tested by Sep 2027, change freeze in November ([04](04-recommendation-roadmap.md#cop32-milestone-november-2027)) |
| **OTP (One-Time Password) / SMS** | Global SMS providers charge about $0.34 per SMS to Ethiopia | Local aggregator at about $0.03, WhatsApp authentication at about $0.004 where users have WhatsApp, and email/Google sign-in as free options |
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
| **Law** | Kenya **Data Protection Act** (register with the ODPC (Office of the Data Protection Commissioner)), Nigeria **NDPA (Nigeria Data Protection Act) 2023** (NDPC (Nigeria Data Protection Commission) registration if thresholds are met), South Africa **POPIA** (Protection of Personal Information Act) (information officer), Egypt **PDPL** (Personal Data Protection Law) (cross-border transfer licence). A local lawyer per country before launch. |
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
| **Payments** | **Stripe** (already in the code for subscriptions). **Stripe Connect** for marketplace payouts outside Africa. Hosted checkout keeps you at PCI (Payment Card Industry) SAQ A, the simplest card-security level. |
| **Law** | **GDPR / UK GDPR** (lawful basis, DPA (Data Processing Agreement) with every vendor, data export and delete, EU representative if no EU entity), **EU Digital Services Act** (trader traceability, notice-and-action for illegal content), **EU AI Act** transparency for the AI assistant, **European Accessibility Act** (WCAG (Web Content Accessibility Guidelines) 2.2 AA), **CCPA/CPRA** (US-California), **COPPA** (Children's Online Privacy Protection Act) (no under-13s in the US). Lawyer review. |
| **Region** | EU Frankfurt already serves Europe well. Add a **US region** for reads, or a full second region at Level 3. Keep EU personal data in the EU where required. |
| **Support** | 24/7 support and on-call across time zones (Ethiopia + Americas = "follow the sun"). |
| **Trust** | SOC (System and Organization Controls) 2 Type II and/or ISO (International Organization for Standardization) 27001 when enterprises or banks ask (Level 3). |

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
