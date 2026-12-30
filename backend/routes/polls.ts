import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import logger from '../lib/logger';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { requireSignInForPersonal } from '../lib/siteVisibility';
import { authorVisibleSql, notBlockedSql } from '../lib/socialGraph';
import { uuidParams } from '../lib/uuidParams';

const router = Router();
uuidParams(router, ['postId']);

type PollOption = { id: string; text?: string; vote_count?: number };

/** The post `$1`, for the viewer `$2`: the same rules as reading the post (QA pass 3, T-16). */
const visiblePollSql = (req: Request) => `p.id=$1 AND p.removed_at IS NULL
  AND ${authorVisibleSql('$2', 'p.author_id')} AND ${notBlockedSql('$2', 'p.author_id')}
  ${req.realOnly ? 'AND u.is_seed=FALSE AND u.is_demo=FALSE' : ''}`;

function parseOptions(raw: string | null): PollOption[] | null {
  try {
    const options: unknown = JSON.parse(raw ?? '');
    return Array.isArray(options) ? options as PollOption[] : null;
  } catch { return null; }
}

/** `poll_votes` holds the truth; `posts.poll_options` keeps a copy of the counts for the feed. */
function withCounts(options: PollOption[], counts: { option_id: string; vote_count: number }[]): PollOption[] {
  const byOption = new Map(counts.map((row) => [row.option_id, row.vote_count]));
  return options.map((option) => ({ ...option, vote_count: byOption.get(option.id) ?? 0 }));
}

router.post('/:postId/vote', requireAuth, async (req: Request, res: Response) => {
  const { option_id } = req.body as { option_id?: unknown };
  if (typeof option_id !== 'string' || !option_id) { res.status(400).json({ error: 'option_id is required' }); return; }
  const { postId } = req.params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const refuse = async (status: number, error: string) => { await client.query('ROLLBACK'); res.status(status).json({ error }); };
    // The lock makes votes on one poll wait for each other, so the stored counts never lose one.
    const { rows: [post] } = await client.query<{ poll_options: string | null; poll_ends_at: Date | null }>(
      `SELECT p.poll_options, p.poll_ends_at FROM posts p JOIN users u ON u.id=p.author_id
        WHERE p.post_type='poll' AND ${visiblePollSql(req)} FOR UPDATE OF p`,
      [postId, req.user!.id],
    );
    if (!post) { await refuse(404, 'Poll not found'); return; }
    if (post.poll_ends_at && new Date() > new Date(post.poll_ends_at)) { await refuse(400, 'This poll has ended'); return; }
    const options = parseOptions(post.poll_options);
    if (!options) { await refuse(400, 'Invalid poll data'); return; }
    if (!options.some((o) => o.id === option_id)) { await refuse(400, 'Invalid option_id'); return; }
    const { rowCount } = await client.query(
      'INSERT INTO poll_votes (post_id,user_id,option_id) VALUES ($1,$2,$3) ON CONFLICT (post_id,user_id) DO NOTHING',
      [postId, req.user!.id, option_id],
    );
    if (!rowCount) { await refuse(409, 'You have already voted on this poll'); return; }
    const { rows: counts } = await client.query<{ option_id: string; vote_count: number }>(
      'SELECT option_id, COUNT(*)::int AS vote_count FROM poll_votes WHERE post_id=$1 GROUP BY option_id', [postId],
    );
    const updated = withCounts(options, counts);
    await client.query('UPDATE posts SET poll_options=$1 WHERE id=$2', [JSON.stringify(updated), postId]);
    await client.query('COMMIT');
    res.json({ voted: true, poll_options: updated });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch { /* connection gone */ }
    logger.error({ err: (err as Error).message }, 'Failed to vote');
    if (!res.headersSent) res.status(500).json({ error: 'Failed to vote' });
  } finally { client.release(); }
});

router.get('/:postId/results', optionalAuth, requireSignInForPersonal, async (req: Request, res: Response) => {
  try {
    const { postId } = req.params;
    const { rows: [post] } = await pool.query<{ post_type: string; poll_options: string | null; user_vote: string | null }>(
      `SELECT p.post_type, p.poll_options, (SELECT option_id FROM poll_votes WHERE post_id=p.id AND user_id=$2) AS user_vote
         FROM posts p JOIN users u ON u.id=p.author_id WHERE ${visiblePollSql(req)}`,
      [postId, req.user!.id],
    );
    if (!post) { res.status(404).json({ error: 'Poll not found' }); return; }
    if (post.post_type !== 'poll') { res.status(400).json({ error: 'Post is not a poll' }); return; }
    const { rows: counts } = await pool.query<{ option_id: string; vote_count: number }>(
      `SELECT pv.option_id, COUNT(*)::int AS vote_count FROM poll_votes pv
         ${req.realOnly ? 'JOIN users voter ON voter.id=pv.user_id AND voter.is_seed=FALSE AND voter.is_demo=FALSE' : ''}
        WHERE pv.post_id=$1 GROUP BY pv.option_id`,
      [postId],
    );
    res.json({
      poll_options: withCounts(parseOptions(post.poll_options) ?? [], counts),
      total_votes: counts.reduce((sum, row) => sum + row.vote_count, 0),
      user_vote: post.user_vote,
    });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Failed to fetch poll results');
    res.status(500).json({ error: 'Failed to fetch poll results' });
  }
});

module.exports = router;
