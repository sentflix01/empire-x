'use strict';

/**
 * Appeals against moderation decisions (audit NB-012; DECISIONS.md 2026-12-09
 * decision 3) against a real Postgres: one appeal per decision, only within
 * 180 days, only by the person the decision was about, reviewed by a
 * different admin (the decider only when no other admin exists, never for
 * child safety), reversal restores content or lifts the suspension, and a
 * suspended person appeals through an emailed code and an appeal-only token.
 */
const crypto = require('crypto');
const request = require('supertest');
const express = require('express');

const mailer = { sent: [] };
jest.mock('../../utils/mailer', () => ({
  sendCustomEmail: jest.fn(async (to, subject, html) => { mailer.sent.push({ to, subject, html }); }),
  sendOtpEmail: jest.fn(async () => undefined),
  sendPasswordResetEmail: jest.fn(async () => undefined),
  sendOrderConfirmation: jest.fn(async () => undefined),
}));

const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const migrate97 = require('../../db/migrate97');
const migrate101 = require('../../db/migrate101');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/appeals', require('../../routes/appeals'));
  app.use('/api/moderation', require('../../routes/moderation'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const bearer = (token) => ({ Authorization: `Bearer ${token}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
const hash = (code) => crypto.createHash('sha256').update(code + (process.env.OTP_SALT ?? '')).digest('hex');

let app; let admin; let admin2; let author; let stranger; let banned;
const users = [];

async function newUser() { const u = await createUser(); users.push(u); return u; }
async function removedPost(owner, by) {
  const post = await one(
    `INSERT INTO posts (author_id, content, removed_at, removed_by, removal_reason) VALUES ($1, 'appeal test post', NOW(), $2, 'spam') RETURNING id`,
    [owner.id, by.id],
  );
  return post.id;
}
async function decision({ targetType, targetId, action, by, daysAgo = 1, reportId = null }) {
  const row = await one(
    `INSERT INTO moderation_decisions (report_id, target_type, target_id, action, reason, decided_by, decided_at)
     VALUES ($1, $2, $3, $4, 'Breaks the rules', $5, NOW() - make_interval(days => $6)) RETURNING id`,
    [reportId, targetType, targetId, action, by.id, daysAgo],
  );
  return row.id;
}
const appeal = (who, decisionId, statement = 'This was a misunderstanding, please look again.') =>
  request(app).post('/api/appeals').set(who).send({ decision_id: decisionId, statement });
const decide = (who, appealId, outcome, note = 'Reviewed again') =>
  request(app).post(`/api/appeals/${appealId}/decide`).set(auth(who)).send({ outcome, note });

beforeAll(async () => {
  await migrate97(pool);
  await migrate101(pool);
  app = buildApp();
  admin = await newUser();
  admin2 = await newUser();
  author = await newUser();
  stranger = await newUser();
  banned = await newUser();
  await pool.query("UPDATE users SET role = 'admin' WHERE id = ANY($1::uuid[])", [[admin.id, admin2.id]]);
});
afterAll(async () => {
  const ids = users.map((u) => u.id);
  await pool.query('DELETE FROM moderation_decisions WHERE decided_by = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM reports WHERE reporter_id = ANY($1::uuid[])', [ids]);
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [ids]);
  await pool.query("DELETE FROM auth_security_state WHERE key LIKE 'appeal_code_%'");
  for (const id of ids) await deleteUser(id);
});
beforeEach(() => { mailer.sent.length = 0; });

describe('migrate101', () => {
  it('is idempotent and allows one appeal per decision', async () => {
    await migrate101(pool);
    const decisionId = await decision({ targetType: 'user', targetId: stranger.id, action: 'warn', by: admin });
    await pool.query(`INSERT INTO appeals (decision_id, appellant_user_id, statement) VALUES ($1, $2, 'first appeal text')`, [decisionId, stranger.id]);
    await expect(pool.query(
      `INSERT INTO appeals (decision_id, appellant_user_id, statement) VALUES ($1, $2, 'second appeal text')`, [decisionId, stranger.id],
    )).rejects.toThrow(/appeals_one_per_decision/);
  });
});

describe('signed-in appeal', () => {
  let postId; let decisionId;
  beforeAll(async () => {
    postId = await removedPost(author, admin);
    decisionId = await decision({ targetType: 'post', targetId: postId, action: 'remove_content', by: admin });
  });

  it('lists the decision for its owner only', async () => {
    const mine = await request(app).get('/api/appeals/mine').set(auth(author));
    expect(mine.status).toBe(200);
    const row = mine.body.decisions.find((d) => d.id === decisionId);
    expect(row).toMatchObject({ action: 'remove_content', can_appeal: true, appeal: null, target_preview: 'appeal test post' });
    const other = await request(app).get('/api/appeals/mine').set(auth(stranger));
    expect(other.body.decisions.find((d) => d.id === decisionId)).toBeUndefined();
  });

  it('refuses someone else and a too-short statement', async () => {
    expect((await appeal(auth(stranger), decisionId)).status).toBe(404);
    expect((await appeal(auth(author), decisionId, 'short')).status).toBe(422);
  });

  it('accepts one appeal per decision and marks the decision pending', async () => {
    const first = await appeal(auth(author), decisionId);
    expect(first.status).toBe(201);
    expect(first.body.appeal.status).toBe('pending');
    expect((await appeal(auth(author), decisionId)).status).toBe(409);
    expect((await one('SELECT appeal_pending FROM moderation_decisions WHERE id = $1', [decisionId])).appeal_pending).toBe(true);
    const note = await one("SELECT * FROM notifications WHERE user_id = $1 AND title = 'We received your appeal'", [author.id]);
    expect(note.link).toBe('/account/standing');
    expect((await one("SELECT count(*)::int AS n FROM audit_logs WHERE action = 'appeal.submit' AND entity_id = $1", [first.body.appeal.id])).n).toBe(1);
  });

  it('closes the window after 180 days', async () => {
    const old = await decision({ targetType: 'post', targetId: await removedPost(author, admin), action: 'remove_content', by: admin, daysAgo: 181 });
    const res = await appeal(auth(author), old);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('APPEAL_WINDOW_CLOSED');
    const recent = await decision({ targetType: 'post', targetId: await removedPost(author, admin), action: 'remove_content', by: admin, daysAgo: 179 });
    expect((await appeal(auth(author), recent)).status).toBe(201);
  });

  it('does not take appeals against a dismissal', async () => {
    const dismissed = await decision({ targetType: 'user', targetId: author.id, action: 'dismiss', by: admin });
    expect((await appeal(auth(author), dismissed)).body.code).toBe('NOT_APPEALABLE');
  });

  it('is reviewed by a different admin; reversal restores the post and closes the decision', async () => {
    const { id: appealId } = await one('SELECT id FROM appeals WHERE decision_id = $1', [decisionId]);
    const queue = await request(app).get('/api/appeals/queue').set(auth(admin));
    expect(queue.status).toBe(200);
    expect(queue.body.find((a) => a.id === appealId)).toMatchObject({ can_review: false, would_be_same_reviewer: true });
    const blocked = await decide(admin, appealId, 'reversed');
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('DIFFERENT_ADMIN_REQUIRED');
    expect((await request(app).post(`/api/appeals/${appealId}/decide`).set(auth(admin2)).send({ outcome: 'reversed' })).body.code).toBe('NOTE_REQUIRED');

    const res = await decide(admin2, appealId, 'reversed', 'Not spam after all');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ restored: true, same_reviewer: false });
    expect((await one('SELECT removed_at FROM posts WHERE id = $1', [postId])).removed_at).toBeNull();
    const d = await one('SELECT appeal_pending, appeal_closed_at, purge_after FROM moderation_decisions WHERE id = $1', [decisionId]);
    expect(d.appeal_pending).toBe(false);
    expect(d.appeal_closed_at).not.toBeNull();
    expect(d.purge_after).toBeNull();
    expect(await one("SELECT * FROM notifications WHERE user_id = $1 AND title = 'Your appeal was successful'", [author.id])).toBeDefined();
    const log = await one("SELECT * FROM audit_logs WHERE action = 'appeal.reversed' AND entity_id = $1", [appealId]);
    expect(log.actor_id).toBe(admin2.id);
    expect((await decide(admin2, appealId, 'upheld')).status).toBe(409);
  });

  it('upheld keeps the content and sets the purge date to at least the 180-day mark', async () => {
    const warnId = await decision({ targetType: 'user', targetId: author.id, action: 'warn', by: admin, daysAgo: 10 });
    const { body } = await appeal(auth(author), warnId);
    const res = await decide(admin2, body.appeal.id, 'upheld', 'The warning stands');
    expect(res.status).toBe(200);
    const d = await one(`SELECT purge_after >= decided_at + INTERVAL '180 days' AS ok FROM moderation_decisions WHERE id = $1`, [warnId]);
    expect(d.ok).toBe(true);
  });
});

describe('only one admin, and child safety', () => {
  it('lets the decider review when no other admin exists, and records it', async () => {
    const others = await pool.query(
      "SELECT id FROM users WHERE role = 'admin' AND NOT is_banned AND deleted_at IS NULL AND NOT is_demo AND id <> ALL($1::uuid[])", [[admin.id, admin2.id]],
    );
    expect(others.rows).toHaveLength(0); // precondition: the test database has no other admins
    await pool.query("UPDATE users SET role = 'user' WHERE id = $1", [admin2.id]);
    try {
      const decisionId = await decision({ targetType: 'user', targetId: stranger.id, action: 'warn', by: admin, daysAgo: 2 });
      const { body } = await appeal(auth(stranger), decisionId);
      const res = await decide(admin, body.appeal.id, 'upheld', 'Only admin reviewed it');
      expect(res.status).toBe(200);
      expect(res.body.same_reviewer).toBe(true);
      const log = await one("SELECT metadata FROM audit_logs WHERE action = 'appeal.upheld' AND entity_id = $1", [body.appeal.id]);
      expect(log.metadata.same_reviewer).toBe(true);

      // A child-safety decision is never reviewed by the person who made it.
      const report = await one(
        "INSERT INTO reports (reporter_id, target_id, target_type, reason, status) VALUES ($1, $2, 'user', 'child_safety', 'resolved') RETURNING id",
        [admin.id, stranger.id],
      );
      const csId = await decision({ targetType: 'user', targetId: stranger.id, action: 'warn', by: admin, reportId: report.id });
      const cs = await appeal(auth(stranger), csId);
      const blocked = await decide(admin, cs.body.appeal.id, 'reversed');
      expect(blocked.status).toBe(403);
    } finally {
      await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin2.id]);
    }
  });
});

describe('suspended account: emailed code and appeal-only token', () => {
  let decisionId;
  beforeAll(async () => {
    await pool.query("UPDATE users SET is_banned = TRUE, ban_reason = 'Scam', banned_at = NOW() WHERE id = $1", [banned.id]);
    decisionId = await decision({ targetType: 'user', targetId: banned.id, action: 'ban', by: admin });
    // In the real flow actOnReport records the decision as the ban's source; a reversal lifts only that ban (migrate140).
    await pool.query('UPDATE users SET ban_decision_id = $2 WHERE id = $1', [banned.id, decisionId]);
  });

  it('cannot use the signed-in route while suspended', async () => {
    const res = await request(app).get('/api/appeals/mine').set(auth(banned));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_SUSPENDED');
  });

  it('answers the same for any address and emails a code only to an account with decisions', async () => {
    const known = await request(app).post('/api/appeals/start').send({ email: banned.email.toUpperCase() });
    const unknown = await request(app).post('/api/appeals/start').send({ email: 'nobody-appeals@example.test' });
    const noDecisions = await request(app).post('/api/appeals/start').send({ email: admin2.email });
    expect(known.status).toBe(200);
    expect(known.body).toEqual(unknown.body);
    expect(known.body).toEqual(noDecisions.body);
    await new Promise((r) => setImmediate(r));
    expect(mailer.sent.map((m) => m.to)).toEqual([banned.email]);
    expect((await one('SELECT code_hash FROM appeal_codes WHERE user_id = $1', [banned.id])).code_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('exchanges the right code once for a token that only the appeal routes accept', async () => {
    await pool.query("UPDATE appeal_codes SET code_hash = $2, expires_at = NOW() + INTERVAL '10 minutes', attempts = 0 WHERE user_id = $1", [banned.id, hash('482913')]);
    expect((await request(app).post('/api/appeals/verify').send({ email: banned.email, code: '000000' })).status).toBe(401);
    const ok = await request(app).post('/api/appeals/verify').send({ email: banned.email, code: '482913' });
    expect(ok.status).toBe(200);
    expect((await request(app).post('/api/appeals/verify').send({ email: banned.email, code: '482913' })).status).toBe(401);
    const token = ok.body.appeal_token;

    // Not a session: other APIs refuse it.
    expect((await request(app).post('/api/moderation/report').set(bearer(token)).send({ target_id: decisionId, target_type: 'user', reason: 'spam' })).status).toBe(401);

    const mine = await request(app).get('/api/appeals/mine').set(bearer(token));
    expect(mine.status).toBe(200);
    expect(mine.body.decisions.map((d) => d.id)).toContain(decisionId);
    const filed = await appeal(bearer(token), decisionId, 'I did not scam anyone, here is what happened.');
    expect(filed.status).toBe(201);
    await new Promise((r) => setImmediate(r));
    expect(mailer.sent.some((m) => m.to === banned.email && m.subject === 'We received your appeal')).toBe(true);
  });

  it('a wrong code five times cancels it', async () => {
    await pool.query(
      `INSERT INTO appeal_codes (user_id, code_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '10 minutes')
       ON CONFLICT (user_id) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, attempts = 0`,
      [banned.id, hash('111222')],
    );
    for (let i = 0; i < 5; i += 1) await request(app).post('/api/appeals/verify').send({ email: banned.email, code: '999999' });
    expect(await one('SELECT * FROM appeal_codes WHERE user_id = $1', [banned.id])).toBeUndefined();
    await pool.query('DELETE FROM auth_security_state WHERE key = $1', [`appeal_code_failures:${banned.email}`]);
  });

  it('reversal lifts the suspension and emails the outcome', async () => {
    const { id: appealId } = await one('SELECT id FROM appeals WHERE decision_id = $1', [decisionId]);
    const res = await decide(admin2, appealId, 'reversed', 'Evidence shows no scam');
    expect(res.status).toBe(200);
    expect(res.body.ban_lifted).toBe(true);
    const user = await one('SELECT is_banned, ban_reason FROM users WHERE id = $1', [banned.id]);
    expect(user).toEqual({ is_banned: false, ban_reason: null });
    await new Promise((r) => setImmediate(r));
    expect(mailer.sent.some((m) => m.to === banned.email && m.subject === 'Your appeal was successful')).toBe(true);
    expect((await request(app).get('/api/appeals/mine').set(auth(banned))).status).toBe(200);
  });
});
