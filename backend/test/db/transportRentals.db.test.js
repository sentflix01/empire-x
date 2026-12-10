'use strict';

/**
 * Transport & Logistics audit (note/2026-12-09-transport-logistics-audit, migrate101), real Postgres:
 * - F-004 a rental vehicle offers a driver for a price per day, a deposit and a
 *   licence rule; the renter chooses, confirms a valid licence for self-drive,
 *   and the price includes the driver. No licence number is stored.
 * - F-005 "Ask about this car" and "Book a viewing" are enquiries with no price,
 *   only for vehicles the site lists; the owner cannot price one.
 * The guest request limiter allows 10 per file: keep under it.
 */
const request = require('supertest');
const express = require('express');
const crypto = require('crypto');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId/rooms', require('../../routes/businessRooms'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const guest = (n) => ({ buyer_name: `Renter ${n}`, buyer_phone: '+251911000888', buyer_email: `renter-${n}-${Date.now()}@example.test` });
const addisDay = (n) => new Date(Date.now() + 3 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);

let app; let owner; let bizId; let car;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
  await pool.query(`UPDATE businesses SET business_main_category = 'Transport & Logistics', business_type = 'Car Rental' WHERE id = $1`, [bizId]);
});
afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await pool.query('DELETE FROM showrooms WHERE owner_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

describe('rental options (F-004)', () => {
  it('the owner sets a driver price, a deposit and a licence rule; rooms cannot', async () => {
    const add = await request(app).post(`/api/businesses/${bizId}/rooms`).set(auth(owner))
      .send({ kind: 'vehicle', name: 'Toyota Corolla', price_per_night: 3500, max_guests: 5, units: 2, driver_price_per_day: 1500, deposit_amount: 10000, licence_required: true });
    expect(add.status).toBe(201);
    car = add.body.room;
    expect(car).toMatchObject({ self_drive: true, driver_price_per_day: 1500, deposit_amount: 10000, licence_required: true });
    const room = await request(app).post(`/api/businesses/${bizId}/rooms`).set(auth(owner)).send({ name: 'Double room', price_per_night: 2000, max_guests: 2, units: 1, deposit_amount: 500 });
    expect(room.status).toBe(422);
    // Not self-drive needs a driver price.
    const bad = await request(app).put(`/api/businesses/${bizId}/rooms/${car.id}`).set(auth(owner)).send({ self_drive: false, driver_price_per_day: null });
    expect(bad.status).toBe(422);
  });

  const rent = (extra, n) => request(app).post('/api/direct-orders/bookings')
    .send({ room_type_id: car.id, check_in: addisDay(6), check_out: addisDay(9), guests: 2, rooms: 1, ...guest(n), ...extra });

  it('self-drive needs the renter to confirm a valid licence', async () => {
    const r = await rent({ with_driver: false }, 1);
    expect(r.status).toBe(422);
    expect(r.body.error).toMatch(/licence/);
    const ok = await rent({ with_driver: false, licence_confirmed: true }, 2);
    expect(ok.status).toBe(201);
    expect(Number(ok.body.order.total_price)).toBe(10500);
    expect(ok.body.order.transport_details).toEqual({ with_driver: false, licence_confirmed: true, deposit: 10000 });
  });

  it('with a driver adds the driver price per day', async () => {
    const ok = await rent({ with_driver: true }, 3);
    expect(ok.status).toBe(201);
    expect(Number(ok.body.order.total_price)).toBe((3500 + 1500) * 3);
    expect(ok.body.order.product_title).toMatch(/with driver/);
  });
});

describe('vehicle enquiries (F-005)', () => {
  let siteId;
  beforeAll(async () => {
    const { rows } = await pool.query(
      `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Abay Auto','Transport & Logistics','published',$3,$4) RETURNING id`,
      [owner.id, bizId, `auto-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify([
        { type: 'vehicles_for_sale', vehicles: [{ name: 'Toyota Vitz 2016', year: '2016', mileage: '82,000 km', fuel: 'Petrol', price: '1,950,000 ETB' }] }])],
    );
    siteId = rows[0].id;
  });
  const ask = (extra, n) => request(app).post('/api/direct-orders/vehicle-enquiry').send({ showroom_id: siteId, vehicle: 'Toyota Vitz 2016', ...guest(n), ...extra });

  it('only for listed vehicles; a viewing needs a day ahead', async () => {
    expect((await ask({ vehicle: 'Lada 1980', kind: 'question', message: 'Still there?' }, 4)).status).toBe(404);
    expect((await ask({ kind: 'viewing', preferred_date: addisDay(-1) }, 5)).status).toBe(422);
  });

  it('a viewing is stored as an enquiry with no price that the owner cannot price', async () => {
    const r = await ask({ kind: 'viewing', preferred_date: addisDay(2), message: 'Saturday morning?' }, 6);
    expect(r.status).toBe(201);
    expect(r.body.order).toMatchObject({ product_type: 'enquiry', status: 'requested', product_title: 'Viewing: Toyota Vitz 2016', listed_price_text: '1,950,000 ETB', event_date: expect.anything() });
    expect(Number(r.body.order.total_price)).toBe(0);
    expect(r.body.order.transport_details).toEqual({ enquiry: 'viewing', vehicle: 'Toyota Vitz 2016' });
    const price = await request(app).post(`/api/direct-orders/${r.body.order.id}/set-price`).set(auth(owner)).send({ unit_price: 100 });
    expect(price.status).toBe(409);
    const q = await ask({ kind: 'question', message: 'Is the duty paid?' }, 7);
    expect(q.status).toBe(201);
    expect(q.body.order.product_title).toBe('Question: Toyota Vitz 2016');
  });
});
