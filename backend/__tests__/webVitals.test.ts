/**
 * Core Web Vitals beacons (audit NB-334): lib/webVitals.ts and POST /api/vitals.
 */
import express from 'express';
import request from 'supertest';
import logger from '../lib/logger';
import { MAX_METRICS_PER_REQUEST, MAX_ROUTES, WINDOW_SIZE, parseVitals, recordVitals, resetVitals, routePattern, vitalsSummary } from '../lib/webVitals';

const good = { name: 'LCP', value: 1800, rating: 'good', route: '/feed', navigationType: 'navigate' };

beforeEach(() => { resetVitals(); jest.restoreAllMocks(); });

describe('routePattern', () => {
  it('replaces ids and drops query strings', () => {
    expect(routePattern('/profile/3f2b8c1e-1111-4222-8333-444455556666?tab=x')).toBe('/profile/:id');
    expect(routePattern('/orders/12345')).toBe('/orders/:id');
    expect(routePattern('/showroom/abebe-coffee')).toBe('/showroom/abebe-coffee');
    expect(routePattern('/')).toBe('/');
  });
});

describe('parseVitals', () => {
  it('keeps valid metrics and drops malformed ones', () => {
    const out = parseVitals({ metrics: [
      good,
      { ...good, name: 'FID' },
      { ...good, value: -1 },
      { ...good, value: 'NaN' },
      { ...good, name: 'CLS', value: 500 },
      { ...good, rating: 'great' },
      { ...good, route: 'https://evil.example/x' },
      { ...good, route: '/a<script>' },
      null,
      { ...good, name: 'CLS', value: 0.04, navigationType: 'teleport' },
    ] });
    expect(out).toEqual([
      { name: 'LCP', value: 1800, rating: 'good', route: '/feed', navigationType: 'navigate' },
      { name: 'CLS', value: 0.04, rating: 'good', route: '/feed' },
    ]);
  });

  it('reads at most MAX_METRICS_PER_REQUEST and ignores bodies that are not lists', () => {
    expect(parseVitals({ metrics: Array(50).fill(good) })).toHaveLength(MAX_METRICS_PER_REQUEST);
    expect(parseVitals('LCP')).toEqual([]);
    expect(parseVitals(null)).toEqual([]);
    expect(parseVitals([good])).toHaveLength(1);
  });
});

describe('recordVitals and vitalsSummary', () => {
  it('logs each metric without personal data and gives p75 per route', () => {
    const info = jest.spyOn(logger, 'info').mockImplementation(() => logger);
    recordVitals([1, 2, 3, 4].map((v) => ({ name: 'INP' as const, value: v * 100, rating: 'good' as const, route: '/feed' })));
    expect(info).toHaveBeenCalledWith(expect.objectContaining({ event: 'web_vital', metric: 'INP', value: 100, route: '/feed' }), 'web vital');
    expect(vitalsSummary()).toEqual([{ metric: 'INP', route: '/feed', samples: 4, p75: 300 }]);
  });

  it('keeps a bounded window and a bounded number of routes', () => {
    jest.spyOn(logger, 'info').mockImplementation(() => logger);
    recordVitals(Array.from({ length: WINDOW_SIZE + 50 }, () => ({ name: 'LCP' as const, value: 1, rating: 'good' as const, route: '/a' })));
    recordVitals(Array.from({ length: MAX_ROUTES + 20 }, (_, i) => ({ name: 'TTFB' as const, value: 1, rating: 'good' as const, route: `/r${i}` })));
    const summary = vitalsSummary();
    expect(summary.find((s) => s.metric === 'LCP')!.samples).toBe(WINDOW_SIZE);
    expect(summary.filter((s) => s.metric === 'TTFB')).toHaveLength(MAX_ROUTES);
  });
});

describe('POST /api/vitals', () => {
  it('answers 204 and records what was valid', async () => {
    jest.spyOn(logger, 'info').mockImplementation(() => logger);
    const app = express();
    app.use(express.json());
    app.use('/api/vitals', require('../routes/vitals'));
    const res = await request(app).post('/api/vitals').send({ metrics: [good, { name: 'bad' }] });
    expect(res.status).toBe(204);
    expect(vitalsSummary()).toEqual([{ metric: 'LCP', route: '/feed', samples: 1, p75: 1800 }]);
    expect((await request(app).post('/api/vitals').send('nonsense')).status).toBe(204);
  });
});
