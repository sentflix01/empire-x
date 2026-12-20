/**
 * lib/jobLease.ts — one run of a scheduled job at a time, across every
 * backend instance (audit NB-081).
 *
 * The same jobs start two ways: in-process timers on every instance, and the
 * scheduled-jobs workflow through POST /internal/jobs/:name. Both take a
 * lease row in `job_leases` (migrate95) first, under the same job name, so a
 * second instance, a restart or an overlapping trigger skips the run instead
 * of doing it twice (two expiry emails, two backups, two refunds of stock).
 */
import crypto from 'crypto';
import pool from '../db/pool';
import logger from './logger';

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

/**
 * Runs `fn` only if this instance takes the job's lease; otherwise skips.
 * For in-process timers: never throws, so a failed tick cannot crash the
 * process. A lease that cannot be taken (database down) also skips the run.
 */
export async function runExclusive(name: string, leaseSeconds: number, fn: () => Promise<unknown>): Promise<'done' | 'skipped' | 'failed'> {
  const holder = crypto.randomUUID();
  let lease: Awaited<ReturnType<typeof acquireJobLease>>;
  try {
    lease = await acquireJobLease(name, holder, leaseSeconds);
  } catch (err) {
    logger.warn({ job: name, err: (err as Error).message }, 'Scheduled job skipped: lease unavailable');
    return 'skipped';
  }
  if (!lease.acquired) {
    logger.debug({ job: name, runningForSeconds: lease.runningForSeconds }, 'Scheduled job running elsewhere; skipped');
    return 'skipped';
  }
  const started = Date.now();
  try {
    await fn();
    await releaseJobLease(name, holder, 'done', Date.now() - started).catch(() => undefined);
    return 'done';
  } catch (err) {
    await releaseJobLease(name, holder, 'failed', Date.now() - started).catch(() => undefined);
    logger.error({ job: name, err: (err as Error).message }, 'Scheduled job failed');
    return 'failed';
  }
}

module.exports = { acquireJobLease, releaseJobLease, runExclusive };
