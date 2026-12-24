/**
 * NB-082: invalidating a cache prefix reaches every instance and survives a restart.
 * Two copies of the module (two "instances") share one fake Redis.
 */
import type { Request, Response, NextFunction } from 'express';

const store = new Map<string, string>();
const fakeRedis = {
  isNoOp: false,
  get: jest.fn(async (k: string) => store.get(k) ?? null),
  setex: jest.fn(async (k: string, _ttl: number, v: string) => { store.set(k, v); return 'OK'; }),
  incr: jest.fn(async (k: string) => { const n = Number(store.get(k) ?? '0') + 1; store.set(k, String(n)); return n; }),
  del: jest.fn(async () => 1),
};
jest.mock('../lib/redis', () => ({ getRedis: () => fakeRedis }));

type CacheModule = typeof import('../middleware/cache');
const instance = (): CacheModule => {
  let mod!: CacheModule;
  jest.isolateModules(() => { mod = require('../middleware/cache'); });
  return mod;
};

/** Runs the middleware; resolves with what it served from cache, or null after calling the handler. */
async function get(mod: CacheModule, fresh: unknown): Promise<unknown> {
  let served: unknown = null; let fromHandler = false;
  const res = {
    statusCode: 200, vary: jest.fn(), set: jest.fn(),
    json(data: unknown) { served = data; return res; },
  } as unknown as Response & { json: (d: unknown) => Response };
  const req = { method: 'GET', user: { id: 'u1' }, query: {} } as unknown as Request;
  await mod.cacheMiddleware('posts:list', 60)(req, res, (() => { fromHandler = true; res.json(fresh); }) as NextFunction);
  await new Promise((r) => setImmediate(r));
  return fromHandler ? null : served;
}

beforeEach(() => { store.clear(); jest.clearAllMocks(); });

it('serves from cache until any instance invalidates, then everyone reads fresh data', async () => {
  const a = instance(); const b = instance();
  expect(await get(a, ['v1'])).toBeNull();          // miss, stored
  expect(await get(a, ['ignored'])).toEqual(['v1']); // hit
  expect(await get(b, ['ignored'])).toEqual(['v1']); // the other instance shares it

  await b.invalidateCache('posts:list');             // a change handled by instance B
  expect(await get(b, ['v2'])).toBeNull();           // B misses at once
  b._resetCacheVersions(); a._resetCacheVersions();  // after VERSION_MEMO_MS
  expect(await get(a, ['ignored'])).toEqual(['v2']); // A sees the new data, not v1
  expect(fakeRedis.del).not.toHaveBeenCalled();      // one INCR, no per-key deletes
});

it('a restarted instance still invalidates what an earlier one cached', async () => {
  const before = instance();
  await get(before, ['old']);
  const restarted = instance();                      // empty memory
  await restarted.invalidateCache('posts:list');
  expect(await get(restarted, ['new'])).toBeNull();
});

it('bypasses the cache when the version cannot be read', async () => {
  const a = instance();
  fakeRedis.get.mockRejectedValueOnce(new Error('down'));
  expect(await get(a, ['fresh'])).toBeNull();
  expect(fakeRedis.setex).not.toHaveBeenCalled();
});
