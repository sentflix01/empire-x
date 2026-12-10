'use strict';

/**
 * Transport & Logistics audit (note/2026-12-09-transport-logistics-audit, migrate101),
 * F-003 parcel tracking, real Postgres:
 * - only the owner creates, moves and removes deliveries;
 * - a reference number is 10 characters without 0, O, 1 or I, typed in any case
 *   and with spaces or dashes;
 * - the public lookup shows the business, the status and its times only, never
 *   the owner's label or the order.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId/deliveries', require('../../routes/businessDeliveries'));
  app.use('/api/track', require('../../routes/tracking'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
let app; let owner; let other; let bizId;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  other = await createUser();
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
});
afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await deleteUser(owner.id);
  await deleteUser(other.id);
});

describe('parcel tracking (F-003)', () => {
  let delivery;

  it('only the owner adds a delivery; it starts as booked', async () => {
    expect((await request(app).post(`/api/businesses/${bizId}/deliveries`).set(auth(other)).send({ label: 'x' })).status).toBe(403);
    expect((await request(app).post(`/api/businesses/${bizId}/deliveries`).set(auth(owner)).send({ label: 'y'.repeat(121) })).status).toBe(422);
    const r = await request(app).post(`/api/businesses/${bizId}/deliveries`).set(auth(owner)).send({ label: 'Abebe – 2 boxes to Hawassa' });
    expect(r.status).toBe(201);
    delivery = r.body.delivery;
    expect(delivery.ref).toMatch(/^[A-HJ-NP-Z2-9]{10}$/);
    expect(delivery.status).toBe('booked');
    expect(delivery.events).toHaveLength(1);
  });

  it('the owner moves it on; the same status twice adds no step', async () => {
    const url = `/api/businesses/${bizId}/deliveries/${delivery.id}`;
    expect((await request(app).put(url).set(auth(owner)).send({ status: 'lost' })).status).toBe(422);
    expect((await request(app).put(url).set(auth(other)).send({ status: 'delivered' })).status).toBe(403);
    await request(app).put(url).set(auth(owner)).send({ status: 'picked_up' });
    const r = await request(app).put(url).set(auth(owner)).send({ status: 'picked_up' });
    expect(r.body.delivery.events.map((e) => e.status)).toEqual(['booked', 'picked_up']);
  });

  it('anyone with the number sees the status and times, not the label', async () => {
    const spaced = `${delivery.ref.slice(0, 5).toLowerCase()}-${delivery.ref.slice(5)}`;
    const r = await request(app).get(`/api/track/${spaced}`);
    expect(r.status).toBe(200);
    expect(r.body.tracking).toMatchObject({ ref: delivery.ref, status: 'picked_up', label: 'Picked up' });
    expect(r.body.tracking.events.map((e) => e.label)).toEqual(['Booked', 'Picked up']);
    expect(JSON.stringify(r.body)).not.toMatch(/Abebe|Hawassa/);
    expect(r.body.tracking).not.toHaveProperty('order_id');
    expect((await request(app).get('/api/track/AAAAAAAAAA')).status).toBe(404);
    expect((await request(app).get('/api/track/0000')).status).toBe(404);
  });

  it('removing it stops the number working', async () => {
    expect((await request(app).delete(`/api/businesses/${bizId}/deliveries/${delivery.id}`).set(auth(owner))).status).toBe(200);
    expect((await request(app).get(`/api/track/${delivery.ref}`)).status).toBe(404);
  });
});
