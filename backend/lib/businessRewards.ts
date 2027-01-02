/**
 * lib/businessRewards.ts — rewards a business earns from real orders and reviews (DECISIONS 2027-01-02 "Rewards a
 * business earns"). Nobody can type them in or buy them; an admin can take one away.
 *
 * Counted once a day by the job business-rewards, and for one business when an admin takes a reward away or gives it
 * back. Each customer counts once. Left out: the owner, seed and demo accounts, guests (nothing tells two apart), and
 * every order that is not completed now, so a refund takes the customer out again.
 */
import pool from '../db/pool';

export const CUSTOMER_LEVELS = [10, 50, 100] as const;
export const RATING_MIN = 4.8;
export const RATING_REVIEWS = 10;
export const REWARD_KINDS = ['customers', 'rating'] as const;
export type RewardKind = (typeof REWARD_KINDS)[number];

export interface RewardProgress {
  /** level: what visitors see now, 0 for none. next: the next level, null after the last. */
  customers: { count: number; level: number; next: number | null; removed: boolean };
  rating: { average: number; reviews: number; earned: boolean; min_average: number; min_reviews: number; removed: boolean };
  /** null until the first daily count. */
  counted_at: string | null;
}

const LEVEL_SQL = `CASE ${[...CUSTOMER_LEVELS].reverse().map((n) => `WHEN f.customers >= ${n} THEN ${n}`).join(' ')} ELSE 0 END`;
/** $1: one business, or NULL for all. A person must be a real account and not the owner. */
const personSql = (id: string) => `JOIN users u ON u.id = ${id} AND NOT u.is_seed AND NOT u.is_demo JOIN businesses b ON b.id = x.business_id AND b.owner_id <> u.id`;
const COUNT_SQL = `
  INSERT INTO business_rewards (business_id, customers, reviews, average, counted_at)
  SELECT b.id, COALESCE(c.n, 0), COALESCE(r.n, 0), COALESCE(r.average, 0), NOW()
    FROM businesses b
    LEFT JOIN (SELECT x.business_id, COUNT(DISTINCT x.buyer_id)::int AS n FROM orders x ${personSql('x.buyer_id')}
                WHERE x.status = 'completed' AND ($1::uuid IS NULL OR x.business_id = $1) GROUP BY 1) c ON c.business_id = b.id
    LEFT JOIN (SELECT x.business_id, COUNT(*)::int AS n, ROUND(AVG(x.rating)::numeric, 2) AS average FROM business_reviews x ${personSql('x.reviewer_id')}
                WHERE x.status = 'visible' AND ($1::uuid IS NULL OR x.business_id = $1) GROUP BY 1) r ON r.business_id = b.id
   WHERE $1::uuid IS NULL OR b.id = $1
  ON CONFLICT (business_id) DO UPDATE SET customers = EXCLUDED.customers, reviews = EXCLUDED.reviews, average = EXCLUDED.average, counted_at = EXCLUDED.counted_at`;
/** Only businesses whose reward changes are written. */
const SHOW_SQL = `
  UPDATE businesses b SET reward_customers = n.level, reward_highly_rated = n.rated
    FROM (SELECT f.business_id, CASE WHEN f.customers_removed_at IS NULL THEN ${LEVEL_SQL} ELSE 0 END AS level,
                 (f.rating_removed_at IS NULL AND f.reviews >= ${RATING_REVIEWS} AND f.average >= ${RATING_MIN}) AS rated
            FROM business_rewards f WHERE $1::uuid IS NULL OR f.business_id = $1) n
   WHERE b.id = n.business_id AND (b.reward_customers, b.reward_highly_rated) IS DISTINCT FROM (n.level, n.rated)`;

/** One count at a time: a daily run that began before an admin's removal must not put the reward back. */
async function count(businessId: string | null, before?: { sql: string; params: unknown[] }): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('business_rewards'))");
    if (before) await client.query(before.sql, before.params);
    await client.query(COUNT_SQL, [businessId]);
    const { rowCount } = await client.query(SHOW_SQL, [businessId]);
    await client.query('COMMIT');
    return rowCount ?? 0;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally { client.release(); }
}

/** The daily job: every business. Returns how many gained or lost a reward. */
export const countBusinessRewards = async (): Promise<{ changed: number }> => ({ changed: await count(null) });

/** An admin takes a reward away, or gives it back; it shows at once. */
export async function setRewardRemoved(businessId: string, kind: RewardKind, removed: boolean): Promise<void> {
  const column = kind === 'customers' ? 'customers_removed_at' : 'rating_removed_at';
  await count(businessId, {
    sql: `INSERT INTO business_rewards (business_id, ${column}) VALUES ($1, CASE WHEN $2::boolean THEN NOW() END)
          ON CONFLICT (business_id) DO UPDATE SET ${column} = EXCLUDED.${column}`,
    params: [businessId, removed],
  });
}

/** The numbers behind the rewards, for the owner and admins. */
export async function readRewardProgress(businessId: string): Promise<RewardProgress> {
  const { rows: [r] } = await pool.query<Record<string, unknown>>(
    `SELECT b.reward_customers, b.reward_highly_rated, f.customers, f.reviews, f.average, f.customers_removed_at, f.rating_removed_at, f.counted_at
       FROM businesses b LEFT JOIN business_rewards f ON f.business_id = b.id WHERE b.id = $1`, [businessId]);
  const customers = Number(r?.customers ?? 0);
  return {
    customers: { count: customers, level: Number(r?.reward_customers ?? 0), next: CUSTOMER_LEVELS.find((n) => n > customers) ?? null, removed: Boolean(r?.customers_removed_at) },
    rating: {
      average: Number(r?.average ?? 0), reviews: Number(r?.reviews ?? 0), earned: r?.reward_highly_rated === true,
      min_average: RATING_MIN, min_reviews: RATING_REVIEWS, removed: Boolean(r?.rating_removed_at),
    },
    counted_at: r?.counted_at ? new Date(r.counted_at as Date).toISOString() : null,
  };
}
