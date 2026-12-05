/**
 * lib/rateLimitStore.ts — shared rate-limit counters for express-rate-limit (TD-026).
 *
 * Counts live in Redis, so a limit holds across every backend instance. When
 * Redis is not configured, over quota or failing, the same limiter keeps
 * counting in this process's memory instead (the behavior before this store),
 * so a Redis problem never turns into failed requests or into no limit at all.
 *
 * Which limiters share their counts is set by RATE_LIMIT_STORE:
 *   auth   (default) — sign-in, sign-up, password, MFA and coupon limiters.
 *                      Low traffic, and the ones brute force targets.
 *   all    — also the global /api limiter (one Redis command per API request;
 *            use with a Redis plan sized for it, not the Upstash free tier).
 *   memory — nothing is shared (single-instance deployments).
 */
import { MemoryStore, type Options, type Store, type IncrementResponse } from 'express-rate-limit';
import type { Redis as RedisClient } from 'ioredis';
import { getRedis } from './redis';
import logger from './logger';

export type RateLimitScope = 'auth' | 'all' | 'memory';

export function rateLimitScope(raw = process.env.RATE_LIMIT_STORE): RateLimitScope {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === 'all' || value === 'memory') return value;
  return 'auth';
}

/** Should a limiter of this kind keep its counts in Redis? */
export function sharesCounts(kind: 'global' | 'sensitive', scope = rateLimitScope()): boolean {
  if (scope === 'memory') return false;
  if (scope === 'all') return true;
  return kind === 'sensitive';
}

let redisHealthy = true;

function readyClient(): RedisClient {
  const client = getRedis();
  if (client.isNoOp) throw new Error('Redis is not configured');
  const status = (client as { status?: string }).status;
  if (status && status !== 'ready' && status !== 'connect') throw new Error(`Redis not ready (${status})`);
  return client as RedisClient;
}

function markHealthy(): void {
  if (!redisHealthy) {
    redisHealthy = true;
    logger.info('rateLimitStore: Redis available again; limits are shared across instances');
  }
}

function markUnhealthy(err: unknown): void {
  if (redisHealthy) {
    redisHealthy = false;
    logger.warn({ err: (err as Error)?.message }, 'rateLimitStore: Redis unavailable; counting in this instance only');
  }
}

export class SharedRateLimitStore implements Store {
  readonly prefix: string;
  readonly localKeys = false;
  private windowMs = 60_000;
  private readonly memory = new MemoryStore();

  constructor(prefix: string) {
    this.prefix = prefix;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
    this.memory.init(options);
  }

  async increment(key: string): Promise<IncrementResponse> {
    const redisKey = this.prefix + key;
    try {
      const client = readyClient();
      const results = await client.multi().incr(redisKey).pttl(redisKey).exec();
      if (!results) throw new Error('Redis transaction aborted');
      const [[incrErr, hits], [ttlErr, ttl]] = results as [[Error | null, number], [Error | null, number]];
      if (incrErr || ttlErr) throw incrErr ?? ttlErr;
      let remainingMs = Number(ttl);
      if (!(remainingMs > 0)) {
        // First hit in the window (or a key left without expiry): start the window now.
        await client.pexpire(redisKey, this.windowMs);
        remainingMs = this.windowMs;
      }
      markHealthy();
      return { totalHits: Number(hits), resetTime: new Date(Date.now() + remainingMs) };
    } catch (err) {
      markUnhealthy(err);
      return this.memory.increment(key);
    }
  }

  async decrement(key: string): Promise<void> {
    try {
      await readyClient().decr(this.prefix + key);
    } catch {
      /* best effort, as the in-memory count below */
    }
    await this.memory.decrement(key);
  }

  async resetKey(key: string): Promise<void> {
    try {
      await readyClient().del(this.prefix + key);
    } catch {
      /* best effort */
    }
    await this.memory.resetKey(key);
  }

  shutdown(): void {
    this.memory.shutdown();
  }
}

/** Store for one limiter: shared through Redis, or undefined for the default in-memory store. */
export function buildRateLimitStore(prefix: string, kind: 'global' | 'sensitive'): Store | undefined {
  return sharesCounts(kind) ? new SharedRateLimitStore(prefix) : undefined;
}

/** Test hook: forget the logged Redis health state. */
export function _resetRateLimitStoreState(): void {
  redisHealthy = true;
}
