'use strict';

/**
 * The admin review queue for identity verification (audit NB-471):
 * GET /api/verification lists requests by status, waiting ones oldest first,
 * never with document references; decisions show who decided.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');

const users = [];
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
async function newUser() { const u = await createUser(); users.push(u); return u; }
let app; let admin; let first; let second;

async function pendingRequest(user, minutesAgo) {
  const { rows: [row] } = await pool.query(
    `INSERT INTO verification_requests (user_id, selfie_url, id_document_url, status, reason, created_at)
     VALUES ($1, $2, $3, 'pending', 'Public figure', NOW() - make_interval(mins => $4::int)) RETURNING id`,
    [user.id, `private:verification/${user.id}/s.jpg`, `private:verification/${user.id}/i.jpg`, minutesAgo],
  );
  return row.id;
}

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/verification', require('../../routes/verification'));
  admin = await newUser();
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.id]);
  // Only this test's rows: other files may leave pending requests behind.
  first = await pendingRequest(await newUser(), 600);
  second = await pendingRequest(await newUser(), 5);
});
afterAll(async () => { for (const u of users) await deleteUser(u.id); });

const mine = (rows) => rows.filter((r) => [first, second].includes(r.id));

it('lists waiting requests oldest first, without document references', async () => {
  const res = await request(app).get('/api/verification').set(auth(admin));
  expect(res.status).toBe(200);
  expect(mine(res.body).map((r) => r.id)).toEqual([first, second]);
  const row = mine(res.body)[0];
  expect(row).toMatchObject({ status: 'pending', reason: 'Public figure', has_selfie: true, has_id_document: true });
  expect(row.selfie_url).toBeUndefined();
  expect(row.id_document_url).toBeUndefined();
  expect(row.pending_total).toBeGreaterThanOrEqual(2);
});

it('refuses an unknown status and anyone who is not an admin', async () => {
  const bad = await request(app).get('/api/verification?status=all').set(auth(admin));
  expect(bad.status).toBe(422);
  expect(bad.body.code).toBe('VALIDATION_ERROR');
  const someone = await newUser();
  expect((await request(app).get('/api/verification').set(auth(someone))).status).toBe(403);
});

it('caps the page size', async () => {
  const res = await request(app).get('/api/verification?limit=1').set(auth(admin));
  expect(res.body).toHaveLength(1);
  const huge = await request(app).get('/api/verification?limit=100000&offset=-5').set(auth(admin));
  expect(huge.status).toBe(200);
  expect(huge.body.length).toBeLessThanOrEqual(100);
});

it('a decided request moves to its list with the reviewer and note', async () => {
  expect((await request(app).put(`/api/verification/${first}/reject`).set(auth(admin)).send({ note: 'The ID photo is blurry.' })).status).toBe(200);
  const waiting = await request(app).get('/api/verification').set(auth(admin));
  expect(mine(waiting.body).map((r) => r.id)).toEqual([second]);
  const rejected = await request(app).get('/api/verification?status=rejected').set(auth(admin));
  const row = mine(rejected.body)[0];
  expect(row).toMatchObject({ id: first, status: 'rejected', admin_note: 'The ID photo is blurry.', reviewed_by_email: admin.email });
});
