'use strict';

/**
 * QA 2026-11-24: blocking did nothing for stories. After A blocked B, B still
 * saw A's stories, read their replies, replied and reacted (all 200/201), and
 * replies stayed readable after a story expired. A block means "neither of you
 * sees or interacts with the other" (routes/social.ts), in both directions.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');

let app; let author; let blocked; let other; let storyId;
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/stories', require('../../routes/stories'));
  [author, blocked, other] = [await createUser(), await createUser(), await createUser()];
});

afterAll(async () => {
  for (const u of [author, blocked, other]) if (u) await deleteUser(u.id);
});

beforeEach(async () => {
  await pool.query('DELETE FROM blocks WHERE blocker_id = ANY($1::uuid[]) OR blocked_id = ANY($1::uuid[])', [[author.id, blocked.id, other.id]]);
  await pool.query('DELETE FROM stories WHERE user_id=$1', [author.id]);
  const { rows: [s] } = await pool.query(
    "INSERT INTO stories (user_id, media_url, media_type, caption) VALUES ($1, '/uploads/qa.jpg', 'image', 'QA') RETURNING id",
    [author.id],
  );
  storyId = s.id;
  await pool.query("INSERT INTO story_comments (story_id, author_id, content) VALUES ($1, $2, 'earlier reply')", [storyId, other.id]);
});

const block = (blocker, target) => pool.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)', [blocker.id, target.id]);
const listed = (res) => Array.isArray(res.body) && res.body.some((s) => s.id === storyId);

describe.each([
  ['the author blocked the viewer', () => block(author, blocked)],
  ['the viewer blocked the author', () => block(blocked, author)],
])('when %s', (_label, makeBlock) => {
  beforeEach(makeBlock);

  it('hides the story from the list and from the author\'s stories', async () => {
    expect(listed(await request(app).get('/api/stories').set(auth(blocked)))).toBe(false);
    expect(listed(await request(app).get(`/api/stories/user/${author.id}`).set(auth(blocked)))).toBe(false);
  });

  it('answers 404 to view, react, reply and read replies, and stores nothing', async () => {
    expect((await request(app).post(`/api/stories/${storyId}/view`).set(auth(blocked))).status).toBe(404);
    expect((await request(app).post(`/api/stories/${storyId}/reactions`).set(auth(blocked)).send({ emoji: '❤️' })).status).toBe(404);
    expect((await request(app).post(`/api/stories/${storyId}/comments`).set(auth(blocked)).send({ content: 'hi' })).status).toBe(404);
    expect((await request(app).get(`/api/stories/${storyId}/comments`).set(auth(blocked))).status).toBe(404);
    const { rows: [counts] } = await pool.query(
      `SELECT (SELECT COUNT(*)::int FROM story_reactions WHERE story_id=$1) AS reactions,
              (SELECT COUNT(*)::int FROM story_comments WHERE story_id=$1) AS replies,
              (SELECT COUNT(*)::int FROM story_views WHERE story_id=$1) AS views`, [storyId]);
    expect(counts).toEqual({ reactions: 0, replies: 1, views: 0 });
  });

  it('leaves everyone else unaffected', async () => {
    expect(listed(await request(app).get('/api/stories').set(auth(other)))).toBe(true);
    const replies = await request(app).get(`/api/stories/${storyId}/comments`).set(auth(other));
    expect(replies.status).toBe(200);
    expect(replies.body).toHaveLength(1);
    expect((await request(app).post(`/api/stories/${storyId}/reactions`).set(auth(other)).send({ emoji: '❤️' })).status).toBe(201);
  });
});

it('still works with no block (unchanged behaviour)', async () => {
  expect(listed(await request(app).get(`/api/stories/user/${author.id}`).set(auth(blocked)))).toBe(true);
  expect((await request(app).post(`/api/stories/${storyId}/comments`).set(auth(blocked)).send({ content: 'hello' })).status).toBe(201);
  expect((await request(app).get(`/api/stories/${storyId}/comments`).set(auth(blocked))).body).toHaveLength(2);
});

it('stops serving replies and recording views once the story has expired', async () => {
  await pool.query("UPDATE stories SET expires_at = NOW() - INTERVAL '1 minute' WHERE id=$1", [storyId]);
  expect((await request(app).get(`/api/stories/${storyId}/comments`).set(auth(other))).status).toBe(404);
  expect((await request(app).post(`/api/stories/${storyId}/view`).set(auth(other))).status).toBe(404);
});
