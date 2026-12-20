'use strict';
/**
 * Integration tests for backend/routes/auth.js
 * Feature: professional-grade-upgrade
 * Requirements: 4.1, 4.2, 4.5, 4.7
 *
 * The pool is mocked via setupTests.js — no real DB connection required.
 */

const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');

// Mock dependencies before requiring routes
const mockPool = require('../helpers/mockPool');

// Mock the auth middleware — requireAuth/requireAdmin must not check real tokens in tests
jest.mock('../../middleware/auth', () => ({
  requireAuth: (req, _res, next) => { if (!req.user) req.user = { id: 'user-1', role: 'user' }; next(); },
  requireAdmin: (req, res, next) => { if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admin only' }); next(); },
  optionalAuth: (_req, _res, next) => next(),
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('$2b$hashed'),
  compare: jest.fn().mockResolvedValue(true),
}));
// In-memory stand-in for the Postgres-backed auth security store, with expiry.
jest.mock('../../lib/authSecurityStore', () => {
  const rows = new Map();
  const live = (key) => { const r = rows.get(key); if (r && r.expires > Date.now()) return r; rows.delete(key); return null; };
  return {
    __rows: rows,
    incrementCounter: jest.fn(async (key, ttl) => { const r = live(key); const count = (r ? r.count : 0) + 1; rows.set(key, { count, expires: r ? r.expires : Date.now() + ttl * 1000 }); return count; }),
    setValue: jest.fn(async (key, value, ttl) => { rows.set(key, { count: value, expires: Date.now() + ttl * 1000 }); }),
    getValue: jest.fn(async (key) => { const r = live(key); return r ? r.count : null; }),
    clearValue: jest.fn(async (key) => { rows.delete(key); }),
    revokeTokenId: jest.fn(async (jti, exp) => { rows.set('revoked:' + jti, { count: 1, expires: exp * 1000 }); }),
    revokeAllSessions: jest.fn(async (userId) => { rows.set('revoke_before:' + userId, { count: Math.floor(Date.now() / 1000), expires: Date.now() + 7 * 864e5 }); }),
    useTokenIdOnce: jest.fn(async (jti, exp) => { const r = live('revoked:' + jti); if (r) return r.count > 1 ? r.count : 0; rows.set('revoked:' + jti, { count: Math.floor(Date.now() / 1000), expires: exp * 1000 }); return null; }),
    revokeSessionFamily: jest.fn(async (fam, ttl) => { rows.set('revoked_family:' + fam, { count: 1, expires: Date.now() + ttl * 1000 }); }),
    isTokenRevoked: jest.fn(async (jti, userId, iat) => { if (jti && live('revoked:' + jti)) return true; const b = userId ? live('revoke_before:' + userId) : null; return !!(b && iat !== undefined && iat < b.count); }),
  };
});
jest.mock('../../lib/redis', () => {
  const store = {};
  const mockRedis = {
    get: jest.fn((key) => Promise.resolve(store[key] || null)),
    set: jest.fn((key, val, _ex, ttl) => { store[key] = val; return Promise.resolve('OK'); }),
    setex: jest.fn((key, _ttl, val) => { store[key] = val; return Promise.resolve('OK'); }),
    incr: jest.fn((key) => { store[key] = String((parseInt(store[key] || '0') + 1)); return Promise.resolve(parseInt(store[key])); }),
    expire: jest.fn((_key, _ttl) => Promise.resolve(1)),
    del: jest.fn((key) => { delete store[key]; return Promise.resolve(1); }),
    _store: store,
  };
  return { getRedis: () => mockRedis };
});
jest.mock('../../utils/mailer', () => ({
  sendOtpEmail: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
  sendCustomEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({
    verifyIdToken: jest.fn(),
  })),
}));

const authRouter = require('../../routes/auth');
const { TERMS_VERSION } = require('../../lib/legalVersions');
// Signup needs an adult date of birth and the current Terms version (decision 2026-12-09).
const ADULT = { date_of_birth: '1990-05-01', accepted_terms_version: TERMS_VERSION };
const { sendOtpEmail, sendCustomEmail } = require('../../utils/mailer');
const { getRedis } = require('../../lib/redis');

// Build a minimal Express app with only the auth router
function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', authRouter);
  return app;
}

// Clear Redis store, reset bcrypt mock, and clear pool mock between tests
beforeEach(() => {
  const redis = getRedis();
  Object.keys(redis._store).forEach((k) => delete redis._store[k]);
  const bcrypt = require('bcryptjs');
  bcrypt.compare.mockReset();
  bcrypt.compare.mockResolvedValue(true);
  bcrypt.hash.mockReset();
  bcrypt.hash.mockResolvedValue('$2b$hashed');
  mockPool.query.mockReset();
  mockPool.connect.mockReset();
  mockPool.connect.mockResolvedValue({
    query: jest.fn().mockResolvedValue({ rows: [] }),
    release: jest.fn(),
  });
});

function mockDemoSessionTransaction() {
  const clientQuery = jest.fn(async (sql) => (
    String(sql).includes('INSERT INTO demo_sessions')
      ? { rows: [{ id: 'demo-session-id' }] }
      : { rows: [] }
  ));
  mockPool.connect.mockResolvedValue({ query: clientQuery, release: jest.fn() });
  return clientQuery;
}

describe('POST /api/auth/register', () => {
  it('returns 422 when email or password is missing', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/auth/register').send({ email: '' });
    expect(res.status).toBe(422);
    expect(res.body).toHaveProperty('code', 'VALIDATION_ERROR');
  });

  it('returns 422 for a common password (audit F-017)', async () => {
    const res = await request(buildApp()).post('/api/auth/register').send({ email: 'a@b.com', password: 'Password123' });
    expect(res.status).toBe(422);
    expect(res.body.error).toMatch(/too common/);
    expect(mockPool.query).not.toHaveBeenCalled();
  });

  it('returns 422 when password is too short', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/auth/register').send({ email: 'a@b.com', password: '123' });
    expect(res.status).toBe(422);
    expect(res.body).toHaveProperty('code', 'VALIDATION_ERROR');
  });

  it('answers a verified email exactly like a new sign-up and emails the owner instead (NB-078)', async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [{ id: 'existing-id', is_verified: true }] }); // SELECT check
    const app = buildApp();
    const res = await request(app).post('/api/auth/register').send({ email: 'exists@b.com', password: 'violet-harbour-tram-91' , ...ADULT });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ message: expect.stringMatching(/check your email/i) });
    expect(sendCustomEmail).toHaveBeenCalledWith('exists@b.com', expect.stringMatching(/tried to create/i), expect.any(String));
    expect(sendOtpEmail).not.toHaveBeenCalled();
    expect(mockPool.query.mock.calls.some(([sql]) => /^\s*(UPDATE|INSERT INTO) users/.test(sql))).toBe(false);
  });

  it('resends an OTP and resumes signup when the existing account is unverified', async () => {
    mockPool.query
      .mockResolvedValueOnce({ rows: [{ id: 'pending-id', is_verified: false, is_banned: false }] }) // SELECT check
      .mockResolvedValueOnce({ rows: [] }); // UPDATE OTP
    const app = buildApp();
    const res = await request(app).post('/api/auth/register').send({ email: ' Pending@b.com ', password: 'violet-harbour-tram-91' , ...ADULT });
    expect(res.status).toBe(201);
    expect(res.body.pendingVerification).toBeUndefined();
    expect(mockPool.query).toHaveBeenCalledWith(
      'SELECT id, is_verified, is_banned FROM users WHERE email = $1',
      ['pending@b.com']
    );
  });

  it('returns 201 on successful registration', async () => {
    mockPool.query
      .mockResolvedValueOnce({ rows: [] }) // no existing user
      .mockResolvedValueOnce({ rows: [{ id: 'new-user-id', email: 'new@b.com' }] }); // INSERT
    const app = buildApp();
    const res = await request(app).post('/api/auth/register').send({ email: 'new@b.com', password: 'violet-harbour-tram-91' , ...ADULT });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('message');
  });

  it('returns a retryable error instead of pretending an OTP was sent when delivery fails', async () => {
    mockPool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 'new-user-id', email: 'new@b.com' }] });
    sendOtpEmail.mockRejectedValueOnce(new Error('SMTP unavailable'));
    const app = buildApp();
    const res = await request(app).post('/api/auth/register').send({ email: 'new@b.com', password: 'violet-harbour-tram-91' , ...ADULT });
    expect(res.status).toBe(503);
    expect(res.body).toHaveProperty('code', 'OTP_DELIVERY_FAILED');
  });
});

describe('POST /api/auth/login', () => {
  it('returns 422 when email or password is missing', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/auth/login').send({ email: '' });
    expect(res.status).toBe(422);
    expect(res.body).toHaveProperty('code', 'VALIDATION_ERROR');
  });

  it('returns 401 when user not found', async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const app = buildApp();
    const res = await request(app).post('/api/auth/login').send({ email: 'x@x.com', password: 'pass123' });
    expect(res.status).toBe(401);
  });

  it('returns 200 with access_token on success', async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [{ id: 'user-id', email: 'u@b.com', password_hash: '$2b$hashed', is_verified: true, role: 'user' }],
    }).mockResolvedValueOnce({ rows: [] }); // no two-factor sign-in (user_mfa)
    const app = buildApp();
    const res = await request(app).post('/api/auth/login').send({ email: 'u@b.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('access_token');
  });

  it('rejects a legacy built-in Demo account instead of authenticating it in Real', async () => {
    const redis = getRedis();
    for (const method of ['get', 'set', 'setex', 'del', 'incr', 'expire']) redis[method].mockClear();
    mockPool.query.mockResolvedValueOnce({
      rows: [{
        id: 'demo-id', email: 'test@nodbusiness.app', password_hash: '$2b$hashed',
        is_verified: true, role: 'user', is_banned: false, is_demo: true, is_seed: false,
      }],
    });

    const app = buildApp();
    const res = await request(app).post('/api/auth/login').send({ email: 'test@nodbusiness.app', password: 'password123' });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('LEGACY_DEMO_ACCOUNT');
    for (const method of ['get', 'set', 'setex', 'del', 'incr', 'expire']) {
      expect(redis[method]).not.toHaveBeenCalled();
    }
  });

  it('rejects direct authentication into a legacy Demo account', async () => {
    const prior = {
      enabled: process.env.DEMO_ENABLED,
      demoUrl: process.env.DEMO_DATABASE_URL,
      demoSecret: process.env.DEMO_SESSION_SECRET,
      jwtSecret: process.env.JWT_SECRET,
    };
    process.env.DEMO_ENABLED = 'true';
    process.env.DEMO_DATABASE_URL = 'postgres://demo.example.test/nodbusiness_demo';
    process.env.JWT_SECRET = 'real-session-secret-for-tests';
    process.env.DEMO_SESSION_SECRET = 'independent-demo-session-secret-for-tests';
    try {
      const app = buildApp();
      const res = await request(app).post('/api/auth/login').send({
        email: 'same@example.test', password: 'password123', account_mode: 'demo',
      });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('WORKSPACE_SWITCH_REQUIRED');
    } finally {
      if (prior.enabled === undefined) delete process.env.DEMO_ENABLED; else process.env.DEMO_ENABLED = prior.enabled;
      if (prior.demoUrl === undefined) delete process.env.DEMO_DATABASE_URL; else process.env.DEMO_DATABASE_URL = prior.demoUrl;
      if (prior.demoSecret === undefined) delete process.env.DEMO_SESSION_SECRET; else process.env.DEMO_SESSION_SECRET = prior.demoSecret;
      if (prior.jwtSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = prior.jwtSecret;
    }
  });

  it('rejects account-mode Demo login while keeping the canonical Real login', async () => {
    const prior = {
      enabled: process.env.DEMO_ENABLED,
      demoUrl: process.env.DEMO_DATABASE_URL,
      demoSecret: process.env.DEMO_SESSION_SECRET,
      jwtSecret: process.env.JWT_SECRET,
    };
    process.env.DEMO_ENABLED = 'true';
    process.env.DEMO_DATABASE_URL = 'postgres://demo.example.test/nodbusiness_demo';
    process.env.JWT_SECRET = 'real-session-secret-for-same-email-tests';
    process.env.DEMO_SESSION_SECRET = 'independent-demo-session-secret-for-same-email-tests';

    const environments = [];
    mockPool.query.mockImplementation(async (sql) => {
      const environment = mockPool.getCurrentDatabaseEnvironment();
      environments.push(environment);
      if (sql.includes('SELECT id, email, password_hash')) {
        return { rows: [{
          id: `${environment}-same-email-user`, email: 'same@example.test', password_hash: '$2b$hashed',
          is_verified: true, role: 'user', is_banned: false, is_demo: environment === 'demo', is_seed: false,
        }] };
      }
      if (sql.includes('INSERT INTO demo_sessions')) return { rows: [{ id: 'demo-session-id' }] };
      return { rows: [] };
    });

    try {
      const app = buildApp();
      const demo = await request(app).post('/api/auth/login').send({
        email: 'same@example.test', password: 'password123', account_mode: 'demo',
      });
      const real = await request(app).post('/api/auth/login').send({
        email: 'same@example.test', password: 'password123', account_mode: 'real',
      });

      expect(demo.status).toBe(409);
      expect(demo.body.code).toBe('WORKSPACE_SWITCH_REQUIRED');
      expect(real.status).toBe(200);
      expect(real.body).toMatchObject({ is_demo: false });
      expect(environments).not.toContain('demo');
      expect(environments).toContain('real');
    } finally {
      if (prior.enabled === undefined) delete process.env.DEMO_ENABLED; else process.env.DEMO_ENABLED = prior.enabled;
      if (prior.demoUrl === undefined) delete process.env.DEMO_DATABASE_URL; else process.env.DEMO_DATABASE_URL = prior.demoUrl;
      if (prior.demoSecret === undefined) delete process.env.DEMO_SESSION_SECRET; else process.env.DEMO_SESSION_SECRET = prior.demoSecret;
      if (prior.jwtSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = prior.jwtSecret;
    }
  });

  it('sends a fresh OTP when an unverified user tries to log in', async () => {
    mockPool.query
      .mockResolvedValueOnce({
        rows: [{ id: 'pending-id', email: 'pending@b.com', password_hash: '$2b$hashed', is_verified: false, role: 'user' }],
      })
      .mockResolvedValueOnce({ rows: [] });
    const app = buildApp();
    const res = await request(app).post('/api/auth/login').send({ email: 'pending@b.com', password: 'password123' });
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ code: 'email_not_verified', pendingVerification: true });
    expect(sendOtpEmail).toHaveBeenCalledWith('pending@b.com', expect.stringMatching(/^\d{6}$/));
  });

  it('does not send an unverified user to code entry when delivery fails', async () => {
    mockPool.query
      .mockResolvedValueOnce({
        rows: [{ id: 'pending-id', email: 'pending@b.com', password_hash: '$2b$hashed', is_verified: false, role: 'user' }],
      })
      .mockResolvedValueOnce({ rows: [] });
    sendOtpEmail.mockRejectedValueOnce(new Error('SMTP unavailable'));
    const app = buildApp();
    const res = await request(app).post('/api/auth/login').send({ email: 'pending@b.com', password: 'password123' });
    expect(res.status).toBe(503);
    expect(res.body).toHaveProperty('code', 'OTP_DELIVERY_FAILED');
  });

  it('locks account after 5 failed login attempts', async () => {
    const bcrypt = require('bcryptjs');
    bcrypt.compare.mockResolvedValueOnce(false); // 1st fail
    mockPool.query.mockResolvedValueOnce({
      rows: [{ id: 'lock-id', email: 'lock@test.com', password_hash: '$2b$hashed', is_verified: true, role: 'user', is_banned: false }],
    });
    const app = buildApp();

    // Make 5 failed attempts
    for (let i = 0; i < 5; i++) {
      bcrypt.compare.mockResolvedValueOnce(false);
      mockPool.query.mockResolvedValueOnce({
        rows: [{ id: 'lock-id', email: 'lock@test.com', password_hash: '$2b$hashed', is_verified: true, role: 'user', is_banned: false }],
      });
      await request(app).post('/api/auth/login').send({ email: 'lock@test.com', password: 'wrong' });
    }

    // 6th attempt should be locked out
    mockPool.query.mockResolvedValueOnce({
      rows: [{ id: 'lock-id', email: 'lock@test.com', password_hash: '$2b$hashed', is_verified: true, role: 'user', is_banned: false }],
    });
    const res = await request(app).post('/api/auth/login').send({ email: 'lock@test.com', password: 'wrong' });
    expect(res.status).toBe(429);
    expect(res.body.error).toMatch(/Too many failed attempts/);
  });

  it('clears failed attempts on successful login', async () => {
    const store = require('../../lib/authSecurityStore');

    // Simulate 3 prior failed attempts
    for (let i = 0; i < 3; i++) await store.incrementCounter('failed_login:clear@test.com', 900);

    mockPool.query
      .mockResolvedValueOnce({
        rows: [{ id: 'clear-id', email: 'clear@test.com', password_hash: '$2b$hashed', is_verified: true, role: 'user', is_banned: false }],
      })
      .mockResolvedValueOnce({ rows: [] }); // no two-factor sign-in (user_mfa)

    const app = buildApp();
    const res = await request(app).post('/api/auth/login').send({ email: 'clear@test.com', password: 'correct' });
    expect(res.status).toBe(200);

    // Verify failed counter was cleared
    expect(await store.getValue('failed_login:clear@test.com')).toBeNull();
  });
});

describe('POST /api/auth/demo', () => {
  it('refuses to provision an anonymous Demo session when Demo is not configured', async () => {
    const previousEnabled = process.env.DEMO_ENABLED;
    process.env.DEMO_ENABLED = 'false';
    try {
      const res = await request(buildApp()).post('/api/auth/demo').send({});
      expect(res.status).toBe(503);
      expect(res.body.code).toBe('DEMO_CONFIGURATION_INVALID');
      expect(mockPool.query).not.toHaveBeenCalled();
    } finally {
      if (previousEnabled === undefined) delete process.env.DEMO_ENABLED;
      else process.env.DEMO_ENABLED = previousEnabled;
    }
  });

  it('requires an active Real refresh session to be logged out before Demo starts', async () => {
    const jwt = require('jsonwebtoken');
    const refreshToken = jwt.sign(
      { sub: 'real-user-id', type: 'refresh' },
      process.env.JWT_SECRET,
      { expiresIn: '5m' },
    );
    mockPool.query.mockResolvedValueOnce({ rows: [{ is_demo: false, is_seed: false, is_banned: false }] });

    const res = await request(buildApp())
      .post('/api/auth/demo')
      .set('Cookie', `refresh_token=${refreshToken}`)
      .send({});

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('REAL_SESSION_MUST_LOG_OUT');
    expect(mockPool.connect).not.toHaveBeenCalled();
  });
});

describe('POST /api/auth/workspace', () => {
  it('does not convert an authenticated Real identity into a Demo identity', async () => {
    const res = await request(buildApp())
      .post('/api/auth/workspace')
      .send({ workspace: 'demo' });

    expect(res.status).toBe(410);
    expect(res.body.code).toBe('SEPARATE_DEMO_SESSION_REQUIRED');
  });
});

describe('POST /api/auth/verify-otp', () => {
  it('returns 422 when fields are missing', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/auth/verify-otp').send({});
    expect(res.status).toBe(422);
    expect(res.body).toHaveProperty('code', 'VALIDATION_ERROR');
  });

  // NB-375: an unknown address gets the same answer as a wrong code, so the
  // answer does not show whether an account exists.
  it('answers an unknown address like a wrong code', async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const app = buildApp();
    const res = await request(app).post('/api/auth/verify-otp').send({ email: 'x@x.com', otpCode: '123456' });
    expect(res.status).toBe(422);
    expect(res.body).toHaveProperty('code', 'VALIDATION_ERROR');
    expect(res.body.error).toMatch(/not valid or has expired/);
  });
});

describe('POST /api/auth/logout', () => {
  it('returns 200 and clears cookie', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('success', true);
  });
});
