'use strict';

/**
 * The language_picker flag (DECISIONS 2026-11-26): on by default, public, and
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
afterEach(() => { delete process.env.FF_LANGUAGE_PICKER; });

it('is on by default, for guests too', async () => {
  const res = await request(app).get('/api/flags/language-picker');
  expect(res.body).toEqual({ name: 'language_picker', enabled_for_user: true });
});

it('can be switched off without a deploy', async () => {
  process.env.FF_LANGUAGE_PICKER = 'false';
  expect((await request(app).get('/api/flags/language-picker')).body.enabled_for_user).toBe(false);
});
