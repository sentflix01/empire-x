# 08 – Learning resources: process, management, system, monitoring, migration

[← Guide home](README.md)

This chapter keeps **only resources directly about the five topics** of this guide. Each one is mapped to the lessons of the [course](05-dev-to-production-course.md) where you use it. General programming, framework and interview-style courses were removed on purpose; the git history keeps the earlier version. Free unless marked **(paid)**. All links checked on 2026-12-15.

| Topic | What it means here | Course lessons |
|---|---|---|
| **1. Migration** | Moving from `nodbusiness.vercel.app` (development) to `nodbusiness.com` (production) | 0, 1, 4, 5, 6, 7, 8, 12 |
| **2. Process** | How code travels: branches, CI, staging, release tags, approval, rollback | 3, 9 |
| **3. Management** | Running production: accounts and access, secrets, costs, on-call, incidents, postmortems | 2, 11, 13 |
| **4. System** | Making the system production-ready and able to grow: failure handling, capacity, scaling | 5, 6, Level 2–3 |
| **5. Monitoring** | Knowing it works: errors, uptime, real-user speed, service targets (SLOs), alerts, load tests | 10, 12 |

> **✅ My recommendation:** the most direct material for your exact stack is **the guide's course (chapter 05) plus the official production checklists in Topic 1**. No video course covers "Vercel + Render + Supabase + Cloudflare, development to production", because these products change too often. Use the books and SRE chapters below to understand the *why*.

---

## Topic 1 – Migration: development app → production app

| Resource | What it gives you | Lesson |
|---|---|---|
| [Twelve-Factor App: dev/prod parity](https://12factor.net/dev-prod-parity) and [config](https://12factor.net/config) | Why staging and production share code but not data or secrets | 0 |
| [Next.js production checklist](https://nextjs.org/docs/app/guides/production-checklist) | Everything to check before the frontend goes live | 7 |
| [Next.js: deploying](https://nextjs.org/docs/app/getting-started/deploying) | How a Next.js app is deployed and what changes in production | 7 |
| [Vercel production checklist](https://vercel.com/docs/production-checklist) | Domains, security, monitoring and spend before go-live | 7 |
| [Vercel environments](https://vercel.com/docs/deployments/environments) | Production, preview and custom environments: the staging/production split | 7 |
| [Vercel: set up a custom domain](https://vercel.com/docs/domains/set-up-custom-domain) | Connecting `nodbusiness.com` | 4, 7 |
| [Supabase: going into production](https://supabase.com/docs/guides/deployment/going-into-prod) | The database go-live checklist: security, performance, backups | 5 |
| [Supabase: database migrations](https://supabase.com/docs/guides/deployment/database-migrations) | Moving schema changes safely between environments | 5 |
| [Supabase backups](https://supabase.com/docs/guides/platform/backups) | Daily backups and point-in-time recovery | 5 |
| [Render: deploy a Node Express app](https://render.com/docs/deploy-node-express-app), [custom domains](https://render.com/docs/custom-domains), [health checks](https://render.com/docs/health-checks) | Setting up `api.nodbusiness.com` | 6 |
| [Cloudflare DNS docs](https://developers.cloudflare.com/dns/), [SSL/TLS docs](https://developers.cloudflare.com/ssl/) | Records, proxying, Full (strict) TLS | 4 |
| [Chapa webhooks](https://developer.chapa.co/integrations/webhooks) | Switching payments from test to live safely | 8 |
| [Martin Fowler: Evolutionary Database Design](https://martinfowler.com/articles/evodb.html) | How to change a live database without downtime (the expand/contract idea used in lesson 9) | 5, 9 |
| [Data migration from the prototype](../real/19-migration-from-prototype/README.md) (this repository) | Moving data, if you decide to move any | 1 |

## Topic 2 – Process: from commit to production

| Resource | What it gives you | Lesson |
|---|---|---|
| [GitHub Skills](https://skills.github.com) | Free interactive courses; take the GitHub Actions ones | 3, 9 |
| [GitHub Actions docs](https://docs.github.com/en/actions) | Writing the staging and production workflows | 9 |
| [GitHub deployment environments](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment) | The `production` environment with your approval and its own secrets | 3, 9 |
| [Semantic Versioning](https://semver.org) | Naming releases (`v1.4.0`) | 3 |
| [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback), [Render rollbacks](https://render.com/docs/rollbacks), [Render deploys](https://render.com/docs/deploys) | Undoing a bad release in minutes | 9 |
| [Google SRE book: Release Engineering](https://sre.google/sre-book/release-engineering/) | How Google makes releases repeatable and safe | 9 |
| [SRE Workbook: Canarying Releases](https://sre.google/workbook/canarying-releases/) | Releasing to a few users first (useful from Level 2) | 9 |
| [Martin Fowler: Blue-Green Deployment](https://martinfowler.com/bliki/BlueGreenDeployment.html) | Switching versions with no downtime | 9 |
| **(paid)** [*Continuous Delivery*](https://continuousdelivery.com) by Jez Humble and David Farley (book) | The classic on deployment pipelines and release discipline | 3, 9 |

## Topic 3 – Management: running production day to day

| Resource | What it gives you | Lesson |
|---|---|---|
| [Google SRE book: Being On-Call](https://sre.google/sre-book/being-on-call/) | How to be on call without burning out | 13 |
| [Google SRE book: Managing Incidents](https://sre.google/sre-book/managing-incidents/) | What to do, in order, when production breaks | 13 |
| [Google SRE book: Postmortem Culture](https://sre.google/sre-book/postmortem-culture/) | Learning from incidents without blame | 13 |
| [Atlassian incident management guides](https://www.atlassian.com/incident-management) and [postmortems](https://www.atlassian.com/incident-management/postmortem) | Practical templates and roles | 13 |
| [Bitwarden help centre](https://bitwarden.com/help/) | Managing production secrets and 2FA recovery codes | 2 |
| [Vercel spend management](https://vercel.com/docs/spend-management), [Supabase spend cap](https://supabase.com/docs/guides/platform/spend-cap) | Keeping costs under control | 2, 13 |
| [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) | The security checklist production must pass before launch | 11 |
| **(paid)** [*Accelerate*](https://itrevolution.com/product/accelerate/) by Forsgren, Humble and Kim (book) | The research on what makes delivery teams fast *and* stable, and the four metrics to track | 13 |

## Topic 4 – System: production-ready and able to grow

| Resource | What it gives you | Level |
|---|---|---|
| **(paid)** [***Release It!*** (2nd edition)](https://pragprog.com/titles/mnee2/release-it-second-edition/) by Michael Nygard (book) | **The most direct book on making software survive production**: timeouts, overload, failure patterns, deployments | 1 → 3 |
| [Supabase: going into production](https://supabase.com/docs/guides/deployment/going-into-prod) (performance section) | Database sizing, indexes, connection pooling | 1 |
| [Render health checks](https://render.com/docs/health-checks) | How the platform knows a server is healthy (`/livez`, `/readyz`) | 1 |
| [Socket.IO: using multiple nodes](https://socket.io/docs/v4/using-multiple-nodes/) | Running chat on more than one server | 2 |
| [BullMQ docs](https://docs.bullmq.io) | Background jobs and workers at scale | 2 |
| **(paid)** [*Designing Data-Intensive Applications*](https://dataintensive.net) by Martin Kleppmann (book) | Replication, consistency, queues: the theory behind growing to millions | 2 → 3 |
| [AWS Well-Architected Framework](https://aws.amazon.com/architecture/well-architected/) | The checklist for the Level 3 AWS design | 3 |

## Topic 5 – Monitoring: knowing production works

| Resource | What it gives you | Lesson |
|---|---|---|
| [Google SRE book: Service Level Objectives](https://sre.google/sre-book/service-level-objectives/) | Choosing targets such as "99.5% available, p95 < 500 ms" | 10 |
| [SRE Workbook: Implementing SLOs](https://sre.google/workbook/implementing-slos/) | Turning targets into alerts and decisions | 10 |
| [Google SRE book: Monitoring Distributed Systems](https://sre.google/sre-book/monitoring-distributed-systems/) | What to monitor and alert on (the "four golden signals") | 10 |
| [Sentry for Next.js](https://docs.sentry.io/platforms/javascript/guides/nextjs/), [for Express](https://docs.sentry.io/platforms/javascript/guides/express/), [alerts](https://docs.sentry.io/product/alerts/), [releases](https://docs.sentry.io/product/releases/) | Error tracking linked to each release | 10 |
| [Better Stack uptime docs](https://betterstack.com/docs/uptime/), [UptimeRobot help](https://uptimerobot.com/help/) | Uptime checks and phone alerts | 10 |
| [Vercel Speed Insights](https://vercel.com/docs/speed-insights) | Real users' page speed, by page | 10 |
| [Grafana k6: get started](https://grafana.com/docs/k6/latest/get-started/) and [test types](https://grafana.com/docs/k6/latest/testing-guides/test-types/) | Load-testing staging before launch and before each level change | 12 |
| **(paid)** [Web Performance Fundamentals, v2](https://frontendmasters.com/courses/web-perf-v2/) by Todd Gardner (Frontend Masters) | Real-user monitoring and Core Web Vitals, fixing the worst metrics first | 10 |

---

## The top 10, ranked for these five topics

| # | Resource | Topics | Cost |
|---|---|---|---|
| 1 | The guide's course ([chapter 05](05-dev-to-production-course.md)) + the three production checklists (Next.js, Vercel, Supabase) | Migration, process | Free |
| 2 | [Google SRE book](https://sre.google/books/): Release Engineering, SLOs, Monitoring, On-Call, Incidents, Postmortems | Process, management, monitoring | Free |
| 3 | [GitHub Skills](https://skills.github.com) (Actions) + [deployment environments](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment) | Process | Free |
| 4 | [*Release It!*](https://pragprog.com/titles/mnee2/release-it-second-edition/) | System, migration | Paid |
| 5 | [Sentry docs](https://docs.sentry.io/platforms/javascript/guides/nextjs/) + [SRE Workbook: Implementing SLOs](https://sre.google/workbook/implementing-slos/) | Monitoring | Free |
| 6 | [*Continuous Delivery*](https://continuousdelivery.com) | Process | Paid |
| 7 | [Martin Fowler: Evolutionary Database Design](https://martinfowler.com/articles/evodb.html) + [Supabase database migrations](https://supabase.com/docs/guides/deployment/database-migrations) | Migration, process | Free |
| 8 | [Grafana k6](https://grafana.com/docs/k6/latest/get-started/) | Monitoring, system | Free |
| 9 | [*Accelerate*](https://itrevolution.com/product/accelerate/) | Management, process | Paid |
| 10 | [*Designing Data-Intensive Applications*](https://dataintensive.net) | System (Level 2–3) | Paid |

> **✅ My recommendation (4-week plan, about 1 hour a day, in the order you'll need it):**
>
> | Week | Topic | Resources |
> |---|---|---|
> | **1** | Migration | Twelve-Factor (dev/prod parity, config), then the Next.js, Vercel and Supabase production checklists |
> | **2** | Process | GitHub Skills (Actions), deployment environments, the SRE "Release Engineering" chapter, Fowler on database changes |
> | **3** | Monitoring | The SRE chapters on SLOs and Monitoring, then the Sentry docs, uptime docs and k6 get-started |
> | **4** | Management | The SRE chapters on On-Call, Incidents and Postmortems, plus Vercel/Supabase spend controls |
>
> Read ***Release It!*** alongside the plan, one chapter a week. It is the one paid item I'd buy first.
