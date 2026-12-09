'use strict';

/**
 * Scheduled jobs against real Postgres:
 * - NB-045: the job lease row admits one run at a time, expires on its own,
 *   and a stale holder cannot end a newer run's lease;
 * - NB-055: SEV1 alerts are sent once per key per repeat window;
 * - NB-035: the daily backup job skips when a successful backup is recent.
 */
const crypto = require('crypto');
const { pool, createUser, deleteUser, tag } = require('./helpers');
const migrate98 = require('../../db/migrate98');
const { acquireJobLease, releaseJobLease } = require('../../routes/internalJobs');
const { dispatchAlerts, ALERT_REPEAT_MINUTES } = require('../../lib/alerts');

const holder = () => crypto.randomUUID();
const lease = async (name) => (await pool.query('SELECT * FROM job_leases WHERE name = $1', [name])).rows[0];

beforeAll(async () => { await migrate98(pool); });

describe('job leases (NB-045)', () => {
  const name = `test-job-${tag()}`;
  afterAll(async () => { await pool.query('DELETE FROM job_leases WHERE name LIKE $1', ['test-job-%']); });

  it('admits one run, refuses a second with its run time, and frees on release', async () => {
    const a = holder();
    expect(await acquireJobLease(name, a, 600)).toEqual({ acquired: true });
    const second = await acquireJobLease(name, holder(), 600);
    expect(second.acquired).toBe(false);
    expect(second.runningForSeconds).toEqual(expect.any(Number));
    await releaseJobLease(name, a, 'done', 42);
    expect(await lease(name)).toMatchObject({ last_status: 'done', last_duration_ms: 42 });
    expect(await acquireJobLease(name, holder(), 600)).toEqual({ acquired: true });
  });

  it('lets exactly one of many concurrent callers in', async () => {
    const n = `${name}-race`;
    const results = await Promise.all(Array.from({ length: 8 }, () => acquireJobLease(n, holder(), 600)));
    expect(results.filter((r) => r.acquired)).toHaveLength(1);
  });

  it('expires on its own, and a stale holder cannot end the newer run', async () => {
    const n = `${name}-expiry`;
    const stale = holder(); const fresh = holder();
    await acquireJobLease(n, stale, 600);
    await pool.query("UPDATE job_leases SET locked_until = NOW() - INTERVAL '1 second' WHERE name = $1", [n]);
    expect(await acquireJobLease(n, fresh, 600)).toEqual({ acquired: true });
    await releaseJobLease(n, stale, 'failed', 1);
    expect((await lease(n)).holder).toBe(fresh);
    expect((await acquireJobLease(n, holder(), 600)).acquired).toBe(false);
  });
});

describe('alert dispatch (NB-055)', () => {
  let admin;
  const key = `test_alert_${tag()}`;
  const alert = { key, severity: 'SEV1', message: 'test alert' };
  beforeAll(async () => {
    admin = await createUser();
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
  });
  afterAll(async () => {
    await pool.query('DELETE FROM app_settings WHERE key = $1', [`alert_dispatch:${key}`]);
    await deleteUser(admin.id);
  });

  it('sends a SEV1 alert once per repeat window, and never lower severities', async () => {
    const notify = jest.fn().mockResolvedValue(undefined);
    expect(await dispatchAlerts(pool, [alert, { key: `${key}_low`, severity: 'SEV2', message: 'x' }], notify)).toEqual([alert]);
    const again = await Promise.all([dispatchAlerts(pool, [alert], notify), dispatchAlerts(pool, [alert], notify)]);
    expect(again.flat()).toEqual([]);
    expect(notify).toHaveBeenCalledTimes(1);

    await pool.query(
      `UPDATE app_settings SET updated_at = NOW() - make_interval(mins => $2 + 1) WHERE key = $1`,
      [`alert_dispatch:${key}`, ALERT_REPEAT_MINUTES],
    );
    expect(await dispatchAlerts(pool, [alert], notify)).toEqual([alert]);
    expect(notify).toHaveBeenCalledTimes(2);
  });
});

describe('daily backup job (NB-035)', () => {
  let saved;
  const env = { ...process.env };
  beforeAll(async () => {
    saved = (await pool.query("SELECT value FROM app_settings WHERE key = 'last_database_backup'")).rows[0]?.value ?? null;
  });
  afterAll(async () => {
    process.env = env;
    if (saved) await pool.query("UPDATE app_settings SET value = $1 WHERE key = 'last_database_backup'", [saved]);
    else await pool.query("DELETE FROM app_settings WHERE key = 'last_database_backup'");
  });
  const setLast = (value) => pool.query(
    `INSERT INTO app_settings (key, value) VALUES ('last_database_backup', $1)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify(value)],
  );

  it('does nothing while the schedule is disabled', async () => {
    delete process.env.BACKUP_SCHEDULE_ENABLED;
    const { runScheduledBackup } = require('../../scripts/backup-database');
    expect(await runScheduledBackup()).toEqual({ skipped: 'disabled' });
  });

  it('skips when the last successful backup is under 23 hours old', async () => {
    process.env.BACKUP_SCHEDULE_ENABLED = 'true';
    await setLast({ status: 'ok', at: new Date(Date.now() - 2 * 3600e3).toISOString() });
    const { runScheduledBackup } = require('../../scripts/backup-database');
    expect(await runScheduledBackup()).toMatchObject({ skipped: 'recent', lastSuccessHoursAgo: 2 });
  });
});
