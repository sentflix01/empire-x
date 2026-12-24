'use strict';

/**
 * 2026-12-18 audit, Medium batch 2 ("who can see what"), against a real
 * Postgres. Each test fails on the code before the fix.
 *  - NB-549: message search and pins leave out messages deleted for me.
 *  - NB-481: mutual friends leaves out blocked people and, for suggestions,
 *    people who turned off "appear in search".
 *  - NB-504: trending holds only public authors' posts and drops blocked
 *    authors per viewer; suggested people respect "appear in search"; polls
 *    follow the author's "who sees my posts".
 *  - NB-508: browsing profiles respects "appear in search" and blocks, at most 60.
 */
const request = require('supertest');
const express = require('express');

const { pool, createUser, accessToken, deleteUser } = require('./helpers');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/messages', require('../../routes/messages'));
  app.use('/api/friends', require('../../routes/friends'));
  app.use('/api/trending', require('../../routes/trending'));
  app.use('/api/polls', require('../../routes/polls'));
  app.use('/api/profiles', require('../../routes/profiles'));
  return app;
}
const auth = (user) => ({ Authorization: `Bearer ${accessToken(user.id)}` });
const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
const ids = (rows, key) => rows.map((r) => r[key]);

let app;
const users = [];
async function newUser() { const u = await createUser(); users.push(u); return u; }
const block = (a, b) => pool.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [a.id, b.id]);
const follow = (a, b) => pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [a.id, b.id]);
const setProfile = (u, sql) => pool.query(`UPDATE user_profiles SET ${sql} WHERE user_id = $1`, [u.id]);

beforeAll(() => { app = buildApp(); });
afterAll(async () => {
  const list = users.map((u) => u.id);
  await pool.query('DELETE FROM blocks WHERE blocker_id = ANY($1::uuid[]) OR blocked_id = ANY($1::uuid[])', [list]);
  for (const id of list) await deleteUser(id);
});

describe('NB-549 message search and pins follow "delete for me"', () => {
  test('a message I deleted for myself is not found or listed as pinned', async () => {
    const a = await newUser(); const b = await newUser();
    const conv = await one("INSERT INTO conversations (type, participant_ids) VALUES ('dm', $1) RETURNING id", [JSON.stringify([a.id, b.id])]);
    await pool.query('INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2), ($1, $3)', [conv.id, a.id, b.id]);
    const word = `zebra${Date.now()}`;
    const msg = await one('INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3) RETURNING id', [conv.id, a.id, `secret ${word}`]);
    await pool.query('INSERT INTO pinned_messages (conversation_id, message_id, pinned_by) VALUES ($1, $2, $3)', [conv.id, msg.id, a.id]);

    let res = await request(app).get('/api/messages/search').query({ q: word }).set(auth(b));
    expect(ids(res.body.messages, 'id')).toContain(msg.id);
    await pool.query('INSERT INTO message_hidden (user_id, message_id) VALUES ($1, $2)', [b.id, msg.id]);
    res = await request(app).get('/api/messages/search').query({ q: word }).set(auth(b));
    expect(ids(res.body.messages, 'id')).not.toContain(msg.id);
    expect(res.body.total).toBe(0);
    const pins = await request(app).get(`/api/messages/conversations/${conv.id}/pins`).set(auth(b));
    expect(ids(pins.body, 'message_id')).not.toContain(msg.id);
    // The other member still sees both.
    const pinsA = await request(app).get(`/api/messages/conversations/${conv.id}/pins`).set(auth(a));
    expect(ids(pinsA.body, 'message_id')).toContain(msg.id);
  });
});

describe('NB-481 mutual friends', () => {
  test('blocked people and people out of search are not suggested', async () => {
    const me = await newUser(); const shared = await newUser();
    const ok = await newUser(); const blocked = await newUser(); const hidden = await newUser();
    for (const u of [me, ok, blocked, hidden]) await follow(u, shared);
    await block(blocked, me);
    await setProfile(hidden, 'searchable = FALSE');
    const res = await request(app).get('/api/friends/mutual').set(auth(me));
    const list = ids(res.body, 'user_id');
    expect(list).toContain(ok.id);
    expect(list).not.toContain(blocked.id);
    expect(list).not.toContain(hidden.id);
  });
});

describe('NB-504 trending and polls', () => {
  test('trending shows public authors only and drops a blocked author for that viewer', async () => {
    const viewer = await newUser(); const pub = await newUser(); const fol = await newUser(); const blocker = await newUser();
    await setProfile(fol, "profile_visibility = 'followers'");
    const post = async (u, text) => (await one(
      'INSERT INTO posts (author_id, content, like_count, comment_count) VALUES ($1, $2, 900000000, 900000000) RETURNING id', [u.id, text],
    )).id;
    const pubPost = await post(pub, 'public trending');
    const folPost = await post(fol, 'followers trending');
    const blockPost = await post(blocker, 'blocker trending');
    await block(blocker, viewer);
    const res = await request(app).get('/api/trending').set(auth(viewer));
    const list = ids(res.body.trending_posts, 'id');
    expect(list).toContain(pubPost);
    expect(list).not.toContain(folPost);
    expect(list).not.toContain(blockPost);
    await pool.query('UPDATE posts SET like_count = 0, comment_count = 0 WHERE id = ANY($1::uuid[])', [[pubPost, folPost, blockPost]]);
  });

  test('suggested people leave out people out of search', async () => {
    const viewer = await newUser(); const hidden = await newUser();
    await setProfile(hidden, 'searchable = FALSE, follower_count = 900000000');
    const res = await request(app).get('/api/trending').set(auth(viewer));
    expect(ids(res.body.suggested_users, 'user_id')).not.toContain(hidden.id);
    await setProfile(hidden, 'follower_count = 0');
  });

  test('a followers-only poll cannot be voted on or read by a non-follower', async () => {
    const author = await newUser(); const stranger = await newUser(); const fan = await newUser();
    await setProfile(author, "profile_visibility = 'followers'");
    await follow(fan, author);
    const poll = await one(
      `INSERT INTO posts (author_id, content, post_type, poll_options) VALUES ($1, 'Which?', 'poll', $2) RETURNING id`,
      [author.id, JSON.stringify([{ id: 'a', text: 'A', vote_count: 0 }, { id: 'b', text: 'B', vote_count: 0 }])],
    );
    expect((await request(app).post(`/api/polls/${poll.id}/vote`).set(auth(stranger)).send({ option_id: 'a' })).status).toBe(404);
    expect((await request(app).get(`/api/polls/${poll.id}/results`).set(auth(stranger))).status).toBe(404);
    expect((await request(app).post(`/api/polls/${poll.id}/vote`).set(auth(fan)).send({ option_id: 'a' })).status).toBe(200);
  });
});

describe('NB-508 browsing profiles', () => {
  test('respects "appear in search" and blocks, and returns at most 60', async () => {
    const viewer = await newUser(); const hidden = await newUser(); const blocked = await newUser();
    await setProfile(hidden, 'searchable = FALSE');
    await block(viewer, blocked);
    const res = await request(app).get('/api/profiles').query({ sort: '-created_at', limit: 500 }).set(auth(viewer));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeLessThanOrEqual(60);
    const list = ids(res.body, 'user_id');
    expect(list).not.toContain(hidden.id);
    expect(list).not.toContain(blocked.id);
    // A lookup by id still works (chat headers, profile peek).
    const direct = await request(app).get('/api/profiles').query({ user_id: hidden.id, limit: 1 }).set(auth(viewer));
    expect(ids(direct.body, 'user_id')).toContain(hidden.id);
  });
});
