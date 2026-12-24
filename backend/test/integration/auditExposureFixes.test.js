'use strict';

/**
 * Data-exposure fixes from the 2026-12-18 audit (NB-525, NB-502, NB-503, NB-526, NB-574).
 * Each test fails on the code the audit read.
 */
const request = require('supertest');
const express = require('express');
const pool = require('../helpers/mockPool');

let user = null;
// Step-up ("confirm it's you", NB-575) is covered in wallet.test.js and test/db/auditMediumBatch6.db.test.js.
jest.mock('../../lib/stepUp', () => ({ ...jest.requireActual('../../lib/stepUp'), requireStepUp: (_req, _res, next) => next() }));
jest.mock('../../utils/mailer', () => ({ ...jest.requireActual('../../utils/mailer'), sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../middleware/auth', () => ({
  requireAuth: (req, res, next) => { if (!user) { res.status(401).json({ error: 'auth' }); return; } req.user = user; next(); },
  optionalAuth: (req, _res, next) => { if (user) req.user = user; next(); },
  requireAdmin: (req, res, next) => { if (!user || user.role !== 'admin') { res.status(403).json({ error: 'admin' }); return; } req.user = user; next(); },
}));
jest.mock('../../middleware/cache', () => ({ cacheMiddleware: () => (_req, _res, next) => next(), invalidateCache: jest.fn() }));
jest.mock('../../socket', () => ({ emitNotification: jest.fn(), getIO: jest.fn() }));
jest.mock('../../lib/featureFlags', () => ({ isEnabled: jest.fn().mockResolvedValue(true) }));

function app(path, router) {
  const a = express();
  a.use(express.json());
  a.use(path, router);
  return a;
}

beforeEach(() => {
  pool.query.mockReset();
  pool.query.mockResolvedValue({ rows: [] });
  user = null;
});

describe('people suggestions (NB-525)', () => {
  const suggestions = require('../../routes/suggestions');

  it('never uses an email address as the display name', async () => {
    user = { id: 'member-1', role: 'user' };
    await request(app('/api/suggestions', suggestions)).get('/api/suggestions/people');
    const sqls = pool.query.mock.calls.map(([sql]) => sql);
    expect(sqls.length).toBeGreaterThan(0);
    for (const sql of sqls) expect(sql).not.toMatch(/u\.email/);
  });
});

const VIEWER = '11111111-2222-4333-8444-555555555555';

describe('hashtag pages (NB-502)', () => {
  const hashtags = require('../../routes/hashtags');
  const postSql = () => pool.query.mock.calls.find(([sql]) => /FROM posts p JOIN post_hashtags/.test(sql));

  beforeEach(() => {
    pool.query.mockImplementation((sql) => Promise.resolve(/FROM hashtags WHERE name/.test(sql)
      ? { rows: [{ id: 'h1', name: 'coffee', post_count: 3 }] } : { rows: [] }));
  });

  it.each(['/api/hashtags/coffee', '/api/hashtags/coffee/posts'])('gives a guest only posts the feed would show (%s)', async (path) => {
    const res = await request(app('/api/hashtags', hashtags)).get(path);
    expect(res.status).toBe(200);
    const [sql] = postSql();
    expect(sql).toMatch(/profile_visibility/);
    expect(sql).toMatch(/removed_at IS NULL/);
    expect(sql).toMatch(/showroom_id IS NOT NULL/);
  });

  it('applies blocks, mutes and hidden posts for a signed-in viewer, with the id bound', async () => {
    user = { id: VIEWER, role: 'user' };
    await request(app('/api/hashtags', hashtags)).get('/api/hashtags/coffee');
    const [sql, values] = postSql();
    expect(sql).toMatch(/FROM blocks/);
    expect(sql).toMatch(/user_mutes/);
    expect(sql).toMatch(/post_hidden/);
    expect(sql).not.toContain(VIEWER);
    expect(values).toContain(VIEWER);
  });

  it('hides a like count the author chose to hide', async () => {
    user = { id: VIEWER, role: 'user' };
    pool.query.mockImplementation((sql) => Promise.resolve(
      /FROM hashtags WHERE name/.test(sql) ? { rows: [{ id: 'h1', name: 'coffee' }] }
        : /FROM posts p JOIN post_hashtags/.test(sql) ? { rows: [{ id: 'aaaaaaaa-0000-4000-8000-000000000001', author_id: 'other', like_count: 9, hide_like_count: true }] }
          : { rows: [] }));
    const res = await request(app('/api/hashtags', hashtags)).get('/api/hashtags/coffee/posts');
    expect(res.body[0].like_count).toBeNull();
  });
});

describe('post search (NB-503)', () => {
  const search = require('../../routes/search');
  const postSql = () => pool.query.mock.calls.find(([sql]) => /FROM posts p/.test(sql));

  it('applies the feed rules to a signed-in viewer, with the id bound', async () => {
    user = { id: VIEWER, role: 'user' };
    await request(app('/api/search', search)).get('/api/search?q=coffee&type=posts');
    const [sql, values] = postSql();
    expect(sql).toMatch(/profile_visibility/);
    expect(sql).toMatch(/FROM blocks/);
    expect(sql).toMatch(/user_mutes/);
    expect(sql).not.toContain(VIEWER);
    expect(values).toContain(VIEWER);
  });

  it('hides a like count the author chose to hide', async () => {
    user = { id: VIEWER, role: 'user' };
    pool.query.mockImplementation((sql) => Promise.resolve(/FROM posts p/.test(sql)
      ? { rows: [{ id: 'x', author_id: 'other', like_count: 9, hide_like_count: true }, { id: 'y', author_id: VIEWER, like_count: 4, hide_like_count: true }] }
      : { rows: [] }));
    const res = await request(app('/api/search', search)).get('/api/search?q=coffee&type=posts');
    expect(res.body.posts.map((p) => p.like_count)).toEqual([null, 4]);
    expect(res.body.posts[0]).not.toHaveProperty('hide_like_count');
  });
});

describe('owner routes take a pooled connection only after the ownership check (NB-526)', () => {
  const appointments = require('../../routes/businessAppointments');
  const giftCards = require('../../routes/giftCards');
  const BIZ = '7e83ca2a-65d6-490a-809c-8570c6c905a9';
  const STAFF = '9b0f6a3e-1d2c-4e5f-8a7b-6c5d4e3f2a1b';
  function mount() {
    const a = express();
    a.use(express.json());
    a.use('/api/businesses/:businessId', appointments);
    a.use('/api/businesses/:businessId', giftCards);
    return a;
  }

  beforeEach(() => {
    user = { id: 'stranger', role: 'user' };
    pool.connect.mockClear();
    pool.query.mockImplementation((sql) => Promise.resolve(/SELECT owner_id FROM businesses/.test(sql) ? { rows: [{ owner_id: 'owner-1' }] } : { rows: [] }));
  });

  it.each([
    ['put', `/api/businesses/${BIZ}/availability`, { rules: [] }],
    ['post', `/api/businesses/${BIZ}/staff`, { display_name: 'Abebe' }],
    ['put', `/api/businesses/${BIZ}/staff/${STAFF}`, { display_name: 'Abebe' }],
    ['post', `/api/businesses/${BIZ}/gift-codes/redeem`, { code: 'ABCDEFGHJKLM' }],
  ])('%s %s refuses a non-owner without taking a connection', async (method, path, body) => {
    const res = await request(mount())[method](path).send(body);
    expect(res.status).toBe(403);
    expect(pool.connect).not.toHaveBeenCalled();
  });
});

describe('admin overrides on businesses follow the admin two-factor rule (NB-574)', () => {
  const businesses = require('../../routes/businesses');
  const BIZ = '7e83ca2a-65d6-490a-809c-8570c6c905a9';
  const ACCOUNT = '3c2b1a09-8f7e-4d6c-9b5a-493827161504';
  const auditCalls = () => pool.query.mock.calls.filter(([sql]) => /INSERT INTO audit_logs/.test(sql));
  const old = process.env.ADMIN_MFA_REQUIRED;

  beforeAll(() => { process.env.ADMIN_MFA_REQUIRED = 'true'; });
  afterAll(() => { if (old === undefined) delete process.env.ADMIN_MFA_REQUIRED; else process.env.ADMIN_MFA_REQUIRED = old; });
  beforeEach(() => {
    pool.query.mockImplementation((sql) => {
      if (/FROM businesses/.test(sql) && !/UPDATE/.test(sql)) return Promise.resolve({ rows: [{ id: BIZ, owner_id: 'owner-1', business_name: 'Cafe' }] });
      if (/INSERT INTO business_payment_accounts/.test(sql)) return Promise.resolve({ rows: [{ id: ACCOUNT }] });
      if (/COUNT\(\*\)/.test(sql)) return Promise.resolve({ rows: [{ n: 0 }] });
      return Promise.resolve({ rows: [], rowCount: 0 });
    });
  });

  it('refuses an admin without two-factor sign-in', async () => {
    user = { id: 'admin-1', role: 'admin', mfa_enabled: false };
    const res = await request(app('/api/businesses', businesses)).post(`/api/businesses/${BIZ}/payment-accounts`)
      .send({ method: 'bank', provider_name: 'CBE', account_name: 'Cafe', account_number: '1000123456789' });
    expect(res.status).toBe(403);
    expect(pool.query.mock.calls.some(([sql]) => /INSERT INTO business_payment_accounts/.test(sql))).toBe(false);
  });

  it('lets an admin with two-factor sign-in act, and logs the change with a masked account number', async () => {
    user = { id: 'admin-1', role: 'admin', mfa_enabled: true };
    const res = await request(app('/api/businesses', businesses)).post(`/api/businesses/${BIZ}/payment-accounts`)
      .send({ method: 'bank', provider_name: 'CBE', account_name: 'Cafe', account_number: '1000123456789' });
    expect(res.status).toBe(201);
    // NB-056: the override itself is logged too, before the change.
    expect(auditCalls().map(([, v]) => v[2])).toEqual(['admin.override', 'payment_account.create']);
    const [, values] = auditCalls().find(([, v]) => v[2] === 'payment_account.create');
    const meta = JSON.parse(values[9]);
    expect(meta).toMatchObject({ business_id: BIZ, by_admin: true, account_number: '…6789' });
    expect(JSON.stringify(values)).not.toContain('1000123456789');
  });

  it('logs an owner\'s payment-account change too', async () => {
    user = { id: 'owner-1', role: 'user' };
    await request(app('/api/businesses', businesses)).post(`/api/businesses/${BIZ}/payment-accounts`)
      .send({ method: 'bank', provider_name: 'CBE', account_name: 'Cafe', account_number: '1000123456789' });
    expect(auditCalls()).toHaveLength(1);
  });
});
