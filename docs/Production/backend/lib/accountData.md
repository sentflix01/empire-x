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

### Data map and export notes (audit NB-037, NB-316, 2026-12-20)

- The export and deletion lists come from `lib/userDataMap.ts` (`EXPORT_TABLES`, `DELETE_TABLES`). An export entry can name columns, so secrets (TOTP keys, code hashes) are never exported.
- `exportAccountData` returns `export_notes { row_limit_per_list, truncated, more }`; `EXPORT_ROW_LIMIT` is 10,000 rows per list.
- `anonymizeAccount` also deletes business reviews that are not kept as evidence (and recalculates the ratings), deletes pending bids and clears the bidder's name on other bids, and unpublishes or closes the person's courses, events, jobs and open tasks. CV files of job applications are deleted after commit with the other files.

## 4. What does it touch?

**Source:** `backend/lib/accountData.ts`
