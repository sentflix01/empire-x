'use strict';

/**
 * QA pass 3, the low feed, story and website items (T-10, T-16, T-17, T-19, T-20; DECISIONS 2026-12-28), real Postgres:
 * - T-10: people lists leave out blocked, banned and "not in search" people;
 * - T-16: votes at the same moment are all counted; polls follow the post's visibility and blocks;
 * - T-17: one view per person; story replies hide blocked people and come in pages;
 * - T-19: a taken address or a bad id gets a clear answer, never a database error;
 * - T-20: comments come in pages, with cursors.
 */
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn().mockResolvedValue(undefined) }));

const request = require('supertest');
const express = require('express');
const { randomUUID } = require('crypto');
const { pool, createUser, accessToken, deleteUser, tag } = require('./helpers');

let app;
const users = [];
const make = async () => { const u = await createUser(); users.push(u); return u; };
const api = (method, path, u) => request(app)[method](`/api${path}`).set({ Authorization: `Bearer ${accessToken(u.id)}` });
const block = (a, b) => pool.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)', [a.id, b.id]);
const follow = (a, b) => pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2)', [a.id, b.id]);
const profile = (u, column, value) => pool.query(`UPDATE user_profiles SET ${column} = $2 WHERE user_id = $1`, [u.id, value]);
const makePost = async (author, fields = {}) => {
  const { rows: [post] } = await pool.query(
    'INSERT INTO posts (author_id, content, post_type, poll_options) VALUES ($1, $2, $3, $4) RETURNING id',
    [author.id, 'Which one?', fields.options ? 'poll' : 'text', fields.options ? JSON.stringify(fields.options) : null],
  );
  return post.id;
};

beforeAll(() => {
  app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.realOnly = req.get('x-real-only') === '1'; next(); });
  app.use('/api/friends', require('../../routes/friends'));
  app.use('/api/polls', require('../../routes/polls'));
  app.use('/api/posts', require('../../routes/posts'));
  app.use('/api/stories', require('../../routes/stories'));
  app.use('/api/showrooms', require('../../routes/showrooms'));
});
afterAll(async () => { for (const u of users) await deleteUser(u.id); });

describe('T-10: people who follow the same accounts', () => {
  it('leaves out blocked, banned and "not in search" people, and keeps someone I follow and who follows me', async () => {
    const [me, star, ok, blocked, blocker, banned, hidden, hiddenFriend] = await Promise.all(Array.from({ length: 8 }, make));
    for (const u of [me, ok, blocked, blocker, banned, hidden]) await follow(u, star);
    await follow(me, hiddenFriend); await follow(hiddenFriend, me);
    await block(me, blocked); await block(blocker, me);
    await pool.query('UPDATE users SET is_banned = TRUE WHERE id = $1', [banned.id]);
    await profile(hidden, 'searchable', false); await profile(hiddenFriend, 'searchable', false);
    const { body } = await api('get', '/friends/mutual', me).expect(200);
    expect(body.map((p) => p.user_id).sort()).toEqual([ok.id, hiddenFriend.id].sort());
    expect(body.find((p) => p.user_id === ok.id)).toMatchObject({ is_following: false });
    expect(Number(body.find((p) => p.user_id === ok.id).mutual_count)).toBe(1);
  });

  it('leaves demo people out in Real mode, whether they share a follow or follow me back', async () => {
    const [me, star, real, demoShared, demoFriend] = await Promise.all(Array.from({ length: 5 }, make));
    for (const u of [me, real, demoShared]) await follow(u, star);
    await follow(me, demoFriend); await follow(demoFriend, me);
    await pool.query('UPDATE users SET is_demo = TRUE WHERE id = ANY($1::uuid[])', [[demoShared.id, demoFriend.id]]);
    const list = async (real1) => (await api('get', '/friends/mutual', me).set('x-real-only', real1).expect(200)).body.map((p) => p.user_id).sort();
    expect(await list('1')).toEqual([real.id]);
    expect(await list('0')).toEqual([real.id, demoShared.id, demoFriend.id].sort());
  });
});

describe('T-16: polls', () => {
  const options = [{ id: '1', text: 'Tea', vote_count: 0 }, { id: '2', text: 'Coffee', vote_count: 0 }];

  it('counts every vote when 20 people vote at the same moment, and one vote per person', async () => {
    const author = await make();
    const postId = await makePost(author, { options });
    const voters = await Promise.all(Array.from({ length: 20 }, make));
    const answers = await Promise.all(voters.map((v, i) => api('post', `/polls/${postId}/vote`, v).send({ option_id: i % 4 ? '2' : '1' })));
    expect(answers.map((r) => r.status)).toEqual(Array(20).fill(200));
    const { rows: [post] } = await pool.query('SELECT poll_options FROM posts WHERE id = $1', [postId]);
    expect(JSON.parse(post.poll_options).map((o) => o.vote_count)).toEqual([5, 15]);

    const again = await Promise.all([1, 2, 3].map(() => api('post', `/polls/${postId}/vote`, author).send({ option_id: '1' })));
    expect(again.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    const { body } = await api('get', `/polls/${postId}/results`, author).expect(200);
    expect(body).toMatchObject({ total_votes: 21, user_vote: '1' });
    expect(body.poll_options.map((o) => o.vote_count)).toEqual([6, 15]);
  });

  it('answers 404 to someone who may not see the post, and for a malformed id', async () => {
    const [author, blocked, stranger, follower] = await Promise.all(Array.from({ length: 4 }, make));
    const postId = await makePost(author, { options });
    await profile(author, 'profile_visibility', 'followers');
    await follow(follower, author); await block(author, blocked);
    for (const u of [blocked, stranger]) {
      await api('post', `/polls/${postId}/vote`, u).send({ option_id: '1' }).expect(404);
      await api('get', `/polls/${postId}/results`, u).expect(404);
    }
    await api('post', `/polls/${postId}/vote`, follower).send({ option_id: '1' }).expect(200);
    await api('get', '/polls/not-an-id/results', follower).expect(404);
    await api('post', `/polls/${postId}/vote`, author).send({ option_id: '9' }).expect(400);
  });
});

describe('T-17: stories', () => {
  let owner; let viewer; let storyId;
  beforeAll(async () => {
    [owner, viewer] = [await make(), await make()];
    const { rows: [story] } = await pool.query(
      "INSERT INTO stories (user_id, media_url, expires_at) VALUES ($1, 'https://example.test/a.png', NOW() + INTERVAL '1 hour') RETURNING id", [owner.id]);
    storyId = story.id;
  });

  it('counts one view per person', async () => {
    const other = await make();
    await Promise.all([1, 2, 3].map(() => api('post', `/stories/${storyId}/view`, viewer).expect(200)));
    await api('post', `/stories/${storyId}/view`, other).expect(200);
    const { rows: [story] } = await pool.query('SELECT view_count FROM stories WHERE id = $1', [storyId]);
    expect(Number(story.view_count)).toBe(2);
  });

  it('hides replies from blocked people, and pages back from the newest', async () => {
    const blocked = await make();
    await block(viewer, blocked);
    await pool.query("INSERT INTO story_comments (story_id, author_id, content, created_at) VALUES ($1, $2, 'blocked', NOW())", [storyId, blocked.id]);
    await pool.query(
      `INSERT INTO story_comments (story_id, author_id, content, created_at)
       SELECT $1, $2, 'r' || n, NOW() - INTERVAL '10 minutes' + n * INTERVAL '1 microsecond' FROM generate_series(1, 120) n`, [storyId, owner.id]);
    const newest = (await api('get', `/stories/${storyId}/comments`, viewer).expect(200)).body;
    expect(newest).toHaveLength(100);
    const older = (await api('get', `/stories/${storyId}/comments`, viewer).query({ before: newest[0].created_at, before_id: newest[0].id }).expect(200)).body;
    expect(older).toHaveLength(20);
    expect(new Set([...older, ...newest].map((r) => r.content)).size).toBe(120);
    expect((await api('get', `/stories/${storyId}/comments`, owner).expect(200)).body.some((r) => r.content === 'blocked')).toBe(true);
    await api('get', `/stories/${storyId}/comments`, viewer).query({ before: 'x', before_id: 'y' }).expect(400);
  });
});

describe('T-19: creating a website', () => {
  const site = (slug, extra = {}) => ({ title: 'QA site', category: 'Business & Commerce', sections: '[{"type":"hero"}]', slug, ...extra });

  it('refuses a malformed business id with 400', async () => {
    const res = await api('post', '/showrooms', await make()).send(site(`qa-${tag()}`.toLowerCase(), { business_id: 'nope' }));
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: 'invalid_field', field: 'business_id' });
  });

  it('answers 409 when someone else takes the address at the same moment, with no database text', async () => {
    const [first, second] = [await make(), await make()];
    const slug = `qa-race-${randomUUID().slice(0, 8)}`;
    const holder = await pool.connect();
    try {
      await holder.query('BEGIN');
      const { rows: [{ pid }] } = await holder.query('SELECT pg_backend_pid() AS pid');
      await holder.query("INSERT INTO showrooms (owner_id, title, category, sections, status, slug) VALUES ($1, 'First', 'Business & Commerce', '[]', 'draft', $2)", [first.id, slug]);
      const pending = api('post', '/showrooms', second).send(site(slug)).then((r) => r);
      // Commit only once the request is really waiting on our row.
      for (let i = 0; ; i += 1) {
        const { rows } = await pool.query('SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))', [pid]);
        if (rows.length) break;
        if (i > 200) throw new Error('the request never waited for the address');
        await new Promise((r) => setTimeout(r, 25));
      }
      await holder.query('COMMIT');
      const res = await pending;
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ error: 'slug_taken', field: 'slug' });
      expect(JSON.stringify(res.body)).not.toMatch(/duplicate key|constraint/);
    } finally { holder.release(); }
  });
});

describe('T-20: comments in pages', () => {
  let author; let reader; let blocked; let postId;
  const get = (u, query = {}) => api('get', `/posts/${postId}/comments`, u).query(query);
  const cursor = (row) => ({ after: row.created_at, after_id: row.id });
  beforeAll(async () => {
    [author, reader, blocked] = [await make(), await make(), await make()];
    postId = await makePost(author);
    await block(reader, blocked);
    // 120 comments a microsecond apart: many share the same millisecond, so the id must settle the order.
    await pool.query(
      `INSERT INTO comments (post_id, author_id, content, created_at)
       SELECT $1, $2, 'c' || n, NOW() - INTERVAL '1 hour' + n * INTERVAL '1 microsecond' FROM generate_series(1, 120) n`, [postId, author.id]);
  });

  it('gives every comment once across pages, 100 at most each', async () => {
    const first = (await get(reader, { limit: 500 }).expect(200)).body;
    expect(first).toHaveLength(100);
    const second = (await get(reader, cursor(first[99])).expect(200)).body;
    expect(second).toHaveLength(20);
    expect(new Set([...first, ...second].map((c) => c.content)).size).toBe(120);
    expect((await get(reader, { limit: 5 }).expect(200)).body).toHaveLength(5);
  });

  it('gives a thread’s first 50 replies, then the rest, and counts only the ones I may see', async () => {
    const [root] = (await get(reader, { limit: 1 }).expect(200)).body;
    await pool.query(
      `INSERT INTO comments (post_id, author_id, parent_id, content, created_at)
       SELECT $1, $2, $3, 'r' || n, NOW() + n * INTERVAL '1 second' FROM generate_series(1, 60) n`, [postId, author.id, root.id]);
    await pool.query("INSERT INTO comments (post_id, author_id, parent_id, content) VALUES ($1, $2, $3, 'from blocked')", [postId, blocked.id, root.id]);
    const page = (await get(reader, { limit: 1 }).expect(200)).body;
    expect(page[0]).toMatchObject({ id: root.id, reply_count: 60 });
    const replies = page.slice(1);
    expect(replies.map((r) => r.content)).toEqual(Array.from({ length: 50 }, (_, i) => `r${i + 1}`));
    const rest = (await get(reader, { parent_id: root.id, ...cursor(replies[49]) }).expect(200)).body;
    expect(rest.map((r) => r.content)).toEqual(Array.from({ length: 10 }, (_, i) => `r${i + 51}`));
    expect((await get(author, { limit: 1 }).expect(200)).body[0].reply_count).toBe(61);
  });

  it('hides a removed or blocked thread with its replies, and refuses a bad cursor', async () => {
    const { rows: [bad] } = await pool.query("INSERT INTO comments (post_id, author_id, content) VALUES ($1, $2, 'bad') RETURNING id", [postId, blocked.id]);
    await pool.query("INSERT INTO comments (post_id, author_id, parent_id, content) VALUES ($1, $2, $3, 'under bad')", [postId, author.id, bad.id]);
    expect((await get(reader, { parent_id: bad.id }).expect(200)).body).toEqual([]);
    expect((await get(author, { parent_id: bad.id }).expect(200)).body).toHaveLength(1);
    for (const query of [{ after: 'yesterday', after_id: bad.id }, { after: new Date().toISOString() }, { parent_id: 'x' }]) {
      await get(reader, query).expect(400);
    }
  });
});
