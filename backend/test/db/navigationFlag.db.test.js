'use strict';

/**
 * The navigation_v2 flag (DECISIONS 2026-11-26): on by default, public, and
 * can be switched off without a deploy.
 */
const request = require('supertest');
const express = require('express');

let app;
beforeAll(() => {
  app = express();
  app.use(express.json());
  app.use('/api/flags', require('../../routes/flags'));
});
afterEach(() => { delete process.env.FF_NAVIGATION_V2; });

it('is on by default, for guests too', async () => {
  const res = await request(app).get('/api/flags/navigation-v2');
  expect(res.body).toEqual({ name: 'navigation_v2', enabled_for_user: true });
});

it('can be switched off without a deploy', async () => {
  process.env.FF_NAVIGATION_V2 = 'false';
  expect((await request(app).get('/api/flags/navigation-v2')).body.enabled_for_user).toBe(false);
});
