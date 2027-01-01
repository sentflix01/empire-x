/**
 * migrate151.js — The language an account uses, for emails to sellers (owner, 1 Jan 2027; DECISIONS 2027-01-01
 * "Seller emails in the seller's language").
 *
 * An email about an order reaches its seller when they are not there to ask. The app saves the language they chose
 * (PUT /api/auth/language). NULL (not known yet) means English. Cleared when the account is deleted.
 *
 * Additive; safe to run again. Rollback: ALTER TABLE users DROP COLUMN IF EXISTS language;
 */
module.exports = async function migrate151(pool) {
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS language TEXT CHECK (language IN ('en','am'))`);
  console.log('✅ migrate151: users.language');
};
