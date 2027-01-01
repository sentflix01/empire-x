/**
 * migrate148.js — Phone sign-up with Telegram or WhatsApp (owner, 1 Jan 2027; DECISIONS 2027-01-01
 * "Phone sign-up with Telegram and WhatsApp").
 *
 * users.email        may be NULL, only for accounts made with a phone (provider = 'phone').
 * user_phones        the verified sign-in number, one per account. A table of its own, not a column on `users` or
 *                    `user_profiles`: those rows are read whole in many places and the sign-in number is private.
 *                    It is not the public contact phone (user_profiles.phone).
 * phone_auth_attempts  one WhatsApp sign-in in progress (10 minutes). Expired rows are deleted by the
 *                    auth-state-cleanup job.
 *
 * Safe to run again. DROP NOT NULL only changes the catalogue; the CHECK is added NOT VALID (no table scan under an
 * exclusive lock) and validated separately.
 * Rollback: turn both flags off; give accounts without an email one (or delete them); then
 *   ALTER TABLE users DROP CONSTRAINT users_email_or_phone; ALTER TABLE users ALTER COLUMN email SET NOT NULL;
 *   DROP TABLE phone_auth_attempts; DROP TABLE user_phones;
 */
module.exports = async function migrate148(pool) {
  await pool.query('ALTER TABLE users ALTER COLUMN email DROP NOT NULL');
  await pool.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_email_or_phone' AND conrelid = 'users'::regclass) THEN
        ALTER TABLE users ADD CONSTRAINT users_email_or_phone
          CHECK (email IS NOT NULL OR provider IS NOT DISTINCT FROM 'phone') NOT VALID;
      END IF;
    END $$;
  `);
  await pool.query('ALTER TABLE users VALIDATE CONSTRAINT users_email_or_phone');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_phones (
      user_id       UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      phone_e164    TEXT NOT NULL UNIQUE CHECK (phone_e164 ~ '^\\+[1-9][0-9]{7,14}$'),
      verified_via  TEXT NOT NULL CHECK (verified_via IN ('telegram','whatsapp')),
      telegram_sub  TEXT UNIQUE,
      verified_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_used_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK ((verified_via = 'telegram') = (telegram_sub IS NOT NULL))
    );
    CREATE TABLE IF NOT EXISTS phone_auth_attempts (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      message_code  TEXT NOT NULL UNIQUE,
      browser_hash  TEXT NOT NULL,
      match_number  SMALLINT NOT NULL CHECK (match_number BETWEEN 10 AND 99),
      phone_e164    TEXT,
      status        TEXT NOT NULL DEFAULT 'waiting'
                    CHECK (status IN ('waiting','asked','approved','used','refused','no_number','limited')),
      created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at    TIMESTAMPTZ NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_phone_auth_attempts_expires ON phone_auth_attempts (expires_at);
  `);
  console.log('✅ migrate148: user_phones, phone_auth_attempts, users.email optional for phone accounts');
};
