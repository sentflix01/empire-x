'use strict';

/**
 * 2026-12-18 audit, Medium batch 13, against a real Postgres. Each test fails
 * on the code before the fix.
 *  - NB-092: posting, commenting, reacting and following have a per-person limit.
 *  - NB-514: liking again, or reacting again, does not notify the author again.
 *  - NB-089 / NB-218: the daily data-retention job deletes audit logs and
 *            internal events after a year and error events and webhook ids
 *            after 90 days, keeps rows of an account under an evidence hold, and
 *            account deletion removes the person's email from audit logs.
 */
process.env.PER_USER_LIMITS_IN_TESTS = '1';
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));

const express = require('express');
const request = require('supertest');
const { pool, createUser, accessToken, deleteUser, tag } = require('./helpers');

const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
let app; let author; let fan; let poster; let follower; const targets = [];

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/posts', require('../../routes/posts'));
  app.use('/api/profiles', require('../../routes/profiles'));
  [author, fan, poster, follower] = await Promise.all([createUser(), createUser(), createUser(), createUser()]);
});

afterAll(async () => {
  delete process.env.PER_USER_LIMITS_IN_TESTS;
  for (const u of [author, fan, poster, follower, ...targets]) if (u) await deleteUser(u.id);
});

const settle = (ms = 200) => new Promise((r) => setTimeout(r, ms));

describe('NB-092: per-person limits', () => {
  it('refuses the 31st post within an hour with 429', async () => {
    const { PER_USER_LIMITS } = require('../../lib/perUserLimit');
    const t = tag();
    for (let i = 0; i < PER_USER_LIMITS.posts.limit; i++) {
      const res = await request(app).post('/api/posts').set(auth(poster)).send({ content: `limit ${t} ${i}`, post_type: 'text' });
      expect(res.status).toBe(201);
    }
    const over = await request(app).post('/api/posts').set(auth(poster)).send({ content: `limit ${t} over`, post_type: 'text' });
    expect(over.status).toBe(429);
    expect(over.body.error).toBe('rate_limited');
    expect(over.headers).toHaveProperty('ratelimit-limit');
    // Another person is not affected.
    expect((await request(app).post('/api/posts').set(auth(author)).send({ content: `other ${t}`, post_type: 'text' })).status).toBe(201);
  });

  it('refuses follows past the hourly budget', async () => {
    const { PER_USER_LIMITS } = require('../../lib/perUserLimit');
    const target = await createUser();
    targets.push(target);
    let last;
    for (let i = 0; i <= PER_USER_LIMITS.follows.limit; i++) {
      last = await request(app).post(`/api/profiles/follow/${target.id}`).set(auth(follower));
      if (i < PER_USER_LIMITS.follows.limit) expect(last.status).toBeLessThan(300);
    }
    expect(last.status).toBe(429);
  });
});

describe('NB-514: one like notification per person and post', () => {
  it('like, unlike, like again and react notify the author once', async () => {
    const { rows: [post] } = await pool.query('INSERT INTO posts (author_id, content) VALUES ($1, $2) RETURNING id', [author.id, `liked ${tag()}`]);
    const count = async () => (await pool.query(
      "SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND type = 'like' AND link = $2", [author.id, `/feed?post=${post.id}`],
    )).rows[0].n;
    expect((await request(app).post(`/api/posts/${post.id}/like`).set(auth(fan))).body.liked).toBe(true);
    await settle();
    expect((await request(app).post(`/api/posts/${post.id}/like`).set(auth(fan))).body.liked).toBe(false);
    expect((await request(app).post(`/api/posts/${post.id}/like`).set(auth(fan))).body.liked).toBe(true);
    await settle();
    await request(app).delete(`/api/posts/${post.id}/reaction`).set(auth(fan));
    await request(app).put(`/api/posts/${post.id}/reaction`).set(auth(fan)).send({ reaction: '🔥' });
    await settle();
    expect(await count()).toBe(1);
    const { rows: [n] } = await pool.query("SELECT actor_id FROM notifications WHERE user_id = $1 AND type = 'like' AND link = $2", [author.id, `/feed?post=${post.id}`]);
    expect(n.actor_id).toBe(fan.id);
  });
});

describe('NB-089 / NB-218: data retention', () => {
  const t = tag();
  let held;
  beforeAll(async () => {
    held = await createUser();
    targets.push(held);
    await pool.query(
      `INSERT INTO evidence_holds (target_type, target_id, reason, hold_until) VALUES ('user', $1, 'test', NOW() + INTERVAL '30 days')`,
      [held.id],
    );
    const old = "NOW() - INTERVAL '400 days'";
    await pool.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, created_at) VALUES
         ($1, 'old-${t}', 'test', ${old}), ($2, 'held-${t}', 'test', ${old}), ($1, 'new-${t}', 'test', NOW())`,
      [author.id, held.id],
    );
    await pool.query(
      `INSERT INTO telemetry_events (type, created_at) VALUES ('old-${t}', ${old}), ('new-${t}', NOW())`,
    );
    await pool.query(
      `INSERT INTO error_events (message, last_seen_at) VALUES ('old-${t}', NOW() - INTERVAL '100 days'), ('new-${t}', NOW() - INTERVAL '10 days')`,
    );
    await pool.query(
      `INSERT INTO webhook_events (id, type, processed_at) VALUES ('old-${t}', 'x', NOW() - INTERVAL '100 days'), ('new-${t}', 'x', NOW())`,
    );
  });
  afterAll(async () => {
    await pool.query('DELETE FROM evidence_holds WHERE target_id = $1', [held.id]);
    await pool.query("DELETE FROM audit_logs WHERE action LIKE $1", [`%-${t}`]);
    await pool.query("DELETE FROM telemetry_events WHERE type LIKE $1", [`%-${t}`]);
    await pool.query("DELETE FROM error_events WHERE message LIKE $1", [`%-${t}`]);
    await pool.query("DELETE FROM webhook_events WHERE id LIKE $1", [`%-${t}`]);
  });

  it('is a scheduled job and deletes only rows past their period', async () => {
    const { JOBS } = require('../../routes/internalJobs');
    expect(JOBS['data-retention']).toBeDefined();
    const result = await JOBS['data-retention'].run();
    expect(result.audit_logs).toBeGreaterThanOrEqual(1);
    const left = async (sql) => (await pool.query(sql, [`%-${t}`])).rows.map((r) => r.v).sort();
    expect(await left('SELECT action AS v FROM audit_logs WHERE action LIKE $1')).toEqual([`held-${t}`, `new-${t}`]);
    expect(await left('SELECT type AS v FROM telemetry_events WHERE type LIKE $1')).toEqual([`new-${t}`]);
    expect(await left('SELECT message AS v FROM error_events WHERE message LIKE $1')).toEqual([`new-${t}`]);
    expect(await left('SELECT id AS v FROM webhook_events WHERE id LIKE $1')).toEqual([`new-${t}`]);
  });

  it('account deletion removes the person\'s email from audit logs', async () => {
    const gone = await createUser();
    await pool.query(`INSERT INTO audit_logs (actor_id, actor_email, action, entity_type) VALUES ($1, 'gone@example.test', 'mail-${t}', 'test')`, [gone.id]);
    const { anonymizeAccount } = require('../../lib/accountData');
    const client = await pool.connect();
    try { await client.query('BEGIN'); await anonymizeAccount(client, gone.id); await client.query('COMMIT'); } finally { client.release(); }
    const { rows: [row] } = await pool.query('SELECT actor_id, actor_email FROM audit_logs WHERE action = $1', [`mail-${t}`]);
    expect(row).toEqual({ actor_id: gone.id, actor_email: null });
    await deleteUser(gone.id).catch(() => undefined);
  });
});
