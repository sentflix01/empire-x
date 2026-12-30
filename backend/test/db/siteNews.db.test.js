'use strict';

/** The Latest news section opens the owner's newest posts to visitors, and nothing else (DECISIONS 2026-12-24). */
const request = require('supertest');
const express = require('express');
const { pool, createUser, createPublicBusiness, addBusinessProfileReadFirst, accessToken, deleteUser } = require('./helpers');

const app = express();
app.use(express.json());
app.use('/api/showrooms', require('../../routes/showrooms'));

let owner; let other; let site;
const news = (id = site.siteId) => request(app).get(`/api/showrooms/${id}/news`);
const post = (content, minutesAgo, extra = {}) => pool.query(
  `INSERT INTO posts (author_id, content, post_type, image_url, showroom_id, removed_at, created_at)
   VALUES ($1,$2,$3,$4,$5,$6, NOW() - make_interval(mins => $7))`,
  [extra.author ?? owner.id, content, extra.type ?? 'text', extra.image ?? null, extra.showroom ?? null, extra.removed ? new Date() : null, minutesAgo],
);

beforeAll(async () => {
  owner = await createUser();
  other = await createUser();
  site = await createPublicBusiness(owner.id);
  await pool.query(`UPDATE showrooms SET sections = '[{"type":"hero"},{"type":"latest_news"}]' WHERE id = $1`, [site.siteId]);
  await post('oldest', 50);
  await post('three', 40, { image: 'https://example.test/a.jpg' });
  await post('two', 30);
  await post('x'.repeat(700), 20);
  await post('a poll', 10, { type: 'poll' });
  await post('taken down', 9, { removed: true });
  await post('our site is live', 8, { showroom: site.siteId });
  await post('someone else', 7, { author: other.id });
});
afterAll(async () => { for (const u of [owner, other]) await deleteUser(u.id); });

describe('GET /api/showrooms/:id/news', () => {
  it('gives a guest the 3 newest posts, without polls, removed posts or announcements', async () => {
    const res = await news();
    expect(res.status).toBe(200);
    expect(res.body.posts.map((p) => p.content)).toEqual([`${'x'.repeat(600)}…`, 'two', 'three']);
    expect(Object.keys(res.body.posts[0]).sort()).toEqual(['content', 'created_at', 'id', 'image_url']);
  });

  it('gives nothing while the owner limits who sees their posts', async () => {
    await pool.query(`INSERT INTO user_profiles (user_id, display_name, profile_visibility) VALUES ($1,'Owner','followers') ON CONFLICT DO NOTHING`, [owner.id]);
    await pool.query(`UPDATE user_profiles SET profile_visibility='followers' WHERE user_id=$1`, [owner.id]);
    expect((await news()).body.posts).toEqual([]);
    await pool.query(`UPDATE user_profiles SET profile_visibility='public' WHERE user_id=$1`, [owner.id]);
    expect((await news()).body.posts).toHaveLength(3);
  });

  it("follows the owner's own profile, not a business profile added later", async () => {
    await pool.query(`UPDATE user_profiles SET profile_visibility='private' WHERE user_id=$1`, [owner.id]);
    await addBusinessProfileReadFirst(owner.id);
    expect((await news()).body.posts).toEqual([]);
    await pool.query(`DELETE FROM user_profiles WHERE user_id=$1 AND profile_type='business'`, [owner.id]);
    await pool.query(`UPDATE user_profiles SET profile_visibility='public' WHERE user_id=$1`, [owner.id]);
  });

  it('refuses a site without the section, a draft, and a private business for guests', async () => {
    const set = (sql) => pool.query(`UPDATE showrooms SET ${sql} WHERE id=$1`, [site.siteId]);
    await set(`sections='[{"type":"hero"}]'`);
    expect((await news()).status).toBe(404);
    await set(`sections='[{"type":"latest_news"}]', status='draft'`);
    expect((await news()).status).toBe(404);
    await set(`status='published'`);
    await pool.query(`UPDATE businesses SET visibility='private' WHERE id=(SELECT business_id FROM showrooms WHERE id=$1)`, [site.siteId]);
    expect((await news()).status).toBe(401);
    expect((await news().set({ Authorization: `Bearer ${accessToken(other.id)}` })).status).toBe(200);
  });
});
