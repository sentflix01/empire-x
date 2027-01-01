/**
 * lib/showroomAnnouncement.ts — Put a newly published business site in front of
 * its owner's followers: one announcement post (feed) per showroom plus an
 * in-app notification for each follower. Best effort: publishing never fails
 * because of this.
 */
import pool from '../db/pool';
import logger from './logger';
import { personProfileJoin } from './personProfile';
import { sitePublishedNotice } from './notices';

export interface PublishedShowroom {
  id: string;
  owner_id: string;
  slug: string;
  title: string;
  description?: string | null;
  cover_image?: string | null;
}

const MAX_FOLLOWER_NOTIFICATIONS = 5000;

export async function announceShowroomPublished(showroom: PublishedShowroom): Promise<boolean> {
  try {
    const link = `/showroom/${encodeURIComponent(showroom.slug)}`;
    const blurb = showroom.description?.trim() ? `\n\n${showroom.description.trim().slice(0, 280)}` : '';
    const { rows } = await pool.query<{ id: string }>(
      // The author's name and picture come from their profile, as for any post
      // (they were left empty, so the feed showed "Unknown").
      `INSERT INTO posts (author_id, author_name, author_avatar, content, image_url, post_type, link_url, showroom_id)
       SELECT $1, up.display_name, up.avatar_url, $2, $3, 'text', $4, $5
         FROM (SELECT 1) one ${personProfileJoin('$1', 'up')}
       ON CONFLICT (showroom_id) WHERE showroom_id IS NOT NULL DO NOTHING
       RETURNING id`,
      [showroom.owner_id, `${showroom.title} is now live on Nodbusiness.${blurb}`, showroom.cover_image ?? null, link, showroom.id],
    );
    if (!rows.length) return false; // already announced (e.g. re-published)
    const n = sitePublishedNotice(showroom.title);
    await pool.query(
      `INSERT INTO notifications (user_id, type, title, body, link, is_read, title_am, body_am)
       SELECT f.follower_id, 'business_published', $2, $3, $4, FALSE, $5, $6
         FROM follows f WHERE f.followed_id = $1
        LIMIT ${MAX_FOLLOWER_NOTIFICATIONS}`,
      [showroom.owner_id, n.title, n.body, link, n.am.title, n.am.body],
    );
    return true;
  } catch (err) {
    logger.warn({ err: (err as Error).message, showroomId: showroom.id }, 'Showroom announcement failed');
    return false;
  }
}
