/**
 * lib/locationSharing.ts: a person's own location, shown only to the friends they choose
 * (DECISIONS 2026-12-31 "Personal location").
 *
 * - Private unless the person turns it on. Then: all friends, or only the friends they picked. Never everyone.
 * - Friends are people who follow each other. Unfollowing or blocking ends it at once and forgets the pick
 *   (lib/follows.ts), so becoming friends again does not bring it back by itself.
 * - The position is rounded to the ~1 km grid BEFORE it is saved, so the exact place is never stored. Only the latest
 *   one is kept. Nobody sees it after 24 hours without an update; the daily clean-up then erases it.
 * - Separate from the person's businesses: neither reads or changes the other.
 */
import type { PoolClient } from 'pg';
import pool from '../db/pool';
import { snapToGrid } from './locationPrivacy';
import { personProfileJoin } from './personProfile';
import { notBlockedSql } from './socialGraph';

export const AUDIENCES = ['private', 'friends', 'selected'] as const;
export type LocationAudience = (typeof AUDIENCES)[number];
export const SHARED_HOURS = 24;
/** Friends listed to pick from. Picked friends come first, so none is ever left out of the list. */
export const MAX_FRIENDS = 500;

export interface SharingFriend { user_id: string; display_name: string | null; avatar_url: string | null; selected: boolean }
export interface LocationSharing { audience: LocationAudience; located_at: string | null; friends: SharingFriend[] }

/** SQL: these two people follow each other, neither blocked the other. */
function friendsSql(a: string, b: string): string {
  return `EXISTS (SELECT 1 FROM follows fa WHERE fa.follower_id=${a} AND fa.followed_id=${b})
    AND EXISTS (SELECT 1 FROM follows fb WHERE fb.follower_id=${b} AND fb.followed_id=${a})
    AND ${notBlockedSql(a, b)}`;
}

/** SQL: the person in `alias` (location_sharing) shares a current position with the viewer. The only rule for reading one. */
export function sharedWithSql(viewer: string, alias: string): string {
  return `${alias}.latitude IS NOT NULL AND ${alias}.located_at > NOW() - INTERVAL '${SHARED_HOURS} hours'
    AND (${alias}.audience='friends' OR (${alias}.audience='selected' AND EXISTS (
      SELECT 1 FROM location_sharing_friends lsf WHERE lsf.user_id=${alias}.user_id AND lsf.friend_id=${viewer})))
    AND ${friendsSql(viewer, `${alias}.user_id`)}`;
}

export interface FriendPlace {
  user_id: string; display_name: string | null; avatar_url: string | null; headline: string | null; is_verified: boolean;
  latitude: number; longitude: number; located_at: string;
}

/** Everyone who shares a current position with this viewer, however far away. */
export async function placesSharedWith(viewerId: string, realOnly = false): Promise<FriendPlace[]> {
  const { rows } = await pool.query(
    `SELECT ls.user_id, up.display_name, up.avatar_url, up.headline, up.is_verified,
            ls.latitude::float8 AS latitude, ls.longitude::float8 AS longitude, ls.located_at
       FROM location_sharing ls
       JOIN users u ON u.id = ls.user_id AND NOT u.is_banned AND u.deleted_at IS NULL ${realOnly ? 'AND NOT u.is_seed AND NOT u.is_demo' : ''}
       ${personProfileJoin('ls.user_id', 'up')}
      WHERE ${sharedWithSql('$1', 'ls')}
      ORDER BY ls.located_at DESC, ls.user_id LIMIT ${MAX_FRIENDS}`,
    [viewerId],
  );
  return rows;
}

export async function getSharing(userId: string, realOnly = false): Promise<LocationSharing> {
  const [{ rows: [row] }, { rows: friends }] = await Promise.all([
    pool.query('SELECT audience, located_at FROM location_sharing WHERE user_id = $1', [userId]),
    pool.query(
      `SELECT u.id AS user_id, up.display_name, up.avatar_url, (lsf.friend_id IS NOT NULL) AS selected
         FROM follows mine
         JOIN users u ON u.id = mine.followed_id AND NOT u.is_banned AND u.deleted_at IS NULL ${realOnly ? 'AND NOT u.is_seed AND NOT u.is_demo' : ''}
         LEFT JOIN location_sharing_friends lsf ON lsf.user_id = $1 AND lsf.friend_id = u.id
         ${personProfileJoin('u.id', 'up')}
        WHERE mine.follower_id = $1 AND ${friendsSql('$1', 'u.id')}
        ORDER BY selected DESC, LOWER(up.display_name), u.id LIMIT ${MAX_FRIENDS}`,
      [userId],
    ),
  ]);
  return { audience: row?.audience ?? 'private', located_at: row?.located_at ?? null, friends };
}

/**
 * Saves who may see the person. Private erases the saved position in the same statement. The picks are kept, so
 * turning "Selected friends only" on again starts from the same people.
 * Answers 'not_friends' when a picked person is not a friend, 'none_selected' when nobody is picked.
 */
export async function setSharing(userId: string, audience: LocationAudience, friendIds?: string[]): Promise<'saved' | 'not_friends' | 'none_selected'> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO location_sharing AS ls (user_id, audience) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET audience = $2, updated_at = NOW(),
         latitude = CASE WHEN $2 = 'private' THEN NULL ELSE ls.latitude END,
         longitude = CASE WHEN $2 = 'private' THEN NULL ELSE ls.longitude END,
         located_at = CASE WHEN $2 = 'private' THEN NULL ELSE ls.located_at END`,
      [userId, audience],
    );
    let result: 'saved' | 'not_friends' | 'none_selected' = 'saved';
    if (audience === 'selected') {
      if (friendIds) {
        const wanted = [...new Set(friendIds)];
        await client.query('DELETE FROM location_sharing_friends WHERE user_id = $1', [userId]);
        const { rowCount } = await client.query(
          `INSERT INTO location_sharing_friends (user_id, friend_id)
           SELECT $1, f.followed_id FROM follows f WHERE f.follower_id = $1 AND f.followed_id = ANY($2::uuid[]) AND ${friendsSql('$1', 'f.followed_id')}`,
          [userId, wanted],
        );
        if (rowCount !== wanted.length) result = 'not_friends';
      }
      const { rows: [picked] } = await client.query('SELECT 1 FROM location_sharing_friends WHERE user_id = $1 LIMIT 1', [userId]);
      if (result === 'saved' && !picked) result = 'none_selected';
    }
    await client.query(result === 'saved' ? 'COMMIT' : 'ROLLBACK');
    return result;
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch { /* connection already gone */ }
    throw err;
  } finally {
    client.release();
  }
}

/** Saves the latest position, rounded. False when sharing is off: a late update never turns it back on. */
export async function savePosition(userId: string, lat: number, lon: number): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE location_sharing SET latitude = $2, longitude = $3, located_at = NOW() WHERE user_id = $1 AND audience <> 'private'`,
    [userId, snapToGrid(lat), snapToGrid(lon)],
  );
  return Boolean(rowCount);
}

/** When two people stop being friends: neither stays picked. Part of the same transaction as the unfollow or block. */
export async function forgetPicks(db: Pick<PoolClient, 'query'>, a: string, b: string): Promise<void> {
  await db.query(
    'DELETE FROM location_sharing_friends WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)', [a, b]);
}

/** Part of the daily `waiting-list-cleanup` job: positions nobody may see any more are erased. */
export async function purgeOldPositions(): Promise<{ erased: number }> {
  const { rowCount } = await pool.query(
    `UPDATE location_sharing SET latitude = NULL, longitude = NULL, located_at = NULL WHERE located_at < NOW() - INTERVAL '${SHARED_HOURS} hours'`);
  return { erased: rowCount ?? 0 };
}
