'use strict';

/**
 * The `stories` feature flag (DECISIONS 2026-11-24): stories can be switched
 * off while the owner checks patents on the format. Off: lists answer [],
 * story actions answer 503, stored stories are kept. On (the default): normal.
 */
const request = require('supertest');
const express = require('express');
const { pool, createUser, accessToken, deleteUser } = require('./helpers');

let app; let author; let viewer; let storyId;
const auth = (u) => ({ Authorization: `Bearer ${accessToken(u.id)}` });

beforeAll(async () => {
  app = express();
  app.use(express.json());
  app.use('/api/stories', require('../../routes/stories'));
  app.use('/api/flags', require('../../routes/flags'));
  [author, viewer] = [await createUser(), await createUser()];
  const { rows: [s] } = await pool.query(
    "INSERT INTO stories (user_id, media_url, media_type, caption) VALUES ($1, '/uploads/qa.jpg', 'image', 'QA') RETURNING id", [author.id]);
  storyId = s.id;
});

afterEach(() => { delete process.env.FF_STORIES; });
afterAll(async () => { for (const u of [author, viewer]) if (u) await deleteUser(u.id); });

const listed = (res) => Array.isArray(res.body) && res.body.some((s) => s.id === storyId);

it('is on by default: the flag says so and stories work', async () => {
  expect((await request(app).get('/api/flags/stories')).body).toEqual({ name: 'stories', enabled_for_user: true });
  expect(listed(await request(app).get('/api/stories').set(auth(viewer)))).toBe(true);
});

describe('switched off (FF_STORIES=false)', () => {
  beforeEach(() => { process.env.FF_STORIES = 'false'; });

  it('tells the app, so it hides the stories bar', async () => {
    expect((await request(app).get('/api/flags/stories')).body.enabled_for_user).toBe(false);
  });

  it('answers every list with an empty list', async () => {
    for (const path of ['/api/stories', `/api/stories/user/${author.id}`, `/api/stories/${storyId}/comments`]) {
      const res = await request(app).get(path).set(auth(viewer));
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    }
  });

  it('refuses creating and interacting with 503, and keeps stored stories', async () => {
    const tries = [
      request(app).post('/api/stories').set(auth(author)).send({ media_url: '/uploads/x.jpg', media_type: 'image' }),
      request(app).post(`/api/stories/${storyId}/view`).set(auth(viewer)),
      request(app).post(`/api/stories/${storyId}/reactions`).set(auth(viewer)).send({ emoji: '❤️' }),
      request(app).post(`/api/stories/${storyId}/comments`).set(auth(viewer)).send({ content: 'hi' }),
    ];
    for (const res of await Promise.all(tries)) {
      expect(res.status).toBe(503);
      expect(res.body.code).toBe('FEATURE_DISABLED');
    }
    const { rows } = await pool.query('SELECT id FROM stories WHERE user_id=$1', [author.id]);
    expect(rows.map((r) => r.id)).toEqual([storyId]);
  });
});

it('shows the same stories again when switched back on', async () => {
  process.env.FF_STORIES = 'false';
  expect((await request(app).get('/api/stories').set(auth(viewer))).body).toEqual([]);
  delete process.env.FF_STORIES;
  expect(listed(await request(app).get('/api/stories').set(auth(viewer)))).toBe(true);
});
