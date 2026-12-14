# GitHub Repository Secrets Setup (moved)

> **Last updated:** 2026-12-09
> **Status:** Pointer. This page listed 7 secrets; the workflows use more
> (`JOBS_SECRET`, `DEMO_DATABASE_URL`, the backup and storage-backup secrets),
> and it gave the wrong `DATABASE_URL` mode (audit NB-016, NB-159).

What moved where:

| Former section | Now in |
|---|---|
| Critical and optional secrets, copy-paste table, secrets to remove | [docs/operations/ENVIRONMENT_VARIABLES.md § GitHub Actions secrets](docs/operations/ENVIRONMENT_VARIABLES.md#github-actions-secrets) (every secret, which workflow uses it) and § Removed |
| How to add each secret, verification, test, troubleshooting | [docs/operations/DEPLOYMENT.md](docs/operations/DEPLOYMENT.md) § 7 step 10 and § 8 |

CI fails when a workflow uses a secret the reference does not list
(`node scripts/check-env-reference.cjs`).
