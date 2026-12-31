/**
 * lib/follows.ts: following people, and asking first when their posts are not for everyone
 * (DECISIONS 2026-12-28 "Follow requests"; QA pass 3, T-22).
 *
 * Every change to `follows` goes through here, so both counts always match the rows.
 *   - "Who can see my posts: Everyone": following works at once.
 *   - Any other setting: a request waits until the owner accepts it. Until then it gives no access.
 * The profile rows of both people are locked first, in a fixed order. Double taps, two people following each other,
 * and changing the setting while someone follows therefore run one after the other.
 */
import type { PoolClient } from 'pg';
import pool from '../db/pool';
import logger from './logger';
import { PERSON_PROFILE_ORDER } from './personProfile';
import { displayNames } from './messaging';
import { forgetPicks } from './locationSharing';
import { invalidateCache } from '../middleware/cache';
import { emitNotification, invalidateFollowerCache } from '../socket';

/** Requests one person may have waiting at the same time. */
export const MAX_WAITING_REQUESTS = 200;
/** Asking again within this many days shows the request again but sends no second notice. */
export const RENOTIFY_DAYS = 7;
export const KEEP_CLOSED_DAYS = 30;

type Db = Pick<PoolClient, 'query'>;
export type FollowOutcome =
  | { status: 'followed' | 'unfollowed' | 'cancelled' | 'not_allowed' | 'not_found' | 'too_many' }
  | { status: 'requested'; notify: boolean };

async function inTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    // A dead connection makes ROLLBACK itself throw; the original failure must still reach the caller.
    try { await client.query('ROLLBACK'); } catch { /* connection already gone */ }
    throw err;
  } finally {
    client.release();
  }
}

/** Locks both people's profiles, always in the same order, so two changes to the same pair cannot deadlock. */
async function lockPair(db: Db, a: string, b: string): Promise<void> {
  await db.query('SELECT 1 FROM user_profiles WHERE user_id = ANY($1::uuid[]) ORDER BY user_id, id FOR NO KEY UPDATE', [[a, b]]);
}

async function addFollow(db: Db, follower: string, followed: string): Promise<boolean> {
  const { rowCount } = await db.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [follower, followed]);
  if (!rowCount) return false;
  await db.query('UPDATE user_profiles SET following_count = following_count + 1 WHERE user_id = $1', [follower]);
  await db.query('UPDATE user_profiles SET follower_count = follower_count + 1 WHERE user_id = $1', [followed]);
  return true;
}

async function endFollow(db: Db, follower: string, followed: string): Promise<boolean> {
  const { rowCount } = await db.query('DELETE FROM follows WHERE follower_id = $1 AND followed_id = $2', [follower, followed]);
  if (!rowCount) return false;
  await db.query('UPDATE user_profiles SET following_count = GREATEST(0, following_count - 1) WHERE user_id = $1', [follower]);
  await db.query('UPDATE user_profiles SET follower_count = GREATEST(0, follower_count - 1) WHERE user_id = $1', [followed]);
  await forgetPicks(db, follower, followed); // no longer friends: neither shares their location by name any more
  return true;
}

/** After the change is saved: feeds, and who gets a person's online status, follow the new state. */
export async function followsChanged(...people: string[]): Promise<void> {
  await Promise.all([
    invalidateCache('posts:list'), ...people.map((id) => invalidateFollowerCache(id)),
  ].map((p) => p.catch(() => undefined)));
}

/** SQL: the "who can see my posts" setting of the user in `userExpr`, from their own profile (not a business one). */
export function visibilitySql(userExpr: string): string {
  return `COALESCE((SELECT pp.profile_visibility FROM user_profiles pp WHERE pp.user_id = ${userExpr} ORDER BY ${PERSON_PROFILE_ORDER} LIMIT 1), 'public')`;
}

/** The Follow button: follow, unfollow, ask, or take the request back. */
export async function toggleFollow(me: string, owner: string): Promise<FollowOutcome> {
  const outcome = await inTransaction<FollowOutcome>(async (db) => {
    await lockPair(db, me, owner);
    // Unfollowing always works, also when one of the two blocked the other.
    if (await endFollow(db, me, owner)) return { status: 'unfollowed' };
    const { rows: [them] } = await db.query(
      `SELECT ${visibilitySql('u.id')} AS visibility, u.deleted_at,
              EXISTS (SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)) AS blocked
         FROM users u WHERE u.id = $2`,
      [me, owner],
    );
    if (!them || them.deleted_at) return { status: 'not_found' };
    if (them.blocked) return { status: 'not_allowed' };
    if (them.visibility === 'public') {
      await addFollow(db, me, owner);
      await db.query('DELETE FROM follow_requests WHERE requester_id = $1 AND owner_id = $2', [me, owner]);
      return { status: 'followed' };
    }
    const { rowCount: cancelled } = await db.query(
      'UPDATE follow_requests SET closed_at = NOW() WHERE requester_id = $1 AND owner_id = $2 AND closed_at IS NULL', [me, owner]);
    if (cancelled) return { status: 'cancelled' };
    const { rows: [waiting] } = await db.query(
      'SELECT COUNT(*)::int AS n FROM follow_requests WHERE requester_id = $1 AND closed_at IS NULL', [me]);
    if (waiting.n >= MAX_WAITING_REQUESTS) return { status: 'too_many' };
    // `notified_at` moves only when a notice is due, so it equals this transaction's NOW() exactly then.
    const { rows: [request] } = await db.query(
      `INSERT INTO follow_requests AS fr (requester_id, owner_id, notified_at) VALUES ($1, $2, NOW())
       ON CONFLICT (requester_id, owner_id) DO UPDATE
         SET closed_at = NULL, created_at = NOW(),
             notified_at = CASE WHEN fr.notified_at > NOW() - make_interval(days => $3) THEN fr.notified_at ELSE NOW() END
       RETURNING notified_at = NOW() AS notify`,
      [me, owner, RENOTIFY_DAYS],
    );
    return { status: 'requested', notify: request.notify === true };
  });
  if (outcome.status === 'followed' || outcome.status === 'unfollowed') await followsChanged(owner);
  if (outcome.status === 'requested' && outcome.notify) {
    void tell(owner, me, 'friend_request', (name) => `${name} asked to follow you`, '/friends#follow-requests');
  }
  return outcome;
}

/** Accepts a waiting request. False when there is none; accepting twice answers true both times. */
export async function acceptRequest(owner: string, requester: string): Promise<boolean> {
  const result = await inTransaction(async (db) => {
    await lockPair(db, owner, requester);
    const { rowCount } = await db.query(
      'DELETE FROM follow_requests WHERE owner_id = $1 AND requester_id = $2 AND closed_at IS NULL', [owner, requester]);
    if (rowCount) return { accepted: true, added: await addFollow(db, requester, owner) };
    const { rowCount: already } = await db.query('SELECT 1 FROM follows WHERE follower_id = $1 AND followed_id = $2', [requester, owner]);
    return { accepted: Boolean(already), added: false };
  });
  if (result.added) {
    await followsChanged(owner);
    void tell(requester, owner, 'connection', (name) => `${name} accepted your follow request`, `/profile/${owner}?view=personal`);
  }
  return result.accepted;
}

/** Declines a waiting request. The person is not told, and may ask again. */
export async function declineRequest(owner: string, requester: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    'UPDATE follow_requests SET closed_at = NOW() WHERE owner_id = $1 AND requester_id = $2 AND closed_at IS NULL', [owner, requester]);
  return Boolean(rowCount);
}

/** Removes one of my followers. False when they did not follow me. */
export async function removeFollower(me: string, follower: string): Promise<boolean> {
  const removed = await inTransaction(async (db) => {
    await lockPair(db, me, follower);
    return endFollow(db, follower, me);
  });
  if (removed) await followsChanged(me);
  return removed;
}

/** Blocks a person: follows and follow requests end both ways. */
export async function blockPerson(me: string, other: string): Promise<void> {
  await inTransaction(async (db) => {
    await lockPair(db, me, other);
    await db.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [me, other]);
    await endFollow(db, me, other);
    await endFollow(db, other, me);
    await db.query(
      'DELETE FROM follow_requests WHERE (requester_id = $1 AND owner_id = $2) OR (requester_id = $2 AND owner_id = $1)', [me, other]);
  });
  await followsChanged(me, other);
}

/** Part of the daily `waiting-list-cleanup` job. Waiting requests are kept until someone answers or cancels them. */
export async function purgeClosedFollowRequests(): Promise<{ deleted: number }> {
  const { rowCount } = await pool.query(
    'DELETE FROM follow_requests WHERE closed_at < NOW() - make_interval(days => $1)', [KEEP_CLOSED_DAYS]);
  return { deleted: rowCount ?? 0 };
}

/** A notice in the app and by push. A failure is logged and never undoes the follow or request. */
async function tell(to: string, about: string, type: string, title: (name: string) => string, link: string): Promise<void> {
  try {
    const text = title((await displayNames([about])).get(about) || 'Someone');
    const { rows: [notice] } = await pool.query(
      `INSERT INTO notifications (user_id, type, title, body, link, is_read) VALUES ($1, $2, $3, '', $4, FALSE) RETURNING *`,
      [to, type, text, link],
    );
    emitNotification(to, notice as Record<string, unknown>);
    // Loaded late: routes/push needs the web-push keys, which scripts and tests may not have.
    const { sendPushToUser } = require('../routes/push') as typeof import('../routes/push');
    await sendPushToUser(to, text, '', link);
  } catch (err) {
    logger.warn({ err: (err as Error).message, type }, 'Follow notice failed');
  }
}
