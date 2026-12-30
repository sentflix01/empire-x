# backend/lib/fileUses

## 1. What is this?

**Shared backend library.** Finds which uploaded files other content still uses (DECISIONS 2026-12-23).

## 2. Why does it exist?

Deleting an account must not break another person's post, shop or chat, or remove evidence a moderation case needs.

## 3. What does it do?

`filesInUse(refs, ownerId)` returns the references still in use, each with one other account that uses it (`null` when
only the person's own kept evidence does). Call it after the account's own content was deleted.
- Posts, stories and photo or file messages count whoever wrote them: what is left of the person's own was kept on
  purpose.
- Profiles, businesses, websites, products, events, courses, rooms and tours count only when they are someone else's,
  or when a report, removal or hold keeps that website or product.
- Return request photos, group photos and files of an active evidence hold always count.

The query runs with Postgres's JIT compilation off (28 Dec 2026): compiling it took over 2 seconds once the tables held
tens of thousands of rows, and could pass the 10-second statement limit, which left a deleted account's photos for a later retry.

It reads whole tables, which is acceptable because account deletion is rare. Add a new photo column here and to the
next ledger migration.

## 4. What does it touch?

**Source:** `backend/lib/fileUses.ts`. **Used by:** `lib/storedFiles.ts`. **Tests:**
`backend/test/db/uploadOwnership.db.test.js`.
