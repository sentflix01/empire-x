/**
 * migrate146.js — Business details: contact links, legal details and the return policy (owner, 31 Dec 2026;
 * DECISIONS 2026-12-31 "Business details: licence, links, hours and return policy").
 *
 * One optional row per business. A table of its own, not columns on `businesses`: many routes read whole business
 * rows, and the tax number (`tin`) must never reach anyone but the owner and admins. Read it only through
 * lib/businessDetails.ts. `show_license` and `show_manager` are off until the owner turns them on.
 *
 * New table; safe to run again. Rollback: DROP TABLE IF EXISTS business_details;
 */
module.exports = async function migrate146(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_details (
      business_id         UUID PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
      whatsapp            TEXT,
      telegram            TEXT,
      website             TEXT,
      social_links        JSONB NOT NULL DEFAULT '{}'::jsonb,
      seller_kind         TEXT CHECK (seller_kind IN ('registered','individual')),
      legal_name          TEXT,
      manager_name        TEXT,
      show_manager        BOOLEAN NOT NULL DEFAULT FALSE,
      registration_number TEXT,
      license_number      TEXT,
      license_issuer      TEXT,
      license_valid_until DATE,
      show_license        BOOLEAN NOT NULL DEFAULT FALSE,
      tin                 TEXT,
      return_policy       TEXT,
      created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  console.log('✅ migrate146: business_details');
};
