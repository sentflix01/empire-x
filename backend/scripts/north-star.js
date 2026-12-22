#!/usr/bin/env node
/**
 * scripts/north-star.js — The numbers of docs/product/NORTH_STAR.md and two of
 * docs/infrastructure/SLO.md, read from the database (audit NB-187, NB-191).
 *
 *   npm run metrics                print them for DATABASE_URL
 *   npm run metrics -- --sql       print the queries, to paste into the
 *                                  Supabase SQL Editor (no password needed here)
 *
 * Read-only: runs in a READ ONLY transaction and returns totals, never people.
 * Demo and sample accounts are left out. Percentages are 0–100, rounded to one
 * decimal; null means "no data yet". test/db/northStar.db.test.js runs every
 * query against the real schema.
 */

const REAL_USER = "NOT u.is_seed AND NOT u.is_demo AND u.deleted_at IS NULL";
/** Orders between real accounts, with the moment the seller confirmed the money (or the order was completed). */
const REAL_ORDERS = `real_orders AS (
    SELECT o.*, COALESCE(o.buyer_id::text, LOWER(o.buyer_email)) AS buyer,
           CASE WHEN o.status IN ('cancelled','refunded','expired') THEN NULL
                ELSE COALESCE(o.payment_confirmed_at, CASE WHEN o.status = 'completed' THEN o.updated_at END) END AS transacted_at
      FROM orders o JOIN users s ON s.id = o.seller_id LEFT JOIN users b ON b.id = o.buyer_id
     WHERE NOT s.is_seed AND NOT s.is_demo AND NOT COALESCE(b.is_seed, FALSE) AND NOT COALESCE(b.is_demo, FALSE)
  )`;
const REAL_BUSINESSES = `real_businesses AS (
    SELECT b.*, u.last_seen FROM businesses b JOIN users u ON u.id = b.owner_id WHERE ${REAL_USER}
  )`;
const pct = (part, whole) => `ROUND(100.0 * (${part}) / NULLIF(${whole}, 0), 1)::float8`;

const METRICS = [
  { key: 'weekly_transacting_pairs', name: 'Weekly transacting pairs (North Star)', unit: 'pairs, last 7 days',
    sql: `WITH ${REAL_ORDERS} SELECT COUNT(DISTINCT (buyer, seller_id))::int AS value FROM real_orders WHERE transacted_at > NOW() - INTERVAL '7 days'` },
  { key: 'orders_placed', name: 'Orders placed', unit: 'orders, last 7 days',
    sql: `WITH ${REAL_ORDERS} SELECT COUNT(*)::int AS value FROM real_orders WHERE created_at > NOW() - INTERVAL '7 days'` },
  { key: 'gmv_etb', name: 'Value of confirmed orders (GMV), ETB', unit: 'ETB, last 30 days',
    sql: `WITH ${REAL_ORDERS} SELECT COALESCE(SUM(total_price), 0)::float8 AS value FROM real_orders WHERE transacted_at > NOW() - INTERVAL '30 days' AND currency = 'ETB'` },
  { key: 'gmv_usd', name: 'Value of confirmed orders (GMV), USD', unit: 'USD, last 30 days',
    sql: `WITH ${REAL_ORDERS} SELECT COALESCE(SUM(total_price), 0)::float8 AS value FROM real_orders WHERE transacted_at > NOW() - INTERVAL '30 days' AND currency = 'USD'` },
  { key: 'new_sellers', name: 'New sellers', unit: 'businesses created, last 7 days',
    sql: `WITH ${REAL_BUSINESSES} SELECT COUNT(*)::int AS value FROM real_businesses WHERE created_at > NOW() - INTERVAL '7 days'` },
  { key: 'seller_onboarding_completion', name: 'Seller onboarding completion', unit: '% of businesses with a published website',
    sql: `WITH ${REAL_BUSINESSES} SELECT ${pct("COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM showrooms s WHERE s.business_id = rb.id AND s.status = 'published'))", 'COUNT(*)')} AS value FROM real_businesses rb` },
  { key: 'sellers_with_product', name: 'Sellers with at least 1 product', unit: '% of businesses',
    sql: `WITH ${REAL_BUSINESSES} SELECT ${pct("COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM products p WHERE p.business_id = rb.id AND p.status = 'active'))", 'COUNT(*)')} AS value FROM real_businesses rb` },
  { key: 'seller_weekly_active', name: 'Sellers active this week', unit: '% of business owners seen in the last 7 days',
    sql: `WITH ${REAL_BUSINESSES} SELECT ${pct("COUNT(DISTINCT owner_id) FILTER (WHERE last_seen > NOW() - INTERVAL '7 days')", 'COUNT(DISTINCT owner_id)')} AS value FROM real_businesses` },
  { key: 'products_per_seller', name: 'Average products per seller', unit: 'active products per business that has any',
    sql: `WITH ${REAL_BUSINESSES} SELECT ROUND(AVG(n), 1)::float8 AS value FROM (SELECT COUNT(*) AS n FROM products p JOIN real_businesses rb ON rb.id = p.business_id WHERE p.status = 'active' GROUP BY p.business_id) x` },
  { key: 'order_fulfilment', name: 'Orders paid or completed', unit: '% of orders placed 8–37 days ago',
    sql: `WITH ${REAL_ORDERS} SELECT ${pct('COUNT(*) FILTER (WHERE transacted_at IS NOT NULL)', 'COUNT(*)')} AS value FROM real_orders WHERE created_at BETWEEN NOW() - INTERVAL '37 days' AND NOW() - INTERVAL '7 days'` },
  { key: 'repeat_buyers', name: 'Buyers who bought again', unit: '% of buyers of the last 30 days with 2 or more transactions',
    sql: `WITH ${REAL_ORDERS}, buyers AS (SELECT buyer, COUNT(*) AS n FROM real_orders WHERE transacted_at > NOW() - INTERVAL '30 days' AND buyer IS NOT NULL GROUP BY buyer) SELECT ${pct('COUNT(*) FILTER (WHERE n >= 2)', 'COUNT(*)')} AS value FROM buyers` },
  { key: 'repeat_same_seller', name: 'Buyers who came back to the same seller', unit: '% of buyer–seller pairs, all time',
    sql: `WITH ${REAL_ORDERS}, pairs AS (SELECT COUNT(*) AS n FROM real_orders WHERE transacted_at IS NOT NULL AND buyer IS NOT NULL GROUP BY buyer, seller_id) SELECT ${pct('COUNT(*) FILTER (WHERE n >= 2)', 'COUNT(*)')} AS value FROM pairs` },
  { key: 'cod_share', name: 'Cash on delivery', unit: '% of transactions, last 30 days',
    sql: `WITH ${REAL_ORDERS} SELECT ${pct("COUNT(*) FILTER (WHERE payment_provider = 'cod')", 'COUNT(*)')} AS value FROM real_orders WHERE transacted_at > NOW() - INTERVAL '30 days'` },
  { key: 'dau_mau', name: 'DAU/MAU', unit: '% of people seen in 30 days who were seen in the last 24 hours',
    sql: `SELECT ${pct("COUNT(*) FILTER (WHERE u.last_seen > NOW() - INTERVAL '1 day')", "COUNT(*) FILTER (WHERE u.last_seen > NOW() - INTERVAL '30 days')")} AS value FROM users u WHERE ${REAL_USER}` },
  { key: 'mau', name: 'Monthly active users', unit: 'people seen in the last 30 days',
    sql: `SELECT COUNT(*)::int AS value FROM users u WHERE ${REAL_USER} AND u.last_seen > NOW() - INTERVAL '30 days'` },
  { key: 'returned_after_week', name: 'People who came back after a week', unit: '% of accounts created 8–37 days ago seen 7 or more days later',
    sql: `SELECT ${pct("COUNT(*) FILTER (WHERE u.last_seen >= u.created_at + INTERVAL '7 days')", 'COUNT(*)')} AS value FROM users u WHERE ${REAL_USER} AND u.created_at BETWEEN NOW() - INTERVAL '37 days' AND NOW() - INTERVAL '7 days'` },
  { key: 'comments_per_post', name: 'Comments per post', unit: 'comments per post created in the last 30 days',
    sql: `SELECT ROUND(AVG(p.comment_count), 1)::float8 AS value FROM posts p JOIN users u ON u.id = p.author_id WHERE ${REAL_USER} AND p.created_at > NOW() - INTERVAL '30 days'` },
  { key: 'mrr_etb', name: 'Monthly subscription revenue, ETB', unit: 'ETB a month, from paid periods running now',
    sql: `SELECT COALESCE(ROUND(SUM(sp.amount / GREATEST(sp.months, 1))), 0)::float8 AS value FROM subscription_payments sp WHERE sp.status = 'paid' AND sp.currency = 'ETB' AND sp.period_end > NOW() AND sp.period_start <= NOW()` },
  { key: 'mrr_usd', name: 'Monthly subscription revenue, USD', unit: 'USD a month, from paid periods running now',
    sql: `SELECT COALESCE(ROUND(SUM(sp.amount / GREATEST(sp.months, 1)), 2), 0)::float8 AS value FROM subscription_payments sp WHERE sp.status = 'paid' AND sp.currency = 'USD' AND sp.period_end > NOW() AND sp.period_start <= NOW()` },
  { key: 'dispute_rate', name: 'Orders in dispute', unit: '% of orders placed in the last 30 days, now in dispute',
    sql: `WITH ${REAL_ORDERS} SELECT ${pct("COUNT(*) FILTER (WHERE status = 'disputed')", 'COUNT(*)')} AS value FROM real_orders WHERE created_at > NOW() - INTERVAL '30 days'` },
  { key: 'return_rate', name: 'Orders with a return request', unit: '% of transactions, last 30 days',
    sql: `WITH ${REAL_ORDERS} SELECT ${pct('COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM return_requests r WHERE r.order_id = ro.id))', 'COUNT(*)')} AS value FROM real_orders ro WHERE transacted_at > NOW() - INTERVAL '30 days'` },
  { key: 'review_rate', name: 'Transactions with a review', unit: '% of transactions 8–37 days old',
    sql: `WITH ${REAL_ORDERS} SELECT ${pct('COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM reviews r WHERE r.order_id = ro.id) OR EXISTS (SELECT 1 FROM business_reviews r WHERE r.order_id = ro.id))', 'COUNT(*)')} AS value FROM real_orders ro WHERE transacted_at BETWEEN NOW() - INTERVAL '37 days' AND NOW() - INTERVAL '7 days'` },
  { key: 'average_rating', name: 'Average business rating', unit: 'stars, all time',
    sql: `WITH ${REAL_BUSINESSES} SELECT ROUND(AVG(r.rating), 2)::float8 AS value FROM business_reviews r JOIN real_businesses rb ON rb.id = r.business_id` },
  { key: 'content_removal_rate', name: 'Posts removed by moderators', unit: '% of posts created in the last 30 days',
    sql: `SELECT ${pct('COUNT(*) FILTER (WHERE p.removed_at IS NOT NULL)', 'COUNT(*)')} AS value FROM posts p WHERE p.created_at > NOW() - INTERVAL '30 days'` },
  { key: 'ban_rate', name: 'Accounts suspended', unit: '% of accounts, last 30 days',
    sql: `SELECT ${pct("COUNT(*) FILTER (WHERE u.is_banned AND u.banned_at > NOW() - INTERVAL '30 days')", 'COUNT(*)')} AS value FROM users u WHERE ${REAL_USER}` },
  { key: 'report_response_hours', name: 'Report response time', unit: 'hours, median, reports closed in the last 30 days',
    sql: `SELECT ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (r.resolved_at - r.created_at))) / 3600)::numeric, 1)::float8 AS value FROM reports r WHERE r.resolved_at > NOW() - INTERVAL '30 days'` },
  { key: 'plan_payment_success', name: 'Plan payments that succeed (SLO S3)', unit: '% paid within 30 minutes, of paid and failed payments, last 28 days',
    sql: `SELECT ${pct("COUNT(*) FILTER (WHERE sp.status = 'paid' AND sp.paid_at <= sp.created_at + INTERVAL '30 minutes')", "COUNT(*) FILTER (WHERE sp.status IN ('paid','failed'))")} AS value FROM subscription_payments sp WHERE sp.created_at > NOW() - INTERVAL '28 days'` },
  { key: 'backup_age_hours', name: 'Age of the last good backup (SLO S5)', unit: 'hours; no data when the last backup failed or none has run',
    sql: `SELECT ROUND((EXTRACT(EPOCH FROM NOW() - (a.value->>'at')::timestamptz) / 3600)::numeric, 1)::float8 AS value FROM app_settings a WHERE a.key = 'last_database_backup' AND a.value->>'status' = 'ok'` },
];

/** Runs every metric on `client` in one READ ONLY transaction. */
async function readMetrics(client) {
  await client.query('BEGIN TRANSACTION READ ONLY');
  try {
    await client.query("SET LOCAL statement_timeout = '15s'");
    const out = [];
    for (const m of METRICS) {
      const { rows } = await client.query(m.sql);
      out.push({ key: m.key, name: m.name, unit: m.unit, value: rows[0]?.value ?? null });
    }
    return out;
  } finally { await client.query('ROLLBACK'); }
}

async function main() {
  if (process.argv.includes('--sql')) {
    for (const m of METRICS) console.log(`-- ${m.name}: ${m.unit}\n${m.sql};\n`);
    return;
  }
  const pool = require('../db/poolJsShim.cjs');
  const client = await pool.connect();
  try {
    for (const m of await readMetrics(client)) console.log(`${m.name.padEnd(42)} ${String(m.value ?? 'no data yet').padStart(12)}  ${m.unit}`);
  } finally { client.release(); await pool.end(); }
}

module.exports = { METRICS, readMetrics };
if (require.main === module) main().catch((err) => { console.error(err.message); process.exit(1); });
