import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import { requireAuth } from '../middleware/auth';
import { personProfileJoin } from '../lib/personProfile';
import { notBlockedSql } from '../lib/socialGraph';

const router = Router();

/** Work limits (QA pass 3, T-10): one very popular account must not make this read every one of its followers. */
const MAX_FOLLOWED_READ = 500;
const MAX_FOLLOWERS_PER_ACCOUNT = 200;
const MAX_CANDIDATES = 500;

/**
 * People who follow the same accounts as me, and people who follow me back. Leaves out blocks (either way), banned and
 * deleted accounts, and anyone who turned off "appear in search", unless we already follow each other.
 * For very popular accounts `mutual_count` is a lower bound.
 */
router.get('/mutual', requireAuth, async (req: Request, res: Response) => {
  try {
    const realOnlyFilter = req.realOnly ? 'AND u.is_seed=FALSE AND u.is_demo=FALSE' : '';
    const { rows } = await pool.query(
      `WITH
        mine AS (
          SELECT followed_id FROM follows WHERE follower_id=$1 ORDER BY created_at DESC LIMIT ${MAX_FOLLOWED_READ}
        ),
        shared_conn AS (
          SELECT f2.follower_id AS user_id, COUNT(*) AS mutual_count
          FROM mine CROSS JOIN LATERAL (
            SELECT f.follower_id FROM follows f WHERE f.followed_id=mine.followed_id LIMIT ${MAX_FOLLOWERS_PER_ACCOUNT}
          ) f2
          WHERE f2.follower_id<>$1 GROUP BY f2.follower_id
          ORDER BY mutual_count DESC, f2.follower_id LIMIT ${MAX_CANDIDATES}
        ),
        follow_back AS (
          SELECT f_them_to_me.follower_id AS user_id, 0::bigint AS mutual_count
          FROM follows f_them_to_me
          JOIN follows f_me_to_them ON f_me_to_them.follower_id=$1 AND f_me_to_them.followed_id=f_them_to_me.follower_id
          WHERE f_them_to_me.followed_id=$1 AND f_them_to_me.follower_id<>$1
          ORDER BY f_them_to_me.created_at DESC LIMIT ${MAX_CANDIDATES}
        ),
        candidates AS (
          SELECT user_id, MAX(mutual_count) AS mutual_count, bool_or(follows_back) AS follows_back
          FROM (SELECT user_id, mutual_count, FALSE AS follows_back FROM shared_conn
                UNION ALL SELECT user_id, mutual_count, TRUE FROM follow_back) x
          GROUP BY user_id
        )
      SELECT u.id AS user_id, up.display_name, up.avatar_url, up.headline,
             EXISTS(SELECT 1 FROM follows WHERE follower_id=$1 AND followed_id=u.id) AS is_following, c.mutual_count
      FROM candidates c JOIN users u ON u.id=c.user_id ${personProfileJoin('u.id', 'up', true)}
      WHERE NOT u.is_banned AND u.deleted_at IS NULL AND ${notBlockedSql('$1', 'u.id')}
        AND (c.follows_back OR COALESCE(up.searchable, TRUE)) ${realOnlyFilter}
      ORDER BY c.mutual_count DESC, up.display_name ASC LIMIT 50`,
      [req.user!.id],
    );
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch mutual friends' }); }
});

module.exports = router;
