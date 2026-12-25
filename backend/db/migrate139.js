/**
 * migrate139.js — Gift terms are saved on the order (QA pass 2 D-3, DECISIONS 2026-12-25).
 *
 * A gift order keeps the terms the buyer saw when they ordered: the kind, the value of a
 * gift card or the visits of a package, and how many days the code is valid. The code is
 * issued from these when the owner confirms the payment, so editing the offer in between
 * no longer changes what the buyer gets. The name and currency are already on the order
 * (product_title, currency). Open gift orders without a code are backfilled from their
 * offer as it is now.
 * Additive columns and a one-time backfill. Idempotent.
 * Rollback: ALTER TABLE orders DROP COLUMN IF EXISTS gift_kind, DROP COLUMN IF EXISTS gift_value,
 *           DROP COLUMN IF EXISTS gift_visits, DROP COLUMN IF EXISTS gift_valid_days;
 */
module.exports = async function migrate139(pool) {
  await pool.query(`
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS gift_kind TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS gift_value NUMERIC(12,2);
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS gift_visits INTEGER;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS gift_valid_days INTEGER;
    UPDATE orders o SET gift_kind = g.kind, gift_value = g.value, gift_visits = g.visits, gift_valid_days = g.valid_days
      FROM gift_offers g
     WHERE g.id = o.gift_offer_id AND o.product_type = 'gift' AND o.gift_kind IS NULL
       AND NOT EXISTS (SELECT 1 FROM gift_codes c WHERE c.order_id = o.id);
  `);
  console.log('✅ migrate139: gift terms saved on the order');
};
