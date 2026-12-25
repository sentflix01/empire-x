/**
 * migrate136.js — Loyalty card section (Pro, DECISIONS 2026-12-24).
 *
 * loyalty_cards: one card per customer and business, made when the customer asks
 * for it. It keeps the rule the customer saw (how many orders, which reward) until
 * the reward is given. Stamps are not stored: they are counted from the customer's
 * confirmed orders, so a cancelled or refunded order takes its stamp back.
 * loyalty_rewards: rewards the business gave. loyalty_used_orders: the orders each
 * one used, so an order never counts twice.
 * New tables only. Idempotent. Rollback:
 *   DROP TABLE loyalty_used_orders; DROP TABLE loyalty_rewards; DROP TABLE loyalty_cards;
 */
module.exports = async function migrate136(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS loyalty_cards (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      needed      INTEGER NOT NULL CHECK (needed BETWEEN 2 AND 20),
      reward      TEXT NOT NULL CHECK (char_length(reward) BETWEEN 1 AND 200),
      min_total   NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (min_total >= 0),
      told_at     TIMESTAMPTZ,
      joined_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (business_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_loyalty_cards_user ON loyalty_cards (user_id);

    CREATE TABLE IF NOT EXISTS loyalty_rewards (
      id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      card_id   UUID NOT NULL REFERENCES loyalty_cards(id) ON DELETE CASCADE,
      needed    INTEGER NOT NULL,
      reward    TEXT NOT NULL,
      min_total NUMERIC(12,2) NOT NULL DEFAULT 0,
      given_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_loyalty_rewards_card ON loyalty_rewards (card_id, given_at DESC);

    CREATE TABLE IF NOT EXISTS loyalty_used_orders (
      order_id  UUID PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
      reward_id UUID NOT NULL REFERENCES loyalty_rewards(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_loyalty_used_reward ON loyalty_used_orders (reward_id);
  `);
  console.log('✅ migrate136: loyalty_cards, loyalty_rewards, loyalty_used_orders');
};
