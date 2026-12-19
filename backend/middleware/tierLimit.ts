/**
 * middleware/tierLimit.ts — Subscription tier enforcement
 *
 * Usage:
 *   router.post('/bulk-import', requireAuth, checkTierLimit('bulk_import'), handler)
 *
 * How it works:
 *   1. Looks up the caller's business_id from req.user.id (via businesses table)
 *   2. Reads sub:{business_id} from Redis (TTL 300s)
 *   3. On cache miss: queries business_subscriptions; writes to Redis
 *   4. If no row exists: treats as freemium (backward compatible)
 *   5. Checks tier against FEATURE_MIN_TIER[feature]
 *   6. Returns 403 { error: 'upgrade_required', currentTier, requiredTier, feature }
 *      or calls next()
 *
 * Files touched:
 *   backend/middleware/tierLimit.ts     (this file)
 *   backend/lib/subscriptionPlans.ts    (tier/feature constants)
 *   backend/lib/redis.ts                (cache layer)
 *   backend/db/pool.ts                  (DB lookup)
 */

import type { Request, Response, NextFunction, RequestHandler } from 'express';
import type { Redis as RedisClient } from 'ioredis';
import pool from '../db/pool';
import { getRedis } from '../lib/redis';
import logger from '../lib/logger';
import {
  type Tier,
  type TierFeature,
  FEATURE_MIN_TIER,
  tierMeetsRequirement,
} from '../lib/subscriptionPlans';

const CACHE_TTL = 300; // Redis TTL in seconds (5 minutes)
const LOCAL_TTL = 120_000; // In-process TTL in ms (2 minutes)

interface CachedSub {
  tier: Tier;
  status: string;
  expiresAt: string | null;
}

// ── In-process tier cache (per pod, zero Redis commands on hit) ───────────────
// Subscription tier changes very rarely (upgrade/cancel/webhook).
// A 2-minute in-process cache means at most 1 Redis GET per businessId per
// 2 minutes instead of 1 per authenticated request.

const localSubCache = new Map<string, { value: CachedSub; expiresAt: number }>();

function localSubGet(businessId: string): CachedSub | undefined {
  const entry = localSubCache.get(businessId);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) { localSubCache.delete(businessId); return undefined; }
  return entry.value;
}

function localSubSet(businessId: string, value: CachedSub): void {
  localSubCache.set(businessId, { value, expiresAt: Date.now() + LOCAL_TTL });
}

// ── Business-id lookup cache (avoids repeated DB SELECTs for the same user) ──
// owner_id → business_id mapping never changes once a business is created.

const localBizCache = new Map<string, { id: string | null; several: boolean; expiresAt: number }>();
const BIZ_LOCAL_TTL = 300_000; // 5 minutes

/**
 * The owner's first business (oldest first, so the answer is always the same:
 * the query used to have no ORDER BY, audit NB-531), and whether they own more.
 */
async function getBusinessId(userId: string): Promise<{ id: string | null; several: boolean }> {
  const cached = localBizCache.get(userId);
  if (cached && Date.now() < cached.expiresAt) return { id: cached.id, several: cached.several };

  const { rows } = await pool.query(
    'SELECT id FROM businesses WHERE owner_id = $1 ORDER BY created_at, id LIMIT 2',
    [userId],
  );
  const id = rows[0]?.id ?? null;
  const several = rows.length > 1;
  localBizCache.set(userId, { id, several, expiresAt: Date.now() + BIZ_LOCAL_TTL });
  return { id, several };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A business the caller named (body business_id, or ?business_id=), if any. */
function requestedBusinessId(req: Request): unknown {
  const fromBody = (req.body as { business_id?: unknown } | undefined)?.business_id;
  return fromBody ?? req.query?.business_id;
}

async function getTierForBusiness(businessId: string): Promise<CachedSub> {
  // 1. In-process cache (zero Redis commands)
  const localHit = localSubGet(businessId);
  if (localHit) return localHit;

  const redis = getRedis();
  const key = `sub:${businessId}`;

  // 2. Redis cache
  if (!redis.isNoOp) {
    try {
      const cached = await (redis as RedisClient).get(key);
      if (cached) {
        const result = JSON.parse(cached) as CachedSub;
        localSubSet(businessId, result);
        return result;
      }
    } catch {
      // fall through to DB
    }
  }

  // 3. Database
  const { rows } = await pool.query(
    `SELECT tier, status, current_period_end
     FROM business_subscriptions
     WHERE business_id = $1
     LIMIT 1`,
    [businessId],
  );

  const result: CachedSub = rows.length
    ? {
        tier: rows[0].current_period_end && new Date(rows[0].current_period_end).getTime() > Date.now()
          ? ((rows[0].tier as Tier) ?? 'freemium') : 'freemium',
        status: rows[0].status ?? 'active',
        expiresAt: rows[0].current_period_end ?? null,
      }
    : { tier: 'freemium', status: 'active', expiresAt: null };

  localSubSet(businessId, result);

  // Write to Redis cache
  if (!redis.isNoOp) {
    try {
      await (redis as RedisClient).setex(key, CACHE_TTL, JSON.stringify(result));
    } catch {
      // non-fatal
    }
  }

  return result;
}

/**
 * Invalidate the cached subscription tier for a business.
 * Call this after any subscription change (upgrade, cancel, webhook).
 */
export async function invalidateSubCache(businessId: string): Promise<void> {
  // Always bust in-process cache immediately so the next request gets fresh data
  localSubCache.delete(businessId);

  const redis = getRedis();
  if (redis.isNoOp) return;
  try {
    await (redis as RedisClient).del(`sub:${businessId}`);
  } catch { /* non-fatal */ }
}

/**
 * Express middleware factory that gates a route behind a minimum subscription tier.
 */
export function checkTierLimit(
  feature: TierFeature,
  { requireChoiceWhenSeveral = false }: { requireChoiceWhenSeveral?: boolean } = {},
): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user?.id) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      // The caller may name one of their businesses (audit NB-531): an owner
      // of several must not have the feature, and its tier, applied to
      // whichever business the database returns first.
      const named = requestedBusinessId(req);
      let businessId: string | null;
      if (named != null && named !== '') {
        if (typeof named !== 'string' || !UUID.test(named)) {
          res.status(400).json({ error: 'business_id must be a business id', code: 'VALIDATION_ERROR' });
          return;
        }
        const { rows } = await pool.query('SELECT id FROM businesses WHERE id = $1 AND owner_id = $2', [named, req.user.id]);
        if (!rows.length) {
          res.status(404).json({ error: 'Business not found', code: 'BUSINESS_NOT_FOUND' });
          return;
        }
        businessId = rows[0].id;
      } else {
        const found = await getBusinessId(req.user.id);
        businessId = found.id;
        const several = found.several;
        // For a feature whose effect is public (live location), an owner of
        // several businesses must say which one (audit NB-531).
        if (several && requireChoiceWhenSeveral) {
          res.status(400).json({ error: 'Choose which business this is for.', code: 'BUSINESS_ID_REQUIRED' });
          return;
        }
      }
      if (!businessId) {
        // No business — default to freemium check
        const required = FEATURE_MIN_TIER[feature];
        if (!tierMeetsRequirement('freemium', required)) {
          res.status(403).json({
            error: 'upgrade_required',
            currentTier: 'freemium',
            requiredTier: required[0],
            feature,
          });
          return;
        }
        next();
        return;
      }

      // Attach businessId to request for downstream handlers
      (req as Request & { businessId?: string }).businessId = businessId;

      const sub = await getTierForBusiness(businessId);
      const required = FEATURE_MIN_TIER[feature];

      if (!tierMeetsRequirement(sub.tier, required)) {
        res.status(403).json({
          error: 'upgrade_required',
          currentTier: sub.tier,
          requiredTier: required[0],
          feature,
        });
        return;
      }

      next();
    } catch (err) {
      logger.error({ err: (err as Error).message, feature }, 'tierLimit check failed');
      // Fail safe — default to most restrictive
      res.status(403).json({
        error: 'upgrade_required',
        currentTier: 'freemium',
        requiredTier: FEATURE_MIN_TIER[feature][0],
        feature,
      });
    }
  };
}
