/**
 * NB-069: the 15-minute jobs that had no in-process timer (alert-checks,
 * auth-state-cleanup) run inside the backend too, each behind its job lease.
 */
const runExclusive = jest.fn(async (_name: string, _s: number, fn: () => Promise<unknown>) => { await fn(); return 'done' as const; });
jest.mock('../lib/jobLease', () => ({ runExclusive: (...a: [string, number, () => Promise<unknown>]) => runExclusive(...a) }));

import { FREQUENT_JOBS, HAS_OWN_TIMER, inProcessJobsEnabled, runInProcessTick } from '../lib/inProcessJobs';

const { JOBS } = require('../routes/internalJobs') as { JOBS: Record<string, { leaseSeconds: number; run: () => Promise<unknown> }> };

it('is on in production, off elsewhere, and IN_PROCESS_JOBS overrides', () => {
  expect(inProcessJobsEnabled({ NODE_ENV: 'production' })).toBe(true);
  expect(inProcessJobsEnabled({ NODE_ENV: 'production', IN_PROCESS_JOBS: 'off' })).toBe(false);
  expect(inProcessJobsEnabled({ NODE_ENV: 'development' })).toBe(false);
  expect(inProcessJobsEnabled({ NODE_ENV: 'development', IN_PROCESS_JOBS: 'on' })).toBe(true);
});

it('covers the whole 15-minute set of the workflow', () => {
  const yml = require('fs').readFileSync(require('path').join(__dirname, '../../.github/workflows/scheduled-jobs.yml'), 'utf8') as string;
  const frequent = /jobs="(subscription-lifecycle[^"]+)"/.exec(yml)?.[1].split(' ') ?? [];
  expect([...FREQUENT_JOBS].sort()).toEqual([...frequent].sort());
  for (const name of FREQUENT_JOBS) expect(JOBS[name]).toBeDefined();
});

it('runs the jobs without their own timer, each through its lease', async () => {
  const fakeJobs = Object.fromEntries(FREQUENT_JOBS.map((n) => [n, { leaseSeconds: 60, run: jest.fn().mockResolvedValue(null) }]));
  const out = await runInProcessTick(fakeJobs);
  expect(Object.keys(out).sort()).toEqual(['alert-checks', 'auth-state-cleanup', 'email-outbox']);
  expect(runExclusive.mock.calls.map((c) => c[0]).sort()).toEqual(['alert-checks', 'auth-state-cleanup', 'email-outbox']);
  for (const n of FREQUENT_JOBS) expect(fakeJobs[n].run).toHaveBeenCalledTimes(HAS_OWN_TIMER.has(n) ? 0 : 1);
});
