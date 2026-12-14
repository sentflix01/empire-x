'use strict';

/**
 * Service-only reviews for Health & Medical businesses (owner decision
 * 2026-11-28; Ministry of Health Directive 1134/2026 as reported). Real Postgres.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/businesses/:businessId/reviews', require('../../routes/businessReviews'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });

let app; let owner; let buyer; let shopOwner; let clinic; let shop; let slimOwner; let slim; let salonOwner; let salon;

async function completedOrder(buyerId, sellerId, businessId) {
  await pool.query(
    `INSERT INTO orders (buyer_id, seller_id, business_id, product_title, quantity, unit_price, total_price, currency, status, payment_provider)
     VALUES ($1, $2, $3, 'Consultation', 1, 800, 800, 'ETB', 'completed', 'direct')`,
    [buyerId, sellerId, businessId],
  );
}

beforeAll(async () => {
  app = buildApp();
  [owner, buyer, shopOwner, slimOwner, salonOwner] = await Promise.all([createUser(), createUser(), createUser(), createUser(), createUser()]);
  ({ businessId: slim } = await createPublicBusiness(slimOwner.id));
  ({ businessId: salon } = await createPublicBusiness(salonOwner.id));
  await pool.query(`UPDATE businesses SET business_main_category='Beauty & Personal Care', business_type='Weight Loss' WHERE id=$1`, [slim]);
  await pool.query(`UPDATE businesses SET business_main_category='Beauty & Personal Care', business_type='Hair Salon' WHERE id=$1`, [salon]);
  await completedOrder(buyer.id, slimOwner.id, slim);
  await completedOrder(buyer.id, salonOwner.id, salon);
  ({ businessId: clinic } = await createPublicBusiness(owner.id));
  ({ businessId: shop } = await createPublicBusiness(shopOwner.id));
  await pool.query(`UPDATE businesses SET business_main_category='Health & Medical', business_type='Medical Clinic' WHERE id=$1`, [clinic]);
  await completedOrder(buyer.id, owner.id, clinic);
  await completedOrder(buyer.id, shopOwner.id, shop);
});

afterAll(async () => {
  for (const u of [owner, shopOwner, slimOwner, salonOwner]) await pool.query('DELETE FROM orders WHERE seller_id=$1', [u.id]);
  for (const u of [owner, buyer, shopOwner, slimOwner, salonOwner]) await deleteUser(u.id);
});

describe('health reviews describe the service only', () => {
  it('tells the review form to ask about the service', async () => {
    const mine = await request(app).get(`/api/businesses/${clinic}/reviews/mine`).set(auth(buyer));
    expect(mine.body).toMatchObject({ can_review: true, service_only: true });
    const other = await request(app).get(`/api/businesses/${shop}/reviews/mine`).set(auth(buyer));
    expect(other.body.service_only).toBe(false);
  });

  it('refuses a treatment-outcome comment with a clear message, and accepts service feedback', async () => {
    const bad = await request(app).post(`/api/businesses/${clinic}/reviews`).set(auth(buyer)).send({ rating: 5, comment: 'The doctor cured my back pain' });
    expect(bad.status).toBe(422);
    expect(bad.body.code).toBe('HEALTH_OUTCOME_REVIEW');
    const good = await request(app).post(`/api/businesses/${clinic}/reviews`).set(auth(buyer)).send({ rating: 5, comment: 'Short wait and very kind staff' });
    expect(good.status).toBeLessThan(300);
    const list = await request(app).get(`/api/businesses/${clinic}/reviews`);
    expect(list.body).toMatchObject({ service_only: true, review_count: 1 });
    expect(list.body.reviews[0].comment).toBe('Short wait and very kind staff');
  });

  it('hides an older outcome comment but keeps its stars', async () => {
    await pool.query(`UPDATE business_reviews SET comment='I was healed after two visits' WHERE business_id=$1`, [clinic]);
    const list = await request(app).get(`/api/businesses/${clinic}/reviews`);
    expect(list.body.reviews[0]).toMatchObject({ rating: 5, comment: null, comment_hidden: true });
    expect(list.body.average_rating).toBe(5);
  });

  it('leaves other categories unchanged', async () => {
    const res = await request(app).post(`/api/businesses/${shop}/reviews`).set(auth(buyer)).send({ rating: 4, comment: 'Best shop, cured my boredom' });
    expect(res.status).toBeLessThan(300);
  });
});

describe('medical-adjacent beauty types follow the same rule (Beauty audit F-009)', () => {
  it('refuses a weight result on a Weight Loss business', async () => {
    const mine = await request(app).get(`/api/businesses/${slim}/reviews/mine`).set(auth(buyer));
    expect(mine.body.service_only).toBe(true);
    const bad = await request(app).post(`/api/businesses/${slim}/reviews`).set(auth(buyer)).send({ rating: 5, comment: 'I lost 12 kg in a month' });
    expect(bad.status).toBe(422);
    expect(bad.body.code).toBe('HEALTH_OUTCOME_REVIEW');
  });

  it('keeps normal reviews for a hair salon', async () => {
    const mine = await request(app).get(`/api/businesses/${salon}/reviews/mine`).set(auth(buyer));
    expect(mine.body.service_only).toBe(false);
    const res = await request(app).post(`/api/businesses/${salon}/reviews`).set(auth(buyer)).send({ rating: 5, comment: 'Healed my damaged hair, best braids in Bole' });
    expect(res.status).toBeLessThan(300);
  });
});
