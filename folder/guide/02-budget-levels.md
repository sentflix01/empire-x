# 02 – The four budget levels

[← Guide home](README.md)

## Acronyms on this page

Every acronym used on this page, A to Z. The full list for the whole guide is in [09 – Glossary](09-glossary.md).

| Acronym | Stands for | What it means here |
|---|---|---|
| **AI** | Artificial Intelligence | The app's AI assistant, paid per use |
| **API** | Application Programming Interface | The backend that the website and apps call: `api.nodbusiness.com` |
| **AVIF** | AV1 Image File Format | A modern image format that is much smaller than JPEG, good for slow networks |
| **AWS** | Amazon Web Services | Amazon's cloud; used in the Level 3 (High) design |
| **AZ** | Availability Zone | A separate data centre inside one cloud region; "Multi-AZ" keeps running if one fails |
| **CDN** | Content Delivery Network | Servers around the world that keep copies of pages and images close to users |
| **CPU** | Central Processing Unit | The processor; server sizes are given as CPUs and GB of memory |
| **DAU** | Daily Active Users | How many different people use the app on a given day |
| **DDoS** | Distributed Denial of Service | An attack that floods the site with traffic to knock it offline |
| **DevOps** | Development + Operations | The practice of the same team building, releasing and running the software |
| **DKIM** | DomainKeys Identified Mail | Email signing that proves mail really comes from nodbusiness.com |
| **DMARC** | Domain-based Message Authentication, Reporting and Conformance | Email rule telling inboxes what to do with mail that fails SPF/DKIM |
| **DNS** | Domain Name System | The internet's address book: turns nodbusiness.com into server addresses |
| **DR** | Disaster Recovery | How the service comes back after a major failure (e.g. a whole region down) |
| **ECS** | Elastic Container Service (AWS) | AWS service that runs containers; used in the Level 3 design |
| **GB** | Gigabyte | Unit of memory or storage |
| **GCP** | Google Cloud Platform | Google's cloud, an alternative to AWS |
| **GDPR** | General Data Protection Regulation | The EU privacy law; the strictest common standard, used as the baseline |
| **HTTP** | HyperText Transfer Protocol | How browsers and servers talk; HTTP/3 is the newest, faster version |
| **IO** | Input/Output (in "Socket.IO") | Part of the name of the real-time chat library Socket.IO |
| **ISO** | International Organization for Standardization | ISO 27001 is the information-security certificate enterprises ask for |
| **MB** | Megabyte | 1,000 KB |
| **NDPA** | Nigeria Data Protection Act (2023) | Nigeria's privacy law |
| **ODPC** | Office of the Data Protection Commissioner (Kenya) | Kenya's privacy regulator |
| **OTP** | One-Time Password | The 6-digit code sent by SMS or email to log in or verify |
| **PITR** | Point-In-Time Recovery | Restoring the database to any minute in the past days, not just last night's backup |
| **PMTiles** | Protomaps Tiles | A single-file map format you can host cheaply on R2 |
| **PPR** | Partial Prerendering (Next.js) | Serving most of a page from cache and filling the dynamic parts later |
| **R2** | Cloudflare R2 | Cloudflare's file storage for uploads and images (free up to 10 GB) |
| **RAM** | Random Access Memory | Server memory |
| **RDS** | Relational Database Service (AWS) | AWS managed Postgres |
| **RPO** | Recovery Point Objective | The most data you can afford to lose, measured in time |
| **RTO** | Recovery Time Objective | How long the service may be down before it is back |
| **SES** | Simple Email Service (AWS) | AWS email sending |
| **SLA** | Service Level Agreement | A provider's written uptime promise, with refunds if missed |
| **SMS** | Short Message Service | Text messages, used for OTP codes |
| **SOC** | System and Organization Controls (SOC 2) | An audit report on security controls; Type II covers a period of time |
| **SPF** | Sender Policy Framework | DNS record listing which servers may send email for the domain |
| **SRE** | Site Reliability Engineering | Google's discipline for running reliable production services |
| **USD** | United States Dollar | Currency used for all prices in this guide |
| **WAF** | Web Application Firewall | A filter in front of the site that blocks attacks and bad bots |
| **XL** | Extra Large | A database compute size on Supabase |

Each level is a **complete** setup, not a sketch. Each one lists the stack, the monthly cost, what users experience, pros and cons, the ceiling (when it stops being enough) and what you must do to run it.

> **Prices:** indicative USD list prices checked in December 2026 ([sources](07-sources.md)). "Verify" means confirm on the provider's pricing page before paying. Transaction fees (Chapa, Stripe), SMS and AI usage are pay-per-use and are listed separately because they grow with your business, not with your plan.

## Quick comparison

| | **0. Zero** | **1. Low** | **2. Middle** | **3. High** |
|---|---|---|---|---|
| Monthly infrastructure | **$0** | **≈ $110–200** | **≈ $800–2,500** | **≈ $5k–25k** (lean) / **$40k–270k** (full blueprint) |
| Registered users it carries (estimate) | up to ~1,000 (invite-only) | ~1,000–30,000 | ~30,000–500,000 | 500,000 → millions |
| Daily active users (estimate) | < 200 | up to ~5,000 | up to ~100,000 | 100,000 → 1M+ |
| Real payments | Avoid, or tiny pilot only | Yes | Yes | Yes |
| Servers | 1 shared, **sleeps** | 1 always-on API | 2+ autoscaling API, separate realtime and worker | Many, multi-zone, standby region |
| Expected availability | No promise (cold starts, pauses) | ~99.5–99.9% | ~99.9% | 99.95%+ |
| Data loss on disaster (Recovery Point Objective, RPO) | up to 24 h (your own nightly dump) | up to 24 h (daily backup); minutes with the PITR (Point-In-Time Recovery) add-on | ≤ 2 min (PITR) | ≤ 5 min across regions |
| Time to recover (Recovery Time Objective, RTO) | hours | ~1 h | < 30 min | < 1 h, even for a full region loss |
| People needed | You | You (a few hours a week) | You + 1 part-time DevOps / on-call rota | 2–3 infrastructure/SRE engineers + 24/7 on-call |
| Code fixes needed | Basics ([01](01-principles-and-non-negotiables.md)) | Basics | Basics + scale-out fixes | All P0 + P1 |

User numbers are model estimates for this app (a database-heavy social marketplace with messaging), not measurements. Before each level change, confirm with a load test (k6, free and open source) on staging.

> **✅ My recommendation:** choose **Level 1** for the launch of `nodbusiness.com`. It is the cheapest level that meets every non-negotiable in [01](01-principles-and-non-negotiables.md).

---

## Level 0 – Zero budget ($0 a month)

**Purpose:** an invite-only closed beta to learn from about 100–1,000 real people before spending money. **It is not a professional production setup**, and you should not take meaningful real payments on it.

### Stack

| Layer | Choice | Free limit to watch |
|---|---|---|
| Domain, DNS, CDN (Content Delivery Network), DDoS (Distributed Denial of Service), basic WAF (Web Application Firewall) | **Cloudflare Free** (DNS, proxy, free managed WAF ruleset, Turnstile bot check, Email Routing for `support@nodbusiness.com`) | None for normal use |
| Frontend | **Vercel Hobby** (the current setup) | **Personal and non-commercial use only.** Acceptable for a non-commercial beta. Must move to Pro before you sell anything. |
| Backend API | **Render Free** web service (Frankfurt) | **Sleeps after 15 min idle**, so the first visitor waits 30–60 s. 750 instance hours per month. No disk. Render itself says "not for production". |
| Database | **Supabase Free** (Postgres) | 500 MB database, **pauses after 7 days without activity**, **no backups**, 2 projects per account |
| Redis / queues | **Upstash Free** | 256 MB, **500k commands per month** (BullMQ polling can use this up). The app runs without Redis, more slowly. |
| File storage | **Cloudflare R2** free tier | 10 GB, 1M writes and 10M reads per month, **free egress** |
| Backups | Nightly `pg_dump` by **GitHub Actions** to R2 (Actions is free and unlimited for a public repository) | You must test a restore |
| Email | **Resend Free** | 3,000 emails/month, 100/day |
| Errors / uptime | **Sentry Developer** (free), **UptimeRobot** free (5-min checks) | 5k errors/month on Sentry |
| Maps | **Protomaps** PMTiles file on R2 (OpenStreetMap data, self-hosted, free) | Attribution to OpenStreetMap required |
| Sign-in | Email + Google sign-in (free). **No SMS OTP** (One-Time Password), because SMS always costs money. | — |
| Payments | Chapa **test mode**, or a very small live pilot | Chapa charges per transaction only |

### What users experience
- The first visit after a quiet period can take **30–60 seconds** because the server sleeps. Many Ethiopian mobile users will think the site is broken.
- If nobody uses the site for a week, the database pauses and the site is down until you wake it.
- Normal speed once warm.

### Pros
- Costs nothing, so you can test real-world demand and fix bugs with real people.
- Uses the stack the code already runs on (no migration risk).
- Cloudflare's free tier already gives real DDoS protection and a global CDN.

### Cons
- **Breaks Vercel's Hobby terms the moment the site becomes commercial.**
- Cold starts and pauses hurt user trust, the one thing a marketplace cannot afford.
- No provider backups. Your own nightly dump can lose up to 24 hours of data.
- No support from any provider. Free accounts can be limited or suspended without notice.
- Free quotas (Redis commands, email per day) run out without warning under a spike.

### Ceiling: leave Level 0 when
You want to **take real payments**, **open sign-up to the public**, or pass **about 200 daily users**, or **any** cold start or pause reaches a user. In practice: before the public launch.

> **✅ My recommendation for Level 0:** use it for **at most 4 weeks**, invite-only, with Chapa in **test mode** and a clear "beta" label, and never for the public launch. Better still, skip it and run the beta on Level 1: the extra ≈ $100/month buys trust, backups and legal hosting.

---

## Level 1 – Low budget (≈ $110–200 a month), recommended launch level

**Purpose:** a real, professional public launch in Ethiopia for roughly 1,000–30,000 registered users. It keeps the current architecture (one Next.js frontend, one Express API, one Postgres, one Redis) and moves it onto paid plans that never sleep, have backups and allow commercial use.

### Stack and monthly cost

| Layer | Choice | ≈ USD/month |
|---|---|--:|
| DNS, CDN, DDoS, WAF | **Cloudflare Free**. Upgrade to **Pro** ($20 annual / $25 monthly) for more WAF rules, better image optimisation and mobile acceleration when revenue starts. | 0–25 |
| Frontend (production + staging) | **Vercel Pro**, 1 seat, including $20 usage credit. Production project `nodbusiness.com` and staging project `nodbusiness.vercel.app` in the same team. | 20 (+ usage over credit) |
| Backend API, production | **Render Standard** (1 CPU, 2 GB RAM, always on), Frankfurt, custom domain `api.nodbusiness.com`. Runs HTTP, Socket.IO, queue workers and schedulers in one process (safe with one instance). | 25 |
| Backend API, staging | **Render Starter** ($7, always on) or Render Free (sleeping is acceptable for staging) | 0–7 |
| Database | **Supabase Pro** organisation ($25, includes $10 compute credit). Production project on **Small** compute in **eu-central-1 (Frankfurt)**, the same region as the API. **Daily backups kept 7 days.** Staging project on Micro compute. Verify compute prices. | 35–50 |
| Point-in-time recovery (optional at first) | Supabase PITR add-on, 7 days. Turn it on once real money flows daily: it cuts possible data loss from 24 hours to minutes. | 0 (later +100) |
| Redis | **Upstash** pay-as-you-go **with a monthly budget cap** (or the $10 fixed plan) | 0–10 |
| File storage + backups | **Supabase Storage** (100 GB included in Pro, already wired in the code: `SUPABASE_BUCKET`, `PRIVATE_SUPABASE_BUCKET`) for uploads, plus **Cloudflare R2** for an off-site copy of the nightly backups. Move uploads to R2 later for free egress. | 0–5 |
| Email | **Resend** (paid tier once over 3,000 emails a month), domain `nodbusiness.com` verified with SPF (Sender Policy Framework), DKIM (DomainKeys Identified Mail) and DMARC (Domain-based Message Authentication, Reporting and Conformance) | 0–20 |
| Errors, uptime, logs | Sentry Developer (free) → Team when the team grows, UptimeRobot or Better Stack free, Render log stream | 0 |
| Maps | Protomaps PMTiles on R2 | 0 |
| Bot protection on sign-up and OTP | **Cloudflare Turnstile** (free) | 0 |
| **Total infrastructure** | | **≈ 110–200** |

**Pay-per-use, grows with your business:**
- SMS OTP to Ethiopia via a local aggregator (for example AfroMessage or eSMS Africa) costs about **$0.03 per SMS**. WhatsApp authentication messages cost about **$0.004 each**.
- Payment fees: Chapa about 2–3% per payment (verify the contract). Telebirr direct is about 0.5% once volume allows negotiating.
- AI assistant: set a hard monthly spend cap at the provider.

### What users experience
- Always on, no cold starts. Pages load from Cloudflare's nearest location (Djibouti or Mombasa serve Ethiopian traffic). API calls go to Frankfurt (expect roughly 100–200 ms round trip from Addis; measure it, see [06](06-owner-checklist.md)).
- A server crash restarts automatically in about 1–2 minutes. Most database problems mean minutes of downtime. In a real disaster, up to 24 hours of data could be lost until PITR is on (then only minutes).
- Deploys cause no visible downtime (Render switches over when the health check passes).

### Pros
- **Real production quality for the price of a few coffees a day:** always on, backups, commercial licences, provider support tickets.
- **No code rewrite.** The same architecture, so the move from staging is low-risk.
- Every piece can grow in place (bigger Render instance, bigger Supabase compute) without migrating.
- The same accounts carry the staging environment, so there is one place to manage.

### Cons
- **Single points of failure:** one API instance and one database. A provider incident in Frankfurt takes the site down until it is fixed.
- Up to 24 hours of data loss in a disaster unless you add PITR.
- You are the on-call person.
- Frankfurt is far from Addis Ababa compared with a local data centre, but no global cloud has an East African region.

### Ceiling: move to Level 2 when any of these holds for a week
- API CPU above about 60–70% at peak, or p95 API response above 500 ms.
- Database CPU above about 60%, or connections close to the pooler limit.
- More than about 5,000 daily active users, or more than about 1,000 people online at once (Socket.IO).
- You launch in a second country, or a big partner or investor asks for an uptime commitment.
- Revenue can comfortably pay about $1,000/month for infrastructure.

> **✅ My recommendation for Level 1, the exact setup:**
> - **Cloudflare Free**, upgraded to Pro at the first steady revenue.
> - **Vercel Pro**, 1 seat, with production and staging projects in the same team.
> - **Render Standard** for production and **Render Free** for staging (a sleeping staging server is acceptable).
> - **Supabase Pro** on **Small compute in Frankfurt**, with daily backups. Turn on **PITR the week daily real payments start**.
> - **Upstash** pay-as-you-go with a **$10 cap**.
> - **Resend** (free, then paid), **Sentry + UptimeRobot** free, **Protomaps** for maps, **Turnstile** on sign-up and OTP.
> - **Budget:** $150/month plus a $50 buffer, with billing alerts at $200.

---

## Level 2 – Middle budget (≈ $800–2,500 a month)

**Purpose:** a resilient, horizontally scalable platform for Ethiopia plus other African markets, roughly 30,000–500,000 users. The app is split into **three backend roles from the same code** (API, realtime, worker), with several instances, read replicas and point-in-time recovery.

### Prerequisite code work (from [01](01-principles-and-non-negotiables.md))
Rate limits and presence in Redis, schedulers only in the worker with one leader, Socket.IO WebSocket-only with the Redis adapter, presigned direct uploads. Without these, a second server instance causes wrong rate limits, duplicate jobs and broken chat.

### Stack and monthly cost

| Layer | Choice | ≈ USD/month |
|---|---|--:|
| Edge | **Cloudflare Pro** + Advanced Rate Limiting, then **Business** ($200: 100% uptime SLA (Service Level Agreement), more WAF rules, custom certificates) once in several countries | 25–250 |
| Frontend | **Vercel Pro**, 2–3 seats + usage. Do fixes #7/#8 (call the API directly, static/PPR pages) so most pages are served from cache. Spend management alerts on. | 60–400 |
| API | **Render** Professional workspace, **2–4 × Pro instances** (2 CPU/4 GB) with autoscaling, behind Render's load balancer | 200–450 |
| Realtime (Socket.IO) | 1–2 × Standard/Pro on `rt.nodbusiness.com`, Redis adapter on | 25–170 |
| Worker (queues, schedulers) | 1–2 × Standard | 25–50 |
| Database | **Supabase Pro**, production on **Large → XL** compute, **PITR 7 days**, **1 read replica** for feeds and search; or **Neon** (Scale) as the alternative | 300–650 |
| Redis | **Two** Upstash databases: an evicting cache, and a **non-evicting** one for BullMQ queues (fixed plans) | 30–120 |
| Storage + media | R2 + **Cloudflare Images** for resizing/AVIF; malware scan on upload | 20–80 |
| Search | Postgres full-text search fixed for Amharic; **Typesense** (self-hosted on a small server, or Typesense Cloud) if needed | 0–60 |
| Email | Resend scale tier or Amazon SES (Simple Email Service) | 20–90 |
| Observability | **Sentry Team**, **Better Stack** (uptime, status page `status.nodbusiness.com`, on-call, logs) or **Grafana Cloud** | 50–150 |
| Staging | Scaled-down copy of the production layout (same shape, smallest sizes) | 50–100 |
| **Total infrastructure** | | **≈ 800–2,500** |

**One-off costs at this level:** an external penetration test (≈ $3k–10k for a small web app, quote needed), a lawyer for the multi-country terms and data-protection registrations, and possibly a Kenya ODPC (Office of the Data Protection Commissioner) or Nigeria NDPA (Nigeria Data Protection Act) registration fee.

### What users experience
- Survives a single server crash with no visible downtime (other instances take over).
- Feeds and search stay fast under load (read replica, cache).
- A status page tells users what is happening during an incident.
- A database disaster loses at most a couple of minutes of data.

### Pros
- No single server is a point of failure. Autoscaling absorbs a marketing spike.
- Still mostly managed services: no servers, operating systems or Kubernetes to run.
- A clean step towards Level 3: the three-role split is the same shape as the High blueprint.

### Cons
- Monthly cost is roughly 10× Level 1, and Vercel/Render usage-based bills can surprise you. Set spend alerts.
- Still one cloud region. A full Frankfurt outage takes you down (rare, but it happens).
- Needs discipline: release process, on-call rota, incident notes.
- Render and Supabase have upper limits. Very large scale needs Level 3.

### Ceiling: move to Level 3 when
Above about 100,000 daily active users, above ~20,000 concurrent sockets, the database at the largest practical instance size, a regulator or enterprise customer asking for multi-region DR (Disaster Recovery), SOC (System and Organization Controls) 2 or ISO (International Organization for Standardization) 27001, or a planned national-scale launch (a spike of hundreds of thousands of sign-ups).

> **✅ My recommendation for Level 2:** **stay with Render + Supabase and scale them**. Don't migrate clouds at this stage: a migration under growth pressure is the riskiest thing you can do.
> - Finish the scale-out code work **before** you need it (start at about 3,000 daily users).
> - Add **Cloudflare Business** only when you enter a second country.
> - Commission a **penetration test before big marketing pushes**.
> - Contract a part-time DevOps engineer so on-call is not only you.

---

## Level 3 – High budget

**Purpose:** millions of users across Africa and globally, 99.95%+ availability, a full region failover, formal compliance. Two variants:

### 3a. High (lean): ≈ $5k–25k a month
The same architecture as the full blueprint, but with fewer premium vendors:

| Layer | Lean choice |
|---|---|
| Cloud | **AWS** (Amazon Web Services) (or GCP (Google Cloud Platform)): ECS (Elastic Container Service) Fargate for api/realtime/worker across 3 availability zones, Terraform/OpenTofu |
| Database | **RDS (Relational Database Service) or Aurora PostgreSQL**, Multi-AZ, 1–3 read replicas, RDS Proxy, cross-region snapshot copies |
| Cache/queues | **ElastiCache for Valkey** (cache) + a separate non-evicting Valkey (BullMQ) |
| Edge | **Cloudflare Business** (Enterprise when bot management becomes necessary) |
| Frontend | Vercel Pro (Enterprise only if needed) |
| Observability | **Grafana Cloud + Sentry** instead of Datadog |
| Realtime | Socket.IO service; plan a move to Cloudflare Durable Objects before ~100k concurrent connections |
| People | 1–2 infrastructure engineers, a paid on-call tool |

### 3b. High (full blueprint): ≈ $40k–270k a month
The complete, quality-first design already written in [`../real/`](../real/): AWS multi-account landing zone, Aurora Global Database with a warm standby region, Cloudflare Enterprise, Vercel Enterprise, Datadog, Temporal, Cognito, SOC 2 + ISO 27001. Budget detail: [`../real/20-infrastructure-budget`](../real/20-infrastructure-budget/README.md) (pre-launch $39.5k/month → 1M+ DAU $268.5k/month, expected case).

### What users experience
Fast everywhere (multi-region reads, edge caching), no visible downtime even for a data-centre failure, very little data lost even if a whole region fails.

### Pros
- No practical ceiling, with formal compliance (SOC 2, ISO 27001, GDPR (General Data Protection Regulation)) that banks, enterprises and investors expect.
- Full control of networking, data residency and performance.

### Cons
- Expensive, and needs a dedicated infrastructure team and 24/7 on-call.
- Many more moving parts; mistakes in cloud configuration become security incidents.
- Over-building here too early wastes money that should go to product and growth.

> **✅ My recommendation for Level 3:** go to **3a (lean) first**. Adopt pieces of 3b one at a time, only when a specific need appears:
> - Datadog when Grafana Cloud stops being enough.
> - Aurora Global Database when a regulator or customer requires multi-region recovery.
> - Cloudflare Enterprise when bot attacks need it.
>
> Budget for **people before tools**: one good SRE (Site Reliability Engineering) is worth more than enterprise contracts.

---

## Which level for which situation?

See [03 – Markets and scale](03-markets-and-scale.md) for the full matrix, and [04 – Recommendation](04-recommendation-roadmap.md) for the path.
