/**
 * Enterprise agreements (owner, 23 Dec 2026): the price is agreed with the
 * customer outside the app, then an admin sets the last day here. Enterprise is
 * the Pro plan without the limit on products and services, so nothing else
 * needs a new level. When the agreement ends, the plan ends as Pro does.
 */
import pool from '../db/pool';
import { BOOKING_TIME_ZONE } from './roomAvailability';
import { invalidateSubCache } from '../middleware/tierLimit';

export class EnterpriseError extends Error {
  constructor(public status: 404 | 409 | 422, public code: string, message: string) { super(message); }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_YEARS = 5;

/** The end of `lastDay` in Addis Ababa. */
function endOfDay(lastDay: unknown): Date {
  const end = typeof lastDay === 'string' && DATE_RE.test(lastDay) ? new Date(`${lastDay}T23:59:59+03:00`) : null;
  // "2027-02-31" rolls over in some engines and is invalid in others: refuse both.
  const same = end && !Number.isNaN(end.getTime()) && new Intl.DateTimeFormat('en-CA', { timeZone: BOOKING_TIME_ZONE }).format(end) === lastDay;
  if (!end || !same) throw new EnterpriseError(422, 'INVALID_DATE', 'Choose the last day of the agreement.');
  const latest = new Date(); latest.setFullYear(latest.getFullYear() + MAX_YEARS);
  if (end <= new Date() || end > latest) throw new EnterpriseError(422, 'INVALID_DATE', `The last day must be in the next ${MAX_YEARS} years.`);
  return end;
}

export async function startEnterprise(businessId: string, lastDay: unknown): Promise<{ enterprise_until: Date }> {
  const end = endOfDay(lastDay);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (!(await client.query('SELECT 1 FROM businesses WHERE id = $1 FOR UPDATE', [businessId])).rowCount) throw new EnterpriseError(404, 'NOT_FOUND', 'Business not found');
    const { rows: [sub] } = await client.query<{ card: boolean; paid_later: boolean }>(
      `SELECT (stripe_subscription_id IS NOT NULL AND billing_provider IS DISTINCT FROM 'chapa' AND status <> 'cancelled') AS card,
              (tier <> 'freemium' AND current_period_end > $2::timestamptz AND NOT COALESCE(enterprise_until > NOW(), FALSE)) AS paid_later
         FROM business_subscriptions WHERE business_id = $1 FOR UPDATE`, [businessId, end]);
    // Stripe would keep charging the old plan, and its next event would change this one.
    if (sub?.card) throw new EnterpriseError(409, 'CARD_SUBSCRIPTION', 'This business has a card subscription. The owner must cancel it first.');
    if (sub?.paid_later) throw new EnterpriseError(409, 'PAID_LONGER', 'This business has already paid for longer than that. Choose a later day.');
    await client.query(
      `INSERT INTO business_subscriptions (business_id, tier, status, billing_provider, current_period_start, current_period_end, enterprise_until)
       VALUES ($1, 'pro', 'active', 'chapa', NOW(), $2, $2)
       ON CONFLICT (business_id) DO UPDATE SET tier = 'pro', status = 'active', billing_provider = 'chapa', paid_tier_before_free = NULL,
         current_period_start = COALESCE(business_subscriptions.current_period_start, NOW()),
         current_period_end = EXCLUDED.current_period_end, enterprise_until = EXCLUDED.enterprise_until,
         cancel_at_period_end = FALSE, updated_at = NOW()`, [businessId, end]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
  await invalidateSubCache(businessId).catch(() => undefined);
  return { enterprise_until: end };
}

/** Back to the normal Pro limit. The Pro time stays, so a website is never taken offline by this. */
export async function endEnterprise(businessId: string): Promise<{ current_period_end: Date }> {
  const { rows: [row] } = await pool.query<{ current_period_end: Date }>(
    `UPDATE business_subscriptions SET enterprise_until = NULL, updated_at = NOW()
      WHERE business_id = $1 AND enterprise_until > NOW() RETURNING current_period_end`, [businessId]);
  if (!row) throw new EnterpriseError(404, 'NOT_FOUND', 'This business has no Enterprise agreement');
  await invalidateSubCache(businessId).catch(() => undefined);
  return row;
}

/** For the admin page: running agreements, soonest end first; with a search, any business by name or owner email. */
export async function listForEnterprise(search: string): Promise<Record<string, unknown>[]> {
  const term = search.trim().slice(0, 100).replace(/[%_\\]/g, (c) => `\\${c}`);
  const { rows } = await pool.query(
    `SELECT b.id, b.business_name, u.email AS owner_email, COALESCE(bs.tier, 'freemium') AS tier, bs.current_period_end,
            CASE WHEN bs.enterprise_until > NOW() THEN bs.enterprise_until END AS enterprise_until
       FROM businesses b JOIN users u ON u.id = b.owner_id LEFT JOIN business_subscriptions bs ON bs.business_id = b.id
      WHERE CASE WHEN $1 = '' THEN bs.enterprise_until > NOW() ELSE b.business_name ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%' END
      ORDER BY bs.enterprise_until ASC NULLS LAST, b.business_name LIMIT 50`, [term]);
  return rows;
}
