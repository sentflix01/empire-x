/**
 * migrate131.js — Upload ledger: earlier website, business and product photos
 * (DECISIONS 2026-12-23, "Account deletion erases the shop too", part 1).
 *
 * migrate120.js attributed files uploaded before the ledger to the only account
 * that used them, looking at profiles, posts, stories, chat files and
 * verification documents. A photo that one person uses in a shop and another
 * linked from a post was therefore recorded as the second person's. This
 * migration looks at every place that holds an uploaded photo:
 *
 * 1. Removes an attribution made by a backfill when another account uses the
 *    same file. Its uploader cannot be told apart, so account deletion keeps it.
 * 2. Attributes the remaining files that exactly one account uses.
 *
 * Only this app's uploads are considered (their path contains /uploads/).
 * Rows written by the upload route (source 'upload') are never changed.
 *
 * Idempotent. Nothing is deleted from storage. Rollback: none needed for the
 * schema; DELETE FROM uploaded_files WHERE source = 'backfill' makes account
 * deletion keep every earlier public file.
 */
// [table, SQL for the owner, column, extra join]
const SOURCES = [
  ['verification_requests', 't.user_id', 'selfie_url'],
  ['verification_requests', 't.user_id', 'id_document_url'],
  ['user_profiles', 't.user_id', 'avatar_url'],
  ['user_profiles', 't.user_id', 'cover_url'],
  ['user_profiles', 't.user_id', 'business_logo_url'],
  ['user_profiles', 't.user_id', 'business_cover_url'],
  ['user_profiles', 't.user_id', 'business_sections'],
  ['posts', 't.author_id', 'image_url'],
  ['stories', 't.user_id', 'media_url'],
  ['messages', 't.sender_id', 'content', "AND t.type IN ('image','file')"],
  ['businesses', 't.owner_id', 'business_logo_url'],
  ['businesses', 't.owner_id', 'business_cover_url'],
  ['businesses', 't.owner_id', 'business_sections'],
  ['showrooms', 't.owner_id', 'cover_image'],
  ['showrooms', 't.owner_id', 'logo_url'],
  ['showrooms', 't.owner_id', 'sections'],
  ['showroom_versions', 't.owner_id', 'cover_image'],
  ['showroom_versions', 't.owner_id', 'logo_url'],
  ['showroom_versions', 't.owner_id', 'sections'],
  ['products', 't.seller_id', 'images'],
  ['events', 't.organizer_id', 'cover_image'],
  ['courses', 't.creator_id', 'cover_image'],
  ['room_types', '(SELECT b.owner_id FROM businesses b WHERE b.id = t.business_id)', 'photo_url'],
  ['tours', '(SELECT b.owner_id FROM businesses b WHERE b.id = t.business_id)', 'photo_url'],
  ['return_requests', 't.buyer_id', 'images'],
  ['job_applications', 't.applicant_id', 'resume_url'],
];

module.exports = async function migrate131(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE upload_refs (url TEXT NOT NULL, owner_id UUID NOT NULL) ON COMMIT DROP');
    for (const [table, owner, column, filter = ''] of SOURCES) {
      const { rows } = await client.query(
        `SELECT 1 FROM information_schema.columns
          WHERE table_schema = current_schema() AND table_name = $1 AND column_name = $2`,
        [table, column],
      );
      if (!rows.length) continue;
      // One link per match, up to a quote, space, backslash, query string or fragment.
      await client.query(`
        INSERT INTO upload_refs (url, owner_id)
        SELECT DISTINCT m[1], ${owner}
          FROM ${table} t, regexp_matches(t.${column}::text, '(https?://[^"''[:space:]\\\\<>?#]+/uploads/[^"''[:space:]\\\\<>?#,)]+)', 'g') AS m
         WHERE t.${column}::text LIKE '%/uploads/%' AND ${owner} IS NOT NULL ${filter}`);
    }
    const { rowCount: withdrawn } = await client.query(`
      DELETE FROM uploaded_files f
       WHERE f.source = 'backfill'
         AND EXISTS (SELECT 1 FROM upload_refs r WHERE r.url = f.url AND r.owner_id <> f.owner_id)`);
    const { rowCount: added } = await client.query(`
      INSERT INTO uploaded_files (url, owner_id, source)
      SELECT url, MIN(owner_id::text)::uuid, 'backfill'
        FROM upload_refs GROUP BY url HAVING COUNT(DISTINCT owner_id) = 1
      ON CONFLICT (url) DO NOTHING`);
    await client.query('COMMIT');
    console.log(`✅ migrate131: upload ledger covers shop photos (${added ?? 0} attributed, ${withdrawn ?? 0} shared file(s) left without an uploader)`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
