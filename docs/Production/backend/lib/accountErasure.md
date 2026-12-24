# backend/lib/accountErasure

## 1. What is this?

**Shared backend library.** Finishes an account deletion after the database change is saved.

## 2. Why does it exist?

Storage and Stripe can fail or be slow. A failure must not lose a file or leave a card being charged.

## 3. What does it do?

- `finishErasure(userId)`: called by the delete request. Cancels the Stripe plan and deletes queued files for up to 5
  seconds. Never throws.
- `startAccountErasure()`: runs the job every 15 minutes inside the production server, as well as the workflow.
- `runAccountErasure()`: the `account-erasure` job, every 15 minutes. Does what is left, erases shop content whose case
  ended, and returns counts, with `waiting` and `stuck` (5 or more tries) files.

Only accounts with an `account_erasures` row are touched, so accounts deleted before `migrate134.js` are not.

## 4. What does it touch?

**Source:** `backend/lib/accountErasure.ts`. **Used by:** `routes/auth.ts`, `routes/admin.ts`, `routes/internalJobs.ts`, `index.ts`. **Tables:** `account_erasures`, `account_erasure_files`. **Tests:** `backend/test/db/accountErasure.db.test.js`.
