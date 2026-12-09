/**
 * The minimum-age gate in middleware/auth.ts (decision 2026-12-09 "App batch",
 * part 1). A real account with no confirmed age may only read its account,
 * confirm, export, delete and sign out; an account restricted as under 18 may
 * only read, export and delete. Demo and seed personas are never gated.
 */
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockQuery = jest.fn();
jest.mock('../db/pool', () => ({
  __esModule: true,
  default: { query: (...args: unknown[]) => mockQuery(...args) },
  getCurrentDatabaseContext: () => ({ environment: 'real' }),
}));
jest.mock('../lib/authSecurityStore', () => ({ isTokenRevoked: jest.fn().mockResolvedValue(false) }));
jest.mock('../lib/redis', () => ({
  getRedis: () => ({ isNoOp: true }),
  withoutRedis: (fn: () => void) => fn(),
}));

process.env.JWT_SECRET = 'test-secret-for-age-gate';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { requireAuth, optionalAuth, invalidateUserCache } = require('../middleware/auth');

const app = express();
app.use('/opt', optionalAuth, (req, res) => { res.json({ user: (req as express.Request & { user?: { id: string } | null }).user?.id ?? null }); });
app.use(requireAuth, (_req, res) => { res.json({ ok: true }); });

let n = 0;
function userRow(fields: Record<string, unknown>) {
  n += 1;
  const id = `user-${n}`;
  mockQuery.mockResolvedValue({ rows: [{ id, email: `${id}@example.test`, role: 'user', is_banned: false, is_demo: false, mfa_enabled: false, ...fields }] });
  return jwt.sign({ sub: id, type: 'access' }, process.env.JWT_SECRET as string, { expiresIn: '5m', jwtid: id });
}

afterEach(async () => {
  for (let i = 1; i <= n; i += 1) await invalidateUserCache(`user-${i}`);
  mockQuery.mockReset();
});

describe('an account that has not confirmed its age', () => {
  it.each([
    ['get', '/api/orders'],
    ['post', '/api/messages/conversations'],
    ['put', '/api/auth/update-name'],
    ['post', '/api/auth/mfa/setup'],
    ['get', '/api/auth/me/anything'],
  ])('gets 403 AGE_CONFIRMATION_REQUIRED on %s %s', async (method, path) => {
    const token = userRow({ needs_age_confirmation: true });
    const res = await (request(app) as unknown as Record<string, (p: string) => request.Test>)[method](path).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: 'AGE_CONFIRMATION_REQUIRED' });
  });

  it.each([
    ['get', '/api/auth/me'],
    ['get', '/api/auth/me?x=1'],
    ['post', '/api/auth/confirm-age'],
    ['get', '/api/auth/me/export'],
    ['delete', '/api/auth/me'],
    ['post', '/api/auth/logout-all'],
  ])('may still %s %s', async (method, path) => {
    const token = userRow({ needs_age_confirmation: true });
    const res = await (request(app) as unknown as Record<string, (p: string) => request.Test>)[method](path).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is a guest on routes that only optionally sign in', async () => {
    const token = userRow({ needs_age_confirmation: true });
    const res = await request(app).get('/opt/feed').set('Authorization', `Bearer ${token}`);
    expect(res.body).toEqual({ user: null });
  });
});

describe('an account restricted as under 18', () => {
  it('gets 403 AGE_RESTRICTED, including on confirm-age (no second try)', async () => {
    for (const [method, path] of [['get', '/api/orders'], ['post', '/api/auth/confirm-age']]) {
      const token = userRow({ is_banned: true, age_restricted: true });
      const res = await (request(app) as unknown as Record<string, (p: string) => request.Test>)[method](path).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({ code: 'AGE_RESTRICTED' });
    }
  });

  it.each([
    ['get', '/api/auth/me'],
    ['get', '/api/auth/me/export'],
    ['delete', '/api/auth/me'],
  ])('may still %s %s', async (method, path) => {
    const token = userRow({ is_banned: true, age_restricted: true });
    const res = await (request(app) as unknown as Record<string, (p: string) => request.Test>)[method](path).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('a ban for another reason still blocks everything', async () => {
    const token = userRow({ is_banned: true, age_restricted: false });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: 'ACCOUNT_SUSPENDED' });
  });
});

describe('accounts that are not gated', () => {
  it('a confirmed account passes', async () => {
    const token = userRow({ needs_age_confirmation: false });
    expect((await request(app).get('/api/orders').set('Authorization', `Bearer ${token}`)).status).toBe(200);
  });

  it('a demo or seed persona passes', async () => {
    const token = userRow({ needs_age_confirmation: true, is_demo: true });
    expect((await request(app).get('/api/orders').set('Authorization', `Bearer ${token}`)).status).toBe(200);
  });

  it('a cached user from before this change (no field) passes until the cache refreshes', async () => {
    const token = userRow({});
    expect((await request(app).get('/api/orders').set('Authorization', `Bearer ${token}`)).status).toBe(200);
  });

  it('reads the gate state from the database with the user', async () => {
    const token = userRow({ needs_age_confirmation: false });
    await request(app).get('/api/orders').set('Authorization', `Bearer ${token}`);
    const sql = String(mockQuery.mock.calls[0][0]);
    expect(sql).toContain('age_confirmed_at IS NULL AND NOT (is_demo OR is_seed)');
    expect(sql).toContain("ban_reason IS NOT DISTINCT FROM 'under_minimum_age'");
  });
});
