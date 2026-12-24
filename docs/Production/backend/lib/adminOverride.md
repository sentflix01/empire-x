# backend/lib/adminOverride

## 1. What is this?

**Shared backend library.** Writes an audit entry each time an admin uses admin powers on someone else's data
(audit NB-505, 2026-12-19).

## 2. Why does it exist?

About 50 owner checks let an admin through on `role === 'admin'` alone. That skipped the two-factor rule of
`requireAdmin` (audit F-017), and nothing recorded what the admin did. They now use `isAdminWithMfa`
(`lib/adminMfa.ts`), and each one that lets an admin act for an owner calls `recordAdminOverride`.

## 3. What does it do?

`recordAdminOverride(req, owners)` does nothing for an owner, or for a caller who is not an admin with two-factor
where required. Otherwise it writes `audit_logs` with:
- `action = 'admin.override'`
- `entity_type` = the route (`/api/posts/:id`)
- `entity_id` = the first route parameter
- `metadata = { method, owner_ids }`

It never throws and never delays the answer. `lib/roomTypes.ts isOwnerOrAdmin` calls it too.

Since 2026-12-21 (audit NB-056) it is also called by `routes/businesses.ts` (`loadOwnedBusiness`, `loadManagedBusiness`),
`routes/publishAcknowledgements.ts`, `routes/directOrders.ts` (`orderForUser`, for an admin who is not the buyer or
seller), `routes/messages.ts` (`loadForMember`, for a site admin opening a chat they are not in, reads included) and
the business or website links in `routes/products.ts` and `routes/showrooms.ts`. `backend/__tests__/adminAuditCoverage.test.ts`
fails when an admin mutation route writes no audit entry.

## 4. What does it touch?

**Source:** `backend/lib/adminOverride.ts`. **Used by:** most owner-or-admin routes (posts, profiles,
notifications, products, variants, coupons, showrooms, delivery, returns, reviews, stories, messages) and
`isOwnerOrAdmin`. **Tests:** `backend/test/db/auditMediumBatch4.db.test.js`.
