import express from 'express';
import request from 'supertest';
import pool from '../db/pool';
import reviewsRouter from '../routes/reviews';
import cartRouter from '../routes/cart';

// QA audit 2026-11-22: D-02 (reviews require a paid order) and D-04 (cart
// quantity must not exceed stock, on add and on update).

jest.mock('../middleware/auth', () => {
  const setUser = (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    (req as express.Request & { user?: { id: string; role: string } }).user = { id: 'buyer-1', role: 'user' };
    next();
  };
  return { requireAuth: setUser, optionalAuth: setUser };
});

const mockPool = pool as unknown as { query: jest.Mock };
const app = express();
app.use(express.json());
app.use('/api/reviews', reviewsRouter);
app.use('/api/cart', cartRouter);

const PRODUCT = '1b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10';
const ORDER = '7d2c4b1a-9e8f-4a6b-8c3d-1e2f3a4b5c6d';

beforeEach(() => {
  jest.clearAllMocks();
  mockPool.query.mockReset();
});

describe('D-02 reviews require a purchase', () => {
  it('rejects a review from someone with no paid order', async () => {
    mockPool.query.mockImplementation((sql: string) => {
      if (sql.includes('SELECT seller_id FROM products')) return Promise.resolve({ rows: [{ seller_id: 'seller-1' }] });
      if (sql.includes('FROM orders')) return Promise.resolve({ rows: [] });
      return Promise.resolve({ rows: [] });
    });
    const res = await request(app).post('/api/reviews').send({ product_id: PRODUCT, rating: 5, comment: 'great' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('REVIEW_REQUIRES_PURCHASE');
    expect(mockPool.query.mock.calls.some(([sql]) => String(sql).includes('INSERT INTO reviews'))).toBe(false);
  });

  it('only counts paid-state orders', async () => {
    mockPool.query.mockImplementation((sql: string) => {
      if (sql.includes('SELECT seller_id FROM products')) return Promise.resolve({ rows: [{ seller_id: 'seller-1' }] });
      if (sql.includes('FROM orders')) return Promise.resolve({ rows: [] });
      return Promise.resolve({ rows: [] });
    });
    await request(app).post('/api/reviews').send({ product_id: PRODUCT, rating: 4 });
    const orderCall = mockPool.query.mock.calls.find(([sql]) => String(sql).includes('FROM orders'));
    const statuses = orderCall![1][2] as string[];
    expect(statuses).toEqual(expect.arrayContaining(['paid', 'completed', 'delivered']));
    expect(statuses).not.toEqual(expect.arrayContaining(['pending']));
    expect(statuses).not.toContain('cancelled');
    expect(statuses).not.toContain('awaiting_payment');
  });

  it('accepts a buyer and stores the matching order id', async () => {
    mockPool.query.mockImplementation((sql: string) => {
      if (sql.includes('SELECT seller_id FROM products')) return Promise.resolve({ rows: [{ seller_id: 'seller-1' }] });
      if (sql.includes('FROM orders')) return Promise.resolve({ rows: [{ id: ORDER }] });
      if (sql.includes('INSERT INTO reviews')) return Promise.resolve({ rows: [{ id: 'r1', order_id: ORDER }] });
      return Promise.resolve({ rows: [] });
    });
    const res = await request(app).post('/api/reviews').send({ product_id: PRODUCT, rating: 5 });
    expect(res.status).toBe(201);
    const insert = mockPool.query.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO reviews'));
    expect(insert![1][1]).toBe(ORDER);
  });
});

describe('D-04 cart quantity is capped at stock', () => {
  it('refuses an add that would push the cart past stock', async () => {
    mockPool.query.mockImplementation((sql: string) => {
      if (sql.includes('SELECT * FROM products')) return Promise.resolve({ rows: [{ id: PRODUCT, stock: 12 }] });
      if (sql.includes('SELECT quantity FROM cart_items')) return Promise.resolve({ rows: [{ quantity: 12 }] });
      return Promise.resolve({ rows: [] });
    });
    const res = await request(app).post('/api/cart/add').send({ product_id: PRODUCT, quantity: 1 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INSUFFICIENT_STOCK');
  });

  it('refuses an update above stock', async () => {
    mockPool.query.mockImplementation((sql: string) => {
      if (sql.includes('JOIN products p')) return Promise.resolve({ rows: [{ stock: 12 }] });
      return Promise.resolve({ rows: [{ id: 'ci1', quantity: 16 }] });
    });
    const res = await request(app).put(`/api/cart/${ORDER}`).send({ quantity: 16 });
    expect(res.status).toBe(400);
    expect(mockPool.query.mock.calls.some(([sql]) => String(sql).includes('UPDATE cart_items'))).toBe(false);
  });

  it('allows an update within stock, and unlimited items', async () => {
    mockPool.query.mockImplementation((sql: string) => {
      if (sql.includes('JOIN products p')) return Promise.resolve({ rows: [{ stock: null }] });
      return Promise.resolve({ rows: [{ id: 'ci1', quantity: 40 }] });
    });
    const res = await request(app).put(`/api/cart/${ORDER}`).send({ quantity: 40 });
    expect(res.status).toBe(200);
  });
});
