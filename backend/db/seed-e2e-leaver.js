/**
 * Creates one new seller for the browser test that deletes an account
 * (frontend-next/e2e/delete-account.spec.ts, DECISIONS 2026-12-23, part 4):
 * a published website, a product nobody ordered, a product the E2E buyer
 * bought, and a gift card with money left. The test uses the account up, so
 * every run (and every retry) makes its own. Local databases only, with the
 * same guard as seed-e2e.js. Prints one line of JSON; the password is
 * E2E_TEST_PASSWORD and is never printed.
 */
require('dotenv').config({ quiet: true, path: require('path').join(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { Pool } = require('pg');
const { validate } = require('./seed-e2e');

async function seedLeaver(env = process.env) {
  validate(env);
  const pool = new Pool({ connectionString: env.DATABASE_URL, max: 1 });
  const client = await pool.connect();
  const tag = crypto.randomBytes(5).toString('hex');
  const one = async (sql, params) => (await client.query(sql, params)).rows[0];
  try {
    await client.query('BEGIN');
    const buyer = await one('SELECT id FROM users WHERE email = $1', [env.E2E_TEST_EMAIL || 'e2e-buyer@nodbusiness.test']);
    if (!buyer) throw new Error('Run npm run seed:e2e first');
    const email = `e2e-leaver-${tag}@example.test`;
    const { id: userId } = await one(
      `INSERT INTO users (email, password_hash, full_name, role, is_verified, is_seed, is_demo, provider, age_confirmed_at)
       VALUES ($1, $2, 'E2E Leaver', 'user', TRUE, FALSE, FALSE, 'local', NOW()) RETURNING id`,
      [email, await bcrypt.hash(env.E2E_TEST_PASSWORD, 10)]);
    await client.query("INSERT INTO user_profiles (user_id, display_name, profile_type) VALUES ($1, 'E2E Leaver', 'personal')", [userId]);
    await client.query("INSERT INTO wallets (user_id, balance, currency) VALUES ($1, 0, 'ETB')", [userId]);
    const businessName = `E2E Leaving Shop ${tag}`;
    const { id: businessId } = await one(
      "INSERT INTO businesses (owner_id, business_name, business_category, visibility) VALUES ($1, $2, 'shop', 'public') RETURNING id", [userId, businessName]);
    await client.query(
      `INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end)
       VALUES ($1, 'premium', 'active', NOW(), NOW() + INTERVAL '30 days')`, [businessId]);
    const slug = `e2e-leaving-shop-${tag}`;
    await client.query(
      `INSERT INTO showrooms (owner_id, business_id, title, category, sections, status, slug)
       VALUES ($1, $2, $3, 'Business & Commerce', $4, 'published', $5)`,
      [userId, businessId, businessName, JSON.stringify([{ type: 'hero', title: businessName, subtitle: 'Hand-made cups' }]), slug]);
    const product = async (title) => (await one(
      `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category)
       VALUES ($1, $2, $3, 250, 'ETB', 10, 'active', 'food') RETURNING id`, [userId, businessId, title])).id;
    const unsoldId = await product('E2E unsold cup');
    const soldId = await product('E2E sold cup');
    const { id: orderId } = await one(
      `INSERT INTO orders (buyer_id, seller_id, business_id, product_id, product_title, total_price, status)
       VALUES ($1, $2, $3, $4, 'E2E sold cup', 250, 'completed') RETURNING id`, [buyer.id, userId, businessId, soldId]);
    await client.query(
      `INSERT INTO gift_codes (business_id, kind, name, code_hash, code_last4, initial_value, balance, expires_at)
       VALUES ($1, 'gift_card', 'E2E gift card', $2, 'E2E1', 500, 350, NOW() + INTERVAL '90 days')`,
      [businessId, crypto.createHash('sha256').update(`e2e:${tag}`).digest('hex')]);
    await client.query('COMMIT');
    return { email, businessId, businessName, slug, unsoldId, soldId, orderId };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

if (require.main === module) {
  seedLeaver().then((account) => console.log(JSON.stringify(account))).catch((error) => {
    console.error(`E2E seed refused or failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { seedLeaver };
