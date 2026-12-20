'use strict';
/**
 * Integration tests for backend/routes/orders.ts
 * Feature: professional-grade-upgrade
 * Requirements: 4.1, 4.3, 4.5, 4.7
 */

const request = require('supertest');
const express = require('express');

const mockPool = require('../helpers/mockPool');

// Mock the auth middleware so requireAuth/requireAdmin don't check real tokens
jest.mock('../../middleware/auth', () => ({
  requireAuth: (req, _res, next) => { if (!req.user) req.user = { id: 'user-1', role: 'user' }; next(); },
  requireAdmin: (req, res, next) => { if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admin only' }); next(); },
  optionalAuth: (_req, _res, next) => next(),
}));

// Mock all dependencies
jest.mock('../../utils/crud', () => ({
  listRecords: jest.fn().mockResolvedValue([]),
  getRecord: jest.fn(),
  createRecord: jest.fn(),
  updateRecord: jest.fn(),
}));
jest.mock('../../routes/commission', () => ({ collectCommission: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../routes/telegram', () => ({ notifyUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../socket', () => ({ emitNotification: jest.fn() }));
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../utils/mailer', () => ({ sendOrderConfirmation: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../lib/featureFlags', () => ({ isEnabled: jest.fn().mockResolvedValue(true) }));

const { getRecord, updateRecord } = require('../../utils/crud');
const ordersRouter = require('../../routes/orders');

beforeEach(() => {
  jest.clearAllMocks();
  mockPool.connect.mockImplementation(async () => ({
    query: jest.fn(async (sql) => sql.includes('UPDATE products') ? { rows: [{ id: 'product-1' }] } : { rows: [] }),
    release: jest.fn(),
  }));
});

// Inject a mock user as if requireAuth passed
function buildApp(role = 'user') {
  const app = express();
  app.use(express.json());
  // Inject req.user so requireAuth is bypassed
  app.use((req, _res, next) => { req.user = { id: 'user-1', email: 'u@b.com', role }; next(); });
  app.use('/api/orders', ordersRouter);
  return app;
}

describe('GET /api/orders/', () => {
  it('returns orders with keyset cursor pagination', async () => {
    const order = { id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', buyer_id: 'user-1' };
    mockPool.query.mockResolvedValueOnce({ rows: [order] });
    const res = await request(buildApp()).get('/api/orders/');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('orders');
    expect(res.body.orders).toEqual([{ ...order, has_receipt: false }]);
    // Empty page → no next cursor
    expect(res.body.next_cursor).toBeNull();
  });

  it('returns 500 INTERNAL_ERROR on db failure', async () => {
    mockPool.query.mockRejectedValueOnce(new Error('db error'));
    const res = await request(buildApp()).get('/api/orders/');
    expect(res.status).toBe(500);
    expect(res.body).toHaveProperty('code', 'INTERNAL_ERROR');
  });
});

describe('POST /api/orders/ (cash on delivery)', () => {
  it('returns 422 VALIDATION_ERROR when required fields are missing', async () => {
    const res = await request(buildApp()).post('/api/orders/').send({ product_title: 'Test' });
    expect(res.status).toBe(422);
    expect(res.body).toHaveProperty('code', 'VALIDATION_ERROR');
  });

  it('returns 422 when product_id or quantity is invalid', async () => {
    const res = await request(buildApp()).post('/api/orders/')
      .send({ product_id: 'product-1', quantity: -5, total_price: 100 });
    expect(res.status).toBe(422);
  });

  it('returns 201 and derives seller and price from the product record', async () => {
    // The order is inserted on the transaction client together with its stock reservation (NB-048).
    const inserts = [];
    mockPool.connect.mockImplementationOnce(async () => ({
      query: jest.fn(async (sql, params) => {
        if (sql.startsWith('INSERT INTO orders')) {
          const columns = sql.match(/INSERT INTO orders \(([^)]+)\)/)[1].split(', ');
          inserts.push(Object.fromEntries(columns.map((c, i) => [c, params[i]])));
          return { rows: [{ id: 'order-new', buyer_id: 'user-1', product_title: 'Test Product', total_price: 24 }] };
        }
        return sql.includes('UPDATE products') ? { rows: [{ id: 'product-1' }] } : { rows: [] };
      }),
      release: jest.fn(),
    }));
    mockPool.query
      .mockResolvedValueOnce({ rows: [{ total: 0, same: 0 }] }) // open COD orders of this buyer (NB-551)
      .mockResolvedValueOnce({ rows: [{ id: 'product-1', seller_id: 'seller-1', business_id: 'business-1', title: 'Test Product', price: '12', stock: 5, status: 'active' }] })
      .mockResolvedValueOnce({ rows: [{ email: 'u@b.com' }] }); // buyer email lookup
    const res = await request(buildApp()).post('/api/orders/').send({
      product_id: 'product-1',
      quantity: 2,
      seller_id: 'attacker-seller',
      product_title: 'Fake Product',
      unit_price: 0.01,
      total_price: 0.02,
      // Attempted mass assignment — must never reach the INSERT:
      status: 'paid',
      payment_provider: 'stripe',
      stripe_session_id: 'cs_attacker',
      currency: 'USD',
      buyer_id: 'someone-else',
    });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');

    expect(inserts).toHaveLength(1);
    const data = inserts[0];
    expect(data.buyer_id).toBe('user-1');           // forced server-side
    expect(data.status).toBe('pending');            // forced server-side
    expect(data.payment_provider).toBe('cod');      // forced server-side
    expect(data.currency).toBe('ETB');              // forced server-side
    expect(data.seller_id).toBe('seller-1');          // product owner from DB
    expect(data.product_title).toBe('Test Product');  // product data from DB
    expect(data.unit_price).toBe(12);
    expect(data.quantity).toBe(2);
    expect(data.stripe_session_id).toBeUndefined(); // stripped
    expect(data.total_price).toBe(24);               // server-calculated total
  });
});

describe('PUT /api/orders/:id', () => {
  it('returns 404 NOT_FOUND when order does not exist', async () => {
    getRecord.mockResolvedValueOnce(null);
    const res = await request(buildApp()).put('/api/orders/b7d00764-f43b-4358-869a-3d0107692faf').send({ status: 'cancelled' });
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('code', 'NOT_FOUND');
  });

  it('buyer can cancel their own order', async () => {
    getRecord.mockResolvedValueOnce({ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', buyer_id: 'user-1', seller_id: 'seller-1', status: 'pending', payment_provider: 'cod', product_title: 'T', total_price: 100, currency: 'ETB' });
    const queries = [];
    mockPool.connect.mockResolvedValueOnce({
      query: jest.fn(async (sql) => {
        queries.push(sql);
        if (sql.startsWith('SELECT id FROM orders')) return { rows: [{ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5' }] };
        if (sql.startsWith('UPDATE orders')) return { rows: [{ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', status: 'cancelled' }] };
        return { rows: [] };
      }),
      release: jest.fn(),
    });
    const res = await request(buildApp()).put('/api/orders/ea37b42b-1c3b-4095-8f13-dc801405f2f5').send({ status: 'cancelled' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('cancelled');
    expect(queries).toContain('COMMIT');
    expect(updateRecord).not.toHaveBeenCalled();
  });

  it('buyer cannot set seller-only fulfilment statuses', async () => {
    getRecord.mockResolvedValueOnce({ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', buyer_id: 'user-1', seller_id: 'seller-9', status: 'pending' });
    const res = await request(buildApp()).put('/api/orders/ea37b42b-1c3b-4095-8f13-dc801405f2f5').send({ status: 'shipped' });
    expect(res.status).toBe(403);
    expect(updateRecord).not.toHaveBeenCalled();
  });

  it('buyer cannot complete an order before seller delivery', async () => {
    getRecord.mockResolvedValueOnce({ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', buyer_id: 'user-1', seller_id: 'seller-9', status: 'pending' });
    const res = await request(buildApp()).put('/api/orders/ea37b42b-1c3b-4095-8f13-dc801405f2f5').send({ status: 'completed' });
    expect(res.status).toBe(403);
    expect(updateRecord).not.toHaveBeenCalled();
  });

  it('allows an idempotent completed update so an interrupted commission write can be retried', async () => {
    getRecord.mockResolvedValueOnce({ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', buyer_id: 'user-1', seller_id: 'seller-9', status: 'completed' });
    updateRecord.mockResolvedValueOnce({ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', status: 'completed' });
    const res = await request(buildApp()).put('/api/orders/ea37b42b-1c3b-4095-8f13-dc801405f2f5').send({ status: 'completed' });
    expect(res.status).toBe(200);
    expect(updateRecord).toHaveBeenCalledWith('orders', 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', { status: 'completed' });
  });

  it('strips money and identity columns from party updates', async () => {
    getRecord.mockResolvedValueOnce({ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', buyer_id: 'user-1', seller_id: 'seller-9', status: 'delivered' });
    updateRecord.mockResolvedValueOnce({ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', status: 'completed' });
    // "completed" transition fires buyer/seller notification inserts
    mockPool.query.mockResolvedValue({ rows: [{ id: 'notif-1' }] });
    const res = await request(buildApp()).put('/api/orders/ea37b42b-1c3b-4095-8f13-dc801405f2f5').send({
      status: 'completed',
      total_price: 0,
      buyer_id: 'someone-else',
      stripe_session_id: 'cs_hax',
      notes: 'leave at door',
    });
    expect(res.status).toBe(200);
    const data = updateRecord.mock.calls[0][2];
    expect(data.total_price).toBeUndefined();
    expect(data.buyer_id).toBeUndefined();
    expect(data.stripe_session_id).toBeUndefined();
    expect(data.notes).toBe('leave at door');   // safe field still updatable
  });

  it('non-party non-admin gets 403', async () => {
    getRecord.mockResolvedValueOnce({ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', buyer_id: 'other-buyer', seller_id: 'other-seller', status: 'pending' });
    const res = await request(buildApp()).put('/api/orders/ea37b42b-1c3b-4095-8f13-dc801405f2f5').send({ status: 'cancelled' });
    expect(res.status).toBe(403);
    expect(updateRecord).not.toHaveBeenCalled();
  });

  // NB-552: an admin acting on someone else's order needs a reason, follows
  // the admin transition table and is audit-logged.
  it('admin may freeze an order for review with a reason, but not reassign it', async () => {
    getRecord.mockResolvedValueOnce({ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', buyer_id: 'other-buyer', seller_id: 'other-seller', status: 'pending', payment_provider: 'cod' });
    updateRecord.mockResolvedValueOnce({ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', status: 'disputed' });
    const res = await request(buildApp('admin')).put('/api/orders/ea37b42b-1c3b-4095-8f13-dc801405f2f5').send({
      status: 'disputed',
      buyer_id: 'hacker',
      stripe_payment_intent_id: 'pi_attacker',
      reason: 'Buyer reported the seller never answered',
    });
    expect(res.status).toBe(200);
    const data = updateRecord.mock.calls[0][2];
    expect(data.status).toBe('disputed');
    expect(data.buyer_id).toBeUndefined();
    expect(data.stripe_payment_intent_id).toBeUndefined();
  });

  it('admin cannot mark an order paid or refunded, nor change it without a reason', async () => {
    for (const status of ['refunded', 'paid', 'confirmed']) {
      getRecord.mockResolvedValueOnce({ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', buyer_id: 'other-buyer', seller_id: 'other-seller', status: 'pending', payment_provider: 'cod' });
      const res = await request(buildApp('admin')).put('/api/orders/ea37b42b-1c3b-4095-8f13-dc801405f2f5').send({ status, reason: 'testing the table' });
      expect(res.status).toBe(403);
    }
    getRecord.mockResolvedValueOnce({ id: 'ea37b42b-1c3b-4095-8f13-dc801405f2f5', buyer_id: 'other-buyer', seller_id: 'other-seller', status: 'pending', payment_provider: 'cod' });
    const noReason = await request(buildApp('admin')).put('/api/orders/ea37b42b-1c3b-4095-8f13-dc801405f2f5').send({ status: 'disputed' });
    expect(noReason.status).toBe(422);
    expect(updateRecord).not.toHaveBeenCalled();
  });
});

describe('order responses never expose private direct-payment fields', () => {
  it('strips the order-link token hash and receipt key from the list', async () => {
    const order = { id: 'order-9', buyer_id: 'user-1', access_token_hash: 'abc', receipt_key: 'receipts/order-9/r.png' };
    mockPool.query.mockResolvedValueOnce({ rows: [order] });
    const res = await request(buildApp()).get('/api/orders/');
    expect(res.body.orders[0]).toEqual({ id: 'order-9', buyer_id: 'user-1', has_receipt: true });
  });
});
