'use strict';

/**
 * Identity-document retention (audit NB-472; DECISIONS 2026-12-18, owner:
 * "Fix and use 30 days") against a real Postgres and the local private store:
 *
 *  - reviewed images go 30 days after approval or rejection, the row stays
 *    with documents_deleted_at, and an evidence hold on the user keeps them;
 *  - pending and recently reviewed images stay;
 *  - uploads never submitted go after 24 hours, recent ones stay;
 *  - account deletion empties the whole verification/<user>/ folder;
 *  - approve, reject, the admin badge grant and admin document views are
 *    recorded (reviewed_by, audit rows), and a new request resets the record;
 *  - withdrawing deletes the images at once (after an evidence hold ends).
 */
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const express = require('express');

const PRIVATE_DIR = `.test-private-verification-${process.pid}`;
process.env.PRIVATE_UPLOAD_DIR = PRIVATE_DIR;
delete process.env.PRIVATE_SUPABASE_BUCKET;
delete process.env.RECEIPTS_SUPABASE_BUCKET;

jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../utils/mailer', () => ({
  sendCustomEmail: jest.fn(async () => undefined),
  sendOrderConfirmation: jest.fn(async () => undefined),
}));

const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const migrate117 = require('../../db/migrate117');
const migrate118 = require('../../db/migrate118');
const { runVerificationCleanup, deleteVerificationFolder } = require('../../lib/verificationRetention');
const { listPrivateFiles } = require('../../lib/privateFiles');

const root = path.join(process.cwd(), PRIVATE_DIR);
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
const users = [];
async function newUser() { const u = await createUser(); users.push(u); return u; }

let seq = 0;
/** Writes a file into verification/<userId>/ and returns its ref; `ageHours` back-dates it. */
function storeFile(userId, ageHours = 0) {
  seq += 1;
  const name = `${String(seq).padStart(8, '0')}-0000-4000-8000-000000000000.jpg`;
  const dir = path.join(root, 'verification', userId);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  fs.writeFileSync(file, 'x');
  const t = new Date(Date.now() - ageHours * 3600_000);
  fs.utimesSync(file, t, t);
  return `private:verification/${userId}/${name}`;
}
const exists = (ref) => fs.existsSync(path.join(root, ...ref.slice('private:'.length).split('/')));

/** A request row with two stored images, resolved `daysAgo` days ago (null = pending). */
async function requestRow(user, { status = 'approved', daysAgo = 31 } = {}) {
  const selfie = storeFile(user.id, 24 * (daysAgo ?? 0) + 1);
  const id = storeFile(user.id, 24 * (daysAgo ?? 0) + 1);
  const row = await one(
    `INSERT INTO verification_requests (user_id, selfie_url, id_document_url, status, resolved_at)
     VALUES ($1, $2, $3, $4, CASE WHEN $5::int IS NULL THEN NULL ELSE NOW() - make_interval(days => $5::int) END)
     RETURNING id`,
    [user.id, selfie, id, status, daysAgo],
  );
  return { rowId: row.id, selfie, id };
}

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/verification', require('../../routes/verification'));
  app.use('/api/admin', require('../../routes/admin'));
  app.use('/api/auth', require('../../routes/auth'));
  return app;
}

let app;
beforeAll(async () => {
  await migrate117(pool);
  await migrate118(pool);
  app = buildApp();
});
afterAll(async () => {
  const ids = users.map((u) => u.id);
  await pool.query("DELETE FROM evidence_holds WHERE target_type = 'user' AND target_id = ANY($1::uuid[])", [ids]);
  await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::text[])', [ids]);
  await pool.query("DELETE FROM audit_logs WHERE action = 'verification.documents_purge' AND created_at > NOW() - interval '1 hour'");
  for (const id of ids) await deleteUser(id);
  fs.rmSync(root, { recursive: true, force: true });
});

describe('migrate117', () => {
  test('is idempotent and lets reviewed rows hold no images', async () => {
    await migrate117(pool);
    const cols = await pool.query(
      `SELECT column_name, is_nullable FROM information_schema.columns
        WHERE table_name = 'verification_requests' AND column_name IN ('selfie_url','id_document_url','documents_deleted_at')`,
    );
    expect(cols.rows).toHaveLength(3);
    expect(cols.rows.every((c) => c.is_nullable === 'YES')).toBe(true);
  });
});

describe('runVerificationCleanup', () => {
  test('deletes images 30 days after the decision and keeps the text record', async () => {
    const approved = await newUser();
    const rejected = await newUser();
    const a = await requestRow(approved, { status: 'approved', daysAgo: 31 });
    const r = await requestRow(rejected, { status: 'rejected', daysAgo: 30 });
    const result = await runVerificationCleanup(pool);
    expect(result.retention_days).toBe(30);
    expect(result.reviewed_requests).toBeGreaterThanOrEqual(2);
    for (const ref of [a.selfie, a.id, r.selfie, r.id]) expect(exists(ref)).toBe(false);
    const row = await one('SELECT status, selfie_url, id_document_url, documents_deleted_at FROM verification_requests WHERE id = $1', [a.rowId]);
    expect(row).toMatchObject({ status: 'approved', selfie_url: null, id_document_url: null });
    expect(row.documents_deleted_at).not.toBeNull();
    const audit = await one(
      "SELECT metadata FROM audit_logs WHERE action = 'verification.documents_purge' ORDER BY created_at DESC LIMIT 1",
    );
    expect(audit.metadata.reviewed_requests).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(audit.metadata)).not.toMatch(/private:/);
  });

  test('keeps pending, recently reviewed and held images', async () => {
    const pending = await newUser();
    const recent = await newUser();
    const held = await newUser();
    const p = await requestRow(pending, { status: 'pending', daysAgo: null });
    const rc = await requestRow(recent, { status: 'approved', daysAgo: 29 });
    const h = await requestRow(held, { status: 'rejected', daysAgo: 90 });
    await pool.query(
      `INSERT INTO evidence_holds (target_type, target_id, reason, hold_until) VALUES ('user', $1, 'test hold', NOW() + interval '1 year')`,
      [held.id],
    );
    // Old pending files also look old on disk; they are referenced, so they stay.
    await runVerificationCleanup(pool);
    for (const ref of [p.selfie, p.id, rc.selfie, rc.id, h.selfie, h.id]) expect(exists(ref)).toBe(true);
    const heldRow = await one('SELECT selfie_url, documents_deleted_at FROM verification_requests WHERE id = $1', [h.rowId]);
    expect(heldRow.selfie_url).toBe(h.selfie);
    expect(heldRow.documents_deleted_at).toBeNull();

    // Once the hold is released, the next run deletes them.
    await pool.query("UPDATE evidence_holds SET released_at = NOW() WHERE target_type = 'user' AND target_id = $1", [held.id]);
    await runVerificationCleanup(pool);
    expect(exists(h.selfie)).toBe(false);
  });

  test('deletes uploads never submitted after 24 hours and keeps newer ones', async () => {
    const user = await newUser();
    const stale = storeFile(user.id, 25);
    const fresh = storeFile(user.id, 1);
    const result = await runVerificationCleanup(pool);
    expect(result.orphans_found).toBeGreaterThanOrEqual(1);
    expect(exists(stale)).toBe(false);
    expect(exists(fresh)).toBe(true);
  });

  test('a VERIFICATION_DOC_RETENTION_DAYS setting changes the period', async () => {
    const user = await newUser();
    const r = await requestRow(user, { status: 'approved', daysAgo: 8 });
    process.env.VERIFICATION_DOC_RETENTION_DAYS = '7';
    try { await runVerificationCleanup(pool); } finally { delete process.env.VERIFICATION_DOC_RETENTION_DAYS; }
    expect(exists(r.selfie)).toBe(false);
  });
});

describe('account deletion', () => {
  test('deleteVerificationFolder empties the folder, submitted or not', async () => {
    const user = await newUser();
    const refs = [storeFile(user.id), storeFile(user.id, 2)];
    const report = await deleteVerificationFolder(user.id);
    expect(report).toMatchObject({ deleted: 2, failed: 0 });
    for (const ref of refs) expect(exists(ref)).toBe(false);
    expect(await listPrivateFiles(`verification/${user.id}`)).toEqual([]);
  });

  test('an admin deleting the account also deletes uploads never submitted', async () => {
    const admin = await newUser();
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
    const user = await newUser();
    const r = await requestRow(user, { status: 'pending', daysAgo: null });
    const unsubmitted = storeFile(user.id);
    const res = await request(app).delete(`/api/admin/users/${user.id}`).set(auth(admin)).send({ reason: 'NB-472 test' });
    expect(res.status).toBe(200);
    for (const ref of [r.selfie, r.id, unsubmitted]) expect(exists(ref)).toBe(false);
  });
});

describe('review record and audit trail', () => {
  let admin;
  beforeAll(async () => {
    admin = await newUser();
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
  });

  test('approve and reject record the reviewer and write audit rows', async () => {
    const u1 = await newUser();
    const u2 = await newUser();
    const a = await requestRow(u1, { status: 'pending', daysAgo: null });
    const r = await requestRow(u2, { status: 'pending', daysAgo: null });
    expect((await request(app).put(`/api/verification/${a.rowId}/approve`).set(auth(admin)).send({})).status).toBe(200);
    expect((await request(app).put(`/api/verification/${r.rowId}/reject`).set(auth(admin)).send({ note: 'blurry' })).status).toBe(200);
    const rows = await pool.query('SELECT id, status, reviewed_by, resolved_at FROM verification_requests WHERE id = ANY($1::uuid[])', [[a.rowId, r.rowId]]);
    for (const row of rows.rows) {
      expect(row.reviewed_by).toBe(admin.id);
      expect(row.resolved_at).not.toBeNull();
    }
    const actions = (await pool.query(
      "SELECT action, entity_id FROM audit_logs WHERE actor_id = $1 AND action IN ('verification.approve','verification.reject')",
      [admin.id],
    )).rows;
    expect(actions).toEqual(expect.arrayContaining([
      { action: 'verification.approve', entity_id: a.rowId },
      { action: 'verification.reject', entity_id: r.rowId },
    ]));
  });

  test('granting the badge from the admin screen closes the pending request', async () => {
    const user = await newUser();
    const r = await requestRow(user, { status: 'pending', daysAgo: null });
    const res = await request(app).post(`/api/admin/verifications/${user.id}`).set(auth(admin)).send({ verification_type: 'personal' });
    expect(res.status).toBe(200);
    const row = await one('SELECT status, reviewed_by, resolved_at FROM verification_requests WHERE id = $1', [r.rowId]);
    expect(row).toMatchObject({ status: 'approved', reviewed_by: admin.id });
    expect(row.resolved_at).not.toBeNull();
  });

  test('an admin viewing documents is audit-logged; the owner viewing them is not', async () => {
    const user = await newUser();
    const r = await requestRow(user, { status: 'pending', daysAgo: null });
    expect((await request(app).get(`/api/verification/${r.rowId}/documents`).set(auth(user))).status).toBe(200);
    expect((await request(app).get(`/api/verification/${r.rowId}/documents`).set(auth(admin))).status).toBe(200);
    const views = (await pool.query(
      "SELECT actor_id, metadata FROM audit_logs WHERE action = 'verification.documents_view' AND entity_id = $1",
      [r.rowId],
    )).rows;
    expect(views).toHaveLength(1);
    expect(views[0].actor_id).toBe(admin.id);
    expect(views[0].metadata).toMatchObject({ user_id: user.id, selfie: true, id_document: true });
    expect(JSON.stringify(views[0].metadata)).not.toMatch(/private:/);
  });

  test('a new request after deletion starts a fresh record', async () => {
    const user = await newUser();
    const old = await requestRow(user, { status: 'rejected', daysAgo: 40 });
    await runVerificationCleanup(pool);
    expect((await one('SELECT documents_deleted_at FROM verification_requests WHERE id = $1', [old.rowId])).documents_deleted_at).not.toBeNull();
    const selfie = storeFile(user.id);
    const id = storeFile(user.id);
    const res = await request(app).post('/api/verification/request').set(auth(user)).send({ selfie_ref: selfie, id_document_ref: id });
    expect(res.status).toBe(201);
    const row = await one('SELECT status, documents_deleted_at, reviewed_by FROM verification_requests WHERE id = $1', [old.rowId]);
    expect(row).toMatchObject({ status: 'pending', documents_deleted_at: null, reviewed_by: null });
  });
});

describe('withdraw verification (POST /api/verification/withdraw)', () => {
  test('migrate118 is idempotent and allows the withdrawn status', async () => {
    await migrate118(pool);
    const def = await one(
      "SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = 'verification_requests_status_check'",
    );
    expect(def.def).toMatch(/withdrawn/);
  });

  test('a pending request is withdrawn and every upload deleted at once', async () => {
    const user = await newUser();
    const r = await requestRow(user, { status: 'pending', daysAgo: null });
    const unsubmitted = storeFile(user.id);
    const res = await request(app).post('/api/verification/withdraw').set(auth(user));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ outcome: 'withdrawn', documents_deleted: true });
    for (const ref of [r.selfie, r.id, unsubmitted]) expect(exists(ref)).toBe(false);
    const row = await one('SELECT status, selfie_url, consent_withdrawn_at, documents_deleted_at FROM verification_requests WHERE id = $1', [r.rowId]);
    expect(row).toMatchObject({ status: 'withdrawn', selfie_url: null });
    expect(row.consent_withdrawn_at).not.toBeNull();
    expect(row.documents_deleted_at).not.toBeNull();
    const audit = await one("SELECT metadata FROM audit_logs WHERE action = 'verification.withdraw' AND entity_id = $1", [r.rowId]);
    expect(audit.metadata).toMatchObject({ previous_status: 'pending', documents_deleted: true });

    const status = await request(app).get('/api/verification/status').set(auth(user));
    expect(status.body.request).toMatchObject({ status: 'withdrawn', has_documents: false });
    // Nothing left to withdraw.
    expect((await request(app).post('/api/verification/withdraw').set(auth(user))).status).toBe(409);
  });

  test('an admin cannot approve or reject a withdrawn request', async () => {
    const admin = await newUser();
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
    const user = await newUser();
    const r = await requestRow(user, { status: 'pending', daysAgo: null });
    await request(app).post('/api/verification/withdraw').set(auth(user));
    expect((await request(app).put(`/api/verification/${r.rowId}/approve`).set(auth(admin)).send({})).status).toBe(409);
    expect((await request(app).put(`/api/verification/${r.rowId}/reject`).set(auth(admin)).send({})).status).toBe(409);
    expect((await one('SELECT status FROM verification_requests WHERE id = $1', [r.rowId])).status).toBe('withdrawn');
  });

  test('an approved person deletes the images now and keeps the result', async () => {
    const user = await newUser();
    const r = await requestRow(user, { status: 'approved', daysAgo: 2 });
    const res = await request(app).post('/api/verification/withdraw').set(auth(user));
    expect(res.body).toMatchObject({ outcome: 'documents_deleted', documents_deleted: true });
    expect(exists(r.selfie)).toBe(false);
    expect((await one('SELECT status FROM verification_requests WHERE id = $1', [r.rowId])).status).toBe('approved');
  });

  test('under an evidence hold the images stay until the hold ends, then go at once', async () => {
    const user = await newUser();
    const r = await requestRow(user, { status: 'rejected', daysAgo: 1 });
    await pool.query(
      `INSERT INTO evidence_holds (target_type, target_id, reason, hold_until) VALUES ('user', $1, 'test hold', NOW() + interval '1 year')`,
      [user.id],
    );
    const res = await request(app).post('/api/verification/withdraw').set(auth(user));
    expect(res.body).toMatchObject({ documents_deleted: false });
    expect(exists(r.selfie)).toBe(true);
    await runVerificationCleanup(pool);
    expect(exists(r.selfie)).toBe(true);
    await pool.query("UPDATE evidence_holds SET released_at = NOW() WHERE target_type = 'user' AND target_id = $1", [user.id]);
    // Withdrawn consent: no 30-day wait once the hold is released.
    await runVerificationCleanup(pool);
    expect(exists(r.selfie)).toBe(false);
    expect(exists(r.id)).toBe(false);
  });

  test('a new request after withdrawal clears the withdrawal', async () => {
    const user = await newUser();
    const r = await requestRow(user, { status: 'pending', daysAgo: null });
    await request(app).post('/api/verification/withdraw').set(auth(user));
    const res = await request(app).post('/api/verification/request').set(auth(user))
      .send({ selfie_ref: storeFile(user.id), id_document_ref: storeFile(user.id) });
    expect(res.status).toBe(201);
    const row = await one('SELECT status, consent_withdrawn_at, documents_deleted_at FROM verification_requests WHERE id = $1', [r.rowId]);
    expect(row).toMatchObject({ status: 'pending', consent_withdrawn_at: null, documents_deleted_at: null });
  });
});
