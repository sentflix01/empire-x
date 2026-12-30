'use strict';

/** Seed helpers for database-backed tests. Every row is tagged so tests clean up after themselves. */
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const pool = require('../../db/poolJsShim.cjs');

const tag = () => crypto.randomBytes(4).toString('hex');

/**
 * A verified test account. Its age is confirmed (minimum-age gate, migrate99)
 * unless `ageConfirmed: false` makes it an account from before the age check.
 */
async function createUser({ demo = false, ageConfirmed = true } = {}) {
  const t = tag();
  const { rows: [user] } = await pool.query(
    `INSERT INTO users (email, full_name, provider, is_verified, is_demo, age_confirmed_at)
     VALUES ($1, 'DB Test', 'local', TRUE, $2, CASE WHEN $3::boolean THEN NOW() END) RETURNING id, email`,
    [`dbtest-${t}@example.test`, demo, ageConfirmed],
  );
  await pool.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1, 'DB Test')`, [user.id]);
  return user;
}

/**
 * Adds business profiles (open defaults, newer) until a read without ORDER BY returns one of them instead of the
 * person's own profile, the case that used to decide their privacy. Rewriting the own row moves it behind them.
 */
async function addBusinessProfileReadFirst(userId) {
  const { rows: [own] } = await pool.query('SELECT id FROM user_profiles WHERE user_id=$1', [userId]);
  for (let i = 0; i < 100; i += 1) {
    await pool.query(
      `INSERT INTO user_profiles (user_id, display_name, profile_type, created_at) VALUES ($1, 'Shop', 'business', NOW() + INTERVAL '1 minute')`, [userId]);
    await pool.query('UPDATE user_profiles SET updated_at=NOW() WHERE id=$1', [own.id]);
    const { rows } = await pool.query('SELECT id FROM user_profiles WHERE user_id=$1 LIMIT 1', [userId]);
    if (rows[0].id !== own.id) return;
  }
}

/** A paid public business with a published site and an active product. */
async function createPublicBusiness(ownerId, { visibility = 'public', tier = 'pro' } = {}) {
  const t = tag();
  const { rows: [biz] } = await pool.query(
    `INSERT INTO businesses (owner_id, business_name, business_category, visibility) VALUES ($1, $2, 'shop', $3) RETURNING id`,
    [ownerId, `DB Test Shop ${t}`, visibility],
  );
  await pool.query(
    `INSERT INTO business_subscriptions (business_id, tier, status, current_period_start, current_period_end)
     VALUES ($1, '${tier}', 'active', NOW(), NOW() + INTERVAL '30 days')`,
    [biz.id],
  );
  const { rows: [site] } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, sections, status, slug)
     VALUES ($1, $2, $3, 'Business & Commerce', '[{"type":"hero"}]', 'published', $4) RETURNING id, slug`,
    [ownerId, biz.id, `DB Test Site ${t}`, `db-test-site-${t}`],
  );
  const { rows: [product] } = await pool.query(
    `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category)
     VALUES ($1, $2, $3, 250, 'ETB', 10, 'active', 'food') RETURNING id`,
    [ownerId, biz.id, `DB Test Coffee ${t}`],
  );
  return { businessId: biz.id, siteId: site.id, slug: site.slug, productId: product.id };
}

function accessToken(userId) {
  return jwt.sign({ sub: userId, type: 'access', demo: false }, process.env.JWT_SECRET, { expiresIn: '10m', jwtid: crypto.randomUUID() });
}

async function deleteUser(userId) {
  await pool.query('DELETE FROM users WHERE id = $1', [userId]);
}

module.exports = { pool, createUser, addBusinessProfileReadFirst, createPublicBusiness, accessToken, deleteUser, tag };
