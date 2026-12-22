# Nodbusiness — Engineering Handbook

> This is the operating manual for Nodbusiness. Treat it as seriously as the source code.
> Every important decision, system design, and operational procedure lives here.
> **Last updated:** 2026-12-22
> **Live stack:** Render (backend) · Vercel (frontend) · Supabase (PostgreSQL + Storage) · Upstash Redis (optional) · Gmail SMTP email (Resend when configured) · Gemini AI (OpenAI or Anthropic selectable with `AI_PROVIDER`; backup via `AI_FALLBACK_PROVIDER`). Check `GET /health` → `services` for what is active; see [infrastructure/CURRENT_STATE.md](infrastructure/CURRENT_STATE.md).

For a task-oriented index, document register, source precedence, glossary, and
cross-cutting decisions, start with [`project-brain/README.md`](../project-brain/README.md).
The handbook remains the canonical home for detailed engineering, product,
and operations guidance.

---

## Start Here

New to the project? Read in this order:

1. `docs/product/NORTH_STAR.md` — Why Nodbusiness exists
2. `docs/ONBOARDING.md` — Get your dev environment running in 30 minutes
3. `docs/architecture/C4.md` — Understand the full system
4. `docs/architecture/ADR.md` — Understand why decisions were made
5. `docs/ENGINEERING_STANDARDS.md` — Rules everyone follows

---

## Folder Structure

Top-level pages: `README.md` (you are here), `ONBOARDING.md`, `ENGINEERING_STANDARDS.md`,
`SOP.md`, `ACRONYMS.md`, `DOCUMENTATION_AUDIT.md`, `PRODUCTION_READINESS_SCORECARD.md`.
The docs freshness report (`DOCS_FRESHNESS.md`) is no longer committed: run
`npm run docs:freshness` from the repository root to write it locally. For a task-oriented index of every page, use
[`project-brain/README.md`](../project-brain/README.md).

| Folder | What it holds | Markdown pages (2026-12-05; `Production/` and `log-report/` 2026-12-10) |
|---|---|---|
| [`Production/`](Production/) | Module notes: about 142 hand-written, the rest generated placeholders. Restored 2026-12-10, no longer regenerated; the code wins (see its README) | 779 |
| [`log-report/`](log-report/) | One generated page per commit up to 2026-11-24. Restored 2026-12-10, no longer generated; use `git log` for later history | 862 |
| [`architecture/`](architecture/) | ADRs, C4, sequence diagrams, ERD, threat model, data flow | 10 |
| [`backend/`](backend/) | API reference (generated), API conventions, live events, database, security | 7 |
| [`best-practice/`](best-practice/) | Engineering reading, not rules (the rules are in `ENGINEERING_STANDARDS.md`) | 7 |
| [`brand/`](brand/) | Brand and voice guidelines | 5 |
| [`compliance/`](compliance/) | Privacy, data governance, SOC 2 roadmap (draft; counsel review pending) | 9 |
| [`decisions/`](decisions/) | Product and platform decision records | 8 |
| [`finance/`](finance/) | Financial model and controls (figures pending owner rebuild). **Confidential: do not copy to the production clone** | 3 |
| [`frontend/`](frontend/) | Components and state management | 2 |
| [`growth/`](growth/) | Growth, monetization, internationalisation | 5 |
| [`infrastructure/`](infrastructure/) | Current state, hosting, scaling, DR, CI/CD | 19 |
| [`investor/`](investor/) | Pitch, investor communications, valuation (see model-correction banners). **Confidential: do not copy to the production clone** | 16 |
| [`legal/`](legal/) | Terms, privacy, cookie policy (counsel review pending) | 8 |
| [`operations/`](operations/) | Deployment, monitoring, runbooks, backups, incidents, technical debt | 14 |
| [`patent/`](patent/) | Patent concepts and trade-secret register (nothing filed). **Confidential: do not copy to the production clone** | 11 |
| [`people/`](people/) | Culture, hiring, compensation (drafts). **Confidential: do not copy to the production clone** | 9 |
| [`product/`](product/) | North star, PRD, roadmap, feature flags, design system | 14 |
| [`strategy/`](strategy/) | Improvement plans per version (not the source of truth for current behaviour) | 92 |
| [`support/`](support/) | Customer support framework and macros | 2 |
| [`trust-safety/`](trust-safety/) | Moderation, abuse reporting, safety policies | 10 |

## The Five Operating Systems of Nodbusiness

Nodbusiness is five operating systems working together.

### 1. Product OS — How ideas become features

```text
Idea → Research → PRD → Design → Development → Testing → Deployment → Analytics → Improvement
```

### 2. Engineering OS — How code moves to production

```text
Task → Code → Pull Request → Code Review → Tests → Deployment → Monitoring → Feedback
```

### 3. Business OS — How money flows

```text
User → Purchase → Payment → Revenue → Taxes → Profit → Reinvestment
```

### 4. People OS — How teammates become productive

```text
Hire → Onboard (this handbook) → First task → Code review → Ownership → Leadership
```

### 5. Learning OS — How the company improves

```text
Metrics → Problems → Experiments → Results → Knowledge → Better decisions
```

---

## Definition of Done

A feature is not done until all of these are true:

- [ ] Code written and reviewed
- [ ] Tests passing (unit + integration)
- [ ] Security reviewed (auth check, input validation, ownership check)
- [ ] Performance checked (no N+1 queries, no blocking operations)
- [ ] Accessibility verified (keyboard, ARIA, color contrast)
- [ ] Documentation updated (API docs if new endpoint, ADR if architectural change)
- [ ] Monitoring added (errors tracked in Sentry)
- [ ] Feature flag configured (if gradual rollout)
- [ ] Product approved

---

## Engineering Principles

1. **Simplicity over cleverness** — Write code the next developer can understand
2. **Security by default** — Auth checks, input validation, parameterized queries on every endpoint
3. **Automate repetitive work** — If you do it twice, automate it
4. **Measure before optimizing** — Use data, not assumptions
5. **Document important decisions** — ADR for every major technical choice
6. **Build for users, not trends** — Technology serves the product
7. **Every feature behind a flag** — Gradual rollout reduces risk
8. **Every deployment is reversible** — Migrations must be backwards-compatible
9. **No secrets in Git** — Environment variables only
10. **APIs are versioned** — Never break existing integrations silently

---

## Architecture Review Questions

Before implementing a major feature, answer these:

- Does it fit the product vision (see North Star)?
- Is it secure?
- Is it scalable?
- Is it maintainable?
- Can it be tested?
- Can it be monitored?
- Does it introduce unnecessary complexity?
- Does it need an ADR?

---

## Quick Reference

| I want to... | Go to |
|---|---|
| Get started as a new developer | `ONBOARDING.md` |
| Understand why a decision was made | `architecture/ADR.md` |
| See the system architecture | `architecture/C4.md` |
| See how login/payment/chat works | `architecture/SEQUENCE_DIAGRAMS.md` |
| Understand the database | `architecture/ERD.md` |
| Know the security model | `architecture/THREAT_MODEL.md` |
| Look up an API endpoint | `backend/API_REFERENCE.md`; examples in `backend/API.md` |
| Look up a live (Socket.IO) event | `backend/SOCKET_EVENTS.md` |
| Change or retire an endpoint | `architecture/API_VERSIONING.md` |
| Read the product numbers | `product/NORTH_STAR.md` (`npm run metrics`) |
| Add a new migration | `backend/DATABASE.md` |
| Know the frontend patterns | `frontend/COMPONENTS.md` |
| Understand state management | `frontend/STATE_MANAGEMENT.md` |
| Know why Nodbusiness exists | `product/NORTH_STAR.md` |
| Know what to build next | `product/ROADMAP.md` |
| Write a feature spec | `product/PRD.md` |
| Deploy to production | `operations/DEPLOYMENT.md` (one-time steps for audit batches 2–33: `operations/DEPLOY_2026-12-22.md`) |
| See current live state | `infrastructure/CURRENT_STATE.md` |
| See all cloud providers | `infrastructure/CLOUD_PROVIDERS.md` |
| See all env variables | `operations/ENVIRONMENT_VARIABLES.md` |
| Set up monitoring | `operations/MONITORING.md` |
| Respond to an incident | `operations/RUNBOOKS.md` |
| Answer a personal data request | `operations/DATA_REQUESTS.md` |
| Disaster recovery | `infrastructure/DISASTER_RECOVERY.md` |
| Set up backups | `operations/BACKUPS.md` |
| See CI/CD pipeline | `infrastructure/CI_CD_PIPELINE.md` |
| See cost breakdown | `infrastructure/COST_BREAKDOWN.md` |
| Understand known issues | `operations/TECHNICAL_DEBT.md` |
| Know coding standards | `ENGINEERING_STANDARDS.md` |
