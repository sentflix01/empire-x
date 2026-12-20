# backend/lib/accountData

<!-- AUTO-STUB  2026-10-15 — curate narrative below -->

## 1. What is this?

**Shared backend library.** Newly added module — narrative pending curation.

Size: roughly 186 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~186

### Audit logs (audit NB-089, 2026-12-20)

`anonymizeAccount` sets `audit_logs.actor_email` to NULL for the person's rows. The rows themselves stay until the `data-retention` job deletes them after a year.

## 4. What does it touch?

**Source:** `backend/lib/accountData.ts`
