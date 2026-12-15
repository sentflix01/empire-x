'use strict';

/**
 * Template photos are examples only (owner decision 10 Dec 2026): a website
 * that still holds a sample photo (marked nb-sample=1) is never published.
 * The draft is kept, the answer names where each photo is, and publishing
 * works once the owner replaces or removes them.
 */
const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');
const { pool, createUser, createPublicBusiness, accessToken, deleteUser, tag } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  app.use('/api/showrooms', require('../../routes/showrooms'));
  app.use('/api/businesses/:businessId', require('../../routes/publishAcknowledgements'));
  return app;
}

const SAMPLE = 'https://images.unsplash.com/photo-1?auto=format&fit=crop&w=1200&q=82&nb-sample=1';
const OWN = 'https://cdn.example/my-shirt.jpg';
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const site = (photo) => JSON.stringify([
  { type: 'hero', title: 'Selam Clothes' },
  { type: 'gallery', galleryImages: [{ url: photo }] },
  { type: 'contact' },
]);

let app; let owner; let bizId;

beforeAll(async () => {
  app = buildApp();
  owner = await createUser();
  ({ businessId: bizId } = await createPublicBusiness(owner.id));
  await pool.query('DELETE FROM showrooms WHERE owner_id = $1', [owner.id]);
});

afterAll(async () => { await deleteUser(owner.id); });

const status = async (id) => (await pool.query('SELECT status FROM showrooms WHERE id=$1', [id])).rows[0].status;

describe('sample photos block publishing', () => {
  let siteId;

  it('keeps a new site as a draft and names the photo', async () => {
    const res = await request(app).post('/api/showrooms').set(auth(owner)).send({
      title: `Selam Clothes ${tag()}`, category: 'Business & Commerce', business_id: bizId,
      status: 'published', sections: site(SAMPLE),
    });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: 'sample_photos', photos: ['Photos'] });
    siteId = res.body.draftId;
    expect(await status(siteId)).toBe('draft');
  });

  it('refuses again on update, still saving the draft edits', async () => {
    const res = await request(app).put(`/api/showrooms/${siteId}`).set(auth(owner)).send({
      status: 'published', title: 'Selam Clothes Shop', sections: site(SAMPLE),
    });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('sample_photos');
    const { rows } = await pool.query('SELECT status, title FROM showrooms WHERE id=$1', [siteId]);
    expect(rows[0]).toEqual({ status: 'draft', title: 'Selam Clothes Shop' });
  });

  it('publishes once the owner uses their own photo, and a live site cannot take a sample photo back', async () => {
    let res = await request(app).put(`/api/showrooms/${siteId}`).set(auth(owner)).send({ status: 'published', sections: site(OWN) });
    if (res.status === 409 && res.body.error === 'acknowledgement_required') {
      await request(app).post(`/api/businesses/${bizId}/acknowledgements`).set(auth(owner)).send({ topics: res.body.missing });
      res = await request(app).put(`/api/showrooms/${siteId}`).set(auth(owner)).send({ status: 'published', sections: site(OWN) });
    }
    expect(res.status).toBe(200);
    expect(await status(siteId)).toBe('published');
    const back = await request(app).put(`/api/showrooms/${siteId}`).set(auth(owner)).send({ sections: site(SAMPLE) });
    expect(back.status).toBe(409);
    expect(back.body.error).toBe('sample_photos');
    expect(await status(siteId)).toBe('published');
    const { rows } = await pool.query('SELECT sections FROM showrooms WHERE id=$1', [siteId]);
    expect(JSON.stringify(rows[0].sections)).not.toContain('nb-sample=1');
  });

  // Ninth review (11 Dec 2026): the share picture must not stay a sample either.
  it('refuses a sample share picture, and takes the site once it is cleared', async () => {
    const res = await request(app).put(`/api/showrooms/${siteId}`).set(auth(owner)).send({ sections: site(OWN), cover_image: SAMPLE });
    expect(res.status).toBe(409);
    expect(res.body.photos).toEqual(['Share picture (from the top photo, About or the gallery)']);
    const ok = await request(app).put(`/api/showrooms/${siteId}`).set(auth(owner)).send({ sections: site(OWN), cover_image: null });
    expect(ok.status).toBe(200);
  });
});
