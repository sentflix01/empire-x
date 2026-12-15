# Deployment Variables Checklist (moved)

> **Last updated:** 2026-12-09
> **Status:** Pointer. This checklist repeated the environment reference and
> had drifted from it (audit NB-158, NB-159): it listed dead variables, marked
> R2 as required, missed `SUPABASE_*`, `JOBS_SECRET`, `DEMO_*` and others, and
> gave the wrong Node.js version and Render runtime.

What moved where:

| Former section | Now in |
|---|---|
| 1. GitHub Actions secrets (incl. secrets to remove) | [docs/operations/ENVIRONMENT_VARIABLES.md § GitHub Actions secrets](docs/operations/ENVIRONMENT_VARIABLES.md#github-actions-secrets) and § Removed |
| 2. Render backend variables | [ENVIRONMENT_VARIABLES.md § Backend (Render)](docs/operations/ENVIRONMENT_VARIABLES.md#backend-render) |
| 3. Vercel frontend variables and project settings | [ENVIRONMENT_VARIABLES.md § Frontend](docs/operations/ENVIRONMENT_VARIABLES.md#frontend-vercel), [docs/operations/VERCEL_SETUP.md](docs/operations/VERCEL_SETUP.md) |
| 4. Supabase connection URL strategy, keep-alive | [ENVIRONMENT_VARIABLES.md § Database](docs/operations/ENVIRONMENT_VARIABLES.md#database) (CI migrations use the session pooler, port 5432) |
| Step-by-step setup, verification, common issues | [docs/operations/DEPLOYMENT.md](docs/operations/DEPLOYMENT.md) § 7 and § 8 |

CI checks the reference against the code (`node scripts/check-env-reference.cjs`).
