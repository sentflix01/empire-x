'use strict';

/**
 * The quick_actions flag (DECISIONS 2026-12-30): on by default, public, and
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
afterEach(() => { delete process.env.FF_QUICK_ACTIONS; });

it('is on by default, for guests too', async () => {
  const res = await request(app).get('/api/flags/quick-actions');
  expect(res.body).toEqual({ name: 'quick_actions', enabled_for_user: true });
});

it('can be switched off without a deploy', async () => {
  process.env.FF_QUICK_ACTIONS = 'false';
  expect((await request(app).get('/api/flags/quick-actions')).body.enabled_for_user).toBe(false);
});
