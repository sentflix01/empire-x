/**
 * lib/emailOutbox.ts — transactional emails that survive a mail-provider
 * failure (audit NB-086).
 *
 * `queueEmail()` stores the email (db/migrate125.js) and tries it at once, so
 * a working provider delivers as fast as before. A failed try is retried by
 * `drainEmailOutbox()` (the `email-outbox` job, every 15 minutes in process
 * and from scheduled-jobs.yml) after 1, 5, 30, 120 and 360 minutes; after 6
 * tries the row is `failed` and the `email_outbox_failed` alert names the
 * count (lib/alerts.ts).
 *
 * A row is claimed (status `sending`) before it is sent, so the immediate try
 * and the job never send one email twice. A claim older than 15 minutes (the
 * process died mid-send) is released and tried again: at worst a duplicate
 * email, never a lost one. Once sent, the body is cleared; rows are deleted
 * after 7 days (sent) or 30 days (failed).
 *
 * If the database itself fails, queueEmail falls back to one direct send, so
 * an email is never dropped because the outbox was unavailable.
 */
import pool from '../db/pool';
import logger from './logger';
import { sendCustomEmail } from '../utils/mailer';

export const MAX_ATTEMPTS = 6;
/** Minutes to wait after try n (1-based) before the next one. */
export const BACKOFF_MINUTES = [1, 5, 30, 120, 360];
export const STALE_CLAIM_MINUTES = 15;
export const SENT_RETENTION_DAYS = 7;
export const FAILED_RETENTION_DAYS = 30;

type OutboxRow = { id: string; to_email: string; subject: string; html: string | null; attempts: number; kind: string };

const shortError = (err: unknown) => String((err as Error)?.message ?? err).slice(0, 500);

/** Sends one claimed row and records the result. */
async function deliver(row: OutboxRow): Promise<'sent' | 'retry' | 'failed'> {
  try {
    await sendCustomEmail(row.to_email, row.subject, row.html ?? '');
    await pool.query(`UPDATE email_outbox SET status='sent', sent_at=NOW(), html=NULL, last_error=NULL, claimed_at=NULL WHERE id=$1`, [row.id]);
    return 'sent';
  } catch (err) {
    const final = row.attempts >= MAX_ATTEMPTS;
    const wait = BACKOFF_MINUTES[Math.min(row.attempts, BACKOFF_MINUTES.length) - 1] ?? BACKOFF_MINUTES[BACKOFF_MINUTES.length - 1];
    await pool.query(
      `UPDATE email_outbox SET status=$2, last_error=$3, claimed_at=NULL,
              next_attempt_at = NOW() + make_interval(mins => $4::int) WHERE id=$1`,
      [row.id, final ? 'failed' : 'pending', shortError(err), wait],
    ).catch((e: Error) => logger.error({ err: e.message, id: row.id }, 'email outbox: could not record a failed send'));
    logger.warn({ kind: row.kind, id: row.id, attempts: row.attempts, final, err: shortError(err) }, 'email outbox: send failed');
    return final ? 'failed' : 'retry';
  }
}

const CLAIM = `UPDATE email_outbox SET status='sending', attempts=attempts+1, claimed_at=NOW()`;

/**
 * Stores an email and tries to send it now. Resolves once stored and tried;
 * it never throws, so a caller may `void` it.
 */
export async function queueEmail(to: string, subject: string, html: string, kind: string): Promise<void> {
  let id: string | undefined;
  try {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO email_outbox (to_email, subject, html, kind) VALUES ($1, $2, $3, $4) RETURNING id`,
      [to, subject.slice(0, 300), html, kind],
    );
    id = rows[0]?.id;
  } catch (err) {
    logger.error({ err: shortError(err), kind }, 'email outbox: could not store an email; sending it directly');
    await sendCustomEmail(to, subject, html).catch((e: Error) => logger.error({ err: shortError(e), kind }, 'email outbox: direct send failed too'));
    return;
  }
  if (!id) return;
  try {
    const { rows } = await pool.query<OutboxRow>(`${CLAIM} WHERE id=$1 AND status='pending' RETURNING id, to_email, subject, html, attempts, kind`, [id]);
    if (rows[0]) await deliver(rows[0]);
  } catch (err) {
    // Stored: the job sends it.
    logger.warn({ err: shortError(err), kind }, 'email outbox: immediate try failed; the job will retry');
  }
}

/** The `email-outbox` job: retries due emails, releases stale claims, applies retention. */
export async function drainEmailOutbox(limit = 50): Promise<{ sent: number; retried: number; failed: number; released: number; purged: number }> {
  const released = await pool.query(
    `UPDATE email_outbox SET status='pending', claimed_at=NULL
      WHERE status='sending' AND claimed_at < NOW() - make_interval(mins => $1::int)`,
    [STALE_CLAIM_MINUTES],
  );
  const { rows } = await pool.query<OutboxRow>(
    `${CLAIM}
      WHERE id IN (SELECT id FROM email_outbox WHERE status='pending' AND next_attempt_at <= NOW()
                    ORDER BY next_attempt_at LIMIT $1 FOR UPDATE SKIP LOCKED)
      RETURNING id, to_email, subject, html, attempts, kind`,
    [Math.min(Math.max(limit, 1), 200)],
  );
  const out = { sent: 0, retried: 0, failed: 0, released: released.rowCount ?? 0, purged: 0 };
  // One at a time: the free mail and database plans have low limits.
  for (const row of rows) {
    const result = await deliver(row);
    if (result === 'sent') out.sent += 1; else if (result === 'retry') out.retried += 1; else out.failed += 1;
  }
  const purged = await pool.query(
    `DELETE FROM email_outbox
      WHERE (status='sent' AND created_at < NOW() - make_interval(days => $1::int))
         OR (status='failed' AND created_at < NOW() - make_interval(days => $2::int))`,
    [SENT_RETENTION_DAYS, FAILED_RETENTION_DAYS],
  );
  out.purged = purged.rowCount ?? 0;
  if (rows.length || out.released || out.purged) logger.info(out, 'email outbox drained');
  return out;
}
