# 08 – Learning resources: courses and docs for this journey

[← Guide home](README.md)

Courses, tutorials and official documentation that teach exactly what this guide asks you to do. **Free first:** everything below is free unless marked **(paid)**. All links were checked on 2026-12-15.

> **✅ My recommendation:** don't try to "finish a course" before you start. **Learn just in time:** before each lesson of the [course](05-dev-to-production-course.md), spend 30–60 minutes on the matching resources below, then do the lesson on staging. Official provider docs beat video courses for this work, because they match the exact product you're configuring today.

## Start here: the five most useful resources

| # | Resource | Why |
|---|---|---|
| 1 | [The Twelve-Factor App](https://12factor.net) | 30 minutes. The rules behind "one codebase, many environments" (lesson 0). |
| 2 | [Next.js production checklist](https://nextjs.org/docs/app/guides/production-checklist) | What to check before the frontend goes live |
| 3 | [Supabase: going into production](https://supabase.com/docs/guides/deployment/going-into-prod) | The database production checklist (security, backups, performance) |
| 4 | [Vercel production checklist](https://vercel.com/docs/production-checklist) | Frontend hosting checklist (domains, monitoring, spend) |
| 5 | [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org) | Short, practical security answers for every topic you'll meet |

## Resources for each course lesson

| Lesson | Learn this first |
|---|---|
| **0. Mental model** | [The Twelve-Factor App](https://12factor.net) · [roadmap.sh DevOps roadmap](https://roadmap.sh/devops) (to see the whole map) |
| **1. Current state** | [Supabase docs](https://supabase.com/docs) · [Render docs](https://render.com/docs) · [Vercel docs](https://vercel.com/docs) |
| **2. Accounts and access** | [Bitwarden help centre](https://bitwarden.com/help/) · [Cloudflare Email Routing](https://developers.cloudflare.com/email-routing/) |
| **3. Git workflow** | [GitHub Skills](https://skills.github.com) (free interactive courses, including GitHub Actions) · [GitHub Actions docs](https://docs.github.com/en/actions) · [GitHub deployment environments](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment) · [Semantic Versioning](https://semver.org) |
| **4. Domain and DNS** | [Cloudflare Learning Center](https://www.cloudflare.com/learning/) (DNS, TLS, DDoS explained) · [Cloudflare learning paths](https://developers.cloudflare.com/learning-paths/) · [Cloudflare DNS docs](https://developers.cloudflare.com/dns/) · [Cloudflare SSL/TLS docs](https://developers.cloudflare.com/ssl/) · [DMARC overview](https://dmarc.org/overview/) · [SSL Labs test](https://www.ssllabs.com/ssltest/) |
| **5. Database and storage** | [Supabase: going into production](https://supabase.com/docs/guides/deployment/going-into-prod) · [Supabase backups](https://supabase.com/docs/guides/platform/backups) · [Supabase Postgres roles](https://supabase.com/docs/guides/database/postgres/roles) · [PostgreSQL tutorial](https://www.postgresql.org/docs/current/tutorial.html) · [Use The Index, Luke](https://use-the-index-luke.com) (SQL performance) · [Cloudflare R2 docs](https://developers.cloudflare.com/r2/) |
| **6. Backend** | [Render: deploy a Node Express app](https://render.com/docs/deploy-node-express-app) · [Render custom domains](https://render.com/docs/custom-domains) · [Render deploys](https://render.com/docs/deploys) · [Docker: get started](https://docs.docker.com/get-started/) · [Upstash Redis: get started](https://upstash.com/docs/redis/overall/getstarted) |
| **7. Frontend and staging** | [Next.js Learn](https://nextjs.org/learn) (free official course) · [Next.js deploying](https://nextjs.org/docs/app/getting-started/deploying) · [Next.js production checklist](https://nextjs.org/docs/app/guides/production-checklist) · [Vercel production checklist](https://vercel.com/docs/production-checklist) |
| **8. Live services** | [Chapa developer docs](https://developer.chapa.co) · [Chapa webhooks](https://developer.chapa.co/integrations/webhooks) · [Stripe docs](https://docs.stripe.com) · [Resend docs](https://resend.com/docs) · [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) · [Protomaps docs](https://docs.protomaps.com) |
| **9. Release pipeline and rollback** | [GitHub Actions docs](https://docs.github.com/en/actions) · [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback) · [Render rollbacks](https://render.com/docs/rollbacks) |
| **10. Monitoring and backups** | [Sentry for Next.js](https://docs.sentry.io/platforms/javascript/guides/nextjs/) · [Sentry for Express](https://docs.sentry.io/platforms/javascript/guides/express/) · [Sentry alerts](https://docs.sentry.io/product/alerts/) · [Better Stack uptime docs](https://betterstack.com/docs/uptime/) · [UptimeRobot help](https://uptimerobot.com/help/) |
| **11. Security, privacy, legal** | [OWASP Top 10](https://owasp.org/Top10/) · [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) · [OWASP Cheat Sheets](https://cheatsheetseries.owasp.org) · [PortSwigger Web Security Academy](https://portswigger.net/web-security) (free, hands-on labs) · [MDN Web Security](https://developer.mozilla.org/en-US/docs/Web/Security) · [MDN HTTP Observatory](https://developer.mozilla.org/en-US/observatory) (scan your headers) · [W3C WAI tutorials](https://www.w3.org/WAI/tutorials/) · [web.dev Learn Accessibility](https://web.dev/learn/accessibility) |
| **12. Beta and launch** | [Grafana k6: get started](https://grafana.com/docs/k6/latest/get-started/) (load testing) · [PageSpeed Insights](https://pagespeed.web.dev) · [web.dev Learn Performance](https://web.dev/learn/performance) |
| **13. Day-2 operations** | [Google SRE books](https://sre.google/books/) (free online) · [The Site Reliability Workbook](https://sre.google/workbook/table-of-contents/) · [Atlassian incident management guides](https://www.atlassian.com/incident-management) |

## Deep dives by topic

### Frontend performance for Ethiopian mobile users
- [web.dev Learn Performance](https://web.dev/learn/performance): images, fonts, JavaScript cost, Core Web Vitals
- [web.dev Learn PWA](https://web.dev/learn/pwa): offline support and the app shell (for shutdowns and weak networks)
- [PageSpeed Insights](https://pagespeed.web.dev): test real pages; use the mobile results

### Backend, database and realtime
- [PostgreSQL documentation](https://www.postgresql.org/docs/current/) and [Use The Index, Luke](https://use-the-index-luke.com)
- [Socket.IO: using multiple nodes](https://socket.io/docs/v4/using-multiple-nodes/) (needed for Level 2)
- [BullMQ docs](https://docs.bullmq.io) (queues and workers)
- [roadmap.sh Backend roadmap](https://roadmap.sh/backend)

### DevOps, CI/CD and reliability
- [GitHub Skills](https://skills.github.com), [GitHub Actions docs](https://docs.github.com/en/actions)
- [Docker: get started](https://docs.docker.com/get-started/)
- [Google SRE books](https://sre.google/books/): read "Service Level Objectives", "Monitoring Distributed Systems" and "Postmortem Culture" first
- [Microsoft Learn: get started with DevOps](https://learn.microsoft.com/en-us/training/paths/az-400-get-started-devops-transformation-journey/) (free, vendor-neutral concepts)
- [The Missing Semester (MIT)](https://missing.csail.mit.edu): shell, Git, debugging, automation

### Security
- [PortSwigger Web Security Academy](https://portswigger.net/web-security): the best free hands-on course. Do the labs on authentication, access control and SSRF.
- [OWASP Top 10](https://owasp.org/Top10/), [ASVS](https://owasp.org/www-project-application-security-verification-standard/), [Cheat Sheets](https://cheatsheetseries.owasp.org)
- [roadmap.sh Cyber Security](https://roadmap.sh/cyber-security)

### Scaling to millions (Levels 2 and 3)
- [System Design Primer](https://github.com/donnemartin/system-design-primer) (free, GitHub) and [roadmap.sh System Design](https://roadmap.sh/system-design)
- [AWS Skill Builder](https://skillbuilder.aws) (many free courses, including Cloud Practitioner Essentials) and the [AWS Well-Architected Framework](https://aws.amazon.com/architecture/well-architected/)
- [Terraform tutorials](https://developer.hashicorp.com/terraform/tutorials) (infrastructure as code, Level 3)
- [Kubernetes tutorials](https://kubernetes.io/docs/tutorials/): only if Level 3 ever needs it; the blueprint uses ECS, not Kubernetes
- [Stripe Connect docs](https://docs.stripe.com/connect) (marketplace payouts, global)

### General full-stack foundations (if you want a structured course)
- [CS50's Web Programming (Harvard)](https://cs50.harvard.edu/web/): free, a strong foundation in web architecture, SQL, security and scaling
- [freeCodeCamp](https://www.freecodecamp.org/learn): free certifications, including back-end and APIs
- [DigitalOcean community tutorials](https://www.digitalocean.com/community/tutorials): clear step-by-step server, Nginx, Postgres and Linux guides

## What to learn before each budget level

| Before | Learn | Time (rough) |
|---|---|---|
| **Level 1** | Twelve-Factor · Cloudflare DNS/SSL basics · Supabase production checklist and backups · GitHub Actions and environments · Sentry setup · OWASP Top 10 | 2–3 weeks part-time |
| **Level 2** | Socket.IO multiple nodes · BullMQ workers · Postgres indexes and read replicas · k6 load testing · SRE: SLOs, on-call, postmortems | 3–4 weeks part-time |
| **Level 3** | System design · AWS Skill Builder essentials + Well-Architected · Terraform · advanced SRE (Site Reliability Workbook) | 2–3 months, or hire an experienced SRE |

## Paid options (only if a free resource isn't enough)

- **(paid)** Udemy, Frontend Masters, Pluralsight or KodeKloud have good DevOps, AWS and Next.js courses. Pick a recent course (2025–2026) with a high rating and an instructor who shows production deployment, not only local development.
- **(paid)** Certifications (for example AWS Certified Solutions Architect) are worth it only around Level 3 or when hiring proves you need them.

> **✅ My recommendation (study plan for the next 4 weeks, about 1 hour a day):**
> - **Week 1:** Twelve-Factor, the Cloudflare learning paths (DNS and SSL), and GitHub Skills for Actions.
> - **Week 2:** the Supabase production checklist and backups, the Render docs, and Next.js deploying plus its production checklist.
> - **Week 3:** PortSwigger Academy (authentication and access-control labs), the OWASP Top 10, and Sentry setup.
> - **Week 4:** k6 get started, web.dev Learn Performance, and the SRE book chapters on SLOs and postmortems.
>
> By week 4 you'll understand every step of lessons 0–13.
