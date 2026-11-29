'use strict';

/**
 * Business & Commerce checkout against a real Postgres (audit 2026-11-27,
 * F-003 to F-006): one order for a whole cart from one shop, coupon codes,
 * pickup or delivery zones with fees, product options with their own stock,
 * and the coupon counted once when the seller confirms payment.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  app.use('/api/businesses/:businessId/delivery', require('../../routes/businessDelivery'));
  app.use('/api/variants', require('../../routes/variants'));
  return app;
}

const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const buyer = (extra = {}) => ({ buyer_name: 'Guest Buyer', buyer_phone: '+251911000444', buyer_email: `guest-${tag()}@example.test`, ...extra });

let app; let seller; let other; let shop; let otherShop; let teff; let oil; let dress; let sizeM; let sizeL; let zoneBole;

async function product(ownerId, businessId, title, price, stock = 10) {
  const { rows: [p] } = await pool.query(
    `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category) VALUES ($1,$2,$3,$4,'ETB',$5,'active','general') RETURNING id`,
    [ownerId, businessId, `${title} ${tag()}`, price, stock],
  );
  return p.id;
}

beforeAll(async () => {
  app = buildApp();
  seller = await createUser();
  other = await createUser();
  shop = await createPublicBusiness(seller.id);
  otherShop = await createPublicBusiness(other.id);
  for (const b of [shop.businessId, otherShop.businessId]) {
    await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','Shop','0911000999')`, [b]);
  }
  teff = await product(seller.id, shop.businessId, 'Teff flour', 950);
  oil = await product(seller.id, shop.businessId, 'Cooking oil', 780);
  dress = await product(seller.id, shop.businessId, 'Dress', 2400, 10);
  const v = await request(app).post(`/api/variants/product/${dress}`).set(auth(seller)).send({ name: 'Size', value: 'M', stock: 2 });
  expect(v.status).toBe(201);
  sizeM = v.body.id;
  const l = await request(app).post(`/api/variants/product/${dress}`).set(auth(seller)).send({ name: 'Size', value: 'L', stock: 5, price: 2600 });
  sizeL = l.body.id;
  await pool.query(`INSERT INTO coupons (seller_id, code, discount_type, discount_value, min_order, usage_limit) VALUES ($1,'NEW15','percentage',15,1000,5)`, [seller.id]);
  await pool.query(`INSERT INTO coupons (seller_id, code, discount_type, discount_value) VALUES ($1,'OTHER10','fixed',10)`, [other.id]);
  const d = await request(app).put(`/api/businesses/${shop.businessId}/delivery`).set(auth(seller))
    .send({ pickup_enabled: true, zones: [{ name: 'Bole', fee: 80, free_over: 2000, eta_text: '1–2 hours' }, { name: 'Other areas', fee: 150 }] });
  expect(d.status).toBe(200);
  zoneBole = d.body.zones.find((z) => z.name === 'Bole').id;
});

afterAll(async () => {
  for (const u of [seller, other]) {
    await pool.query('DELETE FROM orders WHERE seller_id=$1', [u.id]);
    await pool.query('DELETE FROM products WHERE seller_id=$1', [u.id]);
    await deleteUser(u.id);
  }
});

describe('owner delivery settings', () => {
  it('only the owner can read or change them, and bad input is refused', async () => {
    expect((await request(app).get(`/api/businesses/${shop.businessId}/delivery`).set(auth(other))).status).toBe(403);
    const bad = await request(app).put(`/api/businesses/${shop.businessId}/delivery`).set(auth(seller)).send({ pickup_enabled: false, zones: [] });
    expect(bad.status).toBe(422);
    const neg = await request(app).put(`/api/businesses/${shop.businessId}/delivery`).set(auth(seller)).send({ pickup_enabled: true, zones: [{ name: 'X', fee: -1 }] });
    expect(neg.status).toBe(422);
    const mine = await request(app).get(`/api/businesses/${shop.businessId}/delivery`).set(auth(seller));
    expect(mine.body).toMatchObject({ pickup_enabled: true });
    expect(mine.body.zones.map((z) => z.name)).toEqual(['Bole', 'Other areas']);
  });

  it('buyers see the zones and options in checkout-info', async () => {
    const res = await request(app).get('/api/direct-orders/checkout-info').query({ product_id: dress });
    expect(res.status).toBe(200);
    expect(res.body.features).toMatchObject({ coupons: true, variants: true, delivery: true, multi_item: true });
    expect(res.body.delivery.zones).toHaveLength(2);
    expect(res.body.options.map((o) => o.value).sort()).toEqual(['L', 'M']);
  });
});

describe('quote: the full price before ordering', () => {
  it('adds a delivery fee, applies a coupon and the free-delivery threshold after the discount', async () => {
    const q = await request(app).post('/api/direct-orders/quote').send({
      items: [{ product_id: teff, quantity: 2 }, { product_id: oil, quantity: 1 }], coupon_code: 'new15', delivery_method: 'delivery', delivery_zone_id: zoneBole,
    });
    expect(q.status).toBe(200);
    // 2×950 + 780 = 2680; 15% = 402; 2278 ≥ 2000 → free delivery.
    expect(q.body).toMatchObject({ subtotal: 2680, discount: 402, coupon_code: 'NEW15', delivery_fee: 0, delivery_zone: 'Bole', total: 2278 });
    const small = await request(app).post('/api/direct-orders/quote').send({ product_id: oil, quantity: 1, delivery_method: 'delivery', delivery_zone_id: zoneBole });
    expect(small.body).toMatchObject({ subtotal: 780, delivery_fee: 80, total: 860 });
  });

  it('refuses another seller\'s code, a code under its minimum, items from two shops, and a missing option', async () => {
    const otherCode = await request(app).post('/api/direct-orders/quote').send({ product_id: teff, coupon_code: 'OTHER10' });
    expect(otherCode.body.code).toBe('COUPON_INVALID');
    const minimum = await request(app).post('/api/direct-orders/quote').send({ product_id: oil, coupon_code: 'NEW15' });
    expect(minimum.body.code).toBe('COUPON_MINIMUM');
    const otherProduct = otherShop.productId;
    const mixed = await request(app).post('/api/direct-orders/quote').send({ items: [{ product_id: teff }, { product_id: otherProduct }] });
    expect(mixed.body.code).toBe('MIXED_SHOPS');
    const noOption = await request(app).post('/api/direct-orders/quote').send({ product_id: dress });
    expect(noOption.body.code).toBe('OPTION_REQUIRED');
  });

  it('a shop with delivery areas needs pickup or an area: no address without the fee (review 2026-11-29)', async () => {
    const res = await request(app).post('/api/direct-orders').send(buyer({ product_id: oil, quantity: 1, delivery_address: 'Bole, near Edna Mall' }));
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('DELIVERY_REQUIRED');
  });

  it('never takes a price from the browser', async () => {
    const q = await request(app).post('/api/direct-orders/quote').send({ product_id: oil, quantity: 1, unit_price: 1, total: 1 });
    expect(q.body.total).toBe(780);
  });
});

describe('ordering', () => {
  it('a cart from one shop becomes one order with line items, holds stock, and needs an address for delivery', async () => {
    const noAddress = await request(app).post('/api/direct-orders/cart').send(buyer({
      items: [{ product_id: teff, quantity: 1 }, { product_id: dress, variant_id: sizeL, quantity: 1 }], delivery_method: 'delivery', delivery_zone_id: zoneBole,
    }));
    expect(noAddress.status).toBe(422);

    const res = await request(app).post('/api/direct-orders/cart').send(buyer({
      items: [{ product_id: teff, quantity: 1 }, { product_id: dress, variant_id: sizeL, quantity: 1 }],
      delivery_method: 'delivery', delivery_zone_id: zoneBole, delivery_address: 'Bole, near Edna Mall',
    }));
    expect(res.status).toBe(201);
    // 950 + 2600 (size L price) = 3550 ≥ 2000 → free delivery.
    expect(res.body.order).toMatchObject({ status: 'awaiting_payment', item_count: 2, delivery_method: 'delivery', delivery_zone_name: 'Bole' });
    expect(Number(res.body.order.total_price)).toBe(3550);
    expect(res.body.order.items.map((i) => i.variant_label)).toEqual([null, 'Size: L']);
    const { rows: items } = await pool.query('SELECT quantity, line_total FROM order_items WHERE order_id=$1 ORDER BY line_total', [res.body.order.id]);
    expect(items.map((i) => Number(i.line_total))).toEqual([950, 2600]);
    const { rows: [l] } = await pool.query('SELECT stock FROM product_variants WHERE id=$1', [sizeL]);
    expect(l.stock).toBe(4);
  });

  it('refuses more of an option than is in stock', async () => {
    const res = await request(app).post('/api/direct-orders').send(buyer({ product_id: dress, variant_id: sizeM, quantity: 3 }));
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('OUT_OF_STOCK');
  });

  it('a coupon lowers the order and is counted once, when the seller confirms payment', async () => {
    const res = await request(app).post('/api/direct-orders').send(buyer({ product_id: teff, quantity: 2, coupon_code: 'NEW15', delivery_method: 'pickup' }));
    expect(res.status).toBe(201);
    expect(res.body.order).toMatchObject({ coupon_code: 'NEW15', delivery_method: 'pickup' });
    expect(Number(res.body.order.discount_amount)).toBe(285);
    expect(Number(res.body.order.total_price)).toBe(1615);
    const before = (await pool.query(`SELECT usage_count FROM coupons WHERE seller_id=$1 AND code='NEW15'`, [seller.id])).rows[0].usage_count;
    expect(before).toBe(0);
    const confirm = await request(app).post(`/api/direct-orders/${res.body.order.id}/confirm-payment`).set(auth(seller));
    expect(confirm.status).toBe(200);
    await request(app).post(`/api/direct-orders/${res.body.order.id}/confirm-payment`).set(auth(seller));
    const after = (await pool.query(`SELECT usage_count FROM coupons WHERE seller_id=$1 AND code='NEW15'`, [seller.id])).rows[0].usage_count;
    expect(after).toBe(1);
  });

  it('shows line items to the buyer\'s private link and to the seller, not to others', async () => {
    const res = await request(app).post('/api/direct-orders/cart').send(buyer({ items: [{ product_id: teff }, { product_id: oil }], delivery_method: 'pickup' }));
    const link = await request(app).get(`/api/direct-orders/link/${res.body.access_token}`);
    expect(link.body.order.items).toHaveLength(2);
    expect((await request(app).get(`/api/direct-orders/${res.body.order.id}/items`).set(auth(seller))).body.items).toHaveLength(2);
    expect((await request(app).get(`/api/direct-orders/${res.body.order.id}/items`).set(auth(other))).status).toBe(404);
  });

  it('releases option stock when an open order expires or is cancelled', async () => {
    const res = await request(app).post('/api/direct-orders').send(buyer({ product_id: dress, variant_id: sizeM, quantity: 1, delivery_method: 'pickup' }));
    expect(res.status).toBe(201);
    expect((await pool.query('SELECT stock FROM product_variants WHERE id=$1', [sizeM])).rows[0].stock).toBe(1);
    const { releaseOrderInventory } = require('../../services/orderInventory');
    await releaseOrderInventory(pool, [res.body.order.id]);
    expect((await pool.query('SELECT stock FROM product_variants WHERE id=$1', [sizeM])).rows[0].stock).toBe(2);
  });
});
