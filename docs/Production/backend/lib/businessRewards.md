# backend/lib/businessRewards

Last reviewed: 2027-01-02

**What:** counts each business's different customers and its reviews, and sets the rewards everybody sees (`businesses.reward_customers`,
`businesses.reward_highly_rated`). Nothing else may write those columns.

**When:** the daily job `business-rewards` counts every business (`countBusinessRewards`). `setRewardRemoved` counts one business at once, when an
admin takes a reward away or gives it back. An advisory lock lets one count run at a time, so a daily run that began earlier cannot put a removed
reward back.

**Who counts:** buyers with an account and a `completed` order. Left out: the owner, seed and demo accounts, guests.

**Table:** `business_rewards` (`backend/db/migrate154.js`). **Endpoint:** `backend/routes/businessRewards.ts`. **Contract:** `docs/backend/API.md`.
**Test:** `backend/test/db/businessRewards.db.test.js`. **Decision:** DECISIONS 2027-01-02, "Rewards a business earns".
