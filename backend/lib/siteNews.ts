/**
 * The "Latest news" website section (DECISIONS 2026-12-24): the owner's newest
 * feed posts on their own public website.
 *
 * Feed posts normally need sign-in (platform-model-decisions.md §7). Here the
 * owner chose to show them by adding the section, so visitors without an
 * account may read them, but only on that site, only while the author's "who
 * sees my posts" is everyone, and only text and one photo: no likes, comments,
 * author id or polls. Site announcements ("… is live") are left out.
 */
import pool from '../db/pool';

export const SITE_NEWS_LIMIT = 3;
const MAX_TEXT = 600;

export interface SiteNewsPost { id: string; content: string; image_url: string | null; created_at: string }

/** True when the sections shown to visitors include Latest news. */
export function hasLatestNews(sections: unknown): boolean {
  let list = sections;
  if (typeof list === 'string') {
    try { list = JSON.parse(list); } catch { return false; }
  }
  return Array.isArray(list) && list.some((s) => s && typeof s === 'object' && (s as { type?: unknown }).type === 'latest_news');
}

export async function siteNews(ownerId: string): Promise<SiteNewsPost[]> {
  const { rows } = await pool.query<SiteNewsPost>(
    `SELECT p.id, p.content, p.image_url, p.created_at
       FROM posts p
      WHERE p.author_id = $1 AND p.removed_at IS NULL AND p.showroom_id IS NULL AND p.post_type <> 'poll'
        AND COALESCE((SELECT v.profile_visibility FROM user_profiles v WHERE v.user_id = p.author_id LIMIT 1), 'public') = 'public'
      ORDER BY p.created_at DESC, p.id DESC LIMIT $2`,
    [ownerId, SITE_NEWS_LIMIT],
  );
  return rows.map((r) => {
    const letters = Array.from(r.content);
    return { ...r, content: letters.length > MAX_TEXT ? `${letters.slice(0, MAX_TEXT).join('').trimEnd()}…` : r.content };
  });
}
