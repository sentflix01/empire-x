'use strict';

/**
 * Choosing a person when booking, against a real Postgres (Beauty & Personal
 * Care audit F-003; migrate106; flag appointment_staff). Owner sets up staff
 * with their services and own hours; visitors see free times for one person
 * or anyone; "anyone" spreads bookings; two guests can never take the same
 * person at the same time; a person who does not do the service is refused;
 * the public list shows display names only.
 */
jest.mock('../../utils/mailer', () => ({ sendCustomEmail: jest.fn().mockResolvedValue(undefined) }));

const request = require('supertest');
const { sendCustomEmail } = require('../../utils/mailer');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId', require('../../routes/businessAppointments'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  app.use('/api/orders', require('../../routes/orders'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
// Each n is a different customer: its own phone, as the per-customer hold limit counts by phone (lib/bookingHolds.ts).
const guest = (n, extra = {}) => ({ buyer_name: `Client ${n}`, buyer_phone: `+2519110${String(n).padStart(2, '0')}888`, buyer_email: `client-${n}-${Date.now()}@example.test`, ...extra });

const day = new Date(Date.now() + 3 * 3600_000 + 4 * 86400_000).toISOString().slice(0, 10);
const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
const at = (hhmm) => new Date(`${day}T${hhmm}:00+03:00`).toISOString();

let app; let owner; let other; let salon; let braids; let colour; let hana; let meron; let abel;

beforeAll(async () => {
  app = buildApp();
  [owner, other] = await Promise.all([createUser(), createUser()]);
  ({ businessId: salon } = await createPublicBusiness(owner.id));
  braids = (await request(app).post(`/api/businesses/${salon}/services`).set(auth(owner)).send({ name: 'Box braids', duration_minutes: 60, price: 1500 })).body.service.id;
  colour = (await request(app).post(`/api/businesses/${salon}/services`).set(auth(owner)).send({ name: 'Colour', duration_minutes: 60, price: 2000 })).body.service.id;
  // The business takes bookings 09:00–12:00; parallel 1 would allow one booking at a time without staff.
  await request(app).put(`/api/businesses/${salon}/availability`).set(auth(owner)).send({ parallel: 1, rules: [{ weekday, from: '09:00', to: '12:00' }] });
  const mk = (body) => request(app).post(`/api/businesses/${salon}/staff`).set(auth(owner)).send(body);
  const h = await mk({ display_name: 'Hana', service_ids: [braids] });
  expect(h.status).toBe(201);
  hana = h.body.staff.id;
  // Meron works only 10:00–12:00 that day (her own hours).
  meron = (await mk({ display_name: 'Meron', service_ids: [braids, colour], rules: [{ weekday, from: '10:00', to: '12:00' }] })).body.staff.id;
  abel = (await mk({ display_name: 'Abel', service_ids: [colour] })).body.staff.id;
});

afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  for (const u of [owner, other]) await deleteUser(u.id);
});

const slots = (service, staffId) => request(app).get(`/api/businesses/${salon}/services/${service}/slots`).query({ date: day, ...(staffId ? { staff_id: staffId } : {}) });
const starts = (res) => res.body.slots.map((s) => s.starts_at);
const book = (n, startsAt, extra = {}) => request(app).post('/api/direct-orders/appointments').send(guest(n, { service_id: braids, starts_at: startsAt, ...extra }));

describe('setting up staff', () => {
  it('only the owner manages staff; names are required and short', async () => {
    expect((await request(app).post(`/api/businesses/${salon}/staff`).set(auth(other)).send({ display_name: 'X' })).status).toBe(403);
    expect((await request(app).post(`/api/businesses/${salon}/staff`).set(auth(owner)).send({ display_name: '' })).status).toBe(422);
    const list = await request(app).get(`/api/businesses/${salon}/staff`).set(auth(owner));
    expect(list.body.staff.map((p) => p.display_name)).toEqual(['Hana', 'Meron', 'Abel']);
    expect(list.body.staff[1].rules).toEqual([{ weekday, from: '10:00', to: '12:00' }]);
  });

  it('cannot link another business\'s service', async () => {
    const { businessId: otherBiz } = await createPublicBusiness(other.id);
    const foreign = (await request(app).post(`/api/businesses/${otherBiz}/services`).set(auth(other)).send({ name: 'Foreign', duration_minutes: 30 })).body.service.id;
    const res = await request(app).put(`/api/businesses/${salon}/staff/${abel}`).set(auth(owner)).send({ service_ids: [colour, foreign] });
    expect(res.status).toBe(200);
    expect(res.body.staff.service_ids).toEqual([colour]);
  });

  it('lists who does each service, display names only', async () => {
    const res = await request(app).get(`/api/businesses/${salon}/services`);
    const b = res.body.services.find((s) => s.id === braids);
    expect(b.staff).toEqual([{ id: hana, display_name: 'Hana' }, { id: meron, display_name: 'Meron' }]);
    expect(res.body.staff_enabled).toBe(true);
  });
});

describe('free times per person', () => {
  it('follows each person\'s own hours, and anyone covers both', async () => {
    expect(starts(await slots(braids, hana))).toEqual([at('09:00'), at('10:00'), at('11:00')]);
    expect(starts(await slots(braids, meron))).toEqual([at('10:00'), at('11:00')]);
    expect(starts(await slots(braids))).toEqual([at('09:00'), at('10:00'), at('11:00')]);
    expect((await slots(braids, abel)).status).toBe(404);
  });

  it('two guests asking for one person at once: one booking, and the other person stays free', async () => {
    const [a, b] = await Promise.all([book(1, at('10:00'), { staff_id: hana }), book(2, at('10:00'), { staff_id: hana })]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const won = a.status === 201 ? a : b;
    expect(won.body.order.staff_name).toBe('Hana');
    expect(starts(await slots(braids, hana))).not.toContain(at('10:00'));
    expect(starts(await slots(braids, meron))).toContain(at('10:00'));
    expect(starts(await slots(braids))).toContain(at('10:00'));
  });

  it('"anyone" gives the time to the free person with fewer bookings', async () => {
    const res = await book(3, at('11:00'), { staff_id: 'any' });
    expect(res.status).toBe(201);
    expect(res.body.order.staff_name).toBe('Meron');
    const again = await book(4, at('11:00'));
    expect(again.status).toBe(201);
    expect(again.body.order.staff_name).toBe('Hana');
    expect(starts(await slots(braids))).not.toContain(at('11:00'));
    expect((await book(5, at('11:00'))).status).toBe(409);
  });

  it('a person who does not do the service is refused', async () => {
    const res = await book(6, at('09:00'), { staff_id: abel });
    expect(res.status).toBe(422);
  });

  it('a booking with one person does not block someone else for another service', async () => {
    // Hana has braids at 10:00; Abel (colour only) is free then.
    expect(starts(await slots(colour, abel))).toContain(at('10:00'));
  });

  it('the owner calendar shows who each booking is with', async () => {
    const cal = await request(app).get(`/api/businesses/${salon}/appointments`).set(auth(owner)).query({ from: day, to: day });
    expect(cal.body.appointments.map((a) => a.staff_name).sort()).toEqual(['Hana', 'Hana', 'Meron']);
  });

  it("the owner's Orders list says who each booking is with (300-type run, 12 Dec)", async () => {
    const list = await request(app).get('/api/orders').set(auth(owner)).query({ seller_id: owner.id, limit: 100 });
    expect(list.status).toBe(200);
    expect(list.body.orders.filter((o) => o.product_type === 'appointment').map((o) => o.staff_name).sort()).toEqual(['Hana', 'Hana', 'Meron']);
  });

  it('the reminder says who the visit is with', async () => {
    const { sendAppointmentReminders } = require('../../lib/appointmentReminders');
    sendCustomEmail.mockClear();
    await sendAppointmentReminders(new Date(new Date(at('10:00')).getTime() - 23 * 3600_000));
    const mine = sendCustomEmail.mock.calls.find(([, , html]) => /Box braids/.test(html) || /with Hana/.test(html));
    expect(mine?.[2]).toMatch(/with Hana is on/);
  });

  it('removing someone with bookings hides them instead', async () => {
    const res = await request(app).delete(`/api/businesses/${salon}/staff/${meron}`).set(auth(owner));
    expect(res.body).toEqual({ success: true, hidden: true });
    const b = (await request(app).get(`/api/businesses/${salon}/services`)).body.services.find((s) => s.id === braids);
    expect(b.staff.map((p) => p.display_name)).toEqual(['Hana']);
  });
});
