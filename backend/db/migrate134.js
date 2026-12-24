/**
 * migrate134.js — account deletion that finishes what it started
 * (DECISIONS 2026-12-23, "Account deletion erases the shop too", part 3).
 *
 * account_erasures: one row per account deleted since this migration. Accounts
 *   deleted earlier have none, so the job never touches them (their clean-up
 *   needs its own approval). shop_state:
 *     'kept'    the switch account_deletion_erase_shop was off: hidden, not erased
 *     'pending' erased, except reported or removed items whose case is open
 *     'done'    erased
 * account_erasure_files: files still to delete from storage. Written in the
 *   same transaction as the deletion, so a crash or a storage error cannot
 *   lose one; lib/accountErasure.ts removes each row once its file is settled.
 *
 * New tables only; the code that is live before this change ignores them.
 * Idempotent. Rollback: DROP TABLE account_erasure_files, account_erasures;
 * (files still listed there would then stay in storage).
 */
module.exports = async function migrate134(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS account_erasures (
      user_id    UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      shop_state TEXT NOT NULL CHECK (shop_state IN ('kept','pending','done')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_account_erasures_pending ON account_erasures (updated_at) WHERE shop_state = 'pending';
    CREATE TABLE IF NOT EXISTS account_erasure_files (
      user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      ref             TEXT NOT NULL,
      attempts        INTEGER NOT NULL DEFAULT 0,
      next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, ref)
    );
    CREATE INDEX IF NOT EXISTS idx_account_erasure_files_due ON account_erasure_files (next_attempt_at);
  `);
  console.log('✅ migrate134: account erasure records and file queue');
};
