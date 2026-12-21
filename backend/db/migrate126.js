/**
 * migrate126.js — Indexes for the bounded mutual-friends query (audit NB-482).
 *
 * GET /api/friends/mutual now reads only the viewer's 200 most recent follows
 * and, for each followed account, its 500 most recent followers
 * (routes/friends.ts). Both reads are "newest rows for one user", so they get
 * (user, created_at DESC) indexes instead of sorting every follow row:
 *   - idx_follows_follower_recent ON follows (follower_id, created_at DESC)
 *   - idx_follows_followed_recent ON follows (followed_id, created_at DESC)
 * Built CONCURRENTLY with createIndexConcurrently (writes continue; an INVALID
 * index left by an interrupted run is rebuilt). Idempotent.
 * Rollback: DROP INDEX CONCURRENTLY IF EXISTS idx_follows_follower_recent,
 * then idx_follows_followed_recent. The query still works without them, only slower.
 */
const { createIndexConcurrently } = require('./migrationSafety.cjs');

module.exports = async function migrate126(pool) {
  await createIndexConcurrently(pool, 'idx_follows_follower_recent', 'follows', '(follower_id, created_at DESC)');
  await createIndexConcurrently(pool, 'idx_follows_followed_recent', 'follows', '(followed_id, created_at DESC)');
  console.log('✅ migrate126: follows indexes for the bounded mutual-friends query');
};
