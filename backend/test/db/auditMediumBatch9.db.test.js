'use strict';

/**
 * 2026-12-18 audit, Medium batch 9, against a real Postgres. Each test fails
 * on the code before the fix.
 *  - NB-081: a scheduled job runs on one instance at a time; the in-process
 *            timers and POST /internal/jobs share one lease.
 *  - NB-084: showroom and business search can use indexes instead of reading
 *            whole tables.
 */
const { pool } = require('./helpers');

describe('NB-081: one run of a scheduled job at a time', () => {
  const name = `test-job-${Date.now()}`;
  afterAll(async () => { await pool.query('DELETE FROM job_leases WHERE name = $1', [name]); });

  it('two instances starting the same job together: exactly one runs it', async () => {
    const { runExclusive } = require('../../lib/jobLease');
    let runs = 0;
    const slow = async () => { runs += 1; await new Promise((r) => setTimeout(r, 200)); };
    const results = await Promise.all([runExclusive(name, 60, slow), runExclusive(name, 60, slow), runExclusive(name, 60, slow)]);
    expect(runs).toBe(1);
    expect(results.sort()).toEqual(['done', 'skipped', 'skipped']);
    // Released when done: the next tick runs again.
    expect(await runExclusive(name, 60, slow)).toBe('done');
    expect(runs).toBe(2);
  });

  it('a run started by the scheduled-jobs workflow makes the timer skip, and a failure is recorded', async () => {
    const { runExclusive } = require('../../lib/jobLease');
    const { acquireJobLease, releaseJobLease } = require('../../routes/internalJobs');
    expect((await acquireJobLease(name, 'workflow-run', 60)).acquired).toBe(true);
    let ran = false;
    expect(await runExclusive(name, 60, async () => { ran = true; })).toBe('skipped');
    expect(ran).toBe(false);
    await releaseJobLease(name, 'workflow-run', 'done', 1);
    expect(await runExclusive(name, 60, async () => { throw new Error('boom'); })).toBe('failed');
    const { rows: [lease] } = await pool.query('SELECT last_status FROM job_leases WHERE name = $1', [name]);
    expect(lease.last_status).toBe('failed');
  });

  it('the stories timer goes through the lease', async () => {
    const src = require('fs').readFileSync(require.resolve('../../db/cleanupStories.ts'), 'utf8');
    expect(src).toMatch(/runExclusive\('stories-cleanup'/);
  });
});

describe('NB-084: search can use indexes', () => {
  // On a near-empty test table the planner would scan anyway; turning scans
  // off shows whether an index *can* serve the query shape.
  async function plan(sql, params) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Plain index scans off too: a full walk of an unrelated index is a scan
      // in disguise. What is left must answer the condition from the index.
      await client.query('SET LOCAL enable_seqscan = off');
      await client.query('SET LOCAL enable_indexscan = off');
      await client.query('SET LOCAL enable_indexonlyscan = off');
      const { rows } = await client.query(`EXPLAIN ${sql}`, params);
      return rows.map((r) => r['QUERY PLAN']).join('\n');
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  }

  it('matches showroom text through the expression index', async () => {
    const p = await plan(
      `SELECT s.id FROM showrooms s WHERE to_tsvector('english',coalesce(s.title,'')||' '||coalesce(s.description,''))@@to_tsquery('english',$1)`,
      ['coffee:*'],
    );
    expect(p).toMatch(/idx_showrooms_search_fts/);
  });

  it('serves the showroom ILIKE branches and the owner name from trigram indexes', async () => {
    const p = await plan(
      `SELECT s.id FROM showrooms s WHERE s.title ILIKE $1 OR s.description ILIKE $1`, ['%coffee%'],
    );
    expect(p).toMatch(/idx_showrooms_title_trgm/);
    expect(p).toMatch(/idx_showrooms_description_trgm/);
    const owner = await plan(`SELECT 1 FROM user_profiles up WHERE up.display_name ILIKE $1`, ['%abebe%']);
    expect(owner).toMatch(/idx_user_profiles_display_name_trgm/);
  });

  it('serves every business search column from a trigram index', async () => {
    const p = await plan(
      `SELECT b.id FROM businesses b WHERE (b.business_name ILIKE $1 OR b.business_category ILIKE $1 OR b.business_main_category ILIKE $1 OR b.business_type ILIKE $1 OR b.business_description ILIKE $1)`,
      ['%coffee%'],
    );
    expect(p).not.toMatch(/Seq Scan/);
    for (const name of ['name', 'category', 'main_category', 'type', 'description']) expect(p).toMatch(new RegExp(`idx_businesses_${name}_trgm`));
  });
});
