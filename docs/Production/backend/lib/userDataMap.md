# backend/lib/userDataMap.ts

## 1. What is this?

**Data map.** Every table and column that refers to an account, with what "Download my data" and "Delete my account" do with it, and why.

## 2. Why does it exist?

Audit NB-037: the export and deletion lists were written by hand and had missed tables (business reviews, job applications, plan payments, two-step sign-in, mutes and more). Deleting an account keeps the users row (it is anonymized), so `ON DELETE CASCADE` never runs and every table must be handled on purpose.

## 3. What does it do?

`USER_DATA_MAP` has one entry per `[table, column]`:

- `export`: `true` (all columns), a column list (to leave out secrets and staff notes), or absent (with the reason);
- `erase`: `delete`, `custom` (its own step in `anonymizeAccount`) or `keep`;
- `why`: the reason, for reviewers and counsel.

`DELETE_TABLES` and `EXPORT_TABLES` are derived from it and used by `lib/accountData.ts`.

## 4. What does it touch?

Test: `backend/test/db/auditMediumBatch14.db.test.js` reads every foreign key to `users` from the database catalogue and fails when one is not in the map. Decision: `project-brain/DECISIONS.md`, 2026-12-20 (account data map).

**Source:** `backend/lib/userDataMap.ts`
