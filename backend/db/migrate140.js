/**
 * migrate140.js — Appeal reversals undo only their own decision (QA pass 2 D-5, DECISIONS 2026-12-25).
 *
 * `users.ban_decision_id` records which moderation decision suspended the account. NULL means the ban did
 * not come from a decision (an admin's direct ban, the under-age restriction, a deleted account), so
 * reversing an appeal never lifts it; an admin can still unban by hand. Existing bans are backfilled
 * conservatively: the newest standing ban decision about the person made within 5 minutes of `banned_at`.
 * Additive column and a one-time backfill. Idempotent.
 * Rollback: ALTER TABLE users DROP COLUMN IF EXISTS ban_decision_id;
 */
module.exports = async function migrate140(pool) {
  await pool.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS ban_decision_id UUID REFERENCES moderation_decisions(id) ON DELETE SET NULL;
    UPDATE users u SET ban_decision_id = (
      SELECT d.id FROM moderation_decisions d
        LEFT JOIN appeals a ON a.decision_id = d.id
        LEFT JOIN posts tp ON d.target_type = 'post' AND tp.id = d.target_id
        LEFT JOIN products tpr ON d.target_type = 'product' AND tpr.id = d.target_id
        LEFT JOIN comments tc ON d.target_type = 'comment' AND tc.id = d.target_id
        LEFT JOIN messages tm ON d.target_type = 'message' AND tm.id = d.target_id
        LEFT JOIN business_reviews tbr ON d.target_type = 'business_review' AND tbr.id = d.target_id
        LEFT JOIN showrooms ts ON d.target_type = 'showroom' AND ts.id = d.target_id
       WHERE d.action = 'ban' AND (a.status IS NULL OR a.status <> 'reversed')
         AND u.id IN (CASE WHEN d.target_type = 'user' THEN d.target_id END, tp.author_id, tpr.seller_id, tc.author_id,
                      tm.sender_id, tbr.reviewer_id, ts.owner_id)
         AND ABS(EXTRACT(EPOCH FROM (d.decided_at - u.banned_at))) <= 300
       ORDER BY d.decided_at DESC LIMIT 1)
     WHERE u.is_banned AND u.ban_decision_id IS NULL AND u.banned_at IS NOT NULL;
  `);
  console.log('✅ migrate140: ban source recorded');
};
