import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import { optionalAuth } from '../middleware/auth';
import { announcementLiveSql, guestPostSql } from '../lib/siteVisibility';
import { attachPostViewerState, feedFilterSql } from '../lib/socialGraph';

const router = Router();

/**
 * Posts tagged `tag` that this viewer may see, with the same rules as the main
 * feed: guests get announcements of live public sites only; everyone gets the
 * author's "who sees my posts", blocks both ways, their own mutes and hidden
 * posts, and hidden like counts (audit NB-502).
 */
async function visibleTaggedPosts(req: Request, tag: string): Promise<Array<Record<string, unknown>>> {
  const viewer = req.user?.id ?? null;
  const params: unknown[] = [tag];
  if (viewer) params.push(viewer);
  const { rows } = await pool.query(
    `SELECT p.* FROM posts p JOIN post_hashtags ph ON ph.post_id=p.id JOIN hashtags h ON h.id=ph.hashtag_id JOIN users u ON u.id=p.author_id
      WHERE h.name=$1 ${req.realOnly ? 'AND u.is_seed=FALSE AND u.is_demo=FALSE' : ''}
        AND ${viewer ? announcementLiveSql('p') : guestPostSql('p')}
        AND ${feedFilterSql(viewer ? '$2' : null)}
      ORDER BY p.created_at DESC LIMIT 50`,
    params,
  );
  await attachPostViewerState(viewer ?? undefined, rows);
  return rows;
}

/**
 * At most this many hashtags of a post become links (audit NB-512); the text
 * keeps the rest as typed. A tag longer than HASHTAG_MAX_LENGTH is not linked.
 * DECISIONS 2026-12-20 (hashtags), Proposed.
 */
export const MAX_HASHTAGS_PER_POST = 10;
export const HASHTAG_MAX_LENGTH = 64;
/** Trending looks at this many days of posts. */
export const TRENDING_DAYS = 7;

export function extractHashtags(content: string): string[] {
  const tags = (content.match(/#([a-zA-Z0-9_\u00C0-\u024F]+)/g) ?? [])
    .map((t) => t.slice(1).toLowerCase())
    .filter((t) => t.length <= HASHTAG_MAX_LENGTH);
  return [...new Set(tags)].slice(0, MAX_HASHTAGS_PER_POST);
}

export async function syncHashtags(postId: string, content: string): Promise<void> {
  await linkHashtags(postId, extractHashtags(content));
}

/** Brings a post's hashtag links (and their post counts) in line with edited content. */
export async function resyncHashtags(postId: string, content: string): Promise<void> {
  const tags = extractHashtags(content);
  const { rows: current } = await pool.query<{ id: string; name: string }>(
    'SELECT h.id, h.name FROM post_hashtags ph JOIN hashtags h ON h.id = ph.hashtag_id WHERE ph.post_id = $1',
    [postId],
  );
  await unlinkHashtags(postId, current.filter((row) => !tags.includes(row.name)).map((row) => row.id));
  await linkHashtags(postId, tags.filter((tag) => !current.some((row) => row.name === tag)));
}

/** Removes a post's links to the given hashtags and decrements their post counts. */
export async function unlinkHashtags(postId: string, hashtagIds: string[]): Promise<void> {
  if (!hashtagIds.length) return;
  await pool.query('DELETE FROM post_hashtags WHERE post_id = $1 AND hashtag_id = ANY($2::uuid[])', [postId, hashtagIds]);
  await pool.query('UPDATE hashtags SET post_count = GREATEST(post_count - 1, 0) WHERE id = ANY($1::uuid[])', [hashtagIds]);
}

/** Links a post to its hashtags in one statement (was two queries per tag, NB-512). */
async function linkHashtags(postId: string, tags: string[]): Promise<void> {
  if (!tags.length) return;
  await pool.query(
    `WITH tag AS (SELECT DISTINCT unnest($2::text[]) AS name),
          h AS (INSERT INTO hashtags (name, post_count) SELECT name, 1 FROM tag
                ON CONFLICT (name) DO UPDATE SET post_count = hashtags.post_count + 1 RETURNING id)
     INSERT INTO post_hashtags (post_id, hashtag_id) SELECT $1, id FROM h ON CONFLICT DO NOTHING`,
    [postId, tags.slice(0, MAX_HASHTAGS_PER_POST)],
  );
}

/**
 * Trending: tags used by the most different people in the last TRENDING_DAYS
 * days, on posts that are still up (audit NB-512). The lifetime post_count was
 * easy to game: one account posting the same tag 1,000 times topped the list.
 * post_count here is the number of those posts; people is how many authors.
 */
router.get('/trending', async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(
      `SELECT h.name, COUNT(DISTINCT p.id)::int AS post_count, COUNT(DISTINCT p.author_id)::int AS people
         FROM posts p
         JOIN post_hashtags ph ON ph.post_id = p.id
         JOIN hashtags h ON h.id = ph.hashtag_id
         ${req.realOnly ? 'JOIN users u ON u.id = p.author_id' : ''}
        WHERE p.created_at > NOW() - make_interval(days => $1)
          AND p.removed_at IS NULL
          ${req.realOnly ? 'AND u.is_seed = FALSE AND u.is_demo = FALSE' : ''}
        GROUP BY h.id, h.name
        ORDER BY people DESC, post_count DESC, h.name
        LIMIT 30`,
      [TRENDING_DAYS],
    );
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch trending hashtags' }); }
});

router.get('/:name', optionalAuth, async (req: Request, res: Response) => {
  try {
    const tag = req.params.name.toLowerCase().replace(/^#/, '');
    const { rows: hashtag } = await pool.query('SELECT * FROM hashtags WHERE name=$1', [tag]);
    if (!hashtag.length) { res.status(404).json({ error: 'Hashtag not found' }); return; }
    const posts = await visibleTaggedPosts(req, tag);
    let realTag = hashtag[0];
    if (req.realOnly) {
      const { rows: countRows } = await pool.query(
        `SELECT COUNT(DISTINCT p.id)::int AS post_count FROM posts p
         JOIN post_hashtags ph ON ph.post_id=p.id JOIN hashtags h ON h.id=ph.hashtag_id
         JOIN users u ON u.id=p.author_id WHERE h.name=$1 AND p.removed_at IS NULL AND u.is_seed=FALSE AND u.is_demo=FALSE`,
        [tag],
      );
      realTag = { ...hashtag[0], post_count: countRows[0]?.post_count ?? 0 };
    }
    res.json({ hashtag: realTag, posts });
  } catch { res.status(500).json({ error: 'Failed to fetch hashtag posts' }); }
});

router.get('/:name/posts', optionalAuth, async (req: Request, res: Response) => {
  try {
    const tag = req.params.name.toLowerCase().replace(/^#/, '');
    res.json(await visibleTaggedPosts(req, tag));
  } catch { res.status(500).json({ error: 'Failed to fetch hashtag posts' }); }
});

module.exports = router;
module.exports.syncHashtags = syncHashtags;
module.exports.extractHashtags = extractHashtags;
module.exports.resyncHashtags = resyncHashtags;
module.exports.unlinkHashtags = unlinkHashtags;
