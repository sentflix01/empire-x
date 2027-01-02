'use strict';

/**
 * Certificates and awards, and the readiness facts of My business, against real
 * Postgres (DECISIONS 2027-01-01): who may see, add, change and remove them,
 * what is refused, and that the data download and account deletion include them.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { anonymizeAccount, exportAccountData } = require('../../lib/accountData');

let app; let owner; let other; let admin; let demo;
const as = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const list = (who, of = owner) => request(app).get('/api/credentials').query({ user_id: of.id }).set(as(who));
const add = (body, who = owner) => request(app).post('/api/credentials').set(as(who)).send(body);
const HAIR = { kind: 'certificate', name: 'Hairdressing Level 2', issuer: 'Addis TVET College', issued_year: 2021, valid_until: '2020-01-01', credential_number: 'C-12', link: 'example.com/check' };

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.realOnly = true; next(); });
  app.use('/api/credentials', require('../../routes/credentials'));
  app.use('/api/businesses', require('../../routes/businesses'));
  [owner, other, admin, demo] = [await createUser(), await createUser(), await createUser(), await createUser({ demo: true })];
  await pool.query("UPDATE users SET role='admin' WHERE id=$1", [admin.id]);
  await pool.query("INSERT INTO user_mfa (user_id, totp_secret_enc, enabled_at) VALUES ($1, 'x', NOW())", [admin.id]);
});
afterAll(async () => { for (const u of [owner, other, admin, demo]) await deleteUser(u.id); });
beforeEach(() => pool.query('DELETE FROM owner_credentials WHERE user_id = ANY($1::uuid[])', [[owner.id, other.id]]));

it('adds and lists for signed-in people only', async () => {
  const res = await add(HAIR);
  expect(res.status).toBe(201);
  expect(res.body).toMatchObject({ ...HAIR, link: 'https://example.com/check', expired: true });
  await add({ kind: 'award', name: 'Best salon', issuer: 'Chamber of Commerce', valid_until: '2030-01-01', credential_number: 'x' }).expect(201);
  const { body } = await list(other).expect(200);
  expect(body.map((c) => [c.kind, c.valid_until, c.credential_number, c.expired])).toEqual([['certificate', '2020-01-01', 'C-12', true], ['award', null, null, false]]);
  expect(Object.keys(body[0])).not.toContain('user_id');
  await request(app).get('/api/credentials').query({ user_id: owner.id }).expect(401);
  await request(app).get('/api/credentials').set(as(other)).expect(422);
  await list(other, demo).expect(404);
});

it('answers not found when either person blocked the other', async () => {
  await add(HAIR);
  await pool.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)', [owner.id, other.id]);
  await list(other).expect(404);
  await list(owner, other).expect(404);
  await pool.query('DELETE FROM blocks WHERE blocker_id = $1', [owner.id]);
});

it.each([
  [{ issuer: '' }, 'issuer'], [{ name: '  ' }, 'name'], [{ kind: 'degree' }, 'kind'], [{ issued_year: 2999 }, 'issued_year'],
  [{ valid_until: '2026-02-31' }, 'valid_until'], [{ link: 'javascript:alert(1)' }, 'link'], [{ name: 'x'.repeat(151) }, 'name'],
  [{ name: { a: 1 } }, 'name'], [{ checked: true }, 'checked'], [{ user_id: '00000000-0000-4000-8000-000000000000' }, 'user_id'],
])('refuses %j', async (change, field) => {
  const res = await add({ ...HAIR, ...change });
  expect(res.status).toBe(422);
  expect(res.body.fields[0].field).toBe(field);
});

it('changes and removes only the person\'s own; an admin may remove a false one and it is recorded', async () => {
  const { body: { id } } = await add(HAIR);
  const url = `/api/credentials/${id}`;
  await request(app).put(url).set(as(other)).send({ ...HAIR, name: 'Mine now' }).expect(404);
  await request(app).put(url).set(as(admin)).send({ ...HAIR, name: 'Mine now' }).expect(404);
  await request(app).delete(url).set(as(other)).expect(404);
  const changed = await request(app).put(url).set(as(owner)).send({ kind: 'certificate', name: 'Level 3', issuer: 'College' }).expect(200);
  expect(changed.body).toMatchObject({ id, name: 'Level 3', issued_year: null, link: null, expired: false });
  await request(app).delete(url).set(as(admin)).expect(422);
  await request(app).delete(url).set(as(admin)).send({ reason: 'The college has no such course' }).expect(204);
  const { rows: told } = await pool.query('SELECT body FROM notifications WHERE user_id=$1', [owner.id]);
  expect(told).toEqual([{ body: 'Nodbusiness removed "Level 3". Reason: The college has no such course' }]);
  expect((await list(owner)).body).toEqual([]);
  await new Promise((r) => { setTimeout(r, 200); });
  const { rows } = await pool.query("SELECT 1 FROM audit_logs WHERE action='admin.override' AND actor_id=$1 AND entity_id=$2", [admin.id, id]);
  expect(rows).toHaveLength(1);
  await request(app).delete('/api/credentials/not-an-id').set(as(owner)).expect(404);
});

it('stops at 30 per person', async () => {
  await pool.query("INSERT INTO owner_credentials (user_id, kind, name, issuer) SELECT $1, 'award', 'A' || n, 'B' FROM generate_series(1, 30) n", [owner.id]);
  const res = await add(HAIR);
  expect(res.status).toBe(422);
  expect(res.body.error).toMatch(/up to 30/);
});

it('tells the owner what each business still misses, never the values', async () => {
  const shop = await createPublicBusiness(owner.id);
  const readiness = async () => (await request(app).get('/api/businesses/mine/overview').set(as(owner)).expect(200)).body.businesses[0].readiness;
  expect(await readiness()).toEqual({ seller_kind: null, legal_name: false, tin: false, license: 'missing', phone: false, hours: false, return_policy: false });
  await pool.query(
    `INSERT INTO business_details (business_id, seller_kind, legal_name, tin, license_number, whatsapp, return_policy)
     VALUES ($1, 'registered', 'Test PLC', '0012345678', 'BL-1', '+251911223344', '7 days')`, [shop.businessId]);
  await pool.query("UPDATE businesses SET business_hours = '[]' WHERE id = $1", [shop.businessId]);
  expect(await readiness()).toEqual({ seller_kind: 'registered', legal_name: true, tin: true, license: 'no_date', phone: true, hours: true, return_policy: true });
  for (const [days, state] of [[-1, 'expired'], [0, 'ends_soon'], [30, 'ends_soon'], [31, 'valid']]) {
    await pool.query("UPDATE business_details SET license_valid_until = (NOW() AT TIME ZONE 'Africa/Addis_Ababa')::date + $2::int WHERE business_id = $1", [shop.businessId, days]);
    expect((await readiness()).license).toBe(state);
  }
});

it('is in the data download and gone after the account is deleted', async () => {
  const leaving = await createUser();
  await add(HAIR, leaving).expect(201);
  expect((await exportAccountData(leaving.id)).owner_credentials).toHaveLength(1);
  await anonymizeAccount(pool, leaving.id);
  const { rows } = await pool.query('SELECT 1 FROM owner_credentials WHERE user_id = $1', [leaving.id]);
  expect(rows).toHaveLength(0);
  await deleteUser(leaving.id);
});
