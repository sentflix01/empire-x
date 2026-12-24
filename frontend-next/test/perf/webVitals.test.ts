/**
 * Core Web Vitals sampling and sending (audit NB-334, lib/webVitals.ts).
 */
import { describe, expect, it, vi } from 'vitest';
import { createVitalsReporter, vitalsSampleRate } from '@/lib/webVitals';

const lcp = { name: 'LCP', value: 1800, rating: 'good', navigationType: 'navigate' };

describe('vitalsSampleRate', () => {
  it('defaults to 10% in production and off elsewhere, and clamps bad values', () => {
    expect(vitalsSampleRate(undefined, true)).toBe(0.1);
    expect(vitalsSampleRate(undefined, false)).toBe(0);
    expect(vitalsSampleRate('0.5', true)).toBe(0.5);
    expect(vitalsSampleRate('2', true)).toBe(0.1);
    expect(vitalsSampleRate('nope', false)).toBe(0);
  });
});

describe('createVitalsReporter', () => {
  it('sends nothing when the page load is not sampled', () => {
    const send = vi.fn();
    const r = createVitalsReporter({ sampleRate: 0.1, random: () => 0.5, send });
    r.report(lcp, '/feed');
    r.flush();
    expect(r.sampled).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it('queues metrics and sends them together without the query string', () => {
    const send = vi.fn();
    const r = createVitalsReporter({ sampleRate: 1, random: () => 0, send });
    r.report(lcp, '/profile/abc?token=secret#x');
    r.report({ name: 'CLS', value: 0.02, rating: 'good' }, '/feed');
    r.report({ name: 'FID', value: 5, rating: 'good' }, '/feed');
    r.flush();
    expect(send).toHaveBeenCalledTimes(1);
    const body = JSON.parse(send.mock.calls[0][0]);
    expect(body.metrics).toEqual([
      { name: 'LCP', value: 1800, rating: 'good', route: '/profile/abc', navigationType: 'navigate' },
      { name: 'CLS', value: 0.02, rating: 'good', route: '/feed' },
    ]);
    r.flush();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('sends early when ten metrics are queued and never throws', () => {
    const send = vi.fn(() => { throw new Error('offline'); });
    const r = createVitalsReporter({ sampleRate: 1, random: () => 0, send });
    expect(() => { for (let i = 0; i < 10; i++) r.report(lcp, '/feed'); }).not.toThrow();
    expect(send).toHaveBeenCalledTimes(1);
  });
});
