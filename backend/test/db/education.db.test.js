'use strict';

/**
 * Education audit (note/2026-12-09-education-audit, migrate100), real Postgres:
 * - F-003 classes with a size: seats are counted on the server, a full class
 *   puts learners on the waiting list, and the owner offers a freed seat.
 * - F-002 enrolment keeps the class's listed price (the owner confirms it), a
 *   free class is a confirmed sign-up, a typed schedule row enrols too.
 * - F-004/F-005 a class for children needs a parent's consent.
 * - F-007 a site with a classes section shares its upcoming courses in the
 *   link preview (for Course search data); places left are not shared.
 * The guest request limiter allows 10 per file: keep under it.
 */
const request = require('supertest');
const express = require('express');
const crypto = require('crypto');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { expireStaleDirectOrders } = require('../../routes/directOrders');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId/classes', require('../../routes/businessClasses'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  app.use('/api/share-preview', require('../../routes/sharePreview'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const guest = (n) => ({ buyer_name: `Learner ${n}`, buyer_phone: '+251911000555', buyer_email: `learner-${n}-${Date.now()}@example.test` });
const addisDay = (n) => new Date(Date.now() + 3 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);

let app; let owner; let bizId; let siteId;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
  const { rows } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Bridge English','Education','published',$3,$4) RETURNING id`,
    [owner.id, bizId, `bridge-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify([
      { type: 'hero', title: 'Bridge English' },
      { type: 'event_schedule', events: [
        { title: 'IELTS evening course', date: 'Starts Mon 12 Jan · 6–8pm', price: '9,000 ETB', seats: '3' },
        { title: 'Open day', date: 'Sat 10 Jan, 10am', price: 'Free' }] }])],
  );
  siteId = rows[0].id;
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await pool.query('DELETE FROM showrooms WHERE owner_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

const addClass = (body) => request(app).post(`/api/businesses/${bizId}/classes`).set(auth(owner)).send(body);

describe('classes (F-003)', () => {
  it('needs a name, a start date, a size and a price or "free"', async () => {
    expect((await addClass({ name: 'IELTS', starts_on: addisDay(10), capacity: 2 })).status).toBe(422);
    expect((await addClass({ name: 'IELTS', starts_on: addisDay(-1), capacity: 2, price: 9000 })).status).toBe(422);
    expect((await addClass({ name: 'IELTS', starts_on: addisDay(10), capacity: 0, price: 9000 })).status).toBe(422);
    const ok = await addClass({ name: 'IELTS evening', starts_on: addisDay(10), schedule_text: 'Mon, Wed, Fri 6–8pm', weeks: 6, capacity: 2, price: 9000 });
    expect(ok.status).toBe(201);
    expect(ok.body.class).toMatchObject({ name: 'IELTS evening', price: 9000, capacity: 2, seats_left: 2, seats_held: 0, waiting: 0 });
  });

  it('counts seats, fills up, then takes a waiting list; visitors see only seats left', async () => {
    const { body: { class: cls } } = await addClass({ name: 'TOEFL', starts_on: addisDay(12), capacity: 2, price: 8000 });
    const a = await request(app).post('/api/direct-orders/enrolments').send({ class_id: cls.id, ...guest('a') });
    const b = await request(app).post('/api/direct-orders/enrolments').send({ class_id: cls.id, ...guest('b'), learner_name: 'Sara' });
    expect(a.status).toBe(201);
    expect(a.body.order).toMatchObject({ product_type: 'enrolment', status: 'requested', unit_price: '8000.00', listed_price_text: '8,000 ETB', waitlisted: false, class_id: cls.id });
    expect(a.body.order.product_title).toMatch(/^TOEFL · starts /);
    expect(b.body.order.learner_name).toBe('Sara');
    const c = await request(app).post('/api/direct-orders/enrolments').send({ class_id: cls.id, ...guest('c') });
    expect(c.status).toBe(201);
    expect(c.body).toMatchObject({ waitlisted: true });

    const pub = await request(app).get(`/api/businesses/${bizId}/classes`);
    const shown = pub.body.classes.find((x) => x.id === cls.id);
    expect(shown.seats_left).toBe(0);
    expect(shown).not.toHaveProperty('seats_held');
    expect(shown).not.toHaveProperty('waiting');
    const own = await request(app).get(`/api/businesses/${bizId}/classes`).set(auth(owner));
    expect(own.body.classes.find((x) => x.id === cls.id)).toMatchObject({ seats_held: 2, waiting: 1, seats_left: 0 });

    // A waiting learner cannot be priced, and cannot be offered a seat while the class is full.
    expect((await request(app).post(`/api/direct-orders/${c.body.order.id}/set-price`).set(auth(owner)).send({ unit_price: 8000 })).status).toBe(409);
    expect((await request(app).post(`/api/direct-orders/${c.body.order.id}/offer-place`).set(auth(owner))).body.code).toBe('CLASS_FULL');
    // The class cannot shrink below the seats taken.
    expect((await request(app).put(`/api/businesses/${bizId}/classes/${cls.id}`).set(auth(owner)).send({ capacity: 1 })).status).toBe(422);

    // A seat frees up: the owner offers it to the waiting list, then confirms at the listed price.
    expect((await request(app).post(`/api/direct-orders/${a.body.order.id}/decline-request`).set(auth(owner))).status).toBe(200);
    const offered = await request(app).post(`/api/direct-orders/${c.body.order.id}/offer-place`).set(auth(owner));
    expect(offered.status).toBe(200);
    expect(offered.body.order).toMatchObject({ waitlisted: false, status: 'requested' });
    const priced = await request(app).post(`/api/direct-orders/${c.body.order.id}/set-price`).set(auth(owner)).send({ unit_price: 8000 });
    expect(priced.status).toBe(409); // no payment account yet: the owner is asked to add one
    expect(priced.body.code).toBe('NO_PAYMENT_ACCOUNTS');
  });

  it('a class for children needs the child\'s name and the parent\'s consent; a free class is a sign-up', async () => {
    const { body: { class: kids } } = await addClass({ name: 'Piano for kids', starts_on: addisDay(14), capacity: 5, is_free: true, for_children: true });
    expect(kids).toMatchObject({ is_free: true, price: null, for_children: true });
    const noChild = await request(app).post('/api/direct-orders/enrolments').send({ class_id: kids.id, ...guest('p1') });
    expect(noChild.status).toBe(422);
    const ok = await request(app).post('/api/direct-orders/enrolments').send({ class_id: kids.id, ...guest('p2'), for_child: true, learner_name: 'Abel', learner_age: '7', guardian_consent: true });
    expect(ok.status).toBe(201);
    expect(ok.body.order).toMatchObject({ status: 'confirmed', total_price: '0.00', learner_name: 'Abel', learner_age: '7', listed_price_text: 'Free' });
    expect(ok.body.order.guardian_consent_at).toBeTruthy();
    expect(ok.body.order.payment_expires_at).toBeNull();
  });
});

describe('enrolling from a typed schedule row (F-002)', () => {
  it('keeps the date and listed price; "Free" is a sign-up; unknown rows are refused', async () => {
    const priced = await request(app).post('/api/direct-orders/enrolments').send({ showroom_id: siteId, item_title: 'IELTS evening course', ...guest('r1') });
    expect(priced.status).toBe(201);
    expect(priced.body.order).toMatchObject({ status: 'requested', unit_price: '9000.00', listed_price_text: '9,000 ETB', product_type: 'enrolment', delivery_address: null });
    expect(priced.body.order.product_title).toBe('IELTS evening course · Starts Mon 12 Jan · 6–8pm');
    const free = await request(app).post('/api/direct-orders/enrolments').send({ showroom_id: siteId, item_title: 'open day', ...guest('r2') });
    expect(free.body.order).toMatchObject({ status: 'confirmed', total_price: '0.00' });
    expect((await request(app).post('/api/direct-orders/enrolments').send({ showroom_id: siteId, item_title: 'Cooking', ...guest('r3') })).status).toBe(404);
  });
});

describe('waiting lists close when the class starts (F-003)', () => {
  it('a lapsed waiting-list place expires and frees nothing', async () => {
    const { rows: [o] } = await pool.query(
      `SELECT id FROM orders WHERE seller_id=$1 AND product_type='enrolment' AND waitlisted LIMIT 1`, [owner.id]);
    // The offered one is no longer waitlisted; make one directly for the expiry check.
    const { rows: [cls] } = await pool.query(`SELECT id FROM classes WHERE business_id=$1 LIMIT 1`, [bizId]);
    const { rows: [w] } = o ? { rows: [o] } : await pool.query(
      `INSERT INTO orders (seller_id, business_id, product_title, product_type, quantity, unit_price, total_price, currency, buyer_name, buyer_phone, buyer_email,
                           status, payment_provider, access_token_hash, payment_expires_at, class_id, waitlisted)
       VALUES ($1,$2,'Waiting','enrolment',1,100,100,'ETB','W','+251911000555','w@example.test','requested','direct',$3, NOW() - INTERVAL '1 minute', $4, TRUE) RETURNING id`,
      [owner.id, bizId, crypto.randomBytes(16).toString('hex'), cls.id]);
    await pool.query(`UPDATE orders SET payment_expires_at = NOW() - INTERVAL '1 minute' WHERE id=$1`, [w.id]);
    await expireStaleDirectOrders();
    const { rows: [after] } = await pool.query('SELECT status, waitlisted FROM orders WHERE id=$1', [w.id]);
    expect(after).toEqual({ status: 'expired', waitlisted: true });
  });
});

describe('Course search data (F-007)', () => {
  it('the link preview lists upcoming classes only when the site has a classes section', async () => {
    const slug = (await pool.query('SELECT slug FROM showrooms WHERE id=$1', [siteId])).rows[0].slug;
    const before = await request(app).get(`/api/share-preview/showroom/${slug}`);
    expect(before.status).toBe(200);
    expect(before.body.courses).toBeUndefined();
    const { rows: [site] } = await pool.query('SELECT sections FROM showrooms WHERE id=$1', [siteId]);
    const list = typeof site.sections === 'string' ? JSON.parse(site.sections) : site.sections;
    await pool.query('UPDATE showrooms SET sections=$2 WHERE id=$1', [siteId, JSON.stringify([...list, { type: 'classes', classesTitle: 'Next courses' }])]);
    const after = await request(app).get(`/api/share-preview/showroom/${slug}`);
    expect(after.body.courses.length).toBeGreaterThan(0);
    expect(after.body.courses[0]).toEqual(expect.objectContaining({ name: expect.any(String), starts_on: expect.any(String), currency: 'ETB' }));
    expect(JSON.stringify(after.body.courses)).not.toMatch(/seats|capacity|waiting/);
  });
});
