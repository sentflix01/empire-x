'use strict';

/**
 * Business type picker (decision 2026-11-25): migrate92 adds the main
 * category, subcategory and type columns and fills the main category from the
 * older business_category; the API saves and validates the new fields.
 * Real Postgres.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');
const migrate92 = require('../../db/migrate92');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses', require('../../routes/businesses'));
  app.use('/api/flags', require('../../routes/flags'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });

let app; let owner; let bizId;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
});

afterAll(async () => { await deleteUser(owner.id); });

describe('migrate92', () => {
  it('fills the main category from the older value, once, without touching a chosen one', async () => {
    const quiet = jest.spyOn(console, 'log').mockImplementation(() => {});
    await pool.query(`UPDATE businesses SET business_category='course', business_main_category=NULL WHERE id=$1`, [bizId]);
    await migrate92(pool);
    let { rows } = await pool.query('SELECT business_main_category FROM businesses WHERE id=$1', [bizId]);
    expect(rows[0].business_main_category).toBe('Education');

    await pool.query(`UPDATE businesses SET business_main_category='Beauty & Personal Care' WHERE id=$1`, [bizId]);
    await migrate92(pool);
    ({ rows } = await pool.query('SELECT business_main_category FROM businesses WHERE id=$1', [bizId]));
    expect(rows[0].business_main_category).toBe('Beauty & Personal Care');
    quiet.mockRestore();
  });
});

describe('PUT /api/businesses/:id', () => {
  it('saves a picked business type', async () => {
    const res = await request(app).put(`/api/businesses/${bizId}`).set(auth(owner)).send({
      business_category: 'health', business_main_category: 'Health & Medical',
      business_subcategory: 'clinics-specialists', business_type: ' Dental Clinic ', business_template: 'layout:booking',
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ business_main_category: 'Health & Medical', business_subcategory: 'clinics-specialists', business_type: 'Dental Clinic' });
  });

  it('rejects an unknown main category', async () => {
    const res = await request(app).put(`/api/businesses/${bizId}`).set(auth(owner)).send({ business_main_category: 'Space Mining' });
    expect(res.status).toBe(422);
  });
});

describe('business_type_picker flag', () => {
  afterEach(() => { delete process.env.FF_BUSINESS_TYPE_PICKER; });

  it('is on by default, for guests too', async () => {
    const res = await request(app).get('/api/flags/business-type-picker');
    expect(res.body).toEqual({ name: 'business_type_picker', enabled_for_user: true });
  });

  it('can be switched off without a deploy', async () => {
    process.env.FF_BUSINESS_TYPE_PICKER = 'false';
    const res = await request(app).get('/api/flags/business-type-picker').set(auth(owner));
    expect(res.body.enabled_for_user).toBe(false);
  });
});
