# backend/lib/accountDeletionSummary

## 1. What is this?

**Shared backend library.** Says what deleting an account would do, before the person decides (DECISIONS 2026-12-23,
part 4).

## 2. Why does it exist?

Deletion happens at once and cannot be undone. A seller should know that customers still hold unused gift cards.

## 3. What does it do?

`accountDeletionSummary(userId)` reads and changes nothing. It returns what stops the deletion, how many businesses,
websites and listings go, whether a paid plan is running, the person's own running memberships and loyalty
cards, and totals of gift cards that are not expired or used up.

## 4. What does it touch?

**Source:** `backend/lib/accountDeletionSummary.ts`. **Used by:** `GET /api/auth/me/deletion-summary`
(`routes/auth.ts`). **Tests:** `backend/test/db/accountDeletionSummary.db.test.js`,
`frontend-next/e2e/delete-account.spec.ts`.
