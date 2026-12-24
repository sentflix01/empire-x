/**
 * The Memberships website section (Pro, DECISIONS 2026-12-24; migrate137): a
 * customer orders a plan, pays the business directly, and the period starts when
 * the seller confirms the payment. Nothing renews or is charged by itself.
 * The order itself is made in routes/directOrders.ts (POST /memberships).
 */
import pool from '../db/pool';
import logger from './logger';
import { queueNotification } from './queue';

export const REMIND_DAYS_BEFORE = 3;
/** How long the owner still sees a member whose time ended. */
export const SHOW_ENDED_DAYS = 30;

export interface MembershipPlan { name: string; price: number; months: number }

/** The plans of the Memberships section a customer can order. The page uses the same limits (components/showroom/Memberships.tsx). */
export function membershipPlans(sections: unknown): MembershipPlan[] {
  let list = sections;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { return []; } }
  if (!Array.isArray(list)) return [];
  const s = list.find((x) => x && typeof x === 'object' && (x as { type?: unknown }).type === 'memberships') as { memPlans?: unknown } | undefined;
  const plans: MembershipPlan[] = [];
  for (const p of Array.isArray(s?.memPlans) ? s!.memPlans as Array<Record<string, unknown> | null> : []) {
    const name = String(p?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
    const fee = String(p?.fee ?? '').replace(/,/g, '').trim();
    // One clear amount in birr: "500", "500 ETB", "500 birr".
    const amount = /^(?:etb|birr|br)?\s*(\d{1,8}(?:\.\d{1,2})?)\s*(?:etb|birr|br)?\.?$/i.exec(fee);
    const monthsText = String(p?.months ?? '').trim() || '1';
    const months = /^\d{1,2}$/.test(monthsText) ? Number(monthsText) : 0;
    const price = amount ? Number(amount[1]) : 0;
    if (!name || !(price > 0 && price <= 10_000_000) || months < 1 || months > 12 || plans.some((q) => q.name === name)) continue;
    plans.push({ name, price, months });
  }
  return plans;
}

/** Orders that were cancelled or given back (routes/returns.ts sets return_approved): their period does not count. */
const GONE = `('cancelled','refunded','return_approved','payment_failed','expired')`;
const VALID = `m.starts_at IS NOT NULL AND o.status NOT IN ${GONE}`;

export interface Mine {
  current: Array<{ plan_name: string; ends_at: string }>;
  /** Ordered, not confirmed yet. */
  waiting: string[];
}

export async function membershipsOf(businessId: string, userId: string): Promise<Mine> {
  const [{ rows: current }, { rows: waiting }] = await Promise.all([
    pool.query(
      `SELECT m.plan_name, MAX(m.ends_at) AS ends_at FROM memberships m JOIN orders o ON o.id = m.order_id
        WHERE m.business_id = $1 AND m.user_id = $2 AND ${VALID} AND m.ends_at > NOW() GROUP BY m.plan_name ORDER BY 2 DESC`, [businessId, userId]),
    pool.query<{ plan_name: string }>(
      `SELECT DISTINCT m.plan_name FROM memberships m JOIN orders o ON o.id = m.order_id
        WHERE m.business_id = $1 AND m.user_id = $2 AND m.starts_at IS NULL AND o.status IN ('awaiting_payment','payment_reported')`, [businessId, userId]),
  ]);
  return { current, waiting: waiting.map((w) => w.plan_name) };
}

/** The period an order paid for, for its order page; null before it starts and when it was cancelled or given back. */
export async function membershipPeriod(orderId: string): Promise<{ starts_at: Date; ends_at: Date } | null> {
  const { rows } = await pool.query<{ starts_at: Date; ends_at: Date }>(
    `SELECT m.starts_at, m.ends_at FROM memberships m JOIN orders o ON o.id = m.order_id WHERE m.order_id = $1 AND ${VALID}`, [orderId]);
  return rows[0] ?? null;
}

/** The owner's list: who is a member until when, soonest end first, then those who ended lately. */
export async function listMembers(businessId: string): Promise<{ total: number; members: unknown[] }> {
  const { rows } = await pool.query<{ total: number }>(
    `SELECT x.*, (COUNT(*) FILTER (WHERE x.ends_at > NOW()) OVER ())::int AS total FROM (
       SELECT m.plan_name, MAX(m.ends_at) AS ends_at, MIN(m.starts_at) AS since,
              (ARRAY_AGG(o.buyer_name ORDER BY m.ends_at DESC))[1] AS name, (ARRAY_AGG(m.order_id ORDER BY m.ends_at DESC))[1] AS id
         FROM memberships m JOIN orders o ON o.id = m.order_id
        WHERE m.business_id = $1 AND ${VALID} GROUP BY m.user_id, m.plan_name) x
      WHERE x.ends_at > NOW() - make_interval(days => $2)
      ORDER BY x.ends_at <= NOW(), CASE WHEN x.ends_at > NOW() THEN x.ends_at END, x.ends_at DESC LIMIT 500`, [businessId, SHOW_ENDED_DAYS]);
  return { total: rows[0]?.total ?? 0, members: rows.map(({ total: _total, ...m }) => m) };
}

/**
 * Starts the period of a paid order: now, or when the customer's current period of
 * the same plan ends, so paying early loses no days. Safe to call twice.
 */
export async function startMembership(orderId: string): Promise<{ plan_name: string; ends_at: Date } | null> {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows: [m] } = await db.query<{ business_id: string; user_id: string; plan_name: string }>(
      `SELECT m.business_id, m.user_id, m.plan_name FROM memberships m JOIN orders o ON o.id = m.order_id
        WHERE m.order_id = $1 AND m.starts_at IS NULL AND o.payment_confirmed_at IS NOT NULL AND o.status NOT IN ${GONE}`, [orderId]);
    let started = null;
    if (m) {
      // Two payments of one customer confirmed together must follow each other, not overlap.
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`membership:${m.business_id}:${m.user_id}`]);
      const { rows } = await db.query<{ plan_name: string; ends_at: Date }>(
        `UPDATE memberships t SET starts_at = s.at, ends_at = s.at + make_interval(months => t.months)
           FROM (SELECT GREATEST(NOW(), MAX(m.ends_at)) AS at FROM memberships m JOIN orders o ON o.id = m.order_id
                  WHERE m.business_id = $2 AND m.user_id = $3 AND m.plan_name = $4 AND ${VALID}) s
          WHERE t.order_id = $1 AND t.starts_at IS NULL RETURNING t.plan_name, t.ends_at`, [orderId, m.business_id, m.user_id, m.plan_name]);
      started = rows[0] ?? null;
    }
    await db.query('COMMIT');
    return started;
  } catch (err) {
    await db.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    db.release();
  }
}

const dayText = (d: Date) => new Date(d).toLocaleDateString('en-GB', { timeZone: 'Africa/Addis_Ababa', day: 'numeric', month: 'long', year: 'numeric' });

/**
 * The owner ends a membership: every running and coming period of that member and
 * plan, so that one paid early does not leave the current one running. An order
 * with an open problem (disputed) is settled first; then nothing changes here.
 */
export async function endMembership(businessId: string, orderId: string): Promise<'ended' | 'not_found' | 'open_problem'> {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows: periods } = await db.query<{ order_id: string; status: string }>(
      `SELECT m.order_id, o.status FROM memberships m JOIN orders o ON o.id = m.order_id
        WHERE m.business_id = $1 AND ${VALID} AND m.ends_at > NOW()
          AND (m.user_id, m.plan_name) = (SELECT user_id, plan_name FROM memberships WHERE order_id = $2 AND business_id = $1)
        ORDER BY m.order_id FOR UPDATE OF o`, [businessId, orderId]);
    const result = !periods.length ? 'not_found' : periods.some((p) => !['paid', 'confirmed', 'processing'].includes(p.status)) ? 'open_problem' : 'ended';
    if (result === 'ended') await db.query(`UPDATE orders SET status = 'cancelled', updated_at = NOW() WHERE id = ANY($1::uuid[])`, [periods.map((p) => p.order_id)]);
    await db.query('COMMIT');
    if (result === 'ended') void tellMembershipEnded(periods[0].order_id);
    return result;
  } catch (err) {
    await db.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    db.release();
  }
}

/** The business cancelled a paid period: the member must hear it from us, not at the door. */
export async function tellMembershipEnded(orderId: string): Promise<void> {
  try {
    const { rows: [m] } = await pool.query<{ user_id: string; plan_name: string; business: string; left_until: Date | null }>(
      `SELECT x.user_id, x.plan_name, b.business_name AS business,
              (SELECT MAX(m.ends_at) FROM memberships m JOIN orders o ON o.id = m.order_id
                WHERE m.business_id = x.business_id AND m.user_id = x.user_id AND m.plan_name = x.plan_name AND ${VALID} AND m.ends_at > NOW()) AS left_until
         FROM memberships x JOIN businesses b ON b.id = x.business_id WHERE x.order_id = $1 AND x.ends_at > NOW()`, [orderId]);
    if (!m) return;
    await queueNotification({
      userId: m.user_id, type: 'business', link: '/orders',
      title: m.left_until ? `${m.business} cancelled one period of your membership` : `${m.business} ended your membership`,
      body: `${m.plan_name}. ${m.left_until ? `You are still a member until ${dayText(m.left_until)}. ` : ''}Ask the business about your payment.`,
    });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'membership end message failed');
  }
}

/**
 * Runs every 15 minutes. Starts paid periods that a fault left without dates, completes the
 * orders of periods that are over, then tells
 * members, once per period, that it ends within REMIND_DAYS_BEFORE days. Someone who
 * already paid for the next period is not told.
 */
export async function sendMembershipReminders(): Promise<{ started: number; reminded: number }> {
  const { rows: missed } = await pool.query<{ order_id: string }>(
    `SELECT m.order_id FROM memberships m JOIN orders o ON o.id = m.order_id
      WHERE m.starts_at IS NULL AND o.payment_confirmed_at < NOW() - INTERVAL '5 minutes' AND o.status NOT IN ${GONE} LIMIT 200`);
  let started = 0;
  for (const { order_id: id } of missed) {
    try { if (await startMembership(id)) started += 1; } catch (err) { logger.error({ err: (err as Error).message, orderId: id }, 'membership start failed'); }
  }
  // A period that is over is finished, so that it does not stay an open order of either side.
  await pool.query(
    `UPDATE orders o SET status = 'completed', updated_at = NOW() FROM memberships m
      WHERE m.order_id = o.id AND m.ends_at <= NOW() AND o.status IN ('paid','confirmed')`);
  const { rows } = await pool.query<{ user_id: string; plan_name: string; ends_at: Date; business: string; site: string | null }>(
    `UPDATE memberships m SET reminded_at = NOW() FROM orders o, businesses b
      WHERE o.id = m.order_id AND b.id = m.business_id AND m.reminded_at IS NULL AND ${VALID}
        AND m.ends_at > NOW() AND m.ends_at <= NOW() + make_interval(days => $1)
        AND NOT EXISTS (SELECT 1 FROM memberships n JOIN orders p ON p.id = n.order_id
                         WHERE n.business_id = m.business_id AND n.user_id = m.user_id AND n.plan_name = m.plan_name
                           AND n.ends_at > m.ends_at AND p.status NOT IN ${GONE})
      RETURNING m.user_id, m.plan_name, m.ends_at, b.business_name AS business,
        (SELECT s.id FROM showrooms s WHERE s.business_id = m.business_id AND s.status = 'published' ORDER BY s.created_at DESC LIMIT 1) AS site`, [REMIND_DAYS_BEFORE]);
  let reminded = 0;
  for (const r of rows) {
    const day = dayText(r.ends_at);
    try {
      await queueNotification({
        userId: r.user_id, type: 'business', title: `Your membership ends on ${day}`,
        body: `${r.plan_name} at ${r.business}. It does not renew by itself. To go on, pay for the next period before that day.`, link: r.site ? `/showrooms/${r.site}` : '/orders',
      });
      reminded += 1;
    } catch (err) {
      logger.error({ err: (err as Error).message }, 'membership reminder failed');
    }
  }
  return { started, reminded };
}
