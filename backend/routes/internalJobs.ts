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
import { sendMapLocationNotices } from '../lib/mapLocationNotices';
import { sendMembershipReminders } from '../lib/memberships';
import { purgeWaitingList } from '../lib/waitingList';
import { purgeClosedFollowRequests } from '../lib/follows';
import { purgeOldPositions } from '../lib/locationSharing';
import { purgeRemovedContent } from '../lib/moderationRetention';
import { runAccountErasure } from '../lib/accountErasure';
import { countBusinessRewards } from '../lib/businessRewards';

const { runBusinessSubscriptionLifecycle } = require('../scripts/business-subscription-lifecycle') as {
  runBusinessSubscriptionLifecycle: () => Promise<unknown>;
};
// Daily jobs (audit NB-035). Each skips on its own when it is not due.
const { runScheduledBackup } = require('../scripts/backup-database') as { runScheduledBackup: () => Promise<unknown> };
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
  // Files, Stripe plans and closed cases of deleted accounts (DECISIONS 2026-12-23)
  'account-erasure':           { leaseSeconds: 10 * 60, run: () => runAccountErasure() },
  // Daily (scheduled-jobs.yml)
  'database-backup':           { leaseSeconds: 3 * 60 * 60, run: () => runScheduledBackup() },
  'showroom-digests':          { leaseSeconds: 2 * 60 * 60, run: () => runScheduledDigests() },
  // Removed content past 180 days / a closed appeal, unless held (DECISIONS 2026-12-09, decision 8)
  'moderation-purge':          { leaseSeconds: LEASE_DEFAULT_S, run: () => purgeRemovedContent(pool) },
  // Contact details 30 days after the person was told, or after 12 months (DECISIONS 2026-12-24)
  // Also closed follow requests after 30 days (DECISIONS 2026-12-28), and shared positions older than 24 hours (2026-12-31)
  'waiting-list-cleanup':      { leaseSeconds: LEASE_DEFAULT_S, run: async () => ({ waiting_list: await purgeWaitingList(), follow_requests: await purgeClosedFollowRequests(), positions: await purgeOldPositions() }) },
  // Rewards businesses earn from completed orders and reviews (DECISIONS 2027-01-02)
  'business-rewards':          { leaseSeconds: LEASE_DEFAULT_S, run: () => countBusinessRewards() },
  // One reminder 3 days before a paid membership ends (DECISIONS 2026-12-24)
  'membership-reminders':      { leaseSeconds: LEASE_DEFAULT_S, run: () => sendMembershipReminders() },
  // One message per business that is not on the map (DECISIONS 2027-01-01)
  'map-location-notices':      { leaseSeconds: LEASE_DEFAULT_S, run: () => sendMapLocationNotices() },
  // One-time data patches, run by hand
  'feed-ticker-backfill':      { leaseSeconds: LEASE_DEFAULT_S, run: () => migrate83(pool) },
  'demo-spotlight-carousel':   { leaseSeconds: LEASE_DEFAULT_S, run: () => migrate84(pool) },
  'demo-spotlight-refresh':    { leaseSeconds: LEASE_DEFAULT_S, run: () => migrate85(pool) },
};

/**
 * Takes the job's lease for `seconds` if no unexpired lease exists. When it
 * is held, also says how long the current run has been going.
 */
export async function acquireJobLease(name: string, holder: string, seconds: number): Promise<{ acquired: true } | { acquired: false; runningForSeconds: number | null }> {
  const { rows } = await pool.query(
    `INSERT INTO job_leases (name, holder, locked_until, last_started_at, last_status, updated_at)
     VALUES ($1, $2, NOW() + make_interval(secs => $3), NOW(), 'running', NOW())
     ON CONFLICT (name) DO UPDATE
       SET holder = EXCLUDED.holder, locked_until = EXCLUDED.locked_until,
           last_started_at = NOW(), last_status = 'running', updated_at = NOW()
       WHERE job_leases.locked_until < NOW()
     RETURNING name`,
    [name, holder, seconds],
  );
  if (rows.length) return { acquired: true };
  const { rows: [current] } = await pool.query<{ running_for: number | null }>(
    `SELECT EXTRACT(EPOCH FROM NOW() - last_started_at)::int AS running_for FROM job_leases WHERE name = $1`,
    [name],
  );
  return { acquired: false, runningForSeconds: current?.running_for ?? null };
}

/** Ends this run's lease (only if it still holds it) and records the outcome. */
export async function releaseJobLease(name: string, holder: string, status: 'done' | 'failed', ms: number): Promise<void> {
  await pool.query(
    `UPDATE job_leases SET locked_until = NOW(), last_finished_at = NOW(), last_status = $3, last_duration_ms = $4, updated_at = NOW()
      WHERE name = $1 AND holder = $2`,
    [name, holder, status, ms],
  );
}

const MIN_SECRET_LENGTH = 32;

/** Constant-time check of the bearer token against JOBS_SECRET. */
export function isAuthorizedJobRequest(header: string | undefined, secret = process.env.JOBS_SECRET): boolean {
  if (!secret || secret.length < MIN_SECRET_LENGTH || !header?.startsWith('Bearer ')) return false;
  const given = crypto.createHash('sha256').update(header.slice(7)).digest();
  const expected = crypto.createHash('sha256').update(secret).digest();
  return crypto.timingSafeEqual(given, expected);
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
    logger.error({ job: name, err: (err as Error).message }, 'Scheduled job failed');
    // Only a job's own fixed code is shown: the message may hold secrets.
    const { publicReason } = err as { publicReason?: string };
    res.status(500).json({ job: name, status: 'failed', ...(publicReason ? { reason: publicReason } : {}) });
  }
});

module.exports = router;
module.exports.JOBS = JOBS;
module.exports.isAuthorizedJobRequest = isAuthorizedJobRequest;
module.exports.acquireJobLease = acquireJobLease;
module.exports.releaseJobLease = releaseJobLease;
