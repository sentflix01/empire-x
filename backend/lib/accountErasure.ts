/**
 * lib/accountErasure.ts — finishes an account deletion after its transaction
 * committed (DECISIONS 2026-12-23, part 3).
 *
 *   files  deletes the queued files (account_erasure_files) from storage. A
 *          failed one stays queued and is tried again, later each time.
 *   plans  cancels the seller's Stripe plan, so the card is not charged again.
 *   shop   erases a reported or removed website or product once its case ends.
 *
 * The delete request calls finishErasure() with a time budget; whatever is
 * left is done by the `account-erasure` job (routes/internalJobs.ts, every 15
 * minutes). Only accounts with an account_erasures row are touched. Every step
 * can run twice.
 */
import pool from '../db/pool';
import logger from './logger';
import { isEnabled } from './featureFlags';
import { siteListChanged } from './moderation';
import { deleteStoredFiles, type FileDeletionReport, type FileOutcome } from './storedFiles';
import { getStripeClient } from './stripeClient';
import { ERASE_SHOP_FLAG, eraseShop } from './shopErasure';

const FILE_BATCH = 25;
const REQUEST_BUDGET_MS = 5_000;
const JOB_BUDGET_MS = 120_000;
/** After this many tries a file is reported as an error on every run. */
const STUCK_AFTER = 5;

interface QueuedFile { user_id: string; ref: string }

async function deleteQueuedFiles(userId: string | null, deadline: number): Promise<FileDeletionReport> {
  const total: FileDeletionReport = { deleted: 0, external: 0, failed: 0 };
  while (Date.now() < deadline) {
    // Claiming moves the next try on, so a crash or a second worker never handles a file at the same time.
    const { rows } = await pool.query<QueuedFile>(
      `UPDATE account_erasure_files q
          SET attempts = attempts + 1, next_attempt_at = NOW() + LEAST(INTERVAL '15 minutes' * power(2, LEAST(attempts, 7)), INTERVAL '1 day')
        WHERE (q.user_id, q.ref) IN (
          SELECT user_id, ref FROM account_erasure_files
           WHERE next_attempt_at <= NOW() AND ($1::uuid IS NULL OR user_id = $1)
           ORDER BY next_attempt_at LIMIT ${FILE_BATCH} FOR UPDATE SKIP LOCKED)
        RETURNING q.user_id, q.ref`,
      [userId],
    );
    if (!rows.length) break;
    const byOwner = new Map<string, string[]>();
    for (const r of rows) byOwner.set(r.user_id, [...(byOwner.get(r.user_id) ?? []), r.ref]);
    for (const [ownerId, refs] of byOwner) {
      const outcomes = new Map<string, FileOutcome>();
      const report = await deleteStoredFiles(refs, { ownerId, onResult: (ref, outcome) => outcomes.set(ref, outcome) });
      total.deleted += report.deleted; total.external += report.external; total.failed += report.failed;
      const settled = refs.filter((ref) => ['deleted', 'kept'].includes(outcomes.get(ref) ?? 'failed'));
      const evidence = refs.filter((ref) => outcomes.get(ref) === 'evidence');
      if (settled.length) await pool.query('DELETE FROM account_erasure_files WHERE user_id = $1 AND ref = ANY($2::text[])', [ownerId, settled]);
      // Not a failure: look again later, when the case may have ended.
      if (evidence.length) {
        await pool.query(
          "UPDATE account_erasure_files SET attempts = 0, next_attempt_at = NOW() + INTERVAL '7 days' WHERE user_id = $1 AND ref = ANY($2::text[])",
          [ownerId, evidence],
        );
      }
    }
  }
  return total;
}

/** Cancels Stripe plans of deleted accounts at once. Read from the current state, so a late webhook cannot revive one. */
async function cancelPlans(userId: string | null): Promise<{ cancelled: number; failed: number }> {
  const { rows } = await pool.query<{ business_id: string; stripe_subscription_id: string }>(
    `SELECT bs.business_id, bs.stripe_subscription_id
       FROM business_subscriptions bs
       JOIN businesses b ON b.id = bs.business_id
       JOIN account_erasures e ON e.user_id = b.owner_id
      WHERE bs.stripe_subscription_id IS NOT NULL AND bs.status <> 'cancelled' AND ($1::uuid IS NULL OR e.user_id = $1)
      LIMIT 50`,
    [userId],
  );
  const result = { cancelled: 0, failed: 0 };
  if (!rows.length) return result;
  const stripe = getStripeClient();
  for (const row of rows) {
    try {
      if (!stripe) throw new Error('Stripe is not configured');
      await stripe.subscriptions.cancel(row.stripe_subscription_id, {}, { timeout: 5_000, maxNetworkRetries: 1 });
    } catch (err) {
      // Stripe answers resource_missing for a plan that is already cancelled.
      if ((err as { code?: string }).code !== 'resource_missing') {
        result.failed++;
        logger.error({ err: (err as Error).message, businessId: row.business_id }, 'account erasure: Stripe plan not cancelled, will be tried again');
        continue;
      }
      logger.warn({ businessId: row.business_id }, 'account erasure: Stripe has no such active plan, marked as cancelled');
    }
    await pool.query(
      "UPDATE business_subscriptions SET status = 'cancelled', updated_at = NOW() WHERE business_id = $1 AND stripe_subscription_id = $2",
      [row.business_id, row.stripe_subscription_id],
    );
    result.cancelled++;
  }
  return result;
}

/** Erases what an open case kept, once nothing keeps it any more. */
async function eraseClosedCases(): Promise<{ done: number; pending: number; failed: number }> {
  const result = { done: 0, pending: 0, failed: 0 };
  if (!(await isEnabled(ERASE_SHOP_FLAG))) return result;
  const { rows } = await pool.query<{ user_id: string }>(
    "SELECT user_id FROM account_erasures WHERE shop_state = 'pending' AND updated_at < NOW() - INTERVAL '6 hours' ORDER BY updated_at LIMIT 50",
  );
  for (const { user_id: userId } of rows) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const state = await eraseShop(client, userId);
      await client.query('UPDATE account_erasures SET shop_state = $2, updated_at = NOW() WHERE user_id = $1', [userId, state]);
      await client.query('COMMIT');
      result[state]++;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      result.failed++;
      logger.error({ err: (err as Error).message, userId }, 'account erasure: shop leftovers not erased, will be tried again');
    } finally {
      client.release();
    }
  }
  return result;
}

/** Right after the deletion committed. Never throws: the account is deleted, the job finishes the rest. */
export async function finishErasure(userId: string): Promise<FileDeletionReport> {
  siteListChanged();
  const [plans, files] = await Promise.allSettled([
    cancelPlans(userId), deleteQueuedFiles(userId, Date.now() + REQUEST_BUDGET_MS),
  ]);
  for (const step of [plans, files]) {
    if (step.status === 'rejected') logger.error({ err: (step.reason as Error).message, userId }, 'account erasure: left for the job');
  }
  return files.status === 'fulfilled' ? files.value : { deleted: 0, external: 0, failed: 0 };
}

/** The `account-erasure` job. */
export async function runAccountErasure(): Promise<Record<string, unknown>> {
  const plans = await cancelPlans(null);
  const shops = await eraseClosedCases();
  const files = await deleteQueuedFiles(null, Date.now() + JOB_BUDGET_MS);
  const { rows: [queue] } = await pool.query<{ waiting: number; stuck: number }>(
    'SELECT COUNT(*)::int AS waiting, (COUNT(*) FILTER (WHERE attempts >= $1))::int AS stuck FROM account_erasure_files', [STUCK_AFTER],
  );
  if (queue?.stuck) logger.error({ stuck: queue.stuck }, 'account erasure: files of deleted accounts still cannot be deleted from storage');
  return { plans, shops, files, waiting: queue?.waiting ?? 0, stuck: queue?.stuck ?? 0 };
}

const INTERVAL_MS = 15 * 60 * 1000;

/** In-process timer, as for the other jobs: GitHub often starts the scheduled-jobs workflow hours late. */
export function startAccountErasure(): void {
  if (process.env.NODE_ENV !== 'production') return;
  setInterval(() => {
    void runAccountErasure().catch((err) => logger.error({ err: (err as Error).message }, 'account erasure: run failed, will be tried again'));
  }, INTERVAL_MS).unref();
}
