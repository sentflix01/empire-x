/**
 * migrate135.js — Waiting list section (Pro, DECISIONS 2026-12-24).
 *
 * People who asked a business to tell them when something is back or a place is
 * free. `choice` is the item's name as the visitor saw it ('' = the business in
 * general). `contact_key` identifies the person once per open wait: the account,
 * the lower-case email or the phone digits. Rows go with the website and with the
 * visitor's account; lib/waitingList.ts deletes them 30 days after the person was
 * told, or 12 months after they joined.
 * New table only. Idempotent. Rollback: DROP TABLE waiting_list_entries;
 */
module.exports = async function migrate135(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS waiting_list_entries (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      showroom_id UUID NOT NULL REFERENCES showrooms(id) ON DELETE CASCADE,
      user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
      choice      TEXT NOT NULL DEFAULT '' CHECK (char_length(choice) <= 200),
      name        TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
      email       TEXT CHECK (char_length(email) BETWEEN 3 AND 254),
      phone       TEXT CHECK (char_length(phone) <= 20),
      contact_key TEXT NOT NULL,
      told_at     TIMESTAMPTZ,
      told_by     TEXT CHECK (told_by IN ('app', 'email', 'owner')),
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK (user_id IS NOT NULL OR email IS NOT NULL OR phone IS NOT NULL),
      CHECK ((told_at IS NULL) = (told_by IS NULL))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_waiting_list_open
      ON waiting_list_entries (showroom_id, choice, contact_key) WHERE told_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_waiting_list_site ON waiting_list_entries (showroom_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_waiting_list_user ON waiting_list_entries (user_id) WHERE user_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_waiting_list_told ON waiting_list_entries (told_at) WHERE told_at IS NOT NULL;
  `);
  console.log('✅ migrate135: waiting_list_entries');
};
