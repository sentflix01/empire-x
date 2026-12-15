'use strict';

/**
 * Shared rate-limit store (lib/rateLimitStore.ts, TD-026).
 * Counts must be shared through Redis, and a Redis problem must fall back to
 * per-instance counting instead of failing the request or dropping the limit.
 */

jest.mock('../lib/logger', () => ({ warn: jest.fn(), info: jest.fn(), error: jest.fn(), debug: jest.fn() }));
jest.mock('../lib/redis', () => ({ getRedis: jest.fn() }));

const express = require('express');
const request = require('supertest');
const { rateLimit } = require('express-rate-limit');
const { getRedis } = require('../lib/redis');
const logger = require('../lib/logger');
const {
  SharedRateLimitStore,
  buildRateLimitStore,
  rateLimitScope,
  sharesCounts,
  _resetRateLimitStoreState,
} = require('../lib/rateLimitStore');

/** One fake Redis server that several "instances" can talk to. */
function makeRedisServer() {
  const data = new Map(); // key -> { value, expiresAt|null }
  const live = (key) => {
    const e = data.get(key);
    if (e && e.expiresAt !== null && e.expiresAt <= Date.now()) { data.delete(key); return undefined; }
    return e;
  };
  const client = {
    status: 'ready',
    isNoOp: false,
    multi() {
      const ops = [];
      const tx = {
        incr(k) { ops.push(() => { const e = live(k) ?? { value: 0, expiresAt: null }; e.value += 1; data.set(k, e); return e.value; }); return tx; },
        pttl(k) { ops.push(() => { const e = live(k); if (!e) return -2; return e.expiresAt === null ? -1 : e.expiresAt - Date.now(); }); return tx; },
        async exec() { return ops.map((op) => [null, op()]); },
      };
      return tx;
    },
    async pexpire(k, ms) { const e = live(k); if (e) e.expiresAt = Date.now() + ms; return e ? 1 : 0; },
    async decr(k) { const e = live(k); if (e) e.value -= 1; return e ? e.value : 0; },
    async del(k) { return data.delete(k) ? 1 : 0; },
  };
  return { client, data };
}

function brokenClient() {
  const fail = () => { throw new Error('connection refused'); };
  return { status: 'ready', isNoOp: false, multi: fail, pexpire: fail, decr: fail, del: fail };
}

/** A tiny app standing in for one backend instance with a 3-per-window limiter. */
function instance(prefix = 'rl:test:') {
  const app = express();
  app.set('trust proxy', 1);
  app.use(rateLimit({ windowMs: 60_000, limit: 3, store: new SharedRateLimitStore(prefix), standardHeaders: true, legacyHeaders: false }));
  app.get('/', (_req, res) => res.json({ ok: true }));
  return app;
}

beforeEach(() => {
  jest.clearAllMocks();
  _resetRateLimitStoreState();
});

describe('scope selection', () => {
  test('defaults to sharing only the sensitive limiters', () => {
    expect(rateLimitScope(undefined)).toBe('auth');
    expect(rateLimitScope('nonsense')).toBe('auth');
    expect(sharesCounts('sensitive', 'auth')).toBe(true);
    expect(sharesCounts('global', 'auth')).toBe(false);
  });

  test('"all" shares every limiter and "memory" shares none', () => {
    expect(rateLimitScope(' ALL ')).toBe('all');
    expect(sharesCounts('global', 'all')).toBe(true);
    expect(rateLimitScope('memory')).toBe('memory');
    expect(sharesCounts('sensitive', 'memory')).toBe(false);
  });

  test('buildRateLimitStore returns the default in-memory store when not shared', () => {
    const before = process.env.RATE_LIMIT_STORE;
    process.env.RATE_LIMIT_STORE = 'memory';
    try {
      expect(buildRateLimitStore('rl:x:', 'sensitive')).toBeUndefined();
    } finally {
      if (before === undefined) delete process.env.RATE_LIMIT_STORE; else process.env.RATE_LIMIT_STORE = before;
    }
    expect(buildRateLimitStore('rl:x:', 'sensitive')).toBeInstanceOf(SharedRateLimitStore);
  });
});

describe('shared counting through Redis', () => {
  test('one limit holds across two instances', async () => {
    const { client, data } = makeRedisServer();
    getRedis.mockReturnValue(client);
    const a = instance();
    const b = instance();

    await request(a).get('/').set('X-Forwarded-For', '203.0.113.7').expect(200);
    await request(b).get('/').set('X-Forwarded-For', '203.0.113.7').expect(200);
    await request(a).get('/').set('X-Forwarded-For', '203.0.113.7').expect(200);
    // The fourth request is blocked even though it reaches the other instance.
    await request(b).get('/').set('X-Forwarded-For', '203.0.113.7').expect(429);
    // Another address has its own count.
    await request(b).get('/').set('X-Forwarded-For', '198.51.100.9').expect(200);

    const entry = data.get('rl:test:203.0.113.7');
    expect(entry.value).toBe(4);
    expect(entry.expiresAt).toBeGreaterThan(Date.now());
    expect(entry.expiresAt).toBeLessThanOrEqual(Date.now() + 60_000);
  });

  test('reset time comes from the Redis expiry', async () => {
    const { client } = makeRedisServer();
    getRedis.mockReturnValue(client);
    const store = new SharedRateLimitStore('rl:t:');
    store.init({ windowMs: 60_000 });
    const first = await store.increment('k');
    const second = await store.increment('k');
    expect(first.totalHits).toBe(1);
    expect(second.totalHits).toBe(2);
    expect(second.resetTime.getTime()).toBeLessThanOrEqual(first.resetTime.getTime() + 5);
    store.shutdown();
  });

  test('decrement and resetKey act on the shared count', async () => {
    const { client, data } = makeRedisServer();
    getRedis.mockReturnValue(client);
    const store = new SharedRateLimitStore('rl:t:');
    store.init({ windowMs: 60_000 });
    await store.increment('k');
    await store.increment('k');
    await store.decrement('k');
    expect(data.get('rl:t:k').value).toBe(1);
    await store.resetKey('k');
    expect(data.has('rl:t:k')).toBe(false);
    store.shutdown();
  });
});

describe('fallback when Redis is unavailable', () => {
  test('a failing Redis still limits, per instance, without errors', async () => {
    getRedis.mockReturnValue(brokenClient());
    const app = instance();
    for (let i = 0; i < 3; i++) await request(app).get('/').set('X-Forwarded-For', '203.0.113.7').expect(200);
    await request(app).get('/').set('X-Forwarded-For', '203.0.113.7').expect(429);
    // Logged once, not on every request.
    expect(logger.warn).toHaveBeenCalledTimes(1);
  });

  test('the no-op client (no REDIS_URL or over quota) counts in memory', async () => {
    getRedis.mockReturnValue({ isNoOp: true, status: 'noop' });
    const app = instance();
    for (let i = 0; i < 3; i++) await request(app).get('/').set('X-Forwarded-For', '203.0.113.7').expect(200);
    await request(app).get('/').set('X-Forwarded-For', '203.0.113.7').expect(429);
  });

  test('recovery is logged when Redis comes back', async () => {
    const { client } = makeRedisServer();
    getRedis.mockReturnValue(brokenClient());
    const store = new SharedRateLimitStore('rl:t:');
    store.init({ windowMs: 60_000 });
    await store.increment('k');
    getRedis.mockReturnValue(client);
    await store.increment('k');
    expect(logger.info).toHaveBeenCalledWith(expect.stringContaining('available again'));
    store.shutdown();
  });
});
