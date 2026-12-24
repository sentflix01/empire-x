'use strict';

/**
 * The ranked home feed (GET /api/posts?feed=true) against real Postgres
 * (audit NB-013): it scores only a bounded window of recent posts, then
 * continues with every older post newest first by keyset, so paging through
 * the whole feed shows each post exactly once.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const { RANKED_POOL, RANKED_WINDOW_HOURS } = require('../../routes/posts');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/posts', require('../../routes/posts'));
  return app;
}

let app; let author; let viewer;
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });

/** Every page of the feed, with the cursors used. */
async function wholeFeed(headers, limit = 50) {
  const posts = []; const cursors = [];
  let cursor;
  for (let i = 0; i < 200; i++) {
    const res = await request(app).get('/api/posts').query({ feed: 'true', limit, ...(cursor ? { cursor } : {}) }).set(headers);
    expect(res.status).toBe(200);
    posts.push(...res.body.posts);
    cursor = res.body.next_cursor;
    if (!cursor) return { posts, cursors };
    cursors.push(cursor);
  }
  throw new Error('feed did not end');
}

let recent; let old; let crowdIds;

beforeAll(async () => {
  app = buildApp();
  [author, viewer] = [await createUser(), await createUser()];
  // Three posts from today, and three older than the ranked window, one of
  // them very popular.
  recent = (await pool.query(
    `INSERT INTO posts (author_id, content, created_at)
     SELECT $1, 'feed ranking recent ' || g, NOW() - (g || ' hours')::interval FROM generate_series(1, 3) g RETURNING id`,
    [author.id],
  )).rows.map((r) => r.id);
  old = (await pool.query(
    `INSERT INTO posts (author_id, content, created_at, like_count)
     SELECT $1, 'feed ranking old ' || g, NOW() - ((${RANKED_WINDOW_HOURS} + 24 * g) || ' hours')::interval,
            CASE WHEN g = 1 THEN 5000 ELSE 0 END
     FROM generate_series(1, 3) g RETURNING id`,
    [author.id],
  )).rows.map((r) => r.id);
});
afterAll(async () => { for (const u of [author, viewer]) await deleteUser(u.id); });

describe('GET /api/posts?feed=true', () => {
  it('shows recent posts ranked first, then older posts newest first, each once', async () => {
    const { posts, cursors } = await wholeFeed(auth(viewer));
    const ids = posts.map((p) => p.id);
    expect(ids).toHaveLength(new Set(ids).size);
    const pos = (id) => ids.indexOf(id);
    for (const id of [...recent, ...old]) expect(pos(id)).toBeGreaterThanOrEqual(0);
    // A popular old post no longer outranks the window; older posts come newest first.
    expect(Math.max(...recent.map(pos))).toBeLessThan(Math.min(...old.map(pos)));
    expect(pos(old[0])).toBeLessThan(pos(old[1]));
    expect(pos(old[1])).toBeLessThan(pos(old[2]));
    expect(posts.every((p) => !('feed_cursor_us' in p))).toBe(true);
    expect(cursors.every((c) => typeof c === 'string')).toBe(true);
  });

  it(`scores at most ${RANKED_POOL} posts and still reaches every post after them`, async () => {
    const crowd = await createUser();
    try {
      crowdIds = (await pool.query(
        `INSERT INTO posts (author_id, content, created_at)
         SELECT $1, 'feed ranking crowd ' || g, NOW() - (g || ' seconds')::interval
         FROM generate_series(1, ${RANKED_POOL + 20}) g RETURNING id`,
        [crowd.id],
      )).rows.map((r) => r.id);
      const { posts, cursors } = await wholeFeed(auth(viewer), 20);
      const ids = posts.map((p) => p.id);
      expect(ids).toHaveLength(new Set(ids).size);
      for (const id of [...crowdIds, ...recent, ...old]) expect(ids).toContain(id);
      expect(cursors.some((c) => c.startsWith('k|'))).toBe(true);
    } finally {
      await deleteUser(crowd.id);
    }
  });

  it('rejects a malformed keyset cursor', async () => {
    for (const cursor of ['k|abc|x', 'k|123|not-a-uuid', 'k|']) {
      expect((await request(app).get('/api/posts').query({ feed: 'true', cursor })).status).toBe(400);
    }
  });
});
