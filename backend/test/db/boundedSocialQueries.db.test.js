'use strict';

/**
 * Audit NB-510 and NB-482, against a real Postgres:
 *  - GET /api/posts/:id/comments returns a bounded page of root comments with
 *    their replies, counts and reactions, and a cursor for the next page.
 *  - GET /api/friends/mutual reads only a bounded number of follows.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');
const posts = require('../../routes/posts');
const friends = require('../../routes/friends');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/posts', posts);
  app.use('/api/friends', friends);
  return app;
}

let app; let alice; let bob; let carol; let postId;
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });

beforeAll(async () => {
  app = buildApp();
  [alice, bob, carol] = [await createUser(), await createUser(), await createUser()];
  const res = await request(app).post('/api/posts').set(auth(alice)).send({ content: 'bounded comments' });
  expect(res.status).toBe(201);
  postId = res.body.id;
  // 25 root comments with increasing times; the first has two replies.
  const { rows } = await pool.query(
    `INSERT INTO comments (post_id, author_id, author_name, content, created_at)
     SELECT $1, $2, 'Bob', 'root ' || g, NOW() - INTERVAL '1 hour' + g * INTERVAL '1 second'
     FROM generate_series(1, 25) g RETURNING id, content`,
    [postId, bob.id],
  );
  const first = rows.find((r) => r.content === 'root 1');
  await pool.query(
    `INSERT INTO comments (post_id, author_id, author_name, content, parent_id, created_at)
     VALUES ($1, $2, 'Carol', 'reply a', $3, NOW() - INTERVAL '30 minutes'),
            ($1, $2, 'Carol', 'reply b', $3, NOW() - INTERVAL '29 minutes')`,
    [postId, carol.id, first.id],
  );
  await pool.query(
    `INSERT INTO comment_reactions (comment_id, user_id, reaction) VALUES ($1, $2, '🔥'), ($1, $3, '🔥')`,
    [first.id, alice.id, carol.id],
  );
});
afterAll(async () => { for (const u of [alice, bob, carol]) await deleteUser(u.id); });

describe('post comments are paged (NB-510)', () => {
  it('the first page has 20 roots in time order, replies under their root, and counts', async () => {
    const res = await request(app).get(`/api/posts/${postId}/comments?format=page`).set(auth(alice));
    expect(res.status).toBe(200);
    const roots = res.body.comments.filter((c) => !c.parent_id);
    expect(roots).toHaveLength(20);
    expect(roots.map((c) => c.content).slice(0, 3)).toEqual(['root 1', 'root 2', 'root 3']);
    // replies follow their root directly
    expect(res.body.comments.slice(0, 3).map((c) => c.content)).toEqual(['root 1', 'reply a', 'reply b']);
    expect(res.body.comments[0]).toMatchObject({ reply_count: 2, reaction_count: 2, top_reactions: ['🔥'], my_reaction: '🔥' });
    expect(res.body.comments[0].has_more).toBeUndefined();
    expect(res.body.next_cursor).toBe(roots[19].id);
  });

  it('the cursor gives the rest, then no cursor', async () => {
    const first = await request(app).get(`/api/posts/${postId}/comments?format=page`).set(auth(bob));
    const second = await request(app).get(`/api/posts/${postId}/comments?format=page&cursor=${first.body.next_cursor}`).set(auth(bob));
    expect(second.status).toBe(200);
    expect(second.body.comments.map((c) => c.content)).toEqual(['root 21', 'root 22', 'root 23', 'root 24', 'root 25']);
    expect(second.body.next_cursor).toBeNull();
    expect(second.body.comments[0].my_reaction).toBeNull();
  });

  it('limit is capped and the bare array still works for older clients', async () => {
    const res = await request(app).get(`/api/posts/${postId}/comments?limit=1000`).set(auth(alice));
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.filter((c) => !c.parent_id)).toHaveLength(25);
    const small = await request(app).get(`/api/posts/${postId}/comments?limit=2`).set(auth(alice));
    expect(small.body.map((c) => c.content)).toEqual(['root 1', 'reply a', 'reply b', 'root 2']);
  });

  it('refuses a cursor that is not a comment id', async () => {
    const res = await request(app).get(`/api/posts/${postId}/comments?cursor=1;drop`).set(auth(alice));
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.fields[0].field).toBe('cursor');
  });

  it('limit parsing: default 20, floor 1, cap 50', () => {
    expect(posts.commentPageLimit(undefined)).toBe(20);
    expect(posts.commentPageLimit('0')).toBe(20);
    expect(posts.commentPageLimit('abc')).toBe(20);
    expect(posts.commentPageLimit('7')).toBe(7);
    expect(posts.commentPageLimit('500')).toBe(posts.COMMENT_PAGE_MAX);
  });
});

describe('mutual friends are bounded (NB-482)', () => {
  it('suggests people who follow the same accounts and declares its bounds', async () => {
    await pool.query(
      `INSERT INTO follows (follower_id, followed_id) VALUES ($1, $3), ($2, $3) ON CONFLICT DO NOTHING`,
      [alice.id, bob.id, carol.id],
    );
    const res = await request(app).get('/api/friends/mutual').set(auth(alice));
    expect(res.status).toBe(200);
    const bobRow = res.body.find((r) => r.user_id === bob.id);
    expect(bobRow).toBeTruthy();
    expect(Number(bobRow.mutual_count)).toBe(1);
    expect(friends.MUTUAL_FOLLOWS_SCANNED).toBe(200);
    expect(friends.MUTUAL_FOLLOWERS_PER_ACCOUNT).toBe(500);
  });

  it('the newest-follows indexes exist (migrate126)', async () => {
    const { rows } = await pool.query(
      "SELECT indexname FROM pg_indexes WHERE tablename='follows' AND indexname IN ('idx_follows_follower_recent','idx_follows_followed_recent') ORDER BY 1",
    );
    expect(rows.map((r) => r.indexname)).toEqual(['idx_follows_followed_recent', 'idx_follows_follower_recent']);
  });
});
