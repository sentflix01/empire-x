'use strict';

/**
 * QA D-21: an owner who published the same template several times got one
 * sitemap entry per copy ("fashion-clothing-store-1791392957485-9m28", …),
 * all with identical content. The sitemap now lists one URL per distinct
 * page and prefers the clean slug.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, deleteUser, tag } = require('./helpers');

let app; let owner; let other; let biz; let base;
const SECTIONS = '[{"type":"hero","title":"Same template"}]';

async function addSite(userId, businessId, { slug, title = 'Copy Shop', sections = SECTIONS, createdAgo = '0 minutes' }) {
  const { rows: [row] } = await pool.query(
    `INSERT INTO showrooms (owner_id, business_id, title, category, sections, status, slug, created_at)
     VALUES ($1, $2, $3, 'Business & Commerce', $4, 'published', $5, NOW() - $6::interval) RETURNING id, slug`,
    [userId, businessId, title, sections, slug, createdAgo],
  );
  return row;
}

beforeAll(async () => {
  app = express();
  app.use('/api/showrooms', require('../../routes/showrooms'));
  [owner, other] = [await createUser(), await createUser()];
  ({ businessId: biz } = await createPublicBusiness(owner.id));
  base = `copy-shop-${tag()}`;
});

afterAll(async () => {
  for (const u of [owner, other]) if (u) await deleteUser(u.id);
});

const slugsIn = (body) => body.map((r) => r.slug);

it('lists identical copies once and keeps the clean slug', async () => {
  // Timestamped copies are older, so "oldest wins" alone would pick the wrong one.
  await addSite(owner.id, biz, { slug: `${base}-1791392957485-9m28`, createdAgo: '3 days' });
  await addSite(owner.id, biz, { slug: `${base}-mi4k2x0qab7z`, createdAgo: '2 days' });
  await addSite(owner.id, biz, { slug: base, createdAgo: '1 day' });

  const res = await request(app).get('/api/showrooms/sitemap-data');
  expect(res.status).toBe(200);
  const mine = slugsIn(res.body).filter((s) => s && s.startsWith(base));
  expect(mine).toEqual([base]);
});

it('keeps copies whose content differs', async () => {
  const edited = `${base}-edited`;
  await addSite(owner.id, biz, { slug: edited, sections: '[{"type":"hero","title":"Edited by the owner"}]' });
  const res = await request(app).get('/api/showrooms/sitemap-data');
  expect(slugsIn(res.body)).toEqual(expect.arrayContaining([base, edited]));
});

it('keeps the same template published by different owners', async () => {
  const { rows: [b2] } = await pool.query(
    "INSERT INTO businesses (owner_id, business_name, business_category, visibility) VALUES ($1, 'Other Shop', 'shop', 'public') RETURNING id",
    [other.id],
  );
  const theirs = `${base}-other-owner`;
  await addSite(other.id, b2.id, { slug: theirs });
  const res = await request(app).get('/api/showrooms/sitemap-data');
  expect(slugsIn(res.body)).toEqual(expect.arrayContaining([base, theirs]));
});
