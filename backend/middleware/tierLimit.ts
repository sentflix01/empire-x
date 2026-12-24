/**
 * middleware/tierLimit.ts — Subscription tier enforcement
 *
 * Usage:
 *   router.post('/bulk-import', requireAuth, checkTierLimit('bulk_import'), handler)
 *
 * How it works:
 *   1. Takes the business named in the request (?business_id= or body.business_id), which must be
 *      the caller's; without one, the caller's oldest business that has the feature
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
import { isUuid } from '../lib/uuidParams';
import {
  type Tier,
  type TierFeature,
  FEATURE_MIN_TIER,
  TIER_ORDER,
  featureIncluded,
} from '../lib/subscriptionPlans';

const CACHE_TTL = 300; // Redis TTL in seconds (5 minutes)
const LOCAL_TTL = 120_000; // In-process TTL in ms (2 minutes)

interface CachedSub {
  tier: Tier;
  status: string;
  expiresAt: string | null;
  /** businesses.earlier_features_until (lib/subscriptionPlans.ts EARLIER_FEATURE_TIERS). */
  earlierUntil?: string | null;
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

/**
 * The caller's businesses, oldest first; only the named one when the request
 * says which business it is for (?business_id= or a body field).
 */
async function callerBusinesses(req: Request): Promise<string[] | 'invalid' | null> {
  const body = req.body as Record<string, unknown> | undefined;
  const wanted = req.query?.business_id ?? (body && !Array.isArray(body) ? body.business_id : undefined);
  const { rows } = await pool.query<{ id: string }>(
    'SELECT id FROM businesses WHERE owner_id = $1 ORDER BY created_at, id',
    [req.user!.id],
  );
  const ids = rows.map((r) => r.id);
  if (wanted === undefined || wanted === null || wanted === '') return ids;
  if (typeof wanted !== 'string' || !isUuid(wanted)) return 'invalid';
  return ids.includes(wanted) ? [wanted] : null;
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
    `SELECT bs.tier, bs.status, bs.current_period_end, b.earlier_features_until
     FROM businesses b LEFT JOIN business_subscriptions bs ON bs.business_id = b.id
     WHERE b.id = $1
     LIMIT 1`,
    [businessId],
  );

  const result: CachedSub = rows.length
    ? {
        tier: rows[0].current_period_end && new Date(rows[0].current_period_end).getTime() > Date.now()
          ? ((rows[0].tier as Tier) ?? 'freemium') : 'freemium',
        status: rows[0].status ?? 'active',
        expiresAt: rows[0].current_period_end ?? null,
        earlierUntil: rows[0].earlier_features_until ?? null,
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

/** A cached plan can end while it is cached. */
const activeTier = (tier: Tier, expiresAt: string | null): Tier => (expiresAt && new Date(expiresAt).getTime() > Date.now() ? tier : 'freemium');

/** The level a business has now, and whether it includes the feature. */
async function featureAccess(businessId: string, feature: TierFeature): Promise<{ tier: Tier; included: boolean }> {
  const { tier, expiresAt, earlierUntil } = await getTierForBusiness(businessId);
  const active = activeTier(tier, expiresAt);
  return { tier: active, included: featureIncluded(feature, active, earlierUntil) };
}

const upgradeRequired = (feature: TierFeature, currentTier: Tier) => {
  const requiredTier = FEATURE_MIN_TIER[feature][0] ?? 'enterprise';
  return {
    error: 'upgrade_required', currentTier, requiredTier, feature,
    message: `This needs the ${requiredTier[0].toUpperCase()}${requiredTier.slice(1)} plan.`,
  };
};

/** Every paid tool with whether these businesses have it (any of them), for showing or locking it on screen. */
export async function featuresOf(businessIds: string[]): Promise<{ tier: Tier; features: Record<string, boolean> }> {
  const plans = await Promise.all(businessIds.map(async (id) => {
    const { tier, expiresAt, earlierUntil } = await getTierForBusiness(id);
    return { tier: activeTier(tier, expiresAt), earlierUntil };
  }));
  const names = Object.keys(FEATURE_MIN_TIER) as TierFeature[];
  return {
    tier: plans.reduce<Tier>((top, p) => (TIER_ORDER.indexOf(p.tier) > TIER_ORDER.indexOf(top) ? p.tier : top), 'freemium'),
    features: Object.fromEntries(names.map((f) => [f, plans.some((p) => featureIncluded(f, p.tier, p.earlierUntil))])),
  };
}

/** For routes where only some requests use a paid tool. Answers 403 and returns true when this business does not have it. */
export async function refuseWithoutFeature(res: Response, businessId: string, feature: TierFeature): Promise<boolean> {
  const { tier, included } = await featureAccess(businessId, feature);
  if (!included) res.status(403).json(upgradeRequired(feature, tier));
  return !included;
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

      const businesses = await callerBusinesses(req);
      if (businesses === 'invalid') {
        res.status(400).json({ error: 'business_id must be a business id', code: 'VALIDATION_ERROR' });
        return;
      }
      if (!businesses) {
        res.status(404).json({ error: 'Business not found', code: 'BUSINESS_NOT_FOUND' });
        return;
      }
      // For a feature whose effect is public (live location), an owner of
      // several businesses must say which one (audit NB-531).
      if (requireChoiceWhenSeveral && businesses.length > 1) {
        res.status(400).json({ error: 'Choose which business this is for.', code: 'BUSINESS_ID_REQUIRED' });
        return;
      }

      // Each business has its own plan. Without a named business, the oldest
      // one that has the feature is used, never one that does not.
      let currentTier: Tier = 'freemium';
      for (const businessId of businesses) {
        const { tier, included } = await featureAccess(businessId, feature);
        if (included) {
          (req as Request & { businessId?: string }).businessId = businessId;
          next();
          return;
        }
        if (TIER_ORDER.indexOf(tier) > TIER_ORDER.indexOf(currentTier)) currentTier = tier;
      }

      res.status(403).json(upgradeRequired(feature, currentTier));
    } catch (err) {
      logger.error({ err: (err as Error).message, feature }, 'tierLimit check failed');
      // Fail safe — default to most restrictive
      res.status(403).json(upgradeRequired(feature, 'freemium'));
    }
  };
}
