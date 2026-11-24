'use strict';

/**
 * CSRF (QA 2026-11-24): the refresh cookie is SameSite=None in production, so a
 * request from any other site carries it. Every auth handler that reads a
 * cookie must sit behind requireTrustedOrigin in index.ts. Logout and Demo
 * start/exit were missing it: a foreign page could sign people out, or push a
 * signed-out visitor into Demo.
 */
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const request = require('supertest');
const { originMatcher, requireTrustedOrigin } = require('../../lib/corsOrigins');

const authSource = fs.readFileSync(path.join(__dirname, '../../routes/auth.ts'), 'utf8');
const indexSource = fs.readFileSync(path.join(__dirname, '../../index.ts'), 'utf8');

/** Paths of auth.ts handlers whose body reads a cookie (directly or through hasRealRefreshSession). */
function cookieHandlers() {
  const parts = authSource.split(/\nrouter\.(?:post|put|patch|delete)\('/).slice(1);
  return parts
    .map((part) => ({ route: part.slice(0, part.indexOf("'")), body: part.split(/\nrouter\./)[0] }))
    .filter(({ body }) => /req\.cookies|hasRealRefreshSession\(req\)/.test(body))
    .map(({ route }) => route);
}

/** Paths guarded in index.ts. */
function guardedPaths() {
  const loop = /for \(const path of \[([^\]]+)\]\)\s*\{\s*app\.use\(path, requireTrustedOrigin/.exec(indexSource);
  return loop ? [...loop[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : [];
}

it('guards every auth route that acts on a cookie', () => {
  const routes = cookieHandlers();
  expect(routes).toEqual(expect.arrayContaining(['/refresh', '/logout', '/demo', '/demo/exit']));
  const guarded = guardedPaths();
  for (const route of routes) {
    const full = `/api/auth${route}`;
    // app.use(path) also covers sub-paths (/api/auth/demo covers /api/auth/demo/exit).
    expect(guarded.some((g) => full === g || full.startsWith(`${g}/`))).toBe(true);
  }
});

describe('a foreign page', () => {
  const app = express();
  for (const p of ['/api/auth/logout', '/api/auth/demo']) app.use(p, requireTrustedOrigin(originMatcher(['https://nodbusiness.vercel.app'])));
  app.post('/api/auth/logout', (_req, res) => res.json({ success: true }));
  app.post('/api/auth/demo/exit', (_req, res) => res.json({ success: true }));

  it.each(['/api/auth/logout', '/api/auth/demo/exit'])('cannot call %s', async (route) => {
    const res = await request(app).post(route).set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ORIGIN_NOT_ALLOWED');
  });

  it('while our own frontend still can', async () => {
    expect((await request(app).post('/api/auth/logout').set('Origin', 'https://nodbusiness.vercel.app')).status).toBe(200);
  });
});
