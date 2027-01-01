/**
 * migrate151.js — Certificates and awards of a person (owner, 1 Jan 2027, "start step 2"; DECISIONS 2027-01-01
 * "Certificates, awards and a readiness checklist").
 *
 * One row per certificate or award, shown under About on the person's profile. A table of its own: the older
 * `user_profiles.certifications` and `awards` are text the owner's browser writes whole, so a later "checked" mark
 * could not be trusted there. Those columns stay as they are. Written only by routes/credentials.ts.
 *
 * New table; safe to run again. Rollback: DROP TABLE IF EXISTS owner_credentials;
 */
module.exports = async function migrate151(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS owner_credentials (
      id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind              TEXT NOT NULL CHECK (kind IN ('certificate','award')),
      name              TEXT NOT NULL CHECK (name <> ''),
      issuer            TEXT NOT NULL CHECK (issuer <> ''),
      issued_year       SMALLINT CHECK (issued_year BETWEEN 1900 AND 2200),
      valid_until       DATE,
      credential_number TEXT,
      link              TEXT,
      created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK (kind = 'certificate' OR (valid_until IS NULL AND credential_number IS NULL))
    );
    CREATE INDEX IF NOT EXISTS idx_owner_credentials_user ON owner_credentials (user_id);
  `);
  console.log('✅ migrate151: owner_credentials');
};
