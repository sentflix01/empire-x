/**
 * routes/internalJobs.ts — run scheduled jobs on request.
 *
 * The backend runs on a host that sleeps when idle, so in-process timers can
 * stop for hours. A scheduler (.github/workflows/scheduled-jobs.yml) calls
 * POST /api/internal/jobs/:name every 15 minutes; the request also wakes the
 * server. The in-process timers stay as a fallback: every job is idempotent.
 *
 * Disabled (404) unless JOBS_SECRET is set (32+ characters). Callers send
 * `Authorization: Bearer <JOBS_SECRET>`.
 *
 * A lease row in job_leases (migrate98) keeps two runs of the same job from
 * overlapping across instances (audit NB-045). It is taken with one
 * conditional upsert (`... WHERE locked_until < NOW()`), so it works through
 * Supabase's transaction-mode pooler, where a session-level advisory lock
 * could be released on a different backend and leak. A lease expires on its
 * own after `leaseSeconds`, so a crashed run never blocks the job for good.
 * A second call while the lease is held answers 409 with how long the
 * current run has been going; the workflow warns, and fails once that is
 * over an hour.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import logger from '../lib/logger';
import pool from '../db/pool';
import { runDirectOrderExpiry, runAppointmentReminders } from '../lib/directOrderExpiry';
import { deleteExpiredStories } from '../db/cleanupStories';
import { deleteExpiredAuthState } from '../lib/authSecurityStore';
import { runBusinessDeletions } from '../lib/businessDeletion';
import { runAlertChecks } from '../lib/alerts';
import { purgeRemovedContent } from '../lib/moderationRetention';
import { runVerificationCleanup } from '../lib/verificationRetention';
import { runDataRetention } from '../lib/dataRetention';
import { drainEmailOutbox } from '../lib/emailOutbox';
import { acquireJobLease, releaseJobLease } from '../lib/jobLease';

const { runBusinessSubscriptionLifecycle } = require('../scripts/business-subscription-lifecycle') as {
  runBusinessSubscriptionLifecycle: () => Promise<unknown>;
};
// Daily jobs (audit NB-035). Each skips on its own when it is not due.
const { runScheduledBackup } = require('../scripts/backup-database') as { runScheduledBackup: (opts?: { minAgeHours?: number }) => Promise<unknown> };
const { runScheduledDigests } = require('../scripts/showroom-digests') as { runScheduledDigests: () => Promise<unknown> };

// One-time data patch: backfill feed_ticker sections from profile ticker_text
const migrate83 = require('../db/migrate83') as (pool: typeof import('../db/pool').default) => Promise<void>;
// One-time data patch: set carousel spotlight on demo/seed showrooms (NULL mode only)
const migrate84 = require('../db/migrate84') as (pool: typeof import('../db/pool').default) => Promise<void>;
// One-time data patch: force-refresh spotlight tabs on ALL demo/seed showrooms
const migrate85 = require('../db/migrate85') as (pool: typeof import('../db/pool').default) => Promise<void>;

/** How long a run may hold its lease before another run may start; longer than the job normally takes. */
const LEASE_DEFAULT_S = 30 * 60;

export const JOBS: Record<string, { leaseSeconds: number; run: () => Promise<unknown> }> = {
  // Every 15 minutes (scheduled-jobs.yml)
  'subscription-lifecycle':    { leaseSeconds: LEASE_DEFAULT_S, run: () => runBusinessSubscriptionLifecycle() },
  'direct-order-expiry':       { leaseSeconds: LEASE_DEFAULT_S, run: () => runDirectOrderExpiry() },
  'stories-cleanup':           { leaseSeconds: LEASE_DEFAULT_S, run: () => deleteExpiredStories() },
  'auth-state-cleanup':        { leaseSeconds: LEASE_DEFAULT_S, run: () => deleteExpiredAuthState() },
  'business-deletions':        { leaseSeconds: LEASE_DEFAULT_S, run: () => runBusinessDeletions() },
  'alert-checks':              { leaseSeconds: 10 * 60, run: () => runAlertChecks(pool) },
  'appointment-reminders':     { leaseSeconds: LEASE_DEFAULT_S, run: () => runAppointmentReminders() },
  // Retries order emails that did not go out (lib/emailOutbox.ts, NB-086)
  'email-outbox':              { leaseSeconds: LEASE_DEFAULT_S, run: () => drainEmailOutbox() },
  // Daily (scheduled-jobs.yml)
  'database-backup':           { leaseSeconds: 3 * 60 * 60, run: () => runScheduledBackup() },
  // Called by deploy.yml before it runs pending migrations (audit NB-344): a
  // backup under an hour old counts, otherwise a new one is made and stored.
  'pre-migration-backup':      { leaseSeconds: 3 * 60 * 60, run: () => runScheduledBackup({ minAgeHours: 1 }) },
  'showroom-digests':          { leaseSeconds: 2 * 60 * 60, run: () => runScheduledDigests() },
  // Removed content past 180 days / a closed appeal, unless held (DECISIONS 2026-12-09, decision 8)
  'moderation-purge':          { leaseSeconds: LEASE_DEFAULT_S, run: () => purgeRemovedContent(pool) },
  // Identity images 30 days after the review decision; unsubmitted uploads after 24 h (NB-472)
  'verification-cleanup':      { leaseSeconds: LEASE_DEFAULT_S, run: () => runVerificationCleanup(pool) },
  // Audit logs and internal events after 1 year, error events and webhook ids after 90 days (NB-089)
  'data-retention':            { leaseSeconds: LEASE_DEFAULT_S, run: () => runDataRetention(pool) },
  // One-time data patches, run by hand
  'feed-ticker-backfill':      { leaseSeconds: LEASE_DEFAULT_S, run: () => migrate83(pool) },
  'demo-spotlight-carousel':   { leaseSeconds: LEASE_DEFAULT_S, run: () => migrate84(pool) },
  'demo-spotlight-refresh':    { leaseSeconds: LEASE_DEFAULT_S, run: () => migrate85(pool) },
};

// The lease is shared with the in-process timers (lib/jobLease.ts, audit NB-081).

const MIN_SECRET_LENGTH = 32;

/** Constant-time check of the bearer token against JOBS_SECRET. */
export function isAuthorizedJobRequest(header: string | undefined, secret = process.env.JOBS_SECRET): boolean {
  if (!secret || secret.length < MIN_SECRET_LENGTH || !header?.startsWith('Bearer ')) return false;
  const given = crypto.createHash('sha256').update(header.slice(7)).digest();
  const expected = crypto.createHash('sha256').update(secret).digest();
  return crypto.timingSafeEqual(given, expected);
}

/**
 * A short, safe code for why a job failed (audit NB-351), returned in the 500
 * body and logged, so the scheduled-jobs run names the cause. Only codes are
 * returned, never an error message: a pg or AWS message can carry a host,
 * a bucket or part of a connection string.
 */
const SAFE_REASON = /^[A-Za-z0-9_.:-]{1,64}$/;
export function jobFailureReason(err: unknown): string {
  const e = err as { publicReason?: unknown; name?: unknown; code?: unknown; result?: { reason?: unknown } } | null;
  const candidates = [e?.publicReason, e?.result?.reason, e?.code, e?.name];
  for (const c of candidates) {
    if (typeof c === 'string' && SAFE_REASON.test(c) && c !== 'Error') return c;
  }
  return 'unknown';
}

const router = Router();

router.post('/jobs/:name', async (req: Request, res: Response) => {
  const secret = process.env.JOBS_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) { res.status(404).json({ error: 'Not found' }); return; }
  if (!isAuthorizedJobRequest(req.get('authorization'), secret)) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const job = JOBS[req.params.name];
  if (!job) { res.status(404).json({ error: 'Unknown job' }); return; }

  const name = req.params.name;
  const holder = crypto.randomUUID();
  const started = Date.now();
  let leased = false;
  try {
    const lease = await acquireJobLease(name, holder, job.leaseSeconds);
    if (!lease.acquired) {
      logger.warn({ job: name, runningForSeconds: lease.runningForSeconds }, 'Scheduled job already running; skipped');
      res.status(409).json({ job: name, status: 'already_running', running_for_s: lease.runningForSeconds });
      return;
    }
    leased = true;
    const result = await job.run();
    const ms = Date.now() - started;
    await releaseJobLease(name, holder, 'done', ms).catch((err) => logger.warn({ job: name, err: (err as Error).message }, 'Could not release job lease'));
    logger.info({ job: name, ms }, 'Scheduled job finished');
    res.json({ job: name, status: 'done', ms, result: result ?? null });
  } catch (err) {
    if (leased) await releaseJobLease(name, holder, 'failed', Date.now() - started).catch(() => undefined);
    const reason = jobFailureReason(err);
    logger.error({ job: name, reason, err: (err as Error).message }, 'Scheduled job failed');
    res.status(500).json({ job: name, status: 'failed', reason });
  }
});

module.exports = router;
module.exports.JOBS = JOBS;
module.exports.jobFailureReason = jobFailureReason;
module.exports.isAuthorizedJobRequest = isAuthorizedJobRequest;
module.exports.acquireJobLease = acquireJobLease;
module.exports.releaseJobLease = releaseJobLease;
