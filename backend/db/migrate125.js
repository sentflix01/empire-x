/**
 * migrate125.js — An outbox for transactional emails (audit NB-086).
 *
 * Order emails were sent straight to the mail provider with
 * `.catch(() => undefined)`: a provider outage or a timeout lost the email for
 * good, and nobody knew. Each email is now stored first (lib/emailOutbox.ts),
 * tried at once, and retried by the `email-outbox` job with backoff until it
 * is sent or has failed 6 times.
 *
 * email_outbox:
 *   - to_email, subject, html: the message. html is cleared once sent (the
 *     body holds order details; the row stays as a delivery record).
 *   - kind: what the email is (order_confirmation, direct_order, ...), for
 *     counts and alerts; no personal data.
 *   - status: pending → sending → sent, or failed after the last try;
 *     attempts, last_error (provider message, no body), next_attempt_at.
 *   - Retention: sent rows 7 days, failed rows 30 days (the job deletes them).
 * The partial index serves the job's "due now" query only.
 *
 * A new table, so nothing waits on existing locks; lock_timeout is set anyway
 * like every migration. Idempotent. Rollback: DROP TABLE IF EXISTS
 * email_outbox; the order routes then need the direct sends back (git
 * history), or emails are only queued and never sent.
 */
module.exports = async function migrate125(pool) {
  const client = await pool.connect();
  try {
    await client.query("SET lock_timeout = '5s'");
    await client.query(`
      CREATE TABLE IF NOT EXISTS email_outbox (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        to_email TEXT NOT NULL CHECK (char_length(to_email) BETWEEN 3 AND 320),
        subject TEXT NOT NULL CHECK (char_length(subject) <= 300),
        html TEXT CHECK (html IS NULL OR char_length(html) <= 200000),
        kind TEXT NOT NULL CHECK (kind ~ '^[a-z_]{1,40}$'),
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed')),
        attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
        last_error TEXT CHECK (last_error IS NULL OR char_length(last_error) <= 500),
        next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        claimed_at TIMESTAMPTZ,
        sent_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_email_outbox_due ON email_outbox (next_attempt_at) WHERE status IN ('pending', 'sending')`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_email_outbox_status_created ON email_outbox (status, created_at)`);
  } finally {
    client.release();
  }
  console.log('✅ migrate125: email_outbox for retried transactional emails');
};
