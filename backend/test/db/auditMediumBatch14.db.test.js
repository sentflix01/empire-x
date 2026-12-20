'use strict';

/**
 * 2026-12-18 audit, Medium batch 14 (NB-037), against a real Postgres. Each
 * test fails on the code before the fix.
 *  - Every column with a foreign key to users is listed in lib/userDataMap.ts,
 *    so "Download my data" and "Delete my account" cannot miss a new table
 *    (the users row is anonymized, so ON DELETE CASCADE never runs).
 *  - The export includes the tables it missed, never a two-step sign-in key,
 *    and names lists it cut.
 *  - Deletion removes two-step sign-in, mutes, restricts and business reviews
 *    (and recalculates the rating), and closes the person's open job listings.
 */
const { pool, createUser, createPublicBusiness, deleteUser, tag } = require('./helpers');
const { USER_DATA_MAP } = require('../../lib/userDataMap');
const { exportAccountData, anonymizeAccount } = require('../../lib/accountData');

const people = [];
afterAll(async () => { for (const u of people) await deleteUser(u.id).catch(() => undefined); });

async function anonymize(userId) {
  const client = await pool.connect();
  try { await client.query('BEGIN'); await anonymizeAccount(client, userId); await client.query('COMMIT'); }
  catch (err) { await client.query('ROLLBACK'); throw err; } finally { client.release(); }
}

it('lists every column that references users', async () => {
  const { rows } = await pool.query(
    `SELECT c.conrelid::regclass::text AS table, a.attname AS column
       FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
      WHERE c.contype = 'f' AND c.confrelid = 'users'::regclass`,
  );
  const mapped = new Set(USER_DATA_MAP.map((e) => `${e.table}.${e.column}`));
  const missing = rows.map((r) => `${r.table}.${r.column}`).filter((k) => !mapped.has(k)).sort();
  expect(missing).toEqual([]);
  for (const e of USER_DATA_MAP) expect(e.why.length).toBeGreaterThan(5);
  expect(new Set(USER_DATA_MAP.map((e) => `${e.table}.${e.column}`)).size).toBe(USER_DATA_MAP.length);
});

describe('export and deletion', () => {
  let person; let other; let shop; let jobId;
  beforeAll(async () => {
    [person, other] = [await createUser(), await createUser()];
    people.push(person, other);
    shop = await createPublicBusiness(other.id);
    await pool.query(`INSERT INTO user_mfa (user_id, totp_secret_enc, enabled_at) VALUES ($1, 'enc:secret-value', NOW())`, [person.id]);
    await pool.query('INSERT INTO user_mutes (muter_id, muted_id) VALUES ($1, $2)', [person.id, other.id]);
    await pool.query(
      `INSERT INTO business_reviews (business_id, reviewer_id, rating, comment) VALUES ($1, $2, 1, 'meh ${tag()}')`,
      [shop.businessId, person.id],
    );
    await pool.query(
      `UPDATE businesses SET average_rating = 1, review_count = 1 WHERE id = $1`, [shop.businessId],
    );
    ({ rows: [{ id: jobId }] } = await pool.query(
      `INSERT INTO jobs (poster_id, title, status) VALUES ($1, 'Cook wanted', 'open') RETURNING id`, [person.id],
    ));
  });

  it('exports the missing tables, without secrets, with notes', async () => {
    const data = await exportAccountData(person.id);
    expect(data.business_reviews).toHaveLength(1);
    expect(data.jobs.map((j) => j.id)).toEqual([jobId]);
    expect(data.user_mutes).toHaveLength(1);
    expect(data.user_mfa).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain('secret-value');
    expect(Object.keys(data.user_mfa[0]).sort()).toEqual(['created_at', 'enabled_at']);
    expect(data.export_notes).toMatchObject({ row_limit_per_list: 10000, truncated: [] });
  });

  it('deletes sign-in keys, mutes and reviews, recalculates the rating and closes the job', async () => {
    await anonymize(person.id);
    const count = async (sql) => (await pool.query(sql, [person.id])).rows[0].n;
    expect(await count('SELECT COUNT(*)::int AS n FROM user_mfa WHERE user_id = $1')).toBe(0);
    expect(await count('SELECT COUNT(*)::int AS n FROM user_mutes WHERE muter_id = $1')).toBe(0);
    expect(await count('SELECT COUNT(*)::int AS n FROM business_reviews WHERE reviewer_id = $1')).toBe(0);
    const { rows: [biz] } = await pool.query('SELECT average_rating, review_count FROM businesses WHERE id = $1', [shop.businessId]);
    expect(Number(biz.review_count)).toBe(0);
    expect(Number(biz.average_rating)).toBe(0);
    const { rows: [job] } = await pool.query('SELECT status FROM jobs WHERE id = $1', [jobId]);
    expect(job.status).toBe('closed');
  });
});
