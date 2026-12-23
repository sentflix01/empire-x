# Audit of open work on GitHub — 2026-12-22

Non-authoritative work note (see `note/README.md`). It covers pull requests, issues, branches and scheduled workflow
runs. There are no open issues, and no `TODO` or `FIXME` markers in the app code.

## Main finding: there is no working backup

| Workflow | What GitHub shows | What really happens |
|---|---|---|
| Scheduled jobs, `database-backup` | red once a day | HTTP 500 on all 13 daily runs since 10 December |
| Daily Storage Backup | green | skips itself: its Actions secrets are missing |
| Weekly Restore Drill | green | skips itself: its Actions secrets are missing |

**Likely cause of the 500, fixed here:** `backup-database.js` rewrote every Supabase pooler address, also
`BACKUP_DATABASE_URL`, to `db.<ref>.supabase.co`. On the free plan that host is
[IPv6 only](https://supabase.com/docs/guides/database/connecting-to-postgres), and our docs record that Render has no
outbound IPv6. The script now uses the pooler's session mode (port 5432, IPv4). Also fixed:
`?pgbouncer=true&sslmode=require` lost its `?`, and a dump now counts only when `pg_dump` exits with 0.

**Not confirmed:** the real error is only in the live database. Read it with:

```sql
SELECT value, updated_at FROM app_settings WHERE key = 'last_database_backup';
```

A missing bucket is not the cause of the 500: `main` answers 200 (`not_durable`) for that. The bucket and its variables
are still needed for a durable backup ([BACKUPS.md](../../docs/operations/BACKUPS.md)).

## Second finding: email probably times out

`showroom-digests` took 121 s when one site was neither sent nor skipped, and 483 s with about four, so about 120 s
each: nodemailer's default connection timeout. Some runs passed the 20-minute limit. Sign-in codes and password resets
use the same mailer. Pull request 479 lowers the timeout to 10 s, but does not explain why the mail server does not
answer. Check the `SMTP_*` settings in Render, and whether the Render plan allows outbound SMTP.

## Pull requests

| Pull request | State | Recommendation |
|---|---|---|
| 337, 438, 439 (Dependabot) | tested together on today's `main`: type checks, lint, 1,325 backend and 3,589 frontend tests, build, CSS check pass; 0 known high vulnerabilities. Database and browser tests were not run on the combination | merge |
| 483 (security, backup address) | open | merge before 479, so the backup can work |
| 481 (website history) | open; conflicts with 479 in 12 files, with 483 in 2 | merge when green |
| 479 (audit batches 2 to 33) | two CodeQL jobs fail because GitHub's default code scanning setup is on; conflicts with 481 and 483 | only after a backup works |

## Branches without a pull request

| Branch | Result |
|---|---|
| `claude/gallant-keller-9znqy5` | new work of 22 December (subscription plans); no pull request yet |
| `claude/blissful-faraday-8pqu58` | unmerged: production guide, about 1,170 lines of docs in `folder/guide/` |
| `claude/laughing-bardeen-76gay4` | unmerged: performance work of 10 November, 710 commits behind; compare again before reuse |
| `claude/sweet-volta-a7tv90` | unmerged: another edition of `audit-report/` |
| `feat/promo-amharic-voiceover` | unmerged: voice-over generator for the promo video |
| `docs-sync` | unmerged: automatic log-report pages of 9 December |
| `claude/relaxed-cerf-timx7a` | replaced: 479 has its own fix (`safeFetch.ts`) |
| `claude/lucid-allen-2zbf1e` | replaced: the Spotlight panel now has a Save button |
| `claude/quirky-tesla-dc6wob`, `claude/intelligent-dijkstra-gzfti6` | replaced by stronger location privacy in `main` |
| `claude/eager-thompson-2njpk8`, `claude/feed-banner-video-behind-text` | already in `main` |

Older `feat/*` and `fix/*` branches from September to November were only compared line by line, not reviewed. No branch
was deleted.
