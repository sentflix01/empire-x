/**
 * lib/hashtags.ts — extracting and linking hashtags (moved from
 * routes/hashtags.ts, audit NB-052, so routes/posts.ts no longer imports a
 * route file). routes/hashtags.ts keeps the hashtag pages and re-exports these.
 */
import pool from '../db/pool';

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
