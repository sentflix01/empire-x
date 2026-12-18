/**
 * /livez, /readyz and /health (audit NB-049): liveness never touches the
 * database, readiness checks the database and a configured Redis, and /health
 * shows provider names to admins only.
 */
import express from 'express';
import request from 'supertest';
import { livez, buildReadyz, buildHealth, deployedCommit, type HealthDeps } from '../lib/health';

function setup(overrides: Partial<HealthDeps> & { admin?: boolean } = {}) {
  const query = jest.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] });
  const deps: HealthDeps = {
    pool: { query },
    getRedis: () => ({ isNoOp: true }),
    version: '1.2.3',
    providerDetails: () => ({ ai: 'gemini', email: 'smtp', storage: 'supabase' }),
    isAdmin: () => Boolean(overrides.admin),
    databaseTimeoutMs: 50,
    ...overrides,
  };
  const app = express();
  app.get('/livez', livez);
  app.get('/readyz', buildReadyz(deps));
  app.get('/health', buildHealth(deps));
  return { app, query: deps.pool.query as jest.Mock };
}

describe('GET /livez', () => {
  it('answers 200 without querying the database', async () => {
    const { app, query } = setup();
    query.mockRejectedValue(new Error('database down'));
    const res = await request(app).get('/livez');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(query).not.toHaveBeenCalled();
  });
});

describe('GET /readyz', () => {
  it('is ready when the database answers and Redis is not configured', async () => {
    const res = await request(setup().app).get('/readyz');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', checks: { database: 'connected', redis: 'not configured' } });
  });

  it('is not ready when the database fails or hangs', async () => {
    const failing = setup();
    failing.query.mockRejectedValue(new Error('ECONNREFUSED'));
    expect((await request(failing.app).get('/readyz')).status).toBe(503);

    const hanging = setup();
    hanging.query.mockReturnValue(new Promise(() => undefined));
    const res = await request(hanging.app).get('/readyz');
    expect(res.status).toBe(503);
    expect(res.body.checks.database).toBe('error');
  });

  it('is not ready when a configured Redis is disconnected', async () => {
    const res = await request(setup({ getRedis: () => ({ isNoOp: false, status: 'reconnecting' }) }).app).get('/readyz');
    expect(res.status).toBe(503);
    expect(res.body.checks.redis).toBe('reconnecting');
    expect((await request(setup({ getRedis: () => ({ isNoOp: false, status: 'ready' }) }).app).get('/readyz')).status).toBe(200);
  });
});

describe('GET /health', () => {
  it('keeps the old shape but hides provider names from anonymous callers', async () => {
    const res = await request(setup().app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', version: '1.2.3', services: { database: 'connected', redis: 'not configured' } });
    expect(res.body.services).not.toHaveProperty('ai');
    expect(res.body.services).not.toHaveProperty('email');
    expect(res.body.services).not.toHaveProperty('storage');
    expect(JSON.stringify(res.body)).not.toMatch(/gemini|smtp|supabase/);
  });

  it('shows provider names to admins', async () => {
    const res = await request(setup({ admin: true }).app).get('/health');
    expect(res.body.services).toEqual({ database: 'connected', redis: 'not configured', ai: 'gemini', email: 'smtp', storage: 'supabase' });
  });

  it('answers 503 degraded when the database is down', async () => {
    const { app, query } = setup();
    query.mockRejectedValue(new Error('down'));
    const res = await request(app).get('/health');
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: 'degraded', services: { database: 'error' } });
  });

  it('reports the deployed commit, or null when it is unknown', async () => {
    const sha = 'a07e9ca6aed5c044490e40b5b5e52f505654a728';
    expect((await request(setup({ commit: sha }).app).get('/health')).body.commit).toBe(sha);
    expect((await request(setup().app).get('/health')).body).toHaveProperty('commit', null);
  });
});

describe('deployedCommit', () => {
  it('prefers RENDER_GIT_COMMIT, falls back to GIT_COMMIT, and lower-cases the SHA', () => {
    expect(deployedCommit({ RENDER_GIT_COMMIT: ' A07E9CA6AED5C044490E40B5B5E52F505654A728 ', GIT_COMMIT: 'b964da4' })).toBe('a07e9ca6aed5c044490e40b5b5e52f505654a728');
    expect(deployedCommit({ GIT_COMMIT: 'b964da4' })).toBe('b964da4');
  });

  it('returns null for a missing, empty or non-SHA value', () => {
    expect(deployedCommit({})).toBeNull();
    expect(deployedCommit({ RENDER_GIT_COMMIT: '', GIT_COMMIT: '' })).toBeNull();
    expect(deployedCommit({ RENDER_GIT_COMMIT: '<script>alert(1)</script>' })).toBeNull();
    expect(deployedCommit({ GIT_COMMIT: 'abc' })).toBeNull();
  });
});
