# backend/lib/memberships

> Last reviewed: 2026-12-24

**What:** the Memberships website section (Pro). `membershipPlans` reads the plans a customer can order, `membershipsOf`
is the customer's view, `listMembers` the owner's. `startMembership` runs when the seller confirms the payment
(`routes/directOrders.ts`), `tellMembershipEnded` when the seller cancels it (`routes/orders.ts`), and
`sendMembershipReminders` every 15 minutes (job `membership-reminders`).

**Rules:** one row per paid period, keyed by its order. A period counts while its order is not cancelled or refunded. A new
period starts when the current one of the same plan ends. The job also starts paid periods that a fault left without
dates, and completes the orders of periods that are over.

**Table:** `backend/db/migrate137.js`. **Routes:** `backend/routes/memberships.ts`, `POST /api/direct-orders/memberships`.
**Test:** `backend/test/db/memberships.db.test.js`. **Decision:** DECISIONS 2026-12-24, "Memberships section".
