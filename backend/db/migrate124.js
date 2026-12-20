/**
 * migrate124.js — Who caused a notification, so a repeat like does not notify again (audit NB-514).
 *
 * Liking, unliking and liking a post again (or reacting again after removing a
 * reaction) inserted a new "liked your post" notification and push every time,
 * so one person could flood another's notifications. A notification now keeps
 * the account that caused it (actor_id, set for likes and reactions), and a like
 * or reaction notifies the author only once per person and post.
 *
 * 1. notifications.actor_id UUID NULL: a nullable column with no default, so
 *    adding it only changes the catalogue (no table rewrite). Older rows keep
 *    NULL. No foreign key: the row must not block or follow account deletion,
 *    which deletes the actor's own notifications and leaves others' as text.
 * 2. A partial index for the "already notified?" check, built CONCURRENTLY so
 *    the table stays writable (cannot run in a transaction; an INVALID index
 *    left by an interrupted run is dropped and built again).
 *
 * lock_timeout keeps the ALTER from waiting behind long transactions and
 * blocking everyone else; a timeout fails the run, which can simply be retried.
 * Idempotent. Rollback: DROP INDEX CONCURRENTLY IF EXISTS idx_notifications_actor_like;
 * ALTER TABLE notifications DROP COLUMN IF EXISTS actor_id; the like routes then
 * notify on every like again (git history).
 */
const INDEX = 'idx_notifications_actor_like';

module.exports = async function migrate124(pool) {
  const client = await pool.connect();
  try {
    await client.query("SET lock_timeout = '5s'");
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS actor_id UUID');
    await client.query('RESET lock_timeout');
    const { rows: [existing] } = await client.query(
      `SELECT i.indisvalid AS valid FROM pg_class c JOIN pg_index i ON i.indexrelid = c.oid
        WHERE c.relname = $1 AND c.relkind = 'i'`,
      [INDEX],
    );
    if (!existing || !existing.valid) {
      if (existing) await client.query(`DROP INDEX CONCURRENTLY IF EXISTS ${INDEX}`);
      await client.query(
        `CREATE INDEX CONCURRENTLY IF NOT EXISTS ${INDEX}
           ON notifications (user_id, actor_id, link) WHERE type = 'like' AND actor_id IS NOT NULL`,
      );
    }
  } finally {
    client.release();
  }
  console.log('✅ migrate124: notifications.actor_id for one like notification per person and post');
};
