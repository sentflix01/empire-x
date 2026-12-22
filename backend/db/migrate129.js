/**
 * migrate129.js — Website history (DECISIONS 2026-12-22, "Website history", Step 14).
 *
 * showroom_versions keeps what a published website looked like before an
 * Update replaced it, so its owner can bring it back in Studio. One row is one
 * replaced version; lib/showroomHistory.ts writes them and keeps the last 10.
 *
 * - Only content is copied, never the address, counters or moderation columns.
 * - Rows go with their website and with their owner (ON DELETE CASCADE).
 *   owner_id is also what account export and deletion select on.
 * - Numbered 129 because 117 to 128 are taken on an open branch. The runner
 *   records files by name, so a gap is fine.
 *
 * Idempotent. Rollback: DROP TABLE showroom_versions; (loses the history only).
 */
module.exports = async function migrate129(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      CREATE TABLE IF NOT EXISTS showroom_versions (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        showroom_id UUID NOT NULL REFERENCES showrooms(id) ON DELETE CASCADE,
        owner_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title       TEXT NOT NULL,
        description TEXT,
        category    TEXT NOT NULL,
        template    TEXT,
        sections    TEXT,
        theme_color TEXT,
        cover_image TEXT,
        logo_url    TEXT,
        replaced_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
      )`);
    await client.query('CREATE INDEX IF NOT EXISTS idx_showroom_versions_showroom ON showroom_versions (showroom_id, replaced_at DESC, id DESC)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_showroom_versions_owner ON showroom_versions (owner_id)');
    await client.query('COMMIT');
    console.log('✅ migrate129: website history');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
