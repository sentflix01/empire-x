'use strict';

/**
 * lib/telemetry.ts against real Postgres. recordEvent() loads the pool lazily;
 * it used to require the module object instead of its default export, so
 * every call threw synchronously ("getPool().query is not a function") and
 * broke the payment and order paths that call it.
 */
const { pool, tag } = require('./helpers');
const { recordEvent, typeCountsSince, recentEvents } = require('../../lib/telemetry');

const waitForRow = async (type) => {
  for (let i = 0; i < 50; i += 1) {
    const { rows } = await pool.query('SELECT * FROM telemetry_events WHERE type = $1', [type]);
    if (rows.length) return rows[0];
    await new Promise((r) => setTimeout(r, 20));
  }
  return undefined;
};

describe('telemetry recordEvent', () => {
  const type = `test.telemetry.${tag()}`;
  afterAll(async () => { await pool.query('DELETE FROM telemetry_events WHERE type LIKE $1', ['test.telemetry.%']); });

  it('does not throw and writes the event row', async () => {
    expect(() => recordEvent(type, { order: 'x' }, { level: 'warn' })).not.toThrow();
    const row = await waitForRow(type);
    expect(row).toMatchObject({ type, level: 'warn', source: 'server' });
  });

  it('serves the DevOps query helpers', async () => {
    const counts = await typeCountsSince(1);
    expect(counts.find((c) => c.type === type)).toBeDefined();
    expect((await recentEvents(type, 5)).length).toBeGreaterThan(0);
  });
});
