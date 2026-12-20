'use strict';

const request = require('supertest');
const express = require('express');
const pool = require('../helpers/mockPool');

jest.mock('../../middleware/auth', () => ({
  requireAuth: (_req, _res, next) => next(),
  optionalAuth: (_req, _res, next) => next(),
}));

const reviews = require('../../routes/reviews');

function buildApp(userId = 'buyer-1') {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.user = { id: userId, role: 'user' }; next(); });
  app.use('/api/reviews', reviews);
  return app;
}

beforeEach(() => { pool.query.mockReset(); });

describe('POST /api/reviews integrity', () => {
  it('rejects fractional ratings before touching the database', async () => {
    const res = await request(buildApp()).post('/api/reviews').send({ product_id: 'p1', rating: 4.5 });
    expect(res.status).toBe(400);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown product', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(buildApp()).post('/api/reviews').send({ product_id: 'missing', rating: 5 });
    expect(res.status).toBe(404);
  });

  it('stops sellers from rating their own product', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ seller_id: 'seller-1' }] });
    const res = await request(buildApp('seller-1')).post('/api/reviews').send({ product_id: 'p1', rating: 5 });
    expect(res.status).toBe(403);
    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  it('rejects an order_id that is not the reviewer\'s order for this product', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ seller_id: 'seller-1' }] })
      .mockResolvedValueOnce({ rows: [] });
    const res = await request(buildApp()).post('/api/reviews').send({ product_id: 'p1', order_id: 'someone-elses', rating: 5 });
    // Verified purchase only (QA audit 2026-11-22, D-02).
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('REVIEW_REQUIRES_PURCHASE');
    const [sql, params] = pool.query.mock.calls[1];
    expect(sql).toMatch(/o\.buyer_id=\$1/);
    // The product may be the order's own or any cart line (NB-477).
    expect(sql).toMatch(/o\.product_id=\$2 OR EXISTS \(SELECT 1 FROM order_items oi WHERE oi\.order_id=o\.id AND oi\.product_id=\$2\)/);
    expect(params[0]).toBe('buyer-1');
    expect(params[1]).toBe('p1');
    expect(params[3]).toBe('someone-elses');
  });

  it('rejects a review from someone who never bought the product', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ seller_id: 'seller-1' }] })
      .mockResolvedValueOnce({ rows: [] });
    const res = await request(buildApp()).post('/api/reviews').send({ product_id: 'p1', rating: 5 });
    expect(res.status).toBe(403);
    expect(pool.query).toHaveBeenCalledTimes(2);
  });

  it('accepts a buyer review and recalculates product stats', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ seller_id: 'seller-1' }] })
      .mockResolvedValueOnce({ rows: [{ id: 'order-1' }] })
      .mockResolvedValueOnce({ rows: [{ id: 'r1', rating: 4 }] })
      .mockResolvedValueOnce({ rows: [] });
    const res = await request(buildApp()).post('/api/reviews').send({ product_id: 'p1', rating: 4, comment: 'Good' });
    expect(res.status).toBe(201);
    expect(pool.query.mock.calls[1][0]).toMatch(/FROM orders/);
    expect(pool.query.mock.calls[2][0]).toMatch(/INSERT INTO reviews/);
    expect(pool.query.mock.calls[2][1][1]).toBe('order-1');
    expect(pool.query.mock.calls[3][0]).toMatch(/UPDATE products SET average_rating/);
  });
});
