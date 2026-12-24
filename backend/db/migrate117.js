/**
 * migrate117.js — Identity document retention (audit NB-472; DECISIONS
 * 2026-12-18, "Identity documents are deleted 30 days after the review
 * decision").
 *
 * 1. verification_requests.documents_deleted_at records when the selfie and
 *    ID document were deleted by lib/verificationRetention.ts. The row stays
 *    as the text record of the decision (type, status, dates, reviewer).
 * 2. selfie_url and id_document_url may now be NULL, which is what they hold
 *    once the files are gone. POST /api/verification/request still requires
 *    both, so a new request always has its documents.
 * 3. A partial index finds reviewed rows that still hold documents.
 *
 * Idempotent. Rollback (only while no row has deleted documents, because the
 * NOT NULL constraints cannot come back while columns are NULL):
 *   DROP INDEX IF EXISTS idx_verification_requests_docs_due;
 *   ALTER TABLE verification_requests DROP COLUMN documents_deleted_at,
 *     ALTER COLUMN selfie_url SET NOT NULL, ALTER COLUMN id_document_url SET NOT NULL;
 */
module.exports = async function migrate117(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      ALTER TABLE verification_requests
        ADD COLUMN IF NOT EXISTS documents_deleted_at TIMESTAMPTZ,
        ALTER COLUMN selfie_url DROP NOT NULL,
        ALTER COLUMN id_document_url DROP NOT NULL
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_verification_requests_docs_due
        ON verification_requests (resolved_at)
        WHERE status IN ('approved', 'rejected')
          AND (selfie_url IS NOT NULL OR id_document_url IS NOT NULL)
    `);
    await client.query('COMMIT');
    console.log('✅ migrate117: identity documents can be deleted after review');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
