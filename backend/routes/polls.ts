import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { requireSignInForPersonal } from '../lib/siteVisibility';
import { authorVisibleSql, notBlockedSql } from '../lib/socialGraph';

const router = Router();

// Only a poll the person may see can be voted on or read: the author's "who
// sees my posts" and blocks, as for the post itself (NB-504).
type PollOption = { id: string; vote_count?: number; [key: string]: unknown };

/** Vote counts per option, read from poll_votes (the one source of truth, NB-509). */
async function countsByOption(db: { query: typeof pool.query }, postId: string, realOnly: boolean): Promise<Map<string, number>> {
  const { rows } = await db.query<{ option_id: string; vote_count: number }>(
    `SELECT pv.option_id, COUNT(*)::int AS vote_count FROM poll_votes pv
       ${realOnly ? 'JOIN users voter ON voter.id=pv.user_id AND voter.is_seed=FALSE AND voter.is_demo=FALSE' : ''}
      WHERE pv.post_id=$1 GROUP BY pv.option_id`,
    [postId],
  );
  return new Map(rows.map((r) => [r.option_id, r.vote_count]));
}

const withCounts = (options: PollOption[], counts: Map<string, number>): PollOption[] =>
  options.map((o) => ({ ...o, vote_count: counts.get(o.id) ?? 0 }));

// Only a poll the person may see can be voted on or read: the author's "who
// sees my posts" and blocks, as for the post itself (NB-504).
// Votes are counted from poll_votes inside one transaction that locks the
// poll, so two people voting at once both count (NB-509); the JSON copy on the
// post is rewritten from those counts for the feed.
router.post('/:postId/vote', requireAuth, async (req: Request, res: Response) => {
  const { option_id } = req.body as { option_id?: unknown };
  if (typeof option_id !== 'string' || !option_id) { res.status(400).json({ error: 'option_id is required' }); return; }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: posts } = await client.query(
      `SELECT p.id, p.poll_options, p.poll_ends_at FROM posts p JOIN users u ON u.id=p.author_id WHERE p.id=$1 AND p.post_type='poll' AND p.removed_at IS NULL
          AND ${authorVisibleSql('$2', 'p.author_id')} AND ${notBlockedSql('$2', 'p.author_id')}
          ${req.realOnly ? 'AND u.is_seed=FALSE AND u.is_demo=FALSE' : ''}
        FOR UPDATE OF p`,
      [req.params.postId, req.user!.id],
    );
    if (!posts.length) { await client.query('ROLLBACK'); res.status(404).json({ error: 'Poll not found' }); return; }
    const post = posts[0] as { id: string; poll_options: string; poll_ends_at: Date | null };
    if (post.poll_ends_at && new Date() > new Date(post.poll_ends_at)) {
      await client.query('ROLLBACK'); res.status(400).json({ error: 'This poll has ended' }); return;
    }
    let options: PollOption[];
    try {
      options = JSON.parse(post.poll_options) as PollOption[];
      if (!Array.isArray(options)) throw new Error('not a list');
    } catch {
      await client.query('ROLLBACK'); res.status(400).json({ error: 'Invalid poll data' }); return;
    }
    if (!options.some((o) => o.id === option_id)) { await client.query('ROLLBACK'); res.status(400).json({ error: 'Invalid option_id' }); return; }
    const inserted = await client.query(
      'INSERT INTO poll_votes (post_id,user_id,option_id) VALUES ($1,$2,$3) ON CONFLICT (post_id, user_id) DO NOTHING RETURNING id',
      [post.id, req.user!.id, option_id],
    );
    if (!inserted.rowCount) {
      await client.query('ROLLBACK'); res.status(409).json({ error: 'You have already voted on this poll' }); return;
    }
    const updated = withCounts(options, await countsByOption(client, post.id, false));
    await client.query('UPDATE posts SET poll_options=$1 WHERE id=$2', [JSON.stringify(updated), post.id]);
    await client.query('COMMIT');
    res.json({ voted: true, poll_options: updated });
  } catch {
    await client.query('ROLLBACK').catch(() => undefined);
    res.status(500).json({ error: 'Failed to vote' });
  } finally {
    client.release();
  }
});

router.get('/:postId/results', optionalAuth, requireSignInForPersonal, async (req: Request, res: Response) => {
  try {
    const realAuthorFilter = req.realOnly ? 'AND u.is_seed=FALSE AND u.is_demo=FALSE' : '';
    const voteJoin = req.realOnly ? 'JOIN users voter ON voter.id=pv.user_id AND voter.is_seed=FALSE AND voter.is_demo=FALSE' : '';
    const { rows } = await pool.query(
      `SELECT p.post_type,p.poll_options,
              (SELECT COUNT(*) FROM poll_votes pv ${voteJoin} WHERE pv.post_id=p.id)::int AS total_votes
       FROM posts p JOIN users u ON u.id=p.author_id WHERE p.id=$1 AND p.removed_at IS NULL ${realAuthorFilter}
        AND ${req.user ? `${authorVisibleSql('$2', 'p.author_id')} AND ${notBlockedSql('$2', 'p.author_id')}` : authorVisibleSql(null, 'p.author_id')}`,
      req.user ? [req.params.postId, req.user.id] : [req.params.postId],
    );
    if (!rows.length) { res.status(404).json({ error: 'Poll not found' }); return; }
    const post = rows[0] as { post_type: string; poll_options: string; total_votes: number };
    if (post.post_type !== 'poll') { res.status(400).json({ error: 'Post is not a poll' }); return; }
    const userVote = req.user
      ? (await pool.query('SELECT option_id FROM poll_votes WHERE post_id=$1 AND user_id=$2', [req.params.postId, req.user.id])).rows[0]?.option_id ?? null
      : null;
    // Counts always come from poll_votes, so they add up to total_votes (NB-509).
    const parsed = JSON.parse(post.poll_options || '[]') as unknown;
    const options = withCounts(Array.isArray(parsed) ? parsed as PollOption[] : [], await countsByOption(pool, req.params.postId, Boolean(req.realOnly)));
    res.json({
      poll_options: options,
      total_votes: post.total_votes,
      user_vote: userVote,
    });
  } catch { res.status(500).json({ error: 'Failed to fetch poll results' }); }
});

module.exports = router;
