/**
 * AI requests per person per calendar month (Addis Ababa), by the best level
 * of the person's businesses (TIER_LIMITS.aiPerMonth; owner, 23 Dec 2026).
 * The hourly limit in routes/ai.ts stays on top of it. Demo accounts are
 * shared by visitors, so only the hourly limit applies to them.
 */
import pool from '../db/pool';
import logger from './logger';
import { BOOKING_TIME_ZONE } from './roomAvailability';
import { TIER_LIMITS, TIER_ORDER, type Tier } from './subscriptionPlans';

type Person = { id: string; role?: string; is_demo?: boolean };
const MONTH_SQL = `date_trunc('month', NOW() AT TIME ZONE '${BOOKING_TIME_ZONE}')::date`;

async function monthlyLimit(person: Person): Promise<number> {
  if (person.role === 'admin') return TIER_LIMITS.pro.aiPerMonth;
  const { rows } = await pool.query<{ tier: Tier | null; earlier: boolean }>(
    `SELECT bs.tier, COALESCE(b.earlier_features_until > NOW(), FALSE) AS earlier
       FROM businesses b LEFT JOIN business_subscriptions bs ON bs.business_id = b.id AND bs.current_period_end > NOW()
      WHERE b.owner_id = $1`, [person.id]);
  const best = rows.reduce<Tier>((top, r) => {
    // Businesses from before the monthly number keep the highest one for their notice period (migrate132).
    const tier = r.earlier ? 'pro' : r.tier ?? 'freemium';
    return TIER_ORDER.indexOf(tier) > TIER_ORDER.indexOf(top) ? tier : top;
  }, 'freemium');
  return TIER_LIMITS[best].aiPerMonth;
}

/** Uses one request, unless this month's number is used up. One statement, so requests sent together cannot pass it. */
export async function takeAiUse(person: Person): Promise<{ ok: boolean; limit: number; higher: boolean }> {
  if (person.is_demo) return { ok: true, limit: Infinity, higher: false };
  const limit = await monthlyLimit(person);
  const { rowCount } = await pool.query(
    `INSERT INTO ai_usage (user_id, month, used) VALUES ($1, ${MONTH_SQL}, 1)
     ON CONFLICT (user_id) DO UPDATE SET month = EXCLUDED.month,
       used = CASE WHEN ai_usage.month = EXCLUDED.month THEN ai_usage.used + 1 ELSE 1 END
     WHERE ai_usage.month <> EXCLUDED.month OR ai_usage.used < $2`, [person.id, limit]);
  return { ok: !!rowCount, limit, higher: limit < TIER_LIMITS.pro.aiPerMonth };
}

/** Gives a request back when the AI service failed. */
export async function returnAiUse(person: Person): Promise<void> {
  if (person.is_demo) return;
  await pool.query(`UPDATE ai_usage SET used = GREATEST(used - 1, 0) WHERE user_id = $1 AND month = ${MONTH_SQL}`, [person.id])
    .catch((err: Error) => logger.warn({ err: err.message }, 'Could not return an AI request'));
}

/** What the person used this month and may use, for the plan page. */
export async function aiUseThisMonth(person: Person): Promise<{ used: number; limit: number }> {
  const [limit, { rows }] = await Promise.all([monthlyLimit(person),
    pool.query<{ used: number }>(`SELECT used FROM ai_usage WHERE user_id = $1 AND month = ${MONTH_SQL}`, [person.id])]);
  return { used: rows[0]?.used ?? 0, limit };
}
