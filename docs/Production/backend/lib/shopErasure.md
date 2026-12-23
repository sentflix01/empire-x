# backend/lib/shopErasure

## 1. What is this?

**Shared backend library.** Erases a deleted account's website, products and business page (DECISIONS 2026-12-23, part 3).

## 2. Why does it exist?

Hiding the shop left its words and photos stored. Past orders, sold gift cards and open moderation cases still need some rows, so not everything can simply be deleted.

## 3. What does it do?

`eraseShop(db, userId)` runs in the caller's transaction and can run again. It deletes websites and listings nobody
ordered, empties the business and the listings orders point at, and skips reported, removed or held items. It returns
`pending` when something was skipped, otherwise `done`. The full list is in
[account deletion decisions](../../../../decisions/account-deletion-decisions.md).

A new table with shop content must be added here.

## 4. What does it touch?

**Source:** `backend/lib/shopErasure.ts`. **Used by:** `lib/accountData.ts` (deletion), `lib/accountErasure.ts` (job). **Tests:** `backend/test/db/accountErasure.db.test.js`.
