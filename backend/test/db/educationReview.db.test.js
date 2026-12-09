'use strict';

/**
 * Sixth review (9 Dec 2026, note/2026-11-29-category-batches-review.md): fixes to
 * the Education batch, real Postgres.
 * - Visitors see places left, never the class size (enrolled = size - left).
 * - The owner can still edit a class that has started; moving its start date
 *   moves the open enrolments (date, title, waiting-list hold).
 * - Schedule rows enrol only on Education sites; rows sharing a title are told
 *   apart by their date; an empty price is "on request", not free.
 * - An impossible date of birth is refused (422, not 500).
 * - A place cannot be offered in a class that has started; a lapsed enrolment
 *   cannot be confirmed; a learner can cancel or leave the waiting list.
 * The guest request limiter allows 10 per file: keep under it.
 */
const request = require('supertest');
const express = require('express');
const crypto = require('crypto');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId/classes', require('../../routes/businessClasses'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const guest = (n) => ({ buyer_name: `Learner ${n}`, buyer_phone: '+251911000555', buyer_email: `review-${n}-${Date.now()}@example.test` });
const addisDay = (n) => new Date(Date.now() + 3 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);

let app; let owner; let bizId; let siteId; let shopSiteId;

async function site(category, sections) {
  const { rows } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Site',$3,'published',$4,$5) RETURNING id`,
    [owner.id, bizId, category, `review-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify(sections)],
  );
  return rows[0].id;
}

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
  await pool.query(`UPDATE businesses SET business_main_category = NULL, business_type = 'Language School' WHERE id = $1`, [bizId]);
  siteId = await site('Education', [
    { type: 'event_schedule', events: [
      { title: 'English A1', date: 'Starts 12 Jan', price: '2,000 ETB' },
      { title: 'English A1', date: 'Starts 9 Mar', price: '2,500 ETB' },
      { title: 'Conversation club', date: 'Thursdays', price: '' }] },
    { type: 'school_application', programs: 'KG1', terms: 'September 2027' }]);
  shopSiteId = await site('Business & Commerce', [{ type: 'event_schedule', events: [{ title: 'Launch party', date: 'Fri', price: 'Free' }] }]);
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await pool.query('DELETE FROM showrooms WHERE owner_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

const addClass = (body) => request(app).post(`/api/businesses/${bizId}/classes`).set(auth(owner)).send(body);
const enrol = (body) => request(app).post('/api/direct-orders/enrolments').send(body);

describe('classes', () => {
  let cls; let first; let waiting;

  it('visitors see places left but not the class size', async () => {
    ({ body: { class: cls } } = await addClass({ name: 'IELTS', starts_on: addisDay(10), capacity: 1, price: 9000 }));
    first = await enrol({ class_id: cls.id, ...guest('a') });
    waiting = await enrol({ class_id: cls.id, ...guest('b') });
    expect(first.status).toBe(201);
    expect(waiting.body.waitlisted).toBe(true);
    const shown = (await request(app).get(`/api/businesses/${bizId}/classes`)).body.classes.find((x) => x.id === cls.id);
    expect(shown.seats_left).toBe(0);
    for (const k of ['capacity', 'seats_held', 'waiting', 'business_id', 'active']) expect(shown).not.toHaveProperty(k);
  });

  it('moving the start date moves the open enrolments and the waiting list', async () => {
    const later = addisDay(40);
    const res = await request(app).put(`/api/businesses/${bizId}/classes/${cls.id}`).set(auth(owner)).send({ starts_on: later, name: 'IELTS evening' });
    expect(res.status).toBe(200);
    const { rows } = await pool.query(
      `SELECT to_char(event_date, 'YYYY-MM-DD') AS d, product_title, waitlisted, payment_expires_at FROM orders WHERE class_id = $1 ORDER BY waitlisted`, [cls.id]);
    expect(rows.every((r) => r.d === later && r.product_title.startsWith('IELTS evening · starts '))).toBe(true);
    expect(new Date(rows[1].payment_expires_at).toISOString()).toBe(new Date(`${later}T23:59:00+03:00`).toISOString());
  });

  it('a class that has started can still be edited', async () => {
    const { body: { class: started } } = await addClass({ name: 'Started', starts_on: addisDay(1), capacity: 3, price: 500 });
    await pool.query(`UPDATE classes SET starts_on = $2 WHERE id = $1`, [started.id, addisDay(-3)]);
    const res = await request(app).put(`/api/businesses/${bizId}/classes/${started.id}`).set(auth(owner))
      .send({ name: 'Started (evening)', starts_on: addisDay(-3), capacity: 4 });
    expect(res.status).toBe(200);
    expect(res.body.class).toMatchObject({ name: 'Started (evening)', capacity: 4 });
  });

  it('a lapsed enrolment cannot be confirmed; no place is offered once the class started', async () => {
    await pool.query(`UPDATE orders SET payment_expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`, [first.body.order.id]);
    const priced = await request(app).post(`/api/direct-orders/${first.body.order.id}/set-price`).set(auth(owner)).send({ unit_price: 9000 });
    expect(priced.status).toBe(409);
    expect(priced.body.code).toBe('HOLD_LAPSED');
    await pool.query(`UPDATE classes SET starts_on = $2 WHERE id = $1`, [cls.id, addisDay(-1)]);
    const offered = await request(app).post(`/api/direct-orders/${waiting.body.order.id}/offer-place`).set(auth(owner));
    expect(offered.status).toBe(409);
    expect(offered.body.code).toBe('CLASS_CLOSED');
  });
});

describe('schedule rows', () => {
  it('rows that share a title are told apart by their date', async () => {
    const noDate = await enrol({ showroom_id: siteId, item_title: 'English A1', ...guest('c') });
    expect(noDate.status).toBe(404);
    expect(noDate.body.error).toBe('Choose the course date');
    const march = await enrol({ showroom_id: siteId, item_title: 'English A1', item_date: 'Starts 9 Mar', ...guest('d') });
    expect(march.status).toBe(201);
    expect(march.body.order).toMatchObject({ product_title: 'English A1 · Starts 9 Mar', unit_price: '2500.00' });
  });

  it('an empty price is on request, and the learner can cancel', async () => {
    const res = await enrol({ showroom_id: siteId, item_title: 'Conversation club', ...guest('e') });
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ status: 'requested', listed_price_text: 'Price on request', total_price: '0.00' });
    const cancelled = await request(app).post(`/api/direct-orders/link/${res.body.access_token}/cancel`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.order.status).toBe('cancelled');
  });

  it('a site outside Education does not take enrolments', async () => {
    const res = await enrol({ showroom_id: shopSiteId, item_title: 'Launch party', ...guest('f') });
    expect(res.status).toBe(404);
  });
});

describe('school applications', () => {
  it('an impossible date of birth is refused, not a server error', async () => {
    const res = await request(app).post('/api/direct-orders/school-application').send({
      showroom_id: siteId, program: 'KG1', start_term: 'September 2027', child_first_name: 'Liya', child_birth_date: '2022-02-31', guardian_consent: true, ...guest('g'),
    });
    expect(res.status).toBe(422);
  });
});
