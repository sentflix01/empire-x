import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import { requireAuth } from '../middleware/auth';
import { personProfileJoin } from '../lib/personProfile';
import { notBlockedSql } from '../lib/socialGraph';

const router = Router();

/**
 * Bounds for the suggestions (NB-482): only the viewer's newest follows, and
 * the newest followers of each, are read, so one account with millions of
 * followers cannot make the query scan them all. Worst case
 * 200 × 500 = 100,000 index rows. Suggestions favour recent connections.
 */
const MUTUAL_FOLLOWS_SCANNED = 200;
const MUTUAL_FOLLOWERS_PER_ACCOUNT = 500;

/**
 * GET /api/friends/mutual — people you follow each other with, and suggestions
 * who follow the same accounts. Same rule as search (NB-481): never anyone
 * blocked either way; suggestions leave out people who turned off "appear in
 * search" (people you already follow each other with stay listed).
 * Suggestions are bounded (MUTUAL_FOLLOWS_SCANNED, MUTUAL_FOLLOWERS_PER_ACCOUNT).
 */
router.get('/mutual', requireAuth, async (req: Request, res: Response) => {
  try {
    const realOnlyFilter = req.realOnly ? 'AND u.is_seed=FALSE AND u.is_demo=FALSE' : '';
    const { rows } = await pool.query(
      `WITH
        follow_back AS (
          SELECT u.id AS user_id, up.display_name, up.avatar_url, up.headline, TRUE AS is_following, 0 AS mutual_count
          FROM follows f_them_to_me
          JOIN follows f_me_to_them ON f_me_to_them.follower_id=$1 AND f_me_to_them.followed_id=f_them_to_me.follower_id
          JOIN users u ON u.id=f_them_to_me.follower_id
          ${personProfileJoin('u.id', 'up', true)}
          WHERE f_them_to_me.followed_id=$1 AND u.id<>$1 AND ${notBlockedSql('$1', 'u.id')} ${realOnlyFilter}
        ),
        my_follows AS (
          SELECT followed_id FROM follows WHERE follower_id=$1
          ORDER BY created_at DESC LIMIT $2
        ),
        shared_conn AS (
          SELECT f2.follower_id AS user_id, COUNT(*) AS mutual_count
          FROM my_follows f1 CROSS JOIN LATERAL (
            SELECT ff.follower_id FROM follows ff
            WHERE ff.followed_id=f1.followed_id AND ff.follower_id<>$1
            ORDER BY ff.created_at DESC LIMIT $3
          ) f2
          GROUP BY f2.follower_id
        ),
        combined AS (
          SELECT u.id AS user_id, up.display_name, up.avatar_url, up.headline,
                 EXISTS(SELECT 1 FROM follows WHERE follower_id=$1 AND followed_id=u.id) AS is_following,
                 COALESCE(sc.mutual_count,0) AS mutual_count
          FROM shared_conn sc JOIN users u ON u.id=sc.user_id ${personProfileJoin('u.id', 'up', true)}
          WHERE u.id<>$1 AND ${notBlockedSql('$1', 'u.id')} AND COALESCE(up.searchable, TRUE) ${realOnlyFilter}
          UNION SELECT * FROM follow_back
        ),
        deduped AS (
          SELECT DISTINCT ON (user_id) user_id, display_name, avatar_url, headline, is_following, mutual_count
          FROM combined ORDER BY user_id, mutual_count DESC
        )
      SELECT user_id, display_name, avatar_url, headline, is_following, mutual_count
      FROM deduped ORDER BY mutual_count DESC, display_name ASC LIMIT 50`,
      [req.user!.id, MUTUAL_FOLLOWS_SCANNED, MUTUAL_FOLLOWERS_PER_ACCOUNT],
    );
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch mutual friends' }); }
});

module.exports = router;
module.exports.MUTUAL_FOLLOWS_SCANNED = MUTUAL_FOLLOWS_SCANNED;
module.exports.MUTUAL_FOLLOWERS_PER_ACCOUNT = MUTUAL_FOLLOWERS_PER_ACCOUNT;
