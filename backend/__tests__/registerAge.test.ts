/**
 * Minimum age 18 at signup (decision 2026-12-09 "App batch", part 1; audit
 * NB-011, NB-201): email signup, Google sign-up and the confirmation asked of
 * accounts made before the check. Under 18 never creates an account; only
 * the birth year is stored, never the full date, and the date is not logged.
 */
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { tokenKey } from '../lib/tokenKeys';
import pool from '../db/pool';

// These tests cover account linking, not the sign-in nonce (NB-330), which
// test/db/auditMediumBatch5.db.test.js covers against a real database.
process.env.GOOGLE_NONCE_REQUIRED = 'false';

const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })),
}));
jest.mock('bcryptjs', () => ({
  hash: jest.fn((password: string) => Promise.resolve(`hash:${password}`)),
  compare: jest.fn().mockResolvedValue(true),
}));
jest.mock('../utils/mailer', () => ({
  sendOtpEmail: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../lib/redis', () => ({ getRedis: () => null }));
const mockStore = new Map<string, number>();
jest.mock('../lib/authSecurityStore', () => ({
  getValue: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setValue: jest.fn(async (key: string, value: number) => { mockStore.set(key, value); }),
  clearValue: jest.fn(async (key: string) => { mockStore.delete(key); }),
  incrementCounter: jest.fn(async () => 1),
  isTokenRevoked: jest.fn(async () => false),
  revokeTokenId: jest.fn(async () => undefined),
  revokeAllSessions: jest.fn(async () => undefined),
}));
const mockUser = { current: { id: 'user-1', role: 'user', is_demo: false } as Record<string, unknown> };
jest.mock('../middleware/auth', () => ({
  requireAuth: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    (req as express.Request & { user?: unknown }).user = mockUser.current;
    next();
  },
  invalidateUserCache: jest.fn().mockResolvedValue(undefined),
  UNDER_AGE_BAN_REASON: 'under_minimum_age',
}));
const mockEvict = jest.fn();
const mockDisconnect = jest.fn();
jest.mock('../socket', () => ({
  evictSocketUser: (id: string) => mockEvict(id),
  forceDisconnectUser: (id: string) => mockDisconnect(id),
}));
const mockLog = jest.fn();
jest.mock('../lib/logger', () => {
  const log = (level: string) => (...args: unknown[]) => mockLog(level, ...args);
  const logger = { info: log('info'), warn: log('warn'), error: log('error'), debug: log('debug') };
  return { __esModule: true, default: logger };
});

// eslint-disable-next-line @typescript-eslint/no-require-imports
const authRouter = require('../routes/auth');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { TERMS_VERSION } = require('../lib/legalVersions');

const mockPool = pool as unknown as { query: jest.Mock };
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/auth', authRouter);

/** Today in Ethiopia (UTC+3), shifted by whole years and days, as YYYY-MM-DD. */
function ethiopiaDate(yearsAgo: number, plusDays = 0): string {
  const local = new Date(Date.now() + 3 * 3600 * 1000);
  const d = new Date(Date.UTC(local.getUTCFullYear() - yearsAgo, local.getUTCMonth(), local.getUTCDate() + plusDays));
  return d.toISOString().slice(0, 10);
}
const ADULT_DOB = '1990-05-17';
const UNDER_18_DOB = ethiopiaDate(18, 1); // turns 18 tomorrow

const sqlCalls = (pattern: RegExp) => mockPool.query.mock.calls.filter(([sql]) => pattern.test(String(sql)));
/** Nothing the API stored or logged contains the full date of birth. */
function expectNoFullDate(dob: string) {
  expect(JSON.stringify(mockPool.query.mock.calls)).not.toContain(dob);
  expect(JSON.stringify(mockLog.mock.calls)).not.toContain(dob);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockStore.clear();
  mockPool.query.mockReset();
  mockPool.query.mockResolvedValue({ rows: [], rowCount: 0 });
  process.env.GOOGLE_CLIENT_ID = 'test-client';
  delete process.env.ADMIN_ONLY_MODE;
  mockUser.current = { id: 'user-1', role: 'user', is_demo: false };
});

describe('POST /register', () => {
  const register = (body: Record<string, unknown>) => request(app).post('/api/auth/register')
    .send({ email: 'person@example.com', password: 'violet-harbour-tram-91', ...body });

  it('refuses someone under 18 with a plain message and creates nothing', async () => {
    const res = await register({ date_of_birth: UNDER_18_DOB, accepted_terms_version: TERMS_VERSION });
    expect(res.status).toBe(422);
    expect(res.body).toEqual({ error: 'Sorry, you need to be 18 or older to use Nodbusiness.', code: 'AGE_REQUIREMENT' });
    expect(sqlCalls(/INSERT INTO users|UPDATE users/)).toHaveLength(0);
    expectNoFullDate(UNDER_18_DOB);
  });

  it('accepts someone whose 18th birthday is today and stores only the birth year', async () => {
    const dob = ethiopiaDate(18);
    mockPool.query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ id: 'new-user' }] });
    const res = await register({ date_of_birth: dob, accepted_terms_version: TERMS_VERSION });
    expect(res.status).toBe(201);
    const [sql, params] = sqlCalls(/INSERT INTO users/)[0];
    expect(sql).toContain('birth_year, age_confirmed_at, terms_version_accepted, terms_accepted_at');
    expect(params.slice(6)).toEqual([Number(dob.slice(0, 4)), TERMS_VERSION]);
    expectNoFullDate(dob);
  });

  it('requires a date of birth', async () => {
    const res = await register({ accepted_terms_version: TERMS_VERSION });
    expect(res.status).toBe(422);
    expect(res.body.fields).toEqual([{ field: 'date_of_birth', message: 'Enter your date of birth.' }]);
    expect(mockPool.query).not.toHaveBeenCalled();
  });

  it('refuses an impossible date', async () => {
    const res = await register({ date_of_birth: '1990-02-30', accepted_terms_version: TERMS_VERSION });
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('Enter a real date of birth.');
  });

  it('requires the Terms to be accepted, in their current version', async () => {
    const missing = await register({ date_of_birth: ADULT_DOB });
    expect(missing.status).toBe(422);
    expect(missing.body.code).toBe('TERMS_NOT_ACCEPTED');
    const old = await register({ date_of_birth: ADULT_DOB, accepted_terms_version: '2020-01-01' });
    expect(old.status).toBe(422);
    expect(old.body).toMatchObject({ code: 'TERMS_VERSION_OUTDATED', current_terms_version: TERMS_VERSION });
    expect(sqlCalls(/INSERT INTO users/)).toHaveLength(0);
  });

  it('lets a mistyped year be corrected at once by default (no refusal hold)', async () => {
    await register({ date_of_birth: UNDER_18_DOB, accepted_terms_version: TERMS_VERSION });
    mockPool.query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ id: 'user-new' }] });
    const retry = await register({ email: 'PERSON@example.com', date_of_birth: ADULT_DOB, accepted_terms_version: TERMS_VERSION });
    expect(retry.body.code).not.toBe('AGE_REQUIREMENT');
    expect([...mockStore.keys()].some((k) => k.startsWith('age_refused:'))).toBe(false);
  });

  it('with AGE_REFUSAL_HOLD_SECONDS set, holds a refusal for that email, so an instant retry with another date gets the same answer', async () => {
    process.env.AGE_REFUSAL_HOLD_SECONDS = '86400';
    await register({ date_of_birth: UNDER_18_DOB, accepted_terms_version: TERMS_VERSION });
    const retry = await register({ email: 'PERSON@example.com', date_of_birth: ADULT_DOB, accepted_terms_version: TERMS_VERSION });
    expect(retry.status).toBe(422);
    expect(retry.body.code).toBe('AGE_REQUIREMENT');
    expect(sqlCalls(/INSERT INTO users/)).toHaveLength(0);
    // The hold is keyed by a hash, never the address itself.
    expect([...mockStore.keys()].join()).not.toContain('person@example.com');
    delete process.env.AGE_REFUSAL_HOLD_SECONDS;
  });
});

describe('Google sign-up', () => {
  const ticket = (payload: Record<string, unknown>) => ({ getPayload: () => payload });
  const newGoogleUser = () => mockVerifyIdToken.mockResolvedValueOnce(ticket({ sub: 'g-new', email: 'New@Example.com', email_verified: true, name: 'New Person' }));
  async function signupToken(): Promise<string> {
    newGoogleUser();
    const res = await request(app).post('/api/auth/google').send({ id_token: 'tok' });
    return res.body.signup_token;
  }

  it('does not create an account for a new Google user; it asks for the date of birth first', async () => {
    newGoogleUser();
    const res = await request(app).post('/api/auth/google').send({ id_token: 'tok' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ signup_required: true, email: 'new@example.com', name: 'New Person', terms_version: TERMS_VERSION });
    expect(res.body.access_token).toBeUndefined();
    expect(sqlCalls(/INSERT INTO users/)).toHaveLength(0);
    const claims = jwt.decode(res.body.signup_token) as jwt.JwtPayload;
    expect(claims).toMatchObject({ sub: 'g-new', type: 'google_signup', aud: 'nodbusiness-google-signup' });
  });

  it('signs an existing Google user in without asking again', async () => {
    mockVerifyIdToken.mockResolvedValueOnce(ticket({ sub: 'g-old', email: 'old@example.com', email_verified: true }));
    mockPool.query.mockResolvedValueOnce({ rows: [{ id: 'user-old' }] });
    const res = await request(app).post('/api/auth/google').send({ id_token: 'tok' });
    expect(res.status).toBe(200);
    expect(res.body.access_token).toEqual(expect.any(String));
  });

  it('refuses an under-18 date of birth and creates nothing', async () => {
    process.env.AGE_REFUSAL_HOLD_SECONDS = '86400';
    const token = await signupToken();
    const res = await request(app).post('/api/auth/google/complete')
      .send({ signup_token: token, date_of_birth: UNDER_18_DOB, accepted_terms_version: TERMS_VERSION });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('AGE_REQUIREMENT');
    expect(sqlCalls(/INSERT INTO users/)).toHaveLength(0);
    // With the optional hold on, it applies to that Google account.
    const retry = await request(app).post('/api/auth/google/complete')
      .send({ signup_token: token, date_of_birth: ADULT_DOB, accepted_terms_version: TERMS_VERSION });
    expect(retry.status).toBe(422);
    expectNoFullDate(UNDER_18_DOB);
    delete process.env.AGE_REFUSAL_HOLD_SECONDS;
  });

  it('creates the account for an adult with the birth year and Terms version, and signs in', async () => {
    const token = await signupToken();
    mockPool.query.mockResolvedValueOnce({ rows: [{ id: 'user-new' }] });
    const res = await request(app).post('/api/auth/google/complete')
      .send({ signup_token: token, date_of_birth: ADULT_DOB, accepted_terms_version: TERMS_VERSION });
    expect(res.status).toBe(201);
    expect(res.body.access_token).toEqual(expect.any(String));
    const [sql, params] = sqlCalls(/INSERT INTO users/)[0];
    expect(sql).toContain('ON CONFLICT (email) DO NOTHING');
    expect(params).toEqual(['new@example.com', 'New Person', 'g-new', 1990, TERMS_VERSION]);
    expectNoFullDate(ADULT_DOB);
  });

  it('answers 409 when the account exists by then (replayed token)', async () => {
    const token = await signupToken();
    const res = await request(app).post('/api/auth/google/complete')
      .send({ signup_token: token, date_of_birth: ADULT_DOB, accepted_terms_version: TERMS_VERSION });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ACCOUNT_EXISTS');
  });

  it('refuses a forged, expired or other-purpose token', async () => {
    const secret = tokenKey('google_signup');
    const tokens = [
      jwt.sign({ sub: 'g', email: 'a@b.c', type: 'google_signup' }, process.env.JWT_SECRET as string, { audience: 'nodbusiness-google-signup' }),
      jwt.sign({ sub: 'g', email: 'a@b.c', type: 'google_signup' }, 'wrong-secret', { audience: 'nodbusiness-google-signup' }),
      jwt.sign({ sub: 'g', email: 'a@b.c', type: 'google_signup' }, secret, { audience: 'nodbusiness-google-signup', expiresIn: -10 }),
      jwt.sign({ sub: 'g', type: 'access' }, secret),
      jwt.sign({ sub: 'g', email: 'a@b.c', type: 'mfa' }, secret, { audience: 'nodbusiness-google-signup' }),
    ];
    for (const token of tokens) {
      const res = await request(app).post('/api/auth/google/complete')
        .send({ signup_token: token, date_of_birth: ADULT_DOB, accepted_terms_version: TERMS_VERSION });
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('SIGNUP_TOKEN_EXPIRED');
    }
    expect(sqlCalls(/INSERT INTO users/)).toHaveLength(0);
  });
});

describe('POST /confirm-age (accounts made before the age check)', () => {
  const confirm = (body: Record<string, unknown>) => request(app).post('/api/auth/confirm-age').send(body);

  it('records the birth year and Terms version for an adult', async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [], rowCount: 1 });
    const res = await confirm({ date_of_birth: ADULT_DOB, accepted_terms_version: TERMS_VERSION });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ confirmed: true });
    const [sql, params] = sqlCalls(/UPDATE users/)[0];
    expect(sql).toContain('WHERE id = $1 AND age_confirmed_at IS NULL AND is_banned = FALSE');
    expect(params).toEqual(['user-1', 1990, TERMS_VERSION]);
    expect(mockEvict).toHaveBeenCalledWith('user-1');
    expectNoFullDate(ADULT_DOB);
  });

  it('restricts the account when the date shows under 18', async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [], rowCount: 1 });
    const res = await confirm({ date_of_birth: UNDER_18_DOB, accepted_terms_version: TERMS_VERSION });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'Sorry, you need to be 18 or older to use Nodbusiness.', code: 'AGE_RESTRICTED' });
    const [sql, params] = sqlCalls(/UPDATE users/)[0];
    expect(sql).toContain('is_banned = TRUE, ban_reason = $2');
    expect(params).toEqual(['user-1', 'under_minimum_age']);
    expect(sql).not.toContain('birth_year');
    expect(mockDisconnect).toHaveBeenCalledWith('user-1');
    expectNoFullDate(UNDER_18_DOB);
  });

  it('requires a valid date and the current Terms', async () => {
    expect((await confirm({ accepted_terms_version: TERMS_VERSION })).status).toBe(422);
    expect((await confirm({ date_of_birth: ADULT_DOB })).body.code).toBe('TERMS_NOT_ACCEPTED');
    expect(sqlCalls(/UPDATE users/)).toHaveLength(0);
  });

  it('keeps a demo persona as it is', async () => {
    mockUser.current = { id: 'demo-1', role: 'user', is_demo: true };
    const res = await confirm({});
    expect(res.status).toBe(200);
    expect(mockPool.query).not.toHaveBeenCalled();
  });
});

describe('an account restricted as under 18 can still sign in to delete it', () => {
  it('password sign-in issues a session (the gate then limits it)', async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [{
      id: 'user-r', email: 'r@example.com', password_hash: 'hash', is_verified: true, role: 'user',
      is_banned: true, ban_reason: 'under_minimum_age', is_demo: false, is_seed: false, onboarding_mode: null,
    }] });
    const res = await request(app).post('/api/auth/login').send({ email: 'r@example.com', password: 'pw' });
    expect(res.status).toBe(200);
    expect(res.body.access_token).toEqual(expect.any(String));
  });

  it('any other ban still refuses sign-in', async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [{
      id: 'user-b', email: 'b@example.com', password_hash: 'hash', is_verified: true, role: 'user',
      is_banned: true, ban_reason: 'spam', is_demo: false, is_seed: false,
    }] });
    const res = await request(app).post('/api/auth/login').send({ email: 'b@example.com', password: 'pw' });
    expect(res.status).toBe(403);
  });
});
