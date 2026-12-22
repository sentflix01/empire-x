/**
 * lib/productAllowance.ts — how many products a business may have on its plan
 * (audit NB-483; the numbers are TIER_LIMITS, which the plan page shows).
 *
 * Counted: every product except archived ones. A business over its limit (an
 * ended plan, or products added before this check) keeps and edits what it has;
 * it only cannot add more. Two saves at the same moment can pass together and
 * end a few products over; that is accepted, the limit is not a security rule.
 */
import type { PoolClient } from 'pg';
import type { Response } from 'express';
import pool from '../db/pool';
import { TIER_LIMITS, type Tier } from './subscriptionPlans';

type Db = Pick<PoolClient, 'query'>;
export interface ProductRoom { limit: number; used: number; left: number }

export async function productRoom(businessId: string, db: Db = pool): Promise<ProductRoom> {
  const { rows: [row] } = await db.query<{ tier: Tier; used: number }>(
    `SELECT COALESCE((SELECT tier FROM business_subscriptions
                       WHERE business_id = $1 AND current_period_end > NOW() LIMIT 1), 'freemium') AS tier,
            (SELECT COUNT(*) FROM products WHERE business_id = $1 AND status <> 'archived')::int AS used`,
    [businessId],
  );
  const limit = (TIER_LIMITS[row?.tier] ?? TIER_LIMITS.freemium).maxProducts;
  const used = Number(row?.used ?? 0);
  return { limit, used, left: Math.max(0, limit - used) };
}

/** Answers 403 PRODUCT_LIMIT and returns false when `adding` more products do not fit. */
export async function hasProductRoom(res: Response, businessId: string, adding = 1): Promise<boolean> {
  if (adding < 1) return true;
  const room = await productRoom(businessId);
  if (adding <= room.left) return true;
  const count = room.limit.toLocaleString('en-US');
  const message = `Your plan allows ${count} products and you have ${room.used.toLocaleString('en-US')}. Archive some, or choose a bigger plan.`;
  res.status(403).json({ error: message, message, code: 'PRODUCT_LIMIT', limit: room.limit, used: room.used });
  return false;
}
