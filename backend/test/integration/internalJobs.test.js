'use strict';

/** POST /api/internal/jobs/:name — scheduled jobs for a host that sleeps. */
const request = require('supertest');
const express = require('express');
const pool = require('../helpers/mockPool');

jest.mock('../../lib/directOrderExpiry', () => ({ runDirectOrderExpiry: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../db/cleanupStories', () => ({ deleteExpiredStories: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../scripts/business-subscription-lifecycle', () => ({
  runBusinessSubscriptionLifecycle: jest.fn().mockResolvedValue({ notices: 1, removed: 0 }),
}));
jest.mock('../../scripts/backup-database', () => ({ runScheduledBackup: jest.fn().mockResolvedValue({ skipped: 'recent' }) }));
jest.mock('../../scripts/showroom-digests', () => ({ runScheduledDigests: jest.fn().mockResolvedValue({ sent: 0, skipped: 3 }) }));
jest.mock('../../lib/alerts', () => ({ runAlertChecks: jest.fn().mockResolvedValue({ alerts: [], dispatched: [] }) }));
jest.mock('../../lib/moderationRetention', () => ({ purgeRemovedContent: jest.fn().mockResolvedValue({ posts: 0 }) }));

const lifecycle = require('../../scripts/business-subscription-lifecycle');
const jobs = require('../../routes/internalJobs');
const SECRET = 'x'.repeat(40);

function app() {
  const a = express();
  a.use('/api/internal', jobs);
  return a;
}

/** The lease upsert returns a row when the lease is free; otherwise the holder's run time is read. */
function mockLease(free, runningFor = 120) {
  pool.query.mockImplementation(async (sql) => {
    if (sql.includes('INSERT INTO job_leases')) return { rows: free ? [{ name: 'job' }] : [] };
    if (sql.includes('running_for')) return { rows: [{ running_for: runningFor }] };
    return { rows: [] };
  });
}
const sqlCalls = () => pool.query.mock.calls.map(([sql]) => sql);

beforeEach(() => { jest.clearAllMocks(); pool.query.mockReset(); pool.connect.mockReset(); process.env.JOBS_SECRET = SECRET; });
afterAll(() => { delete process.env.JOBS_SECRET; });

describe('internal jobs', () => {
  it('does not exist without a strong JOBS_SECRET', async () => {
    process.env.JOBS_SECRET = 'short';
    expect((await request(app()).post('/api/internal/jobs/subscription-lifecycle').set('Authorization', 'Bearer short')).status).toBe(404);
    delete process.env.JOBS_SECRET;
    expect((await request(app()).post('/api/internal/jobs/subscription-lifecycle')).status).toBe(404);
  });

  it('rejects a wrong or missing token', async () => {
    expect((await request(app()).post('/api/internal/jobs/subscription-lifecycle')).status).toBe(401);
    expect((await request(app()).post('/api/internal/jobs/subscription-lifecycle').set('Authorization', `Bearer ${'y'.repeat(40)}`)).status).toBe(401);
    expect(lifecycle.runBusinessSubscriptionLifecycle).not.toHaveBeenCalled();
  });

  it('runs a known job under a lease row and releases it, without a session lock (NB-045)', async () => {
    mockLease(true);
    const res = await request(app()).post('/api/internal/jobs/subscription-lifecycle').set('Authorization', `Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ job: 'subscription-lifecycle', status: 'done', result: { notices: 1, removed: 0 } });
    const [take, release] = pool.query.mock.calls;
    expect(take[0]).toMatch(/INSERT INTO job_leases[\s\S]*WHERE job_leases.locked_until < NOW\(\)/);
    expect(take[1][0]).toBe('subscription-lifecycle');
    expect(release[0]).toMatch(/UPDATE job_leases SET locked_until = NOW\(\)[\s\S]*WHERE name = \$1 AND holder = \$2/);
    expect(release[1].slice(0, 3)).toEqual(['subscription-lifecycle', take[1][1], 'done']);
    expect(sqlCalls().join('\n')).not.toMatch(/advisory/);
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('skips a job that is already running and says for how long', async () => {
    mockLease(false, 4000);
    const res = await request(app()).post('/api/internal/jobs/direct-order-expiry').set('Authorization', `Bearer ${SECRET}`);
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ job: 'direct-order-expiry', status: 'already_running', running_for_s: 4000 });
  });

  it.each([
    ['alert-checks', 'runAlertChecks', '../../lib/alerts'],
    ['database-backup', 'runScheduledBackup', '../../scripts/backup-database'],
    ['showroom-digests', 'runScheduledDigests', '../../scripts/showroom-digests'],
    ['moderation-purge', 'purgeRemovedContent', '../../lib/moderationRetention'],
  ])('runs the %s job (NB-035, NB-055)', async (job, fn, path) => {
    mockLease(true);
    const res = await request(app()).post(`/api/internal/jobs/${job}`).set('Authorization', `Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect(require(path)[fn]).toHaveBeenCalledTimes(1);
  });

  it('gives long jobs a longer lease', () => {
    expect(jobs.JOBS['database-backup'].leaseSeconds).toBeGreaterThanOrEqual(2 * 60 * 60);
    expect(jobs.JOBS['alert-checks'].leaseSeconds).toBeLessThanOrEqual(15 * 60);
  });

  it('404s an unknown job', async () => {
    expect((await request(app()).post('/api/internal/jobs/drop-tables').set('Authorization', `Bearer ${SECRET}`)).status).toBe(404);
  });

  it('reports a failed job without leaking the error, and frees the lease', async () => {
    mockLease(true);
    lifecycle.runBusinessSubscriptionLifecycle.mockRejectedValueOnce(new Error('db password is hunter2'));
    const res = await request(app()).post('/api/internal/jobs/subscription-lifecycle').set('Authorization', `Bearer ${SECRET}`);
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
    expect(pool.query.mock.calls[1][1][2]).toBe('failed');
    expect(res.body.reason).toBe('unknown');
  });

  it('names a safe failure reason code (NB-351)', async () => {
    mockLease(true);
    const backup = require('../../scripts/backup-database');
    const err = Object.assign(new Error('backup not durable: auth_failure at host secret.example'), { name: 'BackupNotDurableError', result: { ok: false, reason: 'auth_failure' } });
    backup.runScheduledBackup.mockRejectedValueOnce(err);
    const res = await request(app()).post('/api/internal/jobs/database-backup').set('Authorization', `Bearer ${SECRET}`);
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ job: 'database-backup', status: 'failed', reason: 'auth_failure' });
  });
});

describe('jobFailureReason (NB-351)', () => {
  const { jobFailureReason } = require('../../routes/internalJobs');
  it('prefers the result reason, then the error code, then the class name', () => {
    expect(jobFailureReason({ result: { reason: 'no_backup_bucket' }, code: 'X', name: 'Y' })).toBe('no_backup_bucket');
    expect(jobFailureReason(Object.assign(new Error('connect ECONNREFUSED 10.0.0.1'), { code: 'ECONNREFUSED' }))).toBe('ECONNREFUSED');
    expect(jobFailureReason(new TypeError('x'))).toBe('TypeError');
  });
  it('never returns a free-text message or a plain Error', () => {
    expect(jobFailureReason(new Error('postgres://user:pw@host/db'))).toBe('unknown');
    expect(jobFailureReason({ result: { reason: 'has spaces and a password=x' } })).toBe('unknown');
    expect(jobFailureReason(null)).toBe('unknown');
  });

  it('shows the fixed failure code of a job, never its message', async () => {
    mockLease(true);
    const err = Object.assign(new Error('db password is hunter2'), { publicReason: 'permission_denied' });
    require('../../scripts/backup-database').runScheduledBackup.mockRejectedValueOnce(err);
    const res = await request(app()).post('/api/internal/jobs/database-backup').set('Authorization', `Bearer ${SECRET}`);
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ job: 'database-backup', status: 'failed', reason: 'permission_denied' });
  });
});
