'use strict';

/**
 * Business details against real Postgres (DECISIONS 2026-12-31): who sees the
 * tax number, the licence and the manager's name, what is refused, and that
 * checkout, the data download and account deletion include them.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const { exportAccountData } = require('../../lib/accountData');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.realOnly = true; next(); });
  app.use('/api/businesses/:businessId/details', require('../../routes/businessDetails'));
  app.use('/api/businesses', require('../../routes/businesses'));
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  app.use('/api/share-preview', require('../../routes/sharePreview'));
  return app;
}

let app; let owner; let other; let shop;
const as = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const url = () => `/api/businesses/${shop.businessId}/details`;
const save = (body, user = owner) => request(app).put(url()).set(as(user)).send(body);
const TIN = '0012345678';

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  other = await createUser();
  shop = await createPublicBusiness(owner.id);
});
afterAll(async () => { await deleteUser(owner.id); await deleteUser(other.id); });

it('is empty until the owner saves something', async () => {
  const res = await request(app).get(url());
  expect(res.status).toBe(200);
  expect(res.body).toEqual({});
});

it('saves and tidies what the owner typed', async () => {
  const res = await save({
    whatsapp: '0911 22 33 44', telegram: 'https://t.me/abebe_coffee', website: 'example.com/shop',
    social_links: { facebook: 'facebook.com/abebe', tiktok: '' }, seller_kind: 'registered', legal_name: 'Abebe Trading PLC',
    manager_name: 'Test Manager', registration_number: 'MT/AA/1/2', license_number: 'BL-77', license_issuer: 'Addis Ababa Trade Bureau',
    license_valid_until: '2020-07-07', tin: '0012 345 678', return_policy: 'Return within 7 days.',
  });
  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({
    whatsapp: '+251911223344', telegram: 'abebe_coffee', website: 'https://example.com/shop',
    social_links: { facebook: 'https://facebook.com/abebe' }, tin: TIN, license_valid_until: '2020-07-07', license_expired: true,
    show_license: false, show_manager: false,
  });
});

it('never gives anyone else the tax number, and hides licence and manager until the owner shows them', async () => {
  for (const headers of [{}, as(other)]) {
    const { body } = await request(app).get(url()).set(headers);
    expect(body).toMatchObject({ legal_name: 'Abebe Trading PLC', return_policy: 'Return within 7 days.', license_number: null, registration_number: null, manager_name: null, license_expired: false });
    expect(JSON.stringify(body)).not.toContain(TIN);
    expect(body).not.toHaveProperty('tin');
  }
  // The owner looking at the profile sees what customers see.
  const asCustomer = await request(app).get(`${url()}?view=public`).set(as(owner));
  expect(asCustomer.body).not.toHaveProperty('tin');
  expect(asCustomer.body.license_number).toBeNull();

  expect((await save({ show_license: true, show_manager: true })).status).toBe(200);
  const { body } = await request(app).get(url());
  expect(body).toMatchObject({ license_number: 'BL-77', registration_number: 'MT/AA/1/2', manager_name: 'Test Manager', license_expired: true });
  expect(JSON.stringify(body)).not.toContain(TIN);
  for (const path of [`/api/businesses/${shop.businessId}`, '/api/businesses']) {
    expect((await request(app).get(path)).text).not.toContain(TIN);
  }
});

it('keeps fields that were not sent and clears the ones sent empty', async () => {
  const res = await save({ telegram: '' });
  expect(res.body).toMatchObject({ telegram: null, whatsapp: '+251911223344', tin: TIN });
});

it('refuses other people, visitors and wrong values', async () => {
  expect((await save({ legal_name: 'Taken' }, other)).status).toBe(403);
  expect((await request(app).put(url()).send({ legal_name: 'Taken' })).status).toBe(401);
  for (const bad of [
    { website: 'javascript:alert(1)' }, { website: 'https://user:pass@example.com' }, { social_links: { facebook: 'https://facebook.com.evil.example' } },
    { social_links: { constructor: 'https://x.com' } }, { whatsapp: 'call me' }, { telegram: 'a b' }, { tin: '123' }, { license_valid_until: '2027-02-31' },
    { seller_kind: 'company' }, { show_license: 'yes' }, { business_id: other.id }, { return_policy: 'x'.repeat(2001) },
  ]) {
    const res = await save(bad);
    expect([JSON.stringify(bad).slice(0, 60), res.status]).toEqual([JSON.stringify(bad).slice(0, 60), 422]);
  }
  expect((await request(app).get(url()).set(as(owner))).body.legal_name).toBe('Abebe Trading PLC');
});

it('gives buyers the return policy and legal name at checkout, and nothing private', async () => {
  const res = await request(app).get(`/api/direct-orders/checkout-info?product_id=${shop.productId}`);
  expect(res.status).toBe(200);
  expect(res.body.business).toMatchObject({ legal_name: 'Abebe Trading PLC', return_policy: 'Return within 7 days.' });
  expect(res.text).not.toContain(TIN);
});

it('takes opening hours as seven days, and uses them in the link preview', async () => {
  const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => ({ day, open: day !== 'Sunday', from: '08:00', to: '18:00' }));
  const put = (business_hours) => request(app).put(`/api/businesses/${shop.businessId}`).set(as(owner)).send({ business_hours });
  expect((await put('every day')).status).toBe(422);
  expect((await put(JSON.stringify(week.slice(1)))).status).toBe(422);
  expect((await put(JSON.stringify(week))).status).toBe(200);
  const preview = await request(app).get(`/api/share-preview/showroom/${shop.slug}`);
  expect(preview.body.opening_hours.length).toBeGreaterThan(0);
});

it('hides the details of a private business from visitors who are not signed in', async () => {
  await pool.query(`UPDATE businesses SET visibility='private' WHERE id=$1`, [shop.businessId]);
  expect((await request(app).get(url())).status).toBe(401);
  expect((await request(app).get(url()).set(as(other))).status).toBe(200);
});

it('is in the data download and goes with the business', async () => {
  expect(JSON.stringify(await exportAccountData(owner.id))).toContain(TIN);
  await pool.query('DELETE FROM businesses WHERE id=$1', [shop.businessId]);
  const { rows } = await pool.query('SELECT 1 FROM business_details WHERE business_id=$1', [shop.businessId]);
  expect(rows).toHaveLength(0);
});
