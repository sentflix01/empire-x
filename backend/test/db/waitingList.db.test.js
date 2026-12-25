'use strict';

/** Waiting list section (DECISIONS 2026-12-24): who can join, who can see, and one message each. */
jest.mock('../../lib/queue', () => ({ queueNotification: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../utils/mailer', () => ({ sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { queueNotification } = require('../../lib/queue');
const { sendCustomEmail } = require('../../utils/mailer');
const { purgeWaitingList, EMAILS_PER_DAY, SITE_EMAILS_PER_DAY, SITE_JOINS_PER_DAY } = require('../../lib/waitingList');

const app = express();
app.use(express.json());
app.use('/api/showrooms', require('../../routes/showrooms'));
app.use('/api/showrooms', require('../../routes/waitingList'));

let owner; let visitor; let other; let site; let url;
const as = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
const joinAs = (body, u) => { const r = request(app).post(url); return (u ? r.set(as(u)) : r).send({ choice: 'Bag', name: 'Abel', ...body }); };
const rows = async () => (await pool.query('SELECT * FROM waiting_list_entries WHERE showroom_id=$1 ORDER BY created_at', [site.siteId])).rows;
const tier = (t) => pool.query(`UPDATE business_subscriptions SET tier=$2 WHERE business_id=(SELECT business_id FROM showrooms WHERE id=$1)`, [site.siteId, t]);

beforeAll(async () => {
  [owner, visitor, other] = [await createUser(), await createUser(), await createUser()];
  site = await createPublicBusiness(owner.id);
  url = `/api/showrooms/${site.siteId}/waiting-list`;
  await pool.query(`UPDATE showrooms SET sections=$2 WHERE id=$1`, [site.siteId, JSON.stringify([{ type: 'hero' }, { type: 'waiting_list', waitItems: [{ name: 'Bag' }, { name: 'Shoes <b>' }] }])]);
  await tier('pro');
});
beforeEach(async () => { jest.clearAllMocks(); await pool.query('DELETE FROM waiting_list_entries'); });
afterAll(async () => { for (const u of [owner, visitor, other]) await deleteUser(u.id); });

describe('joining', () => {
  it('checks what is written', async () => {
    expect((await joinAs({ choice: 'Car', phone: '0911223344' })).body.error).toBe('invalid_choice');
    expect((await joinAs({ name: ' ', phone: '0911223344' })).body.error).toBe('name_required');
    expect((await joinAs({})).body.error).toBe('contact_required');
    expect((await joinAs({ email: 'no' })).body.error).toBe('invalid_email');
    expect((await joinAs({ phone: 'call me' })).body.error).toBe('invalid_phone');
    // 21 characters fit the pattern but not the column: a clear answer, not a server error (QA 24 Dec 2026).
    expect((await joinAs({ phone: '+12345678901234567890' })).body.error).toBe('invalid_phone');
    expect(await rows()).toHaveLength(0);
  });

  it('adds a person once, however they write the number, and gives no key for someone else’s entry', async () => {
    const first = await joinAs({ phone: '0911 22 33 44' });
    expect(first.status).toBe(201);
    expect(first.body.entry_id).toMatch(/^[0-9a-f-]{36}$/);
    // Someone already waiting gets an id too, so a join does not tell who is listed; it removes nothing.
    const again = await joinAs({ phone: '+251911223344' });
    expect(again.status).toBe(201);
    expect(again.body.entry_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(again.body.entry_id).not.toBe(first.body.entry_id);
    expect((await request(app).delete(`${url}/${again.body.entry_id}`)).status).toBe(204);
    expect(await rows()).toHaveLength(1);
    expect(queueNotification).toHaveBeenCalledTimes(1); // the owner, for the first person only
    expect((await request(app).delete(`${url}/${first.body.entry_id}`)).status).toBe(204);
    expect(await rows()).toHaveLength(0);
  });

  it('says which kept entries still wait', async () => {
    const check = (ids) => request(app).post(`${url}/check`).send({ entry_ids: ids });
    const a = (await joinAs({ phone: '0911223344' })).body.entry_id;
    const b = (await joinAs({ phone: '0911223345' })).body.entry_id;
    await request(app).post(`${url}/${a}/told`).set(as(owner));
    expect((await check([a, b])).body).toEqual({ waiting: [b] });
    for (const bad of [undefined, 'x', ['x'], Array(51).fill(b)]) expect((await check(bad)).status).toBe(422);
  });

  it('is closed on a draft, without the section and below Pro', async () => {
    await pool.query(`UPDATE showrooms SET status='draft' WHERE id=$1`, [site.siteId]);
    expect((await joinAs({ phone: '0911223344' })).status).toBe(404);
    await pool.query(`UPDATE showrooms SET status='published' WHERE id=$1`, [site.siteId]);
    await tier('premium');
    expect((await joinAs({ phone: '0911223344' })).status).toBe(404);
    expect((await request(app).post(`${url}/tell`).set(as(owner)).send({ choice: 'Bag' })).status).toBe(403);
    expect((await request(app).get(url).set(as(owner))).status).toBe(200); // the owner keeps the list
    await tier('pro');
  });
});

describe('the owner', () => {
  it('is the only one who sees the list or acts on it', async () => {
    const { body } = await joinAs({ phone: '0911223344' });
    for (const call of [request(app).get(url), request(app).post(`${url}/tell`).send({ choice: 'Bag' }), request(app).post(`${url}/${body.entry_id}/told`)]) {
      expect((await call.set(as(other))).status).toBe(404);
    }
    expect((await request(app).get(url)).status).toBe(401);
    const list = await request(app).get(url).set(as(owner));
    expect(list.body).toMatchObject({ waiting: 1, entries: [{ name: 'Abel', phone: '0911223344', has_account: false }] });
    expect(JSON.stringify(list.body)).not.toMatch(/user_id|contact_key/);
  });

  it('tells each person once: account in the app, else by email; a phone stays for the owner', async () => {
    await joinAs({}, visitor); await joinAs({ email: 'a@example.test' }); await joinAs({ phone: '0911223344' });
    await joinAs({ choice: 'Shoes <b>', email: 'b@example.test' });
    jest.clearAllMocks();
    const results = await Promise.all([1, 2].map(() => request(app).post(`${url}/tell`).set(as(owner)).send({ choice: 'Bag' })));
    expect(results.map((r) => r.body.told).sort()).toEqual([0, 2]);
    expect(queueNotification).toHaveBeenCalledTimes(1);
    expect(queueNotification.mock.calls[0][0]).toMatchObject({ userId: visitor.id, title: 'Bag is available now' });
    expect(sendCustomEmail.mock.calls.map((c) => c[0])).toEqual(['a@example.test']);
    const left = (await rows()).filter((r) => !r.told_at);
    expect(left.map((r) => r.phone ?? r.email).sort()).toEqual(['0911223344', 'b@example.test']);
    const phone = left.find((r) => r.phone);
    expect((await request(app).post(`${url}/${phone.id}/told`).set(as(owner))).status).toBe(200);
    // They can wait again after being told.
    expect((await joinAs({ phone: '0911223344' })).body.entry_id).toBeTruthy();
    await request(app).post(`${url}/tell`).set(as(owner)).send({ choice: 'Shoes <b>' });
    expect(sendCustomEmail.mock.calls[1][2]).not.toContain('<b>');
  });

  it('keeps people waiting when the email fails, and stops at the daily email limit', async () => {
    await joinAs({ email: 'a@example.test' });
    sendCustomEmail.mockRejectedValueOnce(new Error('mail down'));
    expect((await request(app).post(`${url}/tell`).set(as(owner)).send({ choice: 'Bag' })).body).toEqual({ told: 0, left: 1 });
    await pool.query(
      `INSERT INTO waiting_list_entries (showroom_id, choice, name, email, contact_key)
       SELECT $1, 'Bag', 'P', 'p' || n || '@example.test', 'e:p' || n FROM generate_series(1, $2::int) n`, [site.siteId, EMAILS_PER_DAY]);
    // One website uses at most its share of the platform's daily emails.
    expect((await request(app).post(`${url}/tell`).set(as(owner)).send({ choice: 'Bag' })).body).toEqual({ told: SITE_EMAILS_PER_DAY, left: EMAILS_PER_DAY + 1 - SITE_EMAILS_PER_DAY });
    expect((await request(app).post(`${url}/tell`).set(as(owner)).send({ choice: 'Bag' })).body).toEqual({ told: 0, left: EMAILS_PER_DAY + 1 - SITE_EMAILS_PER_DAY });
  });

  it('stops at the platform limit when other websites used the emails', async () => {
    const elsewhere = await createPublicBusiness(other.id);
    try {
      await pool.query(
        `INSERT INTO waiting_list_entries (showroom_id, choice, name, email, contact_key, told_at, told_by)
         SELECT $1, 'Bag', 'P', 'q' || n || '@example.test', 'e:q' || n, NOW(), 'email' FROM generate_series(1, $2::int) n`,
        [elsewhere.siteId, EMAILS_PER_DAY - 2]);
      await pool.query(
        `INSERT INTO waiting_list_entries (showroom_id, choice, name, email, contact_key)
         SELECT $1, 'Bag', 'P', 'p' || n || '@example.test', 'e:p' || n FROM generate_series(1, 5) n`, [site.siteId]);
      expect((await request(app).post(`${url}/tell`).set(as(owner)).send({ choice: 'Bag' })).body).toEqual({ told: 2, left: 3 });
    } finally {
      await pool.query('DELETE FROM waiting_list_entries WHERE showroom_id=$1', [elsewhere.siteId]);
    }
  });

  it('takes at most a day’s new people per website, so made-up numbers cannot fill it', async () => {
    await pool.query(
      `INSERT INTO waiting_list_entries (showroom_id, choice, name, phone, contact_key)
       SELECT $1, 'Bag', 'P', '09' || lpad(n::text, 8, '0'), 'p:9' || lpad(n::text, 8, '0') FROM generate_series(1, $2::int) n`, [site.siteId, SITE_JOINS_PER_DAY]);
    const late = await joinAs({ phone: '0911000000' });
    expect([late.status, late.body.error]).toEqual([429, 'list_busy']);
    await pool.query(`UPDATE waiting_list_entries SET created_at = NOW() - INTERVAL '25 hours' WHERE showroom_id=$1`, [site.siteId]);
    expect((await joinAs({ phone: '0911000000' })).status).toBe(201);
  });

  it('cannot reset the daily email limit by removing people already told (QA 24 Dec 2026)', async () => {
    await pool.query(
      `INSERT INTO waiting_list_entries (showroom_id, choice, name, email, contact_key)
       SELECT $1, 'Bag', 'P', 'p' || n || '@example.test', 'e:p' || n FROM generate_series(1, $2::int) n`, [site.siteId, EMAILS_PER_DAY]);
    expect((await request(app).post(`${url}/tell`).set(as(owner)).send({ choice: 'Bag' })).body.told).toBe(SITE_EMAILS_PER_DAY);
    const told = (await rows()).filter((e) => e.told_at);
    for (const e of told) expect((await request(app).delete(`${url}/${e.id}`)).status).toBe(204);
    expect((await rows()).filter((e) => e.told_at)).toHaveLength(SITE_EMAILS_PER_DAY); // told rows stay until the cleanup job
    await pool.query('DELETE FROM waiting_list_entries WHERE showroom_id=$1 AND told_at IS NULL', [site.siteId]);
    await joinAs({ email: 'new@example.test' });
    expect((await request(app).post(`${url}/tell`).set(as(owner)).send({ choice: 'Bag' })).body).toEqual({ told: 0, left: 1 });
  });

  it('sends nothing once the paid plan is over, though the list stays (QA 24 Dec 2026)', async () => {
    await joinAs({ email: 'late@example.test' });
    const biz = (await pool.query('SELECT business_id FROM showrooms WHERE id=$1', [site.siteId])).rows[0].business_id;
    const { rows: [before] } = await pool.query('SELECT current_period_end FROM business_subscriptions WHERE business_id=$1', [biz]);
    await pool.query(`UPDATE business_subscriptions SET current_period_end = NOW() - INTERVAL '1 hour' WHERE business_id=$1`, [biz]);
    try {
      expect((await request(app).post(`${url}/tell`).set(as(owner)).send({ choice: 'Bag' })).status).toBe(403);
      expect(sendCustomEmail).not.toHaveBeenCalled();
      expect((await request(app).get(url).set(as(owner))).body.waiting).toBe(1);
    } finally {
      await pool.query('UPDATE business_subscriptions SET current_period_end=$2 WHERE business_id=$1', [biz, before.current_period_end]);
    }
  });
});

it('deletes contact details 30 days after telling and after 12 months', async () => {
  await pool.query(
    `INSERT INTO waiting_list_entries (showroom_id, name, phone, contact_key, told_at, told_by, created_at) VALUES
     ($1,'told long ago','0911','p:1',NOW()-INTERVAL '31 days','owner',NOW()-INTERVAL '40 days'),
     ($1,'told','0911','p:2',NOW()-INTERVAL '29 days','owner',NOW()-INTERVAL '40 days'),
     ($1,'old','0911','p:3',NULL,NULL,NOW()-INTERVAL '13 months'), ($1,'new','0911','p:4',NULL,NULL,NOW())`, [site.siteId]);
  expect(await purgeWaitingList()).toEqual({ deleted: 2 });
  expect((await rows()).map((r) => r.name).sort()).toEqual(['new', 'told']);
});
