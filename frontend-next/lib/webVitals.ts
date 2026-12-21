/**
 * webVitals.ts — send a sample of real visitors' Core Web Vitals to the
 * backend (audit NB-334). Free first: no paid analytics service; the backend
 * logs each metric and keeps p75 per route (backend/lib/webVitals.ts).
 *
 * - Sampled per page load: NEXT_PUBLIC_WEB_VITALS_SAMPLE_RATE (0..1), default
 *   0.1 in production and 0 elsewhere, so development and tests send nothing.
 * - Metrics are queued and sent together when the page is hidden (the moment
 *   CLS and INP are final), with navigator.sendBeacon, falling back to a
 *   keepalive fetch. Failures are ignored: measurement must never affect the page.
 * - No personal data: the route is the path only (the backend replaces ids),
 *   with no query string, user id or page content.
 */
export interface VitalMetric {
  name: string;
  value: number;
  rating: string;
  navigationType?: string;
}

export const VITALS_ENDPOINT = '/api/vitals';
const NAMES = new Set(['LCP', 'INP', 'CLS', 'FCP', 'TTFB']);
const MAX_QUEUE = 10;

/** The sample rate from the build-time setting, clamped to 0..1. */
export function vitalsSampleRate(raw: string | undefined, isProd: boolean): number {
  const n = raw === undefined || raw.trim() === '' ? NaN : Number(raw);
  if (Number.isFinite(n) && n >= 0 && n <= 1) return n;
  return isProd ? 0.1 : 0;
}

export function createVitalsReporter(opts: { sampleRate: number; random?: () => number; send?: (body: string) => void }) {
  const sampled = opts.sampleRate > 0 && (opts.random ?? Math.random)() < opts.sampleRate;
  const queue: Array<Record<string, unknown>> = [];
  const send = opts.send ?? sendBody;

  const flush = () => {
    if (!queue.length) return;
    const body = JSON.stringify({ metrics: queue.splice(0, MAX_QUEUE) });
    try { send(body); } catch { /* measurement must never break the page */ }
  };

  const report = (metric: VitalMetric, path: string) => {
    if (!sampled || !NAMES.has(metric.name) || !Number.isFinite(metric.value)) return;
    queue.push({
      name: metric.name,
      value: metric.value,
      rating: metric.rating,
      route: path.split(/[?#]/)[0] || '/',
      ...(metric.navigationType ? { navigationType: metric.navigationType } : {}),
    });
    if (queue.length >= MAX_QUEUE) flush();
  };

  return { sampled, report, flush };
}

function sendBody(body: string): void {
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    if (navigator.sendBeacon(VITALS_ENDPOINT, new Blob([body], { type: 'application/json' }))) return;
  }
  void fetch(VITALS_ENDPOINT, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' }, credentials: 'omit' }).catch(() => undefined);
}
