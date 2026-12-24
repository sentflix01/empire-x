'use strict';

/**
 * Scheduled jobs against real Postgres:
 * - NB-045: the job lease row admits one run at a time, expires on its own,
 *   and a stale holder cannot end a newer run's lease;
 * - NB-055: SEV1 alerts are sent once per key per repeat window, to every
 *   admin (Telegram, email fallback); a stale or missing backup once a day;
 * - NB-035: the daily backup job skips when a successful backup is recent.
 */
const crypto = require('crypto');
const { pool, createUser, deleteUser, tag } = require('./helpers');
const migrate98 = require('../../db/migrate98');
const { acquireJobLease, releaseJobLease } = require('../../routes/internalJobs');
const { dispatchAlerts, evaluate, ALERT_REPEAT_MINUTES } = require('../../lib/alerts');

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

describe('alert dispatch (NB-055, DECISIONS 2026-12-09 decision 10)', () => {
  const admins = [];
  const key = `test_alert_${tag()}`;
  const alert = { key, severity: 'SEV1', message: 'test alert' };
  const claimKeys = [`alert_dispatch:${key}`, 'alert_dispatch:backup_stale', 'alert_dispatch:backup_missing', 'alert_dispatch:error_spike'];
  let savedClaims = [];
  // Only messages to this suite's admins count: other suites may leave admins behind.
  const fakeChannels = () => {
    const sent = { telegram: [], email: [] };
    return {
      sent,
      channels: {
        telegram: jest.fn(async (chatId, text) => {
          if (chatId.startsWith('9900')) sent.telegram.push({ chatId, text });
          return chatId !== '990000003';
        }),
        email: jest.fn(async (to, subject, html) => { if (admins.some((a) => a.email === to)) sent.email.push({ to, subject, html }); }),
      },
    };
  };
  beforeAll(async () => {
    savedClaims = (await pool.query('SELECT key, value, updated_at FROM app_settings WHERE key = ANY($1)', [claimKeys])).rows;
    await pool.query('DELETE FROM app_settings WHERE key = ANY($1)', [claimKeys]);
    for (let i = 1; i <= 3; i += 1) {
      const admin = await createUser();
      admins.push(admin);
      // 1: Telegram linked; 2: no Telegram (email); 3: Telegram linked but sending fails (email fallback).
      await pool.query(
        `UPDATE users SET role = 'admin', telegram_chat_id = $2, telegram_notifications = $3 WHERE id = $1`,
        [admin.id, i === 2 ? null : `99000000${i}`, i !== 2],
      );
    }
  });
  afterAll(async () => {
    await pool.query('DELETE FROM app_settings WHERE key = ANY($1)', [claimKeys]);
    for (const c of savedClaims) {
      await pool.query('INSERT INTO app_settings (key, value, updated_at) VALUES ($1, $2, $3) ON CONFLICT (key) DO NOTHING', [c.key, c.value, c.updated_at]);
    }
    for (const a of admins) await deleteUser(a.id);
  });

  it('pages every admin about a SEV1 alert once per repeat window: Telegram where linked, email otherwise', async () => {
    const { sent, channels } = fakeChannels();
    expect(await dispatchAlerts(pool, [alert, { key: `${key}_low`, severity: 'SEV2', message: 'x' }], channels)).toEqual([alert]);
    expect(sent.telegram.map((m) => m.chatId).sort()).toEqual(['990000001', '990000003']);
    expect(sent.email.map((m) => m.to).sort()).toEqual([admins[1].email, admins[2].email].sort());
    const again = await Promise.all([dispatchAlerts(pool, [alert], channels), dispatchAlerts(pool, [alert], channels)]);
    expect(again.flat()).toEqual([]);
    expect(sent.telegram).toHaveLength(2);

    await pool.query(
      `UPDATE app_settings SET updated_at = NOW() - make_interval(mins => $2 + 1) WHERE key = $1`,
      [`alert_dispatch:${key}`, ALERT_REPEAT_MINUTES],
    );
    expect(await dispatchAlerts(pool, [alert], channels)).toEqual([alert]);
    expect(sent.telegram).toHaveLength(4);
  });

  it('pages a backup older than 50 hours at most once a day; 30 hours stays on the dashboard', async () => {
    const { sent, channels } = fakeChannels();
    const at = (hours) => new Date(Date.now() - hours * 3600e3).toISOString();
    const base = { errorsLastHour: 0, paymentAttempts24h: 0, paymentFailures24h: 0, redisConfigured: true };
    expect(await dispatchAlerts(pool, evaluate({ ...base, lastBackupAt: at(30) }), channels)).toEqual([]);
    const stale = evaluate({ ...base, lastBackupAt: at(51) });
    expect((await dispatchAlerts(pool, stale, channels)).map((a) => a.key)).toEqual(['backup_stale']);
    expect(sent.telegram[0].text).toMatch(/backup/);
    expect(await dispatchAlerts(pool, stale, channels)).toEqual([]);
    // 23 hours later: still quiet; 25 hours later: again.
    await pool.query("UPDATE app_settings SET updated_at = NOW() - INTERVAL '23 hours' WHERE key = 'alert_dispatch:backup_stale'");
    expect(await dispatchAlerts(pool, stale, channels)).toEqual([]);
    await pool.query("UPDATE app_settings SET updated_at = NOW() - INTERVAL '25 hours' WHERE key = 'alert_dispatch:backup_stale'");
    expect(await dispatchAlerts(pool, stale, channels)).toHaveLength(1);
    // A missing backup pages too; other SEV2 alerts do not.
    expect((await dispatchAlerts(pool, evaluate({ ...base, lastBackupAt: null }), channels)).map((a) => a.key)).toEqual(['backup_missing']);
    expect(await dispatchAlerts(pool, evaluate({ ...base, lastBackupAt: at(1), errorsLastHour: 60 }), channels)).toEqual([]);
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

  it('fails, with a public reason, when the run left no permanent backup', async () => {
    process.env.BACKUP_SCHEDULE_ENABLED = 'true';
    delete process.env.DATABASE_URL; // the run then ends as "skipped"; the pool is already connected
    await setLast({ status: 'not_durable', at: new Date().toISOString() });
    const { runScheduledBackup } = require('../../scripts/backup-database');
    await expect(runScheduledBackup()).rejects.toMatchObject({ publicReason: 'no_database_url' });
    const { rows } = await pool.query("SELECT value->>'status' AS status FROM app_settings WHERE key = 'last_database_backup'");
    expect(rows[0].status).toBe('skipped');
  });
});

describe('late jobs alert input (NB-069)', () => {
  const { assembleInputs } = require('../../lib/alerts');
  const NAME = 'auth-state-cleanup';
  let saved;
  beforeAll(async () => { await migrate98(pool); saved = (await pool.query('SELECT * FROM job_leases WHERE name = $1', [NAME])).rows[0]; });
  afterAll(async () => {
    await pool.query('DELETE FROM job_leases WHERE name = $1', [NAME]);
    if (saved) {
      await pool.query(
        `INSERT INTO job_leases (name, holder, locked_until, last_started_at, last_finished_at, last_status, last_duration_ms, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [saved.name, saved.holder, saved.locked_until, saved.last_started_at, saved.last_finished_at, saved.last_status, saved.last_duration_ms, saved.updated_at]);
    }
  });

  it('lists a 15-minute job whose last run finished over 2 hours ago, and not a recent one', async () => {
    const at = (hours) => pool.query(
      `INSERT INTO job_leases (name, holder, locked_until, last_started_at, last_finished_at, last_status, updated_at)
       VALUES ($1, 'test', NOW(), NOW() - make_interval(hours => $2), NOW() - make_interval(hours => $2), 'done', NOW())
       ON CONFLICT (name) DO UPDATE SET last_finished_at = EXCLUDED.last_finished_at`, [NAME, hours]);
    await at(3);
    expect((await assembleInputs(pool)).lateJobs).toEqual(expect.arrayContaining([expect.objectContaining({ name: NAME })]));
    await at(0);
    expect((await assembleInputs(pool)).lateJobs.map((j) => j.name)).not.toContain(NAME);
  });
});
