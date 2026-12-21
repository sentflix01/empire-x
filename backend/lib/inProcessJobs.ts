/**
 * lib/inProcessJobs.ts — the two 15-minute jobs that had no in-process timer
 * (audit NB-069).
 *
 * GitHub runs scheduled workflows best-effort: the 15-minute runs of
 * scheduled-jobs.yml arrived 3 to 7 hours apart (2026-12-17). Every job of
 * that set has an in-process timer except alert-checks and
 * auth-state-cleanup (and email-outbox, added for NB-086), so admin alerts and the clean-up of expired sign-in
 * state waited for GitHub. The server is kept awake by the free cron-job.org
 * ping of /health every minute, so a timer here keeps the 15-minute rhythm;
 * the workflow stays as the wake-up call and a backup.
 *
 * Every run takes the job's lease (lib/jobLease.ts), so two instances, a
 * restart or the workflow arriving at the same moment never run a job twice.
 * The job table is passed in (routes/internalJobs.ts JOBS), so this module
 * imports no route (NB-052).
 */
import logger from './logger';
import { runExclusive } from './jobLease';

type JobTable = Record<string, { leaseSeconds: number; run: () => Promise<unknown> }>;

/** The workflow's 15-minute set (scheduled-jobs.yml). */
export const FREQUENT_JOBS = [
  'subscription-lifecycle', 'direct-order-expiry', 'stories-cleanup', 'auth-state-cleanup',
  'business-deletions', 'alert-checks', 'appointment-reminders', 'email-outbox',
] as const;

/**
 * Already on their own lease-guarded timers: scripts/business-subscription-lifecycle.js,
 * lib/directOrderExpiry.ts, db/cleanupStories.ts (hourly) and lib/businessDeletion.ts.
 */
export const HAS_OWN_TIMER = new Set<string>([
  'subscription-lifecycle', 'direct-order-expiry', 'appointment-reminders', 'stories-cleanup', 'business-deletions',
]);

export const IN_PROCESS_INTERVAL_MS = 15 * 60 * 1000;

/** On in production unless IN_PROCESS_JOBS=off; elsewhere only with IN_PROCESS_JOBS=on. */
export function inProcessJobsEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const flag = (env.IN_PROCESS_JOBS ?? '').trim().toLowerCase();
  if (flag === 'off') return false;
  return flag === 'on' || env.NODE_ENV === 'production';
}

/** One pass over the 15-minute jobs without their own timer. Never throws. */
export async function runInProcessTick(jobs: JobTable): Promise<Record<string, 'done' | 'skipped' | 'failed'>> {
  const out: Record<string, 'done' | 'skipped' | 'failed'> = {};
  for (const name of FREQUENT_JOBS) {
    if (HAS_OWN_TIMER.has(name)) continue;
    const job = jobs[name];
    if (!job) { logger.warn({ job: name }, 'In-process job missing from the job table'); continue; }
    // One after another: the free database plan has few connections.
    out[name] = await runExclusive(name, job.leaseSeconds, job.run);
  }
  return out;
}

export function startInProcessJobs(jobs: JobTable): boolean {
  if (!inProcessJobsEnabled()) return false;
  const tick = () => { void runInProcessTick(jobs); };
  setInterval(tick, IN_PROCESS_INTERVAL_MS).unref();
  // A minute after start, so a deploy does not wait 15 minutes for the first run.
  setTimeout(tick, 60_000).unref();
  logger.info('In-process scheduled jobs on: alert-checks, auth-state-cleanup, email-outbox (every 15 minutes)');
  return true;
}
