/**
 * migrate142.js — Business stories (owner, 25 Dec 2026; DECISIONS 2026-12-25 "Stories on profile pictures").
 *
 * A story can belong to one of its author's businesses. NULL business_id is a personal story,
 * as every story was before; a set business_id is that business's story, shown on the business
 * picture and visible to guests like the rest of the business feed. Only the business owner may
 * post as it (checked in routes/stories.ts). Deleting a business deletes its stories.
 * Additive column and index. Idempotent.
 * Rollback: DROP INDEX IF EXISTS idx_stories_business_live; ALTER TABLE stories DROP COLUMN IF EXISTS business_id;
 */
module.exports = async function migrate142(pool) {
  await pool.query(`
    ALTER TABLE stories ADD COLUMN IF NOT EXISTS business_id UUID REFERENCES businesses(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_stories_business_live ON stories (business_id, expires_at) WHERE business_id IS NOT NULL;
  `);
  console.log('✅ migrate142: stories can belong to a business');
};
