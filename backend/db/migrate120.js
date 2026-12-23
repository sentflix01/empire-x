/**
 * migrate120.js — Who uploaded each public file (audit NB-576, NB-532).
 *
 * Public uploads (POST /api/upload, /api/upload/multiple) had no owner: the
 * object name is random and nothing recorded who sent it. Account deletion
 * then deleted every app storage URL found in the person's rows, and those
 * rows (a post's image_url, a story's media_url) take any URL from the
 * request body. So a member could reference someone else's photo, delete
 * their own account, and the other person's photo was deleted (NB-576).
 *
 * 1. uploaded_files: one row per stored public file — its URL without query
 *    string, the uploader, its checked type and size. Written by the upload
 *    route from now on (lib/uploadLedger.ts).
 * 2. Backfill for files uploaded before this migration: a URL that exactly
 *    one account references in the columns account deletion reads
 *    (lib/accountData.ts FILE_COLUMNS) is recorded as that account's. A URL
 *    referenced by two or more accounts is left out: its uploader cannot be
 *    told apart, so account deletion keeps it rather than risk deleting
 *    someone else's file. External URLs (not this app's storage) may be
 *    recorded too; deletion ignores them as before.
 *
 * Idempotent (IF NOT EXISTS, ON CONFLICT DO NOTHING). Rollback:
 *   DROP TABLE IF EXISTS uploaded_files;
 * Then account deletion must go back to deleting without an owner check
 * (lib/storedFiles.ts), and stories stop accepting uploads (routes/stories.ts).
 */
const BACKFILL = [
  ['verification_requests', 'user_id', 'selfie_url', null],
  ['verification_requests', 'user_id', 'id_document_url', null],
  ['user_profiles', 'user_id', 'avatar_url', null],
  ['user_profiles', 'user_id', 'cover_url', null],
  ['user_profiles', 'user_id', 'business_logo_url', null],
  ['user_profiles', 'user_id', 'business_cover_url', null],
  ['posts', 'author_id', 'image_url', null],
  ['stories', 'user_id', 'media_url', null],
  ['messages', 'sender_id', 'content', "type IN ('image','file')"],
];

module.exports = async function migrate120(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      CREATE TABLE IF NOT EXISTS uploaded_files (
        url         TEXT PRIMARY KEY,
        owner_id    UUID NOT NULL,
        mime_type   TEXT,
        size_bytes  BIGINT,
        source      TEXT NOT NULL DEFAULT 'upload' CHECK (source IN ('upload', 'backfill')),
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await client.query('CREATE INDEX IF NOT EXISTS idx_uploaded_files_owner ON uploaded_files (owner_id)');

    const parts = [];
    for (const [table, owner, column, filter] of BACKFILL) {
      const { rows } = await client.query(
        `SELECT 1 FROM information_schema.columns
          WHERE table_schema = current_schema() AND table_name = $1 AND column_name = $2`,
        [table, column],
      );
      if (!rows.length) continue;
      parts.push(`SELECT split_part(split_part(${column}, '?', 1), '#', 1) AS url, ${owner} AS owner_id
                    FROM ${table} WHERE ${column} ~* '^https?://'${filter ? ` AND ${filter}` : ''}`);
    }
    let backfilled = 0;
    if (parts.length) {
      const { rowCount } = await client.query(`
        INSERT INTO uploaded_files (url, owner_id, source)
        SELECT url, MIN(owner_id::text)::uuid, 'backfill'
          FROM (${parts.join(' UNION ALL ')}) refs
         WHERE owner_id IS NOT NULL
         GROUP BY url
        HAVING COUNT(DISTINCT owner_id) = 1
        ON CONFLICT (url) DO NOTHING
      `);
      backfilled = rowCount ?? 0;
    }
    await client.query('COMMIT');
    console.log(`✅ migrate120: uploaded_files ledger (${backfilled} earlier upload(s) attributed)`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
