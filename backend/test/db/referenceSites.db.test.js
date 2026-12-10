'use strict';

/**
 * Reference-sites review (2026-12-10, note/2026-12-10-reference-sites-review), real Postgres:
 * - an item with sizes and colours needs one of each; the pick is checked against
 *   the saved item and shown in the order title;
 * - an item without choices orders as before.
 */
const request = require('supertest');
const express = require('express');
const crypto = require('crypto');
const { pool, createUser, createPublicBusiness, deleteUser } = require('./helpers');

const guest = (n) => ({ buyer_name: `Buyer ${n}`, buyer_phone: '+251911000777', buyer_email: `refsites-${n}-${Date.now()}@example.test` });

let app; let owner; let bizId; let siteId;

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/direct-orders', require('../../routes/directOrders'));
  owner = await createUser();
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
  await pool.query(`INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number) VALUES ($1,'mobile_money','telebirr','Shop','0911000777')`, [bizId]);
  const sections = [{ type: 'items', items: [
    { name: 'Linen shirt', price: '1,900 ETB', photo: 'https://example.test/shirt.jpg', optionsLabel: 'Size', options: 'S, M, L', options2Label: 'Colour', options2: 'Black, Navy' },
    { name: 'Netela scarf', price: '850 ETB' },
  ] }];
  const { rows } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, status, slug, sections) VALUES ($1,$2,'Shop','Business & Commerce','published',$3,$4) RETURNING id`,
    [owner.id, bizId, `refsites-${crypto.randomBytes(4).toString('hex')}`, JSON.stringify(sections)],
  );
  siteId = rows[0].id;
});
afterAll(async () => {
  await pool.query('DELETE FROM orders WHERE seller_id=$1', [owner.id]);
  await pool.query('DELETE FROM showrooms WHERE owner_id=$1', [owner.id]);
  await deleteUser(owner.id);
});

const ask = (item_title, extra, n) => request(app).post('/api/direct-orders/requests').send({ showroom_id: siteId, item_title, quantity: 1, ...guest(n), ...extra });

describe('sizes and colours on a website item', () => {
  it('needs one of each list', async () => {
    expect((await ask('Linen shirt', {}, 1)).status).toBe(422);
    const r = await ask('Linen shirt', { choices: { Size: 'M' } }, 2);
    expect(r.status).toBe(422);
    expect(r.body.error).toMatch(/colour/i);
  });

  it('refuses a value the item does not list', async () => {
    const r = await ask('Linen shirt', { choices: { Size: 'XXL', Colour: 'Black' } }, 3);
    expect(r.status).toBe(422);
    expect(r.body.error).toMatch(/XXL/);
  });

  it('puts the checked pick in the order title', async () => {
    const r = await ask('Linen shirt', { choices: { Size: 'm', Colour: 'navy' } }, 4);
    expect(r.status).toBe(201);
    expect(r.body.order.product_title).toBe('Linen shirt (Size: M · Colour: Navy)');
  });

  it('an item without choices orders as before, and stray choices are ignored', async () => {
    const r = await ask('Netela scarf', { choices: { Size: 'M' } }, 5);
    expect(r.status).toBe(201);
    expect(r.body.order.product_title).toBe('Netela scarf');
  });
});
