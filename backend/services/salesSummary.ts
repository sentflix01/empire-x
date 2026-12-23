/**
 * services/salesSummary.ts — the figures on Business Analytics, counted by the
 * database over all of a seller's orders (DECISIONS 2026-12-22, "Business
 * Analytics totals come from the server"). The page used to add up the orders
 * it had loaded, which the API limits to 100, so busy shops saw too little.
 *
 * - An order belongs to its business_id; an old order without one belongs to
 *   its product's business. Rooms, tours and menus have no product.
 * - Revenue is money received: REVENUE_STATUSES (owner decision 2026-11-09).
 * - Amounts in different currencies are never added together.
 * - Days are Addis Ababa days.
 */
import pool from '../db/pool';
import { BOOKING_TIME_ZONE } from '../lib/roomAvailability';
import { EARLIER_FEATURE_TIERS, FEATURE_MIN_TIER } from '../lib/subscriptionPlans';

/** Money received. Unpaid, cancelled, expired, refunded and disputed orders do not count. */
export const REVENUE_STATUSES = ['paid', 'processing', 'shipped', 'delivered', 'completed'];
/** The most viewed products listed one by one; the totals cover all of them. */
export const PRODUCT_LIST_LIMIT = 100;

export interface CurrencyAmount { currency: string; amount: number }
export interface SalesSummary {
  generated_at: string;
  time_zone: string;
  /** False on Free: only totals and the latest orders are sent (docs/backend/SUBSCRIPTIONS.md). */
  full: boolean;
  /** Whether the page offers the report as a file (Pro). */
  report: boolean;
  total_orders: number;
  revenue: CurrencyAmount[];
  by_status: Array<{ status: string; count: number }>;
  last_7_days: Array<{ date: string; orders: number; saves: number; revenue: CurrencyAmount[] }>;
  product_count: number;
  product_views: number;
  product_saves: number;
  /** Paid orders that include a product: the only ones product views can lead to. */
  paid_product_orders: number;
  products: Array<{ id: string; title: string; price: string | null; currency: string; stock: number; status: string; view_count: number; saves: number; orders: number }>;
  by_business: Array<{ business_id: string; products: number; views: number }>;
  recent_orders: Array<{ id: string; product_title: string; buyer_name: string | null; quantity: number; total_price: string; currency: string; status: string; created_at: string }>;
}

/** $1 seller, $2 business or null. */
const SCOPED_ORDERS = `scoped AS (
  SELECT o.* FROM orders o LEFT JOIN products p ON p.id = o.product_id
   WHERE o.seller_id = $1 AND ($2::uuid IS NULL OR COALESCE(o.business_id, p.business_id) = $2))`;
/** Each product once per order, whether it is the order itself or one line of it. */
const ORDER_PRODUCTS = `order_products AS (
  SELECT s.id AS order_id, s.product_id, s.status FROM scoped s WHERE s.product_id IS NOT NULL
  UNION
  SELECT s.id, i.product_id, s.status FROM scoped s JOIN order_items i ON i.order_id = s.id WHERE i.product_id IS NOT NULL)`;
const MY_PRODUCTS = 'p.seller_id = $1 AND ($2::uuid IS NULL OR p.business_id = $2)';

export async function salesSummary(sellerId: string, businessId: string | null): Promise<SalesSummary> {
  const scope = [sellerId, businessId];
  const [plan, totals, days, daySaves, productTotals, paidProducts, products, byBusiness, recent] = await Promise.all([
    // "All businesses" is full when at least one of them has a plan with the full analytics.
    pool.query<{ full: boolean; report: boolean }>(
      `SELECT COALESCE(BOOL_OR(bs.tier = ANY($3::text[])), FALSE) AS full,
              COALESCE(BOOL_OR(bs.tier = ANY($4::text[]) OR (bs.tier = ANY($5::text[]) AND b.earlier_features_until > NOW())), FALSE) AS report
         FROM businesses b JOIN business_subscriptions bs ON bs.business_id = b.id
        WHERE b.owner_id = $1 AND ($2::uuid IS NULL OR b.id = $2) AND bs.current_period_end > NOW()`,
      [...scope, FEATURE_MIN_TIER.analytics, FEATURE_MIN_TIER.report_download, EARLIER_FEATURE_TIERS.report_download]),
    pool.query<{ status: string; currency: string; count: number; amount: number }>(
      `WITH ${SCOPED_ORDERS} SELECT status, currency, COUNT(*)::int AS count, COALESCE(SUM(total_price), 0)::float8 AS amount
         FROM scoped GROUP BY status, currency`, scope),
    pool.query<{ date: string; status: string; currency: string; count: number; amount: number }>(
      `WITH ${SCOPED_ORDERS} SELECT to_char(created_at AT TIME ZONE $3, 'YYYY-MM-DD') AS date, status, currency, COUNT(*)::int AS count, COALESCE(SUM(total_price), 0)::float8 AS amount
         FROM scoped WHERE created_at >= (date_trunc('day', NOW() AT TIME ZONE $3) - INTERVAL '6 days') AT TIME ZONE $3
        GROUP BY 1, status, currency`, [...scope, BOOKING_TIME_ZONE]),
    pool.query<{ date: string; count: number }>(
      `SELECT to_char(s.created_at AT TIME ZONE $3, 'YYYY-MM-DD') AS date, COUNT(*)::int AS count
         FROM saves s JOIN products p ON p.id = s.target_id
        WHERE s.target_type = 'product' AND ${MY_PRODUCTS}
          AND s.created_at >= (date_trunc('day', NOW() AT TIME ZONE $3) - INTERVAL '6 days') AT TIME ZONE $3
        GROUP BY 1`, [...scope, BOOKING_TIME_ZONE]),
    pool.query<{ count: number; views: number; saves: number }>(
      `SELECT COUNT(*)::int AS count, COALESCE(SUM(p.view_count), 0)::float8 AS views,
              (SELECT COUNT(*)::int FROM saves s JOIN products p ON p.id = s.target_id WHERE s.target_type = 'product' AND ${MY_PRODUCTS}) AS saves
         FROM products p WHERE ${MY_PRODUCTS}`, scope),
    pool.query<{ count: number }>(
      `WITH ${SCOPED_ORDERS}, ${ORDER_PRODUCTS} SELECT COUNT(DISTINCT order_id)::int AS count FROM order_products WHERE status = ANY($3)`,
      [...scope, REVENUE_STATUSES]),
    pool.query<SalesSummary['products'][number]>(
      `WITH ${SCOPED_ORDERS}, ${ORDER_PRODUCTS},
            counts AS (SELECT product_id, COUNT(*)::int AS orders FROM order_products GROUP BY product_id)
       SELECT p.id, p.title, p.price, p.currency, p.stock, p.status, p.view_count,
              (SELECT COUNT(*)::int FROM saves s WHERE s.target_type = 'product' AND s.target_id = p.id) AS saves,
              COALESCE(c.orders, 0) AS orders
         FROM products p LEFT JOIN counts c ON c.product_id = p.id
        WHERE ${MY_PRODUCTS} ORDER BY p.view_count DESC, p.created_at DESC, p.id LIMIT $3`, [...scope, PRODUCT_LIST_LIMIT]),
    // Always every business of the seller: the page lists them all, whichever is chosen.
    pool.query<SalesSummary['by_business'][number]>(
      `SELECT business_id, COUNT(*)::int AS products, COALESCE(SUM(view_count), 0)::float8 AS views
         FROM products WHERE seller_id = $1 AND business_id IS NOT NULL GROUP BY business_id`, [sellerId]),
    pool.query<SalesSummary['recent_orders'][number]>(
      `WITH ${SCOPED_ORDERS} SELECT id, product_title, buyer_name, quantity, total_price, currency, status, created_at
         FROM scoped ORDER BY created_at DESC, id LIMIT 10`, scope),
  ]);

  const perStatus = new Map<string, number>();
  for (const r of totals.rows) perStatus.set(r.status, (perStatus.get(r.status) ?? 0) + r.count);

  const { full, report } = plan.rows[0];
  return {
    generated_at: new Date().toISOString(),
    time_zone: BOOKING_TIME_ZONE,
    full,
    report,
    total_orders: totals.rows.reduce((n, r) => n + r.count, 0),
    revenue: revenueByCurrency(totals.rows),
    by_status: !full ? [] : [...perStatus].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count || a.status.localeCompare(b.status)),
    last_7_days: !full ? [] : lastSevenDates().map((date) => {
      const rows = days.rows.filter((r) => r.date === date);
      return {
        date,
        orders: rows.reduce((n, r) => n + r.count, 0),
        saves: daySaves.rows.find((r) => r.date === date)?.count ?? 0,
        revenue: revenueByCurrency(rows),
      };
    }),
    product_count: productTotals.rows[0].count,
    product_views: productTotals.rows[0].views,
    product_saves: productTotals.rows[0].saves,
    paid_product_orders: paidProducts.rows[0].count,
    products: full ? products.rows : [],
    by_business: byBusiness.rows,
    recent_orders: recent.rows,
  };
}

/** Paid amounts per currency, the largest first. */
function revenueByCurrency(rows: Array<{ status: string; currency: string; amount: number }>): CurrencyAmount[] {
  const sums = new Map<string, number>();
  for (const r of rows) if (REVENUE_STATUSES.includes(r.status)) sums.set(r.currency, (sums.get(r.currency) ?? 0) + r.amount);
  return [...sums].map(([currency, amount]) => ({ currency, amount: Math.round(amount * 100) / 100 })).sort((a, b) => b.amount - a.amount);
}

/** Today and the six days before it, oldest first (Addis Ababa has no clock changes). */
function lastSevenDates(): string[] {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: BOOKING_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
  return [6, 5, 4, 3, 2, 1, 0].map((back) => day.format(new Date(Date.now() - back * 86_400_000)));
}
