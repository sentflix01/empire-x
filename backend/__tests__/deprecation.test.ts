/** Deprecation and Sunset headers on retired routes (audit NB-087; RFC 9745, RFC 8594). */
import express from 'express';
import request from 'supertest';
import deprecation from '../middleware/deprecation';
import { RETIRED_ROUTES } from '../lib/retiredRoutes';

const app = express();
app.use(deprecation);
app.use((_req, res) => { res.status(410).json({ error: 'gone' }); });

describe('deprecation headers', () => {
  it('say since when, until when and where to read more', async () => {
    const res = await request(app).post('/api/wallet/topup');
    expect(res.headers.deprecation).toBe('@1792108800'); // 2026-10-16T00:00:00Z
    expect(res.headers.sunset).toBe('Fri, 16 Oct 2026 00:00:00 GMT');
    expect(res.headers.link).toMatch(/^<https:\/\/[^>]+API_VERSIONING\.md>; rel="deprecation"/);
  });

  it('match like Express does, and leave other routes alone', async () => {
    expect((await request(app).post('/API/wallet/topup/')).headers.deprecation).toBeDefined();
    expect((await request(app).get('/api/wallet/topup')).headers.deprecation).toBeUndefined();
    expect((await request(app).post('/api/wallet/withdraw')).headers.sunset).toBeUndefined();
  });

  it('are valid for every listed route', () => {
    for (const r of RETIRED_ROUTES) {
      const since = Date.parse(`${r.since}T00:00:00Z`); const sunset = Date.parse(`${r.sunset}T00:00:00Z`);
      expect(Number.isNaN(since) || Number.isNaN(sunset)).toBe(false);
      expect(sunset).toBeGreaterThanOrEqual(since); // RFC 9745 section 4
    }
  });
});
