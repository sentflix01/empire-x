/**
 * lib/requestStats.ts — Request counts, errors and response times of this
 * instance (audit NB-191), so the targets in docs/infrastructure/SLO.md can be
 * read from GET /api/metrics (admin). Kept in memory in one-minute buckets for
 * the last hour: free, no personal data, and reset by a restart or a sleep.
 * Longer periods come from UptimeRobot and the host's logs.
 */

/** Upper edges of the response-time buckets in ms; the last one is open. */
const EDGES_MS = [25, 50, 100, 200, 300, 500, 800, 1500, 3000, 10_000, Infinity];
const WINDOW_MINUTES = 60;

interface Minute { at: number; requests: number; errors5xx: number; tooMany: number; times: number[] }
let minutes: Minute[] = [];
const startedAt = Date.now();

export function recordRequest(status: number, ms: number, now = Date.now()): void {
  const at = Math.floor(now / 60_000);
  let current = minutes[minutes.length - 1];
  if (!current || current.at !== at) {
    current = { at, requests: 0, errors5xx: 0, tooMany: 0, times: EDGES_MS.map(() => 0) };
    minutes.push(current);
    minutes = minutes.filter((m) => m.at > at - WINDOW_MINUTES);
  }
  current.requests += 1;
  if (status >= 500) current.errors5xx += 1;
  if (status === 429) current.tooMany += 1;
  current.times[EDGES_MS.findIndex((edge) => ms <= edge)] += 1;
}

/** The bucket edge under which `share` of the requests finished; null when there were none or it is over 10 s. */
function percentile(times: number[], total: number, share: number): number | null {
  if (!total) return null;
  let seen = 0;
  for (let i = 0; i < times.length; i += 1) {
    seen += times[i];
    if (seen >= total * share) return Number.isFinite(EDGES_MS[i]) ? EDGES_MS[i] : null;
  }
  return null;
}

export interface RequestStats {
  window_minutes: number;
  uptime_seconds: number;
  requests: number;
  errors_5xx: number;
  too_many_requests: number;
  /** Share of requests that did not end in a 5xx, 0–1; null without requests. */
  success_rate: number | null;
  /** "At most this many ms" for half, 95% and 99% of the requests. */
  p50_ms: number | null;
  p95_ms: number | null;
  p99_ms: number | null;
}

export function requestStats(now = Date.now()): RequestStats {
  const from = Math.floor(now / 60_000) - WINDOW_MINUTES;
  const live = minutes.filter((m) => m.at > from);
  const sum = (pick: (m: Minute) => number) => live.reduce((n, m) => n + pick(m), 0);
  const requests = sum((m) => m.requests);
  const errors = sum((m) => m.errors5xx);
  const times = EDGES_MS.map((_, i) => sum((m) => m.times[i]));
  return {
    window_minutes: WINDOW_MINUTES,
    uptime_seconds: Math.round((now - startedAt) / 1000),
    requests, errors_5xx: errors, too_many_requests: sum((m) => m.tooMany),
    success_rate: requests ? Math.round((1 - errors / requests) * 1e5) / 1e5 : null,
    p50_ms: percentile(times, requests, 0.5), p95_ms: percentile(times, requests, 0.95), p99_ms: percentile(times, requests, 0.99),
  };
}

/** Tests only. */
export function resetRequestStats(): void { minutes = []; }

module.exports = { recordRequest, requestStats, resetRequestStats };
