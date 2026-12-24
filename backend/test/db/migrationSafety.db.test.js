'use strict';

/**
 * Audit NB-307, against a real Postgres: migrations do not stall the live app.
 *  - The runner's pool gives every connection a lock_timeout, so a migration
 *    that cannot get its lock fails fast instead of queueing the app behind it.
 *  - createIndexConcurrently builds without blocking writes and rebuilds an
 *    INVALID index left by an interrupted run.
 *  - New migration files (migrate125.js on) build indexes on existing tables
 *    only with the helper or CONCURRENTLY.
 */
const fs = require('fs');
const path = require('path');
const { pool, tag } = require('./helpers');
const { migrationPool } = require('../../db/migrate-all');
const { createIndexConcurrently, migrationLockTimeout } = require('../../db/migrationSafety.cjs');

const table = `b16_${tag().toLowerCase().replace(/[^a-z0-9]/g, '')}`.slice(0, 40);
beforeAll(async () => { await pool.query(`CREATE TABLE ${table} (id serial PRIMARY KEY, n int)`); });
afterAll(async () => { await pool.query(`DROP TABLE IF EXISTS ${table}`); });

it('gives every migration connection a lock timeout (5s by default)', async () => {
  expect(migrationLockTimeout({})).toBe('5s');
  expect(migrationLockTimeout({ MIGRATION_LOCK_TIMEOUT: 'drop table' })).toBe('5s');
  const mp = migrationPool();
  try {
    expect((await mp.query('SHOW lock_timeout')).rows[0].lock_timeout).toBe('5s');
  } finally { await mp.end(); }
});

it('fails a blocked schema change instead of waiting behind a long query', async () => {
  process.env.MIGRATION_LOCK_TIMEOUT = '300ms';
  const holder = await pool.connect();
  const mp = migrationPool();
  try {
    await holder.query('BEGIN');
    await holder.query(`SELECT * FROM ${table}`); // a long-running read holds ACCESS SHARE
    const started = Date.now();
    await expect(mp.query(`ALTER TABLE ${table} ADD COLUMN extra int`)).rejects.toMatchObject({ code: '55P03' });
    expect(Date.now() - started).toBeLessThan(3000);
  } finally {
    delete process.env.MIGRATION_LOCK_TIMEOUT;
    await holder.query('ROLLBACK');
    holder.release();
    await mp.end();
  }
});

it('builds an index concurrently and rebuilds an invalid one', async () => {
  const name = `${table}_n_idx`;
  expect(await createIndexConcurrently(pool, name, table, '(n)')).toBe('created');
  expect(await createIndexConcurrently(pool, name, table, '(n)')).toBe('exists');
  await pool.query(`UPDATE pg_index SET indisvalid = false WHERE indexrelid = $1::regclass`, [name]);
  expect(await createIndexConcurrently(pool, name, table, '(n)')).toBe('rebuilt');
  const { rows: [r] } = await pool.query('SELECT indisvalid FROM pg_index WHERE indexrelid = $1::regclass', [name]);
  expect(r.indisvalid).toBe(true);
  await expect(createIndexConcurrently(pool, 'bad; DROP', table, '(n)')).rejects.toThrow(/Unsafe/);
});

/** Index builds in `src` that would lock an existing table: not CONCURRENTLY, on a table this file does not create. */
function unsafeIndexBuilds(src) {
  const created = new Set([...src.matchAll(/CREATE TABLE(?: IF NOT EXISTS)?\s+([a-z_][a-z0-9_]*)/gi)].map((m) => m[1].toLowerCase()));
  return [...src.matchAll(/CREATE (?:UNIQUE )?INDEX\s+(?!CONCURRENTLY)(?:IF NOT EXISTS\s+)?[a-z_][a-z0-9_]*\s+ON\s+([a-z_][a-z0-9_]*)/gi)]
    .filter((m) => !created.has(m[1].toLowerCase())).map((m) => m[0]);
}

it('new migrations build indexes on existing tables only concurrently', () => {
  expect(unsafeIndexBuilds('CREATE INDEX IF NOT EXISTS idx_a ON orders (x)')).toHaveLength(1);
  expect(unsafeIndexBuilds('CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_a ON orders (x)')).toHaveLength(0);
  expect(unsafeIndexBuilds('CREATE TABLE IF NOT EXISTS t (x int); CREATE INDEX idx_t ON t (x)')).toHaveLength(0);
  const dir = path.join(__dirname, '../../db');
  const newer = fs.readdirSync(dir).filter((f) => /^migrate(\d+)\.js$/.test(f) && Number(f.match(/\d+/)[0]) >= 125);
  const offenders = newer.flatMap((f) => unsafeIndexBuilds(fs.readFileSync(path.join(dir, f), 'utf8')).map((s) => `${f}: ${s}`));
  expect(offenders).toEqual([]);
});
