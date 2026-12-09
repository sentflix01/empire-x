/**
 * migrate99.js - Minimum age 18 and recorded Terms acceptance.
 *
 * Decision 2026-12-09 "App batch", part 1 (project-brain/DECISIONS.md);
 * audit NB-011 and the age part of NB-201.
 *
 * users.birth_year             year of birth only. The full date of birth is
 *                              checked by the API and never stored.
 * users.age_confirmed_at       when the person gave a date of birth showing
 *                              they are 18 or older. NULL = not confirmed yet:
 *                              the API answers 403 AGE_CONFIRMATION_REQUIRED
 *                              until they confirm (middleware/auth.ts).
 * users.terms_version_accepted the Terms version (lib/legalVersions.ts)
 *                              accepted at signup or at age confirmation.
 * users.terms_accepted_at      when it was accepted.
 *
 * Built-in demo and seed personas (is_demo / is_seed) are not people. They
 * are marked confirmed here, without a birth year, so the Demo workspace and
 * the seeded feed keep working. Real accounts that existed before this
 * migration stay unconfirmed and confirm at their next request.
 *
 * Idempotent: ADD COLUMN IF NOT EXISTS, a named CHECK added once, and the
 * UPDATE only touches rows still NULL. Rollback: drop the four columns and
 * the constraint (code before this migration reads none of them).
 */
module.exports = async function migrate99(pool) {
  await pool.query(`
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS birth_year SMALLINT,
      ADD COLUMN IF NOT EXISTS age_confirmed_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS terms_version_accepted TEXT,
      ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ
  `);
  await pool.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_birth_year_range') THEN
        ALTER TABLE users ADD CONSTRAINT users_birth_year_range
          CHECK (birth_year IS NULL OR birth_year BETWEEN 1900 AND 2100);
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_terms_version_length') THEN
        ALTER TABLE users ADD CONSTRAINT users_terms_version_length
          CHECK (terms_version_accepted IS NULL OR char_length(terms_version_accepted) <= 32);
      END IF;
    END $$
  `);
  await pool.query(`
    UPDATE users SET age_confirmed_at = COALESCE(created_at, NOW())
     WHERE age_confirmed_at IS NULL AND (is_demo OR is_seed)
  `);
  console.log('migrate99: birth year, age confirmation and Terms acceptance columns ready');
};
