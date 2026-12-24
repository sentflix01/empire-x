/** Request counts and response times on GET /api/metrics (audit NB-191). */
import { recordRequest, requestStats, resetRequestStats } from '../lib/requestStats';

const T0 = 1_800_000_000_000;
beforeEach(resetRequestStats);

describe('requestStats', () => {
  it('has no numbers before the first request', () => {
    expect(requestStats(T0)).toMatchObject({ requests: 0, success_rate: null, p95_ms: null });
  });

  it('counts requests, 5xx, 429 and response times', () => {
    for (let i = 0; i < 94; i += 1) recordRequest(200, 20, T0);
    for (let i = 0; i < 4; i += 1) recordRequest(429, 400, T0);
    recordRequest(500, 2900, T0); recordRequest(503, 60_000, T0);
    expect(requestStats(T0)).toMatchObject({ requests: 100, errors_5xx: 2, too_many_requests: 4, success_rate: 0.98, p50_ms: 25, p95_ms: 500, p99_ms: 3000 });
  });

  it('forgets requests older than an hour', () => {
    recordRequest(500, 10, T0);
    recordRequest(200, 10, T0 + 61 * 60_000);
    expect(requestStats(T0 + 61 * 60_000)).toMatchObject({ requests: 1, errors_5xx: 0, success_rate: 1 });
    expect(requestStats(T0 + 3 * 60 * 60_000).requests).toBe(0);
  });
});
