/**
 * The Loyalty card website section (Pro, DECISIONS 2026-12-24; migrate136):
 * "Buy 9, get 1 free". One stamp for each order at the business that was made
 * after the customer took the card and whose payment the seller confirmed.
 * Stamps are counted from the orders each time, never stored.
 */
import pool from '../db/pool';
import logger from './logger';
import { queueNotification } from './queue';

export const MIN_NEEDED = 2;
export const MAX_NEEDED = 20;
/** A reward given by mistake can be taken back this long. */
export const UNDO_HOURS = 24;

export interface LoyaltyRule { needed: number; reward: string; minTotal: number }
export interface LoyaltyCard { id: string; needed: number; reward: string; min_total: number; joined_at: string; stamps: number; given: number }

/** The rule in the Loyalty card section, or null while the owner has not finished it. */
export function loyaltyRule(sections: unknown): LoyaltyRule | null {
  let list = sections;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { return null; } }
  if (!Array.isArray(list)) return null;
  const s = list.find((x) => x && typeof x === 'object' && (x as { type?: unknown }).type === 'loyalty_card') as Record<string, unknown> | undefined;
  if (!s) return null;
  const needed = /^\s*\d{1,3}\s*$/.test(String(s.loyCount ?? '')) ? Number(s.loyCount) : NaN;
  const reward = String(s.loyReward ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!Number.isInteger(needed) || needed < MIN_NEEDED || needed > MAX_NEEDED || !reward) return null;
  // The first number: "100 ETB", "Br. 1,000".
  const min = parseFloat((/\d[\d,\s]*(?:\.\d+)?/.exec(String(s.loyMin ?? ''))?.[0] ?? '').replace(/[,\s]/g, ''));
  return { needed, reward, minTotal: Number.isFinite(min) ? Math.min(min, 1e9) : 0 };
}

/**
 * Orders of card `c` that count and are not used by an earlier reward. Buying a
 * gift card, a package or a membership is left out: using it is the visit, and it was paid once.
 */
const COUNTED_ORDERS_SQL = `
  SELECT o.id, o.created_at FROM orders o
   WHERE o.buyer_id = c.user_id AND o.business_id = c.business_id AND o.created_at >= c.joined_at
     AND o.product_type NOT IN ('gift', 'membership') AND o.total_price > 0 AND o.total_price >= c.min_total
     AND (o.status = 'completed' OR (o.payment_confirmed_at IS NOT NULL AND o.status IN ('paid','confirmed','processing','shipped','delivered')))
     AND NOT EXISTS (SELECT 1 FROM loyalty_used_orders u WHERE u.order_id = o.id)`;
const CARD_COLUMNS = `c.id, c.needed, c.reward, c.min_total::float8 AS min_total, c.joined_at,
  (SELECT COUNT(*) FROM (${COUNTED_ORDERS_SQL}) n)::int AS stamps,
  (SELECT COUNT(*) FROM loyalty_rewards r WHERE r.card_id = c.id)::int AS given`;

export async function cardOf(businessId: string, userId: string): Promise<LoyaltyCard | null> {
  const { rows } = await pool.query<LoyaltyCard>(`SELECT ${CARD_COLUMNS} FROM loyalty_cards c WHERE c.business_id = $1 AND c.user_id = $2`, [businessId, userId]);
  return rows[0] ?? null;
}

/** Makes the customer's card; asking again keeps the first one. */
export async function takeCard(businessId: string, userId: string, rule: LoyaltyRule): Promise<LoyaltyCard> {
  await pool.query(
    `INSERT INTO loyalty_cards (business_id, user_id, needed, reward, min_total) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (business_id, user_id) DO NOTHING`,
    [businessId, userId, rule.needed, rule.reward, rule.minTotal]);
  return (await cardOf(businessId, userId))!;
}

export async function dropCard(businessId: string, userId: string): Promise<void> {
  await pool.query('DELETE FROM loyalty_cards WHERE business_id = $1 AND user_id = $2', [businessId, userId]);
}

/** The owner's list: rewards to give first, then the fullest cards. */
export async function listCards(businessId: string): Promise<{ total: number; cards: Array<LoyaltyCard & { name: string | null; undo_until: string | null }> }> {
  const [{ rows }, { rows: [n] }] = await Promise.all([
    pool.query(
      `SELECT x.* FROM (
         SELECT ${CARD_COLUMNS}, COALESCE(NULLIF(p.display_name, ''), u.full_name) AS name,
                (SELECT MAX(r.given_at) + make_interval(hours => $2) FROM loyalty_rewards r WHERE r.card_id = c.id AND r.given_at > NOW() - make_interval(hours => $2)) AS undo_until
           FROM loyalty_cards c JOIN users u ON u.id = c.user_id
           LEFT JOIN LATERAL (SELECT display_name FROM user_profiles WHERE user_id = c.user_id LIMIT 1) p ON TRUE
          WHERE c.business_id = $1) x
        ORDER BY x.stamps >= x.needed DESC, x.stamps DESC, x.joined_at LIMIT 300`, [businessId, UNDO_HOURS]),
    pool.query<{ total: number }>('SELECT COUNT(*)::int AS total FROM loyalty_cards WHERE business_id = $1', [businessId]),
  ]);
  return { total: n.total, cards: rows };
}

/** Runs `work` with the card locked, so that two presses cannot use the same orders. */
async function withCard<T>(businessId: string, cardId: string, work: (db: { query: typeof pool.query }, card: { id: string; needed: number; user_id: string }) => Promise<T>): Promise<T | null> {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows: [card] } = await db.query('SELECT id, needed, user_id FROM loyalty_cards WHERE id = $1 AND business_id = $2 FOR UPDATE', [cardId, businessId]);
    const out = card ? await work(db as never, card) : null;
    await db.query('COMMIT');
    return out;
  } catch (err) {
    await db.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    db.release();
  }
}

/**
 * The owner hands over the reward: the oldest counted orders are used up, later
 * ones stay on the card. The next round follows the rule on the website now.
 */
export async function giveReward(businessId: string, cardId: string, next: LoyaltyRule | null): Promise<'given' | 'not_full' | null> {
  let customer = '';
  const result = await withCard(businessId, cardId, async (db, card) => {
    customer = card.user_id;
    const { rows: orders } = await db.query<{ id: string }>(
      `SELECT x.id FROM loyalty_cards c CROSS JOIN LATERAL (${COUNTED_ORDERS_SQL}) x WHERE c.id = $1 ORDER BY x.created_at, x.id LIMIT $2`, [cardId, card.needed]);
    if (orders.length < card.needed) return 'not_full' as const;
    await db.query(
      `WITH r AS (INSERT INTO loyalty_rewards (card_id, needed, reward, min_total) SELECT id, needed, reward, min_total FROM loyalty_cards WHERE id = $1 RETURNING id)
       INSERT INTO loyalty_used_orders (order_id, reward_id) SELECT o, r.id FROM r, unnest($2::uuid[]) o`, [cardId, orders.map((o) => o.id)]);
    await db.query(
      `UPDATE loyalty_cards SET told_at = NULL, needed = COALESCE($2, needed), reward = COALESCE($3, reward), min_total = COALESCE($4, min_total) WHERE id = $1`,
      [cardId, next?.needed ?? null, next?.reward ?? null, next?.minTotal ?? null]);
    return 'given' as const;
  });
  // Later stamps may already fill the next card.
  if (result === 'given') await tellWhenFull({ buyer_id: customer, business_id: businessId });
  return result;
}

/** Takes back the last reward (given by mistake): its orders count again under its own rule. */
export async function undoReward(businessId: string, cardId: string): Promise<boolean> {
  return Boolean(await withCard(businessId, cardId, async (db) => {
    const { rows: [last] } = await db.query<{ needed: number; reward: string; min_total: string }>(
      `DELETE FROM loyalty_rewards WHERE id = (SELECT id FROM loyalty_rewards WHERE card_id = $1 ORDER BY given_at DESC LIMIT 1)
          AND given_at > NOW() - make_interval(hours => $2) RETURNING needed, reward, min_total`, [cardId, UNDO_HOURS]);
    if (!last) return false;
    await db.query('UPDATE loyalty_cards SET needed = $2, reward = $3, min_total = $4, told_at = NOW() WHERE id = $1', [cardId, last.needed, last.reward, last.min_total]);
    return true;
  }));
}

/** After an order is confirmed or a reward is given: tells the customer, once per round, that the reward is ready. */
export async function tellWhenFull(order: { buyer_id?: unknown; business_id?: unknown }): Promise<void> {
  if (!order.buyer_id || !order.business_id) return;
  try {
    const { rows: [full] } = await pool.query<{ reward: string; business: string | null; site: string | null }>(
      `UPDATE loyalty_cards c SET told_at = NOW()
        WHERE c.business_id = $1 AND c.user_id = $2 AND c.told_at IS NULL AND (SELECT COUNT(*) FROM (${COUNTED_ORDERS_SQL}) n) >= c.needed
        RETURNING c.reward, (SELECT b.business_name FROM businesses b WHERE b.id = c.business_id) AS business,
          (SELECT s.id FROM showrooms s WHERE s.business_id = c.business_id AND s.status = 'published' ORDER BY s.created_at DESC LIMIT 1) AS site`,
      [order.business_id, order.buyer_id]);
    if (!full) return;
    await queueNotification({
      userId: String(order.buyer_id), type: 'business', title: `Your loyalty card is full: ${full.reward}`,
      body: `Ask ${full.business ?? 'the business'} for your reward.`, link: full.site ? `/showrooms/${full.site}` : '/orders',
    });
  } catch (err) {
    // Never in the way of the order itself.
    logger.error({ err: (err as Error).message }, 'loyalty card message failed');
  }
}
