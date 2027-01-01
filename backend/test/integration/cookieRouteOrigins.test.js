'use strict';

/**
 * CSRF (QA 2026-11-24, widened 2026-12-28): the refresh cookie is SameSite=None
 * in production, so a request from any other site carries it and can set it.
 * All of /api/auth sits behind requireTrustedOrigin in index.ts. Before, the
 * sign-in routes were missing it: a foreign page could post a sign-in form and
 * leave the visitor in the attacker's account.
 */
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const request = require('supertest');
const { originMatcher, requireTrustedOrigin } = require('../../lib/corsOrigins');

const indexSource = fs.readFileSync(path.join(__dirname, '../../index.ts'), 'utf8');

it('guards all of /api/auth, before its routes and before cookies are parsed', () => {
  const guard = indexSource.indexOf("app.use('/api/auth', requireTrustedOrigin(isTrustedOrigin));");
  expect(guard).toBeGreaterThan(-1);
  expect(indexSource.indexOf("app.use('/api/auth', cookieParser());")).toBeGreaterThan(guard);
  expect(indexSource.indexOf("require('./routes/auth')")).toBeGreaterThan(guard);
  expect(indexSource.indexOf("require('./routes/mfa')")).toBeGreaterThan(guard);
});

it('parses cookies for /api/auth only', () => {
  expect(indexSource.match(/cookieParser\(\)/g)).toHaveLength(1);
  const readers = [];
  for (const dir of ['routes', 'middleware', 'lib', 'utils']) {
    for (const file of fs.readdirSync(path.join(__dirname, '../..', dir), { recursive: true })) {
      if (!/\.[jt]s$/.test(file)) continue;
      const source = fs.readFileSync(path.join(__dirname, '../..', dir, file), 'utf8');
      if (/\breq\.cookies\b/.test(source)) readers.push(`${dir}/${file}`);
    }
  }
  expect(readers).toEqual(['routes/auth.ts']); // anything else must use lib/cookies.ts
});

describe('a foreign page', () => {
  const app = express();
  app.use('/api/auth', requireTrustedOrigin(originMatcher(['https://nodbusiness.vercel.app'])));
  app.use(express.urlencoded({ extended: true }));
  app.all('/api/auth/*path', (_req, res) => { res.cookie('refresh_token', 'someone').json({ success: true }); });

  // Sign-in routes too: a cross-site form post would leave the visitor in the attacker's account.
  it.each(['refresh', 'logout', 'logout-all', 'demo', 'demo/exit', 'login', 'login-code/verify', 'verify-otp', 'google', 'google/complete', 'mfa/verify', 'phone/telegram/callback', 'phone/whatsapp/status', 'phone/complete', 'phone/add-email'])('cannot post to /api/auth/%s', async (route) => {
    for (const origin of ['https://evil.example', 'null']) {
      const res = await request(app).post(`/api/auth/${route}`).type('form').set('Origin', origin).send({ email: 'a@example.test' });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('ORIGIN_NOT_ALLOWED');
      expect(res.headers['set-cookie']).toBeUndefined();
    }
  });

  it('while our own frontend, callers without an Origin, and reads still work', async () => {
    expect((await request(app).post('/api/auth/login').set('Origin', 'https://nodbusiness.vercel.app')).status).toBe(200);
    expect((await request(app).post('/api/auth/login')).status).toBe(200);
    expect((await request(app).get('/api/auth/me').set('Origin', 'https://evil.example')).status).toBe(200);
  });
});
