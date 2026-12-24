# backend/lib/deletedAccountsCount

## 1. What is this?

**Shared backend library.** Counts the data deleted accounts still have.

## 2. Why does it exist?

Accounts deleted before `migrate134.js` kept their hidden shop. The owner needs the size of that before approving a
clean-up (DECISIONS 2026-12-23, choice 6).

## 3. What does it do?

`deletedAccountsCount()` runs one read-only query and returns totals, with no names or ids: `old` for accounts without an
`account_erasures` row, `waiting` for what the `account-erasure` job still has to finish.

## 4. What does it touch?

**Source:** `backend/lib/deletedAccountsCount.ts`. **Used by:** `GET /api/admin/deleted-accounts` (`routes/admin.ts`),
shown by `frontend-next/components/admin/DeletedAccountsPanel.tsx`. **Tests:**
`backend/test/db/deletedAccountsCount.db.test.js`, `frontend-next/test/admin/deletedAccountsPanel.test.tsx`.
