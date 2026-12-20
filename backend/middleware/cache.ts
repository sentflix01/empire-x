/**
 * middleware/cache.ts — Redis-backed HTTP response caching
 *
 * Usage:
 *   router.get('/', cacheMiddleware('posts:list', 60), handler)
 *
 * - Returns cached JSON immediately on HIT (no DB query)
 * - On MISS: intercepts res.json to store the result, then serves it
 * - Skips caching for non-GET requests and when Redis is unavailable
 * - Sets X-Cache: HIT/MISS and Cache-Control headers
 *
 * Invalidation (audit NB-082): each prefix has a version number in Redis
 * (`cache:ver:<prefix>`), and every cache key includes it. invalidateCache()
 * increments the version, so every instance stops reading the old keys, which
 * then expire by their TTL. Before, invalidation deleted only the keys this
 * process remembered writing, so after a restart or on a second instance a
 * change left stale responses for up to their TTL.
 * Each process keeps the version it read for VERSION_MEMO_MS, so a cached GET
 * normally costs one Redis command; an invalidation on this instance applies
 * here at once and on the others within VERSION_MEMO_MS.
 */
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import type { Redis as RedisClient } from 'ioredis';
import { getRedis } from '../lib/redis';
import logger from '../lib/logger';

// ── Prefix versions ───────────────────────────────────────────────────────────
/** How long a process trusts the version it read for a prefix. */
export const VERSION_MEMO_MS = 5_000;
const _versions = new Map<string, { v: string; at: number }>();

const versionKey = (prefix: string) => `cache:ver:${prefix}`;

/** The prefix's current version ('0' before the first invalidation). Throws when Redis fails. */
async function currentVersion(redis: RedisClient, prefix: string, now = Date.now()): Promise<string> {
  const memo = _versions.get(prefix);
  if (memo && now - memo.at < VERSION_MEMO_MS) return memo.v;
  const v = (await redis.get(versionKey(prefix))) ?? '0';
  _versions.set(prefix, { v, at: now });
  return v;
}

/** Test hook: forget the versions this process read. */
export function _resetCacheVersions(): void {
  _versions.clear();
}

export interface CacheOptions {
  varyByUser?: boolean;   // include user ID in cache key
  varyByQuery?: boolean;  // include query string in cache key (default true)
  /** Guests and signed-in users get different results (e.g. private businesses). */
  varyByAuth?: boolean;
}

/**
 * Express middleware that caches JSON responses in Redis.
 *
 * @param prefix    Cache key prefix, e.g. 'posts:list'
 * @param ttlSecs   Time-to-live in seconds (default 30)
 * @param opts      { varyByUser, varyByQuery }
 */
export function cacheMiddleware(
  prefix: string,
  ttlSecs = 30,
  opts: CacheOptions = {},
): RequestHandler {
  const { varyByUser = false, varyByQuery = true, varyByAuth = false } = opts;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // Keep responses separate across server-selected workspace contexts and
    // seed-filtered Real content. Intermediary caches must not cross the modes.
    res.vary('X-Real-Only');
    // Browser caches must also partition personalized responses. The server-side
    // Redis key is not visible to the browser and cannot protect account switches.
    if (varyByUser || varyByAuth) {
      res.vary('Authorization');
      res.vary('Cookie');
    }
    // Guests and Demo accounts are served directly from PostgreSQL; only Real
    // signed-in users use the shared Redis response cache.
    if (req.method !== 'GET' || !req.user || req.user.is_demo) {
      next();
      return;
    }

    const redis = getRedis();
    if (redis.isNoOp) { next(); return; }

    const querySuffix =
      varyByQuery && Object.keys(req.query).length
        ? ':' + new URLSearchParams(req.query as Record<string, string>).toString()
        : '';
    // Anonymous requests share one bucket; authenticated users are isolated.
    const userSuffix = varyByUser && req.user?.id ? `:u:${req.user.id}` : '';
    const modeSuffix = req.realOnly ? ':real-only' : ':all-users';
    let version: string;
    try {
      version = await currentVersion(redis as RedisClient, prefix);
    } catch (err) {
      logger.warn({ err: (err as Error).message, prefix }, 'Cache version read error — bypassing');
      next();
      return;
    }
    const key = `cache:${prefix}:v${version}${querySuffix}${userSuffix}${modeSuffix}`;
    // Personalized responses must never be stored by shared caches/CDNs.
    const cacheControl = varyByUser || varyByAuth
      ? `private, max-age=${Math.floor(ttlSecs / 2)}, stale-while-revalidate=${ttlSecs}`
      : `public, max-age=${Math.floor(ttlSecs / 2)}, stale-while-revalidate=${ttlSecs}`;

    try {
      const hit = await (redis as RedisClient).get(key);
      if (hit) {
        res.set('X-Cache', 'HIT');
        res.set('Cache-Control', cacheControl);
        res.json(JSON.parse(hit));
        return;
      }
    } catch (err) {
      logger.warn({ err: (err as Error).message, key }, 'Cache read error — bypassing');
    }

    // MISS — monkey-patch res.json to store the response
    const originalJson = res.json.bind(res);
    res.json = (data: unknown): Response => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        (redis as RedisClient).setex(key, ttlSecs, JSON.stringify(data))
          .catch((err: Error) => {
            logger.warn({ err: err.message, key }, 'Cache write error');
          });
      }
      res.set('X-Cache', 'MISS');
      res.set('Cache-Control', cacheControl);
      return originalJson(data);
    };

    next();
  };
}

/**
 * Invalidate every cached response under `prefix`, on every instance: one INCR.
 * The old keys are no longer read and expire by their TTL. Never throws.
 */
export async function invalidateCache(prefix: string): Promise<void> {
  const redis = getRedis();
  if (redis.isNoOp) return;
  try {
    const v = await (redis as RedisClient).incr(versionKey(prefix));
    _versions.set(prefix, { v: String(v), at: Date.now() });
  } catch (err) {
    // The memo is dropped, so this instance reads the version again on its next request.
    _versions.delete(prefix);
    logger.warn({ err: (err as Error).message, prefix }, 'Cache invalidation error');
  }
}

module.exports = { cacheMiddleware, invalidateCache, VERSION_MEMO_MS, _resetCacheVersions };
