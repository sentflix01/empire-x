/**
 * migrate148.js — The language a gift card buyer used when ordering (owner, 1 Jan 2027; DECISIONS 2027-01-01
 * "Gift card emails in the buyer's language").
 *
 * The code is emailed later, when the business confirms the payment, so the language is kept with the order.
 * NULL (older orders, every other kind of order) means English. Cleared when the buyer deletes their account.
 *
 * Additive; safe to run again. Rollback: ALTER TABLE orders DROP COLUMN IF EXISTS buyer_language;
 */
module.exports = async function migrate148(pool) {
  await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS buyer_language TEXT CHECK (buyer_language IN ('en','am'))`);
  console.log('✅ migrate148: orders.buyer_language');
};
