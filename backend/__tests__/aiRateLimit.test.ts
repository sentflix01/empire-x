/**
 * AI per-user quota (audit NB-040) and the removed free-form prompt route
 * (audit NB-041).
 *
 * The quota used to switch off without Redis, or when Redis failed. It now
 * keeps counting in this process's memory instead.
 */
import express from 'express';
import request from 'supertest';

const complete = jest.fn();
let redisMode: 'absent' | 'failing' = 'absent';
let userId = 'seller-1';

// The monthly number has its own tests on Postgres (test/db/planLevels.db.test.js).
jest.mock('../lib/aiUsage', () => ({ takeAiUse: jest.fn(async () => ({ ok: true, limit: 20, higher: true })), returnAiUse: jest.fn(async () => undefined) }));
jest.mock('../middleware/auth', () => ({
  requireAuth: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    (req as express.Request & { user?: { id: string } }).user = { id: userId };
    next();
  },
}));
jest.mock('../lib/ai', () => ({
  complete: (...args: unknown[]) => complete(...args),
  chat: jest.fn(),
  chatStream: jest.fn(),
  isConfigured: () => true,
}));
jest.mock('../lib/featureFlags', () => ({ isEnabled: async () => true }));
jest.mock('../lib/redis', () => ({
  getRedis: () => (redisMode === 'absent'
    ? { isNoOp: true }
    : {
      isNoOp: false,
      status: 'ready',
      multi: () => ({ incr: () => ({ pttl: () => ({ exec: async () => { throw new Error('ECONNRESET'); } }) }) }),
      decr: async () => { throw new Error('ECONNRESET'); },
      del: async () => { throw new Error('ECONNRESET'); },
    }),
}));

process.env.AI_GENERATE_LIMIT_PER_HOUR = '3';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const aiRouter = require('../routes/ai');
const app = express();
app.use(express.json());
app.use('/api/ai', aiRouter);

const describeProduct = () => request(app).post('/api/ai/generate-description').send({ title: 'Jebena' });

beforeEach(() => { complete.mockReset().mockResolvedValue('A clay pot.'); });

describe('AI per-user quota', () => {
  it('still limits each user when Redis is not configured', async () => {
    redisMode = 'absent';
    userId = 'user-no-redis';
    for (let i = 0; i < 3; i++) expect((await describeProduct()).status).toBe(200);
    const res = await describeProduct();
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('AI_RATE_LIMITED');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect(complete).toHaveBeenCalledTimes(3);
  });

  it('still limits each user when Redis fails', async () => {
    redisMode = 'failing';
    userId = 'user-redis-down';
    for (let i = 0; i < 3; i++) expect((await describeProduct()).status).toBe(200);
    expect((await describeProduct()).status).toBe(429);
  });

  it('counts each user separately', async () => {
    redisMode = 'absent';
    userId = 'user-fresh';
    expect((await describeProduct()).status).toBe(200);
  });
});

describe('POST /api/ai/generate (removed)', () => {
  it('no longer exists, so no free-form prompt reaches the provider', async () => {
    userId = 'user-generate';
    const res = await request(app).post('/api/ai/generate').send({ prompt: 'Write a novel', max_tokens: 100000 });
    expect(res.status).toBe(404);
    expect(complete).not.toHaveBeenCalled();
  });
});
