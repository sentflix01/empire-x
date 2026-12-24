'use strict';

/**
 * 2026-12-18 audit, Medium batch 11, against a real Postgres. Each test fails
 * on the code before the fix.
 *  - NB-310: an admin feature-flag override is kept until changed (it lived in
 *            Redis for one hour), and the admin flag list shows it.
 *  - NB-304: the error-spike alert counts every occurrence, not distinct
 *            error fingerprints.
 */
const { pool } = require('./helpers');

describe('NB-310: admin flag overrides are kept and listed', () => {
  const flag = 'business_integrations'; // default: off
  const ff = require('../../lib/featureFlags');
  const clean = async () => { await pool.query(`DELETE FROM app_settings WHERE key = $1`, [`ff:${flag}`]); ff.resetFlagOverrideCache(); };
  beforeAll(clean);
  afterAll(clean);

  it('stores the override in the database with no expiry; every instance reads it', async () => {
    expect(await ff.isEnabled(flag, 'u1')).toBe(false);
    expect(await ff.setFlag(flag, true, 100)).toBe(true);
    const { rows: [row] } = await pool.query(`SELECT value FROM app_settings WHERE key = $1`, [`ff:${flag}`]);
    expect(row.value).toEqual({ enabled: true, rollout: 100 });
    // Another instance (an empty cache) reads it from the database.
    ff.resetFlagOverrideCache();
    expect(await ff.isEnabled(flag, 'u1')).toBe(true);
    const all = await ff.getAllFlags();
    expect(all[flag].effective).toBe(true);
    expect(all[flag].admin_override).toMatchObject({ enabled: true, rollout: 100 });
  });

  it('an override written by another instance applies within a minute', async () => {
    await pool.query(`UPDATE app_settings SET value = '{"enabled": false, "rollout": 0}' WHERE key = $1`, [`ff:${flag}`]);
    ff.resetFlagOverrideCache(); // stands in for the 60 s refresh
    expect(await ff.isEnabled(flag, 'u1')).toBe(false);
  });

  it('clearing goes back to the default; unknown names are refused', async () => {
    expect(await ff.clearFlag(flag)).toBe(true);
    ff.resetFlagOverrideCache();
    expect((await ff.getAllFlags())[flag].admin_override).toBeNull();
    expect(await ff.setFlag('no_such_flag', true)).toBe(false);
    const { rows } = await pool.query(`SELECT 1 FROM app_settings WHERE key = 'ff:no_such_flag'`);
    expect(rows).toHaveLength(0);
  });
});

describe('NB-304: the error-spike alert counts occurrences', () => {
  const marker = `batch11-${Date.now()}`;
  afterAll(async () => {
    await pool.query(`DELETE FROM error_events WHERE message LIKE $1`, [`${marker}%`]);
  });

  it('one failing route repeated counts every time', async () => {
    const { captureError } = require('../../lib/errorCollector');
    const { errorsLastHour } = require('../../lib/alerts');
    const before = await errorsLastHour(pool);
    for (let i = 0; i < 5; i++) await captureError(new Error(`${marker} same failure`), { path: '/api/batch11', method: 'GET', statusCode: 500 });
    const { rows: [ev] } = await pool.query(`SELECT occurrence FROM error_events WHERE message = $1`, [`${marker} same failure`]);
    expect(ev.occurrence).toBe(5); // one fingerprint row …
    expect((await errorsLastHour(pool)) - before).toBe(5); // … five errors for the alert
  });

  it('drops minutes older than seven days', async () => {
    const { errorsLastHour } = require('../../lib/alerts');
    await pool.query(`INSERT INTO error_counts_minute (minute, n) VALUES (date_trunc('minute', NOW() - INTERVAL '8 days'), 3) ON CONFLICT DO NOTHING`);
    await errorsLastHour(pool);
    const { rows } = await pool.query(`SELECT 1 FROM error_counts_minute WHERE minute < NOW() - INTERVAL '7 days'`);
    expect(rows).toHaveLength(0);
  });
});
