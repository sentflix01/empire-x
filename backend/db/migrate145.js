/**
 * migrate145.js — Follow requests (owner, 28 Dec 2026; DECISIONS 2026-12-28 "Follow requests"; QA pass 3, T-22).
 *
 * Following someone whose posts are not for everyone asks them first (lib/follows.ts). One row per pair of people:
 * - waiting: `closed_at` is NULL;
 * - closed: the person cancelled or the owner declined. Kept 30 days, so asking again soon sends no second notice
 *   (`notified_at`), then deleted by the daily `waiting-list-cleanup` job.
 * Accepting deletes the row and adds the follow. A row never gives access to anything: only `follows` does.
 *
 * New table; every statement is safe to run again. Rollback: DROP TABLE IF EXISTS follow_requests;
 */
module.exports = async function migrate145(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS follow_requests (
      id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      requester_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      owner_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      notified_at  TIMESTAMPTZ,
      closed_at    TIMESTAMPTZ,
      UNIQUE (requester_id, owner_id),
      CHECK (requester_id <> owner_id)
    );
    CREATE INDEX IF NOT EXISTS idx_follow_requests_owner_waiting ON follow_requests (owner_id, created_at DESC) WHERE closed_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_follow_requests_closed ON follow_requests (closed_at) WHERE closed_at IS NOT NULL;
  `);
  console.log('✅ migrate145: follow_requests');
};
