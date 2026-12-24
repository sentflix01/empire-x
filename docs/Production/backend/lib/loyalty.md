# backend/lib/loyalty

> Last reviewed: 2026-12-24

**What:** the Loyalty card website section (Pro). `loyaltyRule` reads the rule from the section, `takeCard` and
`dropCard` are the customer's, `listCards`, `giveReward` and `undoReward` the owner's, and `tellWhenFull` runs after an
order is confirmed (`routes/directOrders.ts`, `routes/orders.ts`) or a reward is given, and tells the customer once per card.

**Rules:** stamps are counted from `orders` each time (`COUNTED_ORDERS_SQL`), so a refund takes its stamp back. An order
used by a reward is in `loyalty_used_orders` and never counts again. The card keeps its rule until the reward is given.

**Tables:** `backend/db/migrate136.js`. **Routes:** `backend/routes/loyalty.ts`. **Test:**
`backend/test/db/loyalty.db.test.js`. **Decision:** DECISIONS 2026-12-24, "Loyalty card section".
