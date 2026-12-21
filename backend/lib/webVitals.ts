/**
 * lib/webVitals.ts — Core Web Vitals from real visitors (audit NB-334).
 *
 * The web app's WebVitals reporter (frontend-next/components/WebVitals.tsx)
 * sends a sample of page loads' LCP, INP, CLS, FCP and TTFB to
 * POST /api/vitals. This module checks each metric, writes one structured log
 * line (`event: "web_vital"`, searchable in Render logs and the log drain) and
 * keeps a rolling window per metric and route for GET /api/metrics (admin), so
 * p75 values can be read without a paid analytics service (free first).
 *
 * No personal data: the route is a pattern (ids replaced by ":id"), there is no
 * user id, IP address, query string or user agent.
 */
import logger from './logger';

export const VITAL_NAMES = ['LCP', 'INP', 'CLS', 'FCP', 'TTFB'] as const;
export type VitalName = (typeof VITAL_NAMES)[number];
const RATINGS = ['good', 'needs-improvement', 'poor'] as const;
const NAV_TYPES = ['navigate', 'reload', 'prerender', 'back-forward', 'back-forward-cache', 'restore', 'soft-navigation'] as const;

/** At most this many metrics in one request (one page load reports five). */
export const MAX_METRICS_PER_REQUEST = 10;
/** Values kept per metric and route for percentiles; the oldest drops out. */
export const WINDOW_SIZE = 200;
/** Distinct routes kept per metric, so made-up paths cannot grow memory without bound. */
export const MAX_ROUTES = 100;
/** Upper bounds: anything above is not a real measurement. CLS has no unit. */
const MAX_VALUE: Record<VitalName, number> = { LCP: 120_000, INP: 60_000, CLS: 100, FCP: 120_000, TTFB: 120_000 };

export interface WebVital {
  name: VitalName;
  value: number;
  rating: (typeof RATINGS)[number];
  route: string;
  navigationType?: (typeof NAV_TYPES)[number];
}

const ROUTE_RE = /^\/[A-Za-z0-9/_:.-]{0,199}$/;

/** A route pattern from a path: no query or hash, ids and long segments become ":id". */
export function routePattern(path: string): string {
  const clean = String(path).split(/[?#]/)[0] || '/';
  const parts = clean.split('/').filter(Boolean).slice(0, 6).map((seg) =>
    /^\d+$/.test(seg) || /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(seg) || seg.length > 40 || /\d{4,}/.test(seg) ? ':id' : seg,
  );
  return `/${parts.join('/')}`;
}

/** The valid metrics of a request body; anything malformed is left out. */
export function parseVitals(body: unknown): WebVital[] {
  const list = Array.isArray(body) ? body : (body as { metrics?: unknown } | null)?.metrics;
  if (!Array.isArray(list)) return [];
  const out: WebVital[] = [];
  for (const raw of list.slice(0, MAX_METRICS_PER_REQUEST)) {
    if (!raw || typeof raw !== 'object') continue;
    const m = raw as Record<string, unknown>;
    if (!(VITAL_NAMES as readonly unknown[]).includes(m.name)) continue;
    const name = m.name as VitalName;
    const value = Number(m.value);
    if (!Number.isFinite(value) || value < 0 || value > MAX_VALUE[name]) continue;
    if (!(RATINGS as readonly unknown[]).includes(m.rating)) continue;
    if (typeof m.route !== 'string' || !ROUTE_RE.test(m.route)) continue;
    const vital: WebVital = { name, value, rating: m.rating as WebVital['rating'], route: routePattern(m.route) };
    if ((NAV_TYPES as readonly unknown[]).includes(m.navigationType)) vital.navigationType = m.navigationType as WebVital['navigationType'];
    out.push(vital);
  }
  return out;
}

const windows = new Map<string, number[]>();

function remember(v: WebVital): void {
  const key = `${v.name} ${v.route}`;
  let values = windows.get(key);
  if (!values) {
    const routesForName = [...windows.keys()].filter((k) => k.startsWith(`${v.name} `)).length;
    if (routesForName >= MAX_ROUTES) return;
    values = [];
    windows.set(key, values);
  }
  values.push(v.value);
  if (values.length > WINDOW_SIZE) values.shift();
}

/** Logs and keeps each metric. */
export function recordVitals(vitals: WebVital[]): void {
  for (const v of vitals) {
    logger.info({ event: 'web_vital', metric: v.name, value: Math.round(v.value * 1000) / 1000, rating: v.rating, route: v.route, navigation_type: v.navigationType }, 'web vital');
    remember(v);
  }
}

function percentile(sorted: number[], p: number): number {
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[i];
}

/** p75 (the Core Web Vitals threshold percentile) and sample count per metric and route. */
export function vitalsSummary(): Array<{ metric: string; route: string; samples: number; p75: number }> {
  return [...windows.entries()].map(([key, values]) => {
    const [metric, route] = key.split(' ');
    const sorted = [...values].sort((a, b) => a - b);
    return { metric, route, samples: values.length, p75: Math.round(percentile(sorted, 0.75) * 1000) / 1000 };
  }).sort((a, b) => a.metric.localeCompare(b.metric) || b.samples - a.samples);
}

/** Tests only. */
export function resetVitals(): void { windows.clear(); }
