'use strict';

/**
 * 2026-12-18 audit, Medium batch 12, against a real Postgres. Each test fails
 * on the code before the fix.
 *  - NB-477: a buyer can review every item of a paid cart order, not only the
 *            first one.
 *  - NB-478: product reviews come a page at a time with a cursor.
 *  - NB-512: a post links at most 10 hashtags, in one statement; trending
 *            counts different people in the last 7 days.
 */
const express = require('express');
const request = require('supertest');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');

const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });
let app; let seller; let buyer; let shop; let second;
const people = [];

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/reviews', require('../../routes/reviews'));
  app.use('/api/hashtags', require('../../routes/hashtags'));
  seller = await createUser();
  buyer = await createUser();
  shop = await createPublicBusiness(seller.id);
  ({ rows: [{ id: second }] } = await pool.query(
    `INSERT INTO products (seller_id, business_id, title, price, currency, stock, status, category)
     VALUES ($1, $2, $3, 90, 'ETB', 10, 'active', 'food') RETURNING id`,
    [seller.id, shop.businessId, `Second item ${tag()}`],
  ));
});

afterAll(async () => {
  for (const u of [seller, buyer, ...people]) if (u) await deleteUser(u.id);
});

describe('NB-477: every item of a paid cart order can be reviewed', () => {
  it('accepts a review of the second item, which only order_items names', async () => {
    const { rows: [order] } = await pool.query(
      `INSERT INTO orders (buyer_id, seller_id, product_id, product_title, total_price, status)
       VALUES ($1, $2, $3, 'Cart order', 340, 'completed') RETURNING id`,
      [buyer.id, seller.id, shop.productId],
    );
    await pool.query(
      `INSERT INTO order_items (order_id, product_id, title, quantity, unit_price, line_total)
       VALUES ($1, $2, 'First', 1, 250, 250), ($1, $3, 'Second', 1, 90, 90)`,
      [order.id, shop.productId, second],
    );
    const res = await request(app).post('/api/reviews').set(auth(buyer)).send({ product_id: second, rating: 5, comment: 'Also good' });
    expect(res.status).toBe(201);
    expect(res.body.order_id).toBe(order.id);
  });
});

describe('NB-478: product reviews are paged', () => {
  it('returns 20 by default and a cursor that leads to the rest, newest first', async () => {
    // 25 reviews by 25 buyers (one review per person and product).
    for (let i = 0; i < 25; i++) {
      const u = await createUser();
      people.push(u);
      await pool.query(
        `INSERT INTO reviews (product_id, reviewer_id, rating, comment, created_at)
         VALUES ($1, $2, 4, $3, NOW() - make_interval(mins => $4))`,
        [shop.productId, u.id, `review ${i}`, i],
      );
    }
    const legacy = await request(app).get(`/api/reviews/product/${shop.productId}`);
    expect(Array.isArray(legacy.body)).toBe(true);
    expect(legacy.body).toHaveLength(20);

    const first = await request(app).get(`/api/reviews/product/${shop.productId}?paged=1`);
    expect(first.body.reviews).toHaveLength(20);
    expect(first.body.reviews[0].comment).toBe('review 0');
    expect(first.body.next_cursor).toEqual(expect.any(String));
    const rest = await request(app).get(`/api/reviews/product/${shop.productId}?cursor=${encodeURIComponent(first.body.next_cursor)}`);
    expect(rest.body.reviews.map((r) => r.comment)).toEqual(['review 20', 'review 21', 'review 22', 'review 23', 'review 24']);
    expect(rest.body.next_cursor).toBeNull();
    expect((await request(app).get(`/api/reviews/product/${shop.productId}?cursor=nonsense`)).status).toBe(400);
    expect((await request(app).get(`/api/reviews/product/${shop.productId}?paged=1&limit=500`)).body.reviews).toHaveLength(25);
  });

  it('gives a signed-in person their own review, wherever it is in the list', async () => {
    const mine = await request(app).get(`/api/reviews/product/${shop.productId}/mine`).set(auth(people[24]));
    expect(mine.body.comment).toBe('review 24');
    const none = await request(app).get(`/api/reviews/product/${shop.productId}/mine`).set(auth(seller));
    expect(none.body).toBeNull();
  });
});

describe('NB-512: hashtags', () => {
  const t = `b12${tag()}`.toLowerCase().replace(/[^a-z0-9_]/g, '');
  afterAll(async () => { await pool.query(`DELETE FROM hashtags WHERE name LIKE $1`, [`${t}%`]); });

  it('links at most 10 hashtags of a post', async () => {
    const { syncHashtags } = require('../../routes/hashtags');
    const content = Array.from({ length: 25 }, (_, i) => `#${t}x${i}`).join(' ');
    const { rows: [post] } = await pool.query('INSERT INTO posts (author_id, content) VALUES ($1, $2) RETURNING id', [buyer.id, content]);
    await syncHashtags(post.id, content);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM post_hashtags WHERE post_id = $1', [post.id]);
    expect(rows[0].n).toBe(10);
  });

  it('trending ranks a tag used by several people above one posted many times by one account', async () => {
    const { syncHashtags } = require('../../routes/hashtags');
    const spam = `${t}spam`; const real = `${t}real`;
    for (let i = 0; i < 12; i++) {
      const { rows: [p] } = await pool.query('INSERT INTO posts (author_id, content) VALUES ($1, $2) RETURNING id', [seller.id, `#${spam}`]);
      await syncHashtags(p.id, `#${spam}`);
    }
    for (const u of people.slice(0, 3)) {
      const { rows: [p] } = await pool.query('INSERT INTO posts (author_id, content) VALUES ($1, $2) RETURNING id', [u.id, `#${real}`]);
      await syncHashtags(p.id, `#${real}`);
    }
    const res = await request(app).get('/api/hashtags/trending');
    const names = res.body.map((h) => h.name);
    expect(names.indexOf(real)).toBeGreaterThanOrEqual(0);
    expect(names.indexOf(real)).toBeLessThan(names.indexOf(spam));
    expect(res.body.find((h) => h.name === real)).toMatchObject({ people: 3, post_count: 3 });
  });
});
