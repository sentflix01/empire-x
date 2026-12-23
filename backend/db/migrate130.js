/**
 * migrate130.js — one reminder before an order with a reported payment closes
 * (DECISIONS 2026-12-22, "Payment reports reach the seller by push and email").
 *
 * orders.payment_reminder_sent_at records that the seller was told the closing
 * time in the last day, so lib/paymentReportAlerts.ts sends it once.
 *
 * Nullable without a default: no table rewrite. The code that is live before
 * this change ignores the column. Idempotent.
 * Rollback: ALTER TABLE orders DROP COLUMN payment_reminder_sent_at;
 */
module.exports = async function migrate130(pool) {
  await pool.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_reminder_sent_at TIMESTAMPTZ');
  console.log('✅ migrate130: payment report reminder');
};
