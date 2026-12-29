/**
 * routes/social.ts — how you relate to another person, and your privacy.
 *
 *   GET    /api/social/relationship/:userId   following / requested / muted / restricted / blocked
 *   PUT    /api/social/mute/:userId           their posts leave your feed (they aren't told)
 *   DELETE /api/social/mute/:userId
 *   PUT    /api/social/restrict/:userId       their comments on your posts are seen only by them
 *   DELETE /api/social/restrict/:userId
 *   PUT    /api/social/block/:userId          neither of you sees or interacts with the other
 *   DELETE /api/social/block/:userId
 *   GET    /api/social/follow-requests                 people waiting for my answer
 *   GET    /api/social/follow-requests/sent            ids of the people I asked
 *   POST   /api/social/follow-requests/:userId/accept
 *   DELETE /api/social/follow-requests/:userId         decline (they aren't told)
 *   GET    /api/social/privacy                my privacy settings
 *   PUT    /api/social/privacy
 *
 * Rules live in lib/socialGraph.ts. Blocks share the `blocks` table with
 * messaging (routes/messages.ts /block).
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import logger from '../lib/logger';
import { requireAuth } from '../middleware/auth';
import { invalidateCache } from '../middleware/cache';
import { personProfileJoin } from '../lib/personProfile';
import { acceptRequest, blockPerson, declineRequest, removeFollower, visibilitySql } from '../lib/follows';
import { cursorKeySql, readCursor, readLimit } from '../lib/commentCursor';
import { ownerActiveSql } from '../lib/siteVisibility';

const router = Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function target(req: Request, res: Response): string | null {
  const id = req.params.userId;
  if (!UUID.test(id)) { res.status(422).json({ error: 'Invalid user id' }); return null; }
  if (id === req.user!.id) { res.status(422).json({ error: 'You can’t do that to yourself' }); return null; }
  return id;
}

router.get('/relationship/:userId', requireAuth, async (req: Request, res: Response) => {
  const other = target(req, res); if (!other) return;
  try {
    const me = req.user!.id;
    const { rows: [r] } = await pool.query(
      `SELECT
         EXISTS (SELECT 1 FROM follows WHERE follower_id=$1 AND followed_id=$2) AS following,
         EXISTS (SELECT 1 FROM follow_requests WHERE requester_id=$1 AND owner_id=$2 AND closed_at IS NULL) AS requested,
         ${visibilitySql('$2')} <> 'public' AS needs_approval,
         EXISTS (SELECT 1 FROM user_mutes WHERE muter_id=$1 AND muted_id=$2) AS muted,
         EXISTS (SELECT 1 FROM user_restricts WHERE owner_id=$1 AND restricted_id=$2) AS restricted,
         EXISTS (SELECT 1 FROM blocks WHERE blocker_id=$1 AND blocked_id=$2) AS blocked,
         EXISTS (SELECT 1 FROM blocks WHERE blocker_id=$2 AND blocked_id=$1) AS blocked_me`,
      [me, other],
    );
    res.json(r);
  } catch { res.status(500).json({ error: 'Failed to load relationship' }); }
});

function toggle(table: 'user_mutes' | 'user_restricts', a: string, b: string, key: string) {
  return {
    on: async (req: Request, res: Response) => {
      const other = target(req, res); if (!other) return;
      try {
        await pool.query(`INSERT INTO ${table} (${a}, ${b}) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [req.user!.id, other]);
        invalidateCache('posts:list').catch(() => undefined);
        res.json({ [key]: true });
      } catch { res.status(500).json({ error: `Failed to update` }); }
    },
    off: async (req: Request, res: Response) => {
      const other = target(req, res); if (!other) return;
      try {
        await pool.query(`DELETE FROM ${table} WHERE ${a}=$1 AND ${b}=$2`, [req.user!.id, other]);
        invalidateCache('posts:list').catch(() => undefined);
        res.json({ [key]: false });
      } catch { res.status(500).json({ error: `Failed to update` }); }
    },
  };
}

const mute = toggle('user_mutes', 'muter_id', 'muted_id', 'muted');
router.put('/mute/:userId', requireAuth, mute.on);
router.delete('/mute/:userId', requireAuth, mute.off);

const restrict = toggle('user_restricts', 'owner_id', 'restricted_id', 'restricted');
router.put('/restrict/:userId', requireAuth, restrict.on);
router.delete('/restrict/:userId', requireAuth, restrict.off);

/** Blocking also ends follows and follow requests both ways, like other social apps. */
router.put('/block/:userId', requireAuth, async (req: Request, res: Response) => {
  const other = target(req, res); if (!other) return;
  try {
    await blockPerson(req.user!.id, other);
    res.json({ blocked: true });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'block failed');
    res.status(500).json({ error: 'Failed to block' });
  }
});

router.delete('/block/:userId', requireAuth, async (req: Request, res: Response) => {
  const other = target(req, res); if (!other) return;
  try {
    await pool.query('DELETE FROM blocks WHERE blocker_id=$1 AND blocked_id=$2', [req.user!.id, other]);
    invalidateCache('posts:list').catch(() => undefined);
    res.json({ blocked: false });
  } catch { res.status(500).json({ error: 'Failed to unblock' }); }
});

/** People I blocked, muted or restricted, to undo from Privacy settings; and my followers, to remove one. */
router.get('/people', requireAuth, async (req: Request, res: Response) => {
  const kind = String(req.query.kind ?? '');
  const source: Record<string, [string, string, string]> = {
    blocked: ['blocks', 'blocker_id', 'blocked_id'],
    muted: ['user_mutes', 'muter_id', 'muted_id'],
    restricted: ['user_restricts', 'owner_id', 'restricted_id'],
    followers: ['follows', 'followed_id', 'follower_id'],
  };
  const s = source[kind];
  if (!s) { res.status(422).json({ error: 'kind must be blocked, muted, restricted or followers' }); return; }
  try {
    // Table and column names come from the fixed map above, never from the request.
    const { rows } = await pool.query(
      `SELECT t.${s[2]} AS user_id, up.display_name, up.avatar_url FROM ${s[0]} t
         ${personProfileJoin(`t.${s[2]}`, 'up')}
        WHERE t.${s[1]} = $1 ORDER BY t.created_at DESC LIMIT 500`,
      [req.user!.id],
    );
    res.set('Cache-Control', 'private, no-store');
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to load people' }); }
});

/**
 * Removes one of my followers (QA pass 3, T-22; owner, 27 Dec 2026), so "followers only" posts stay with people I
 * keep. The person is not told and may follow again; to stop that, block them. Answers 204 whether or not they
 * followed me.
 */
router.delete('/followers/:userId', requireAuth, async (req: Request, res: Response) => {
  const followerId = req.params.userId;
  if (!UUID.test(followerId)) { res.status(404).json({ error: 'Not found' }); return; }
  try {
    await removeFollower(req.user!.id, followerId);
    res.status(204).end();
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Remove follower failed');
    res.status(500).json({ error: 'Could not remove this follower' });
  }
});

const REQUESTS_PAGE = 50;

/** People waiting for my answer, newest first. `before` and `before_id` (the last one you have) page on. */
router.get('/follow-requests', requireAuth, async (req: Request, res: Response) => {
  const before = readCursor(req.query.before, req.query.before_id);
  if (before === undefined) { res.status(400).json({ error: 'before must be a date and before_id a request id' }); return; }
  const limit = readLimit(req.query.limit, REQUESTS_PAGE);
  const waiting = `fr.owner_id = $1 AND fr.closed_at IS NULL AND ${ownerActiveSql('fr.requester_id')}`;
  try {
    const [{ rows }, { rows: [count] }] = await Promise.all([
      pool.query(
        `SELECT fr.id, fr.requester_id AS user_id, fr.created_at, up.display_name, up.avatar_url, up.headline, up.is_verified
           FROM follow_requests fr ${personProfileJoin('fr.requester_id', 'up')}
          WHERE ${waiting} ${before ? `AND (${cursorKeySql('fr')}) < ($3::timestamptz, $4::uuid)` : ''}
          ORDER BY date_trunc('milliseconds', fr.created_at) DESC, fr.id DESC LIMIT $2`,
        [req.user!.id, limit + 1, ...(before ? [before.at, before.id] : [])],
      ),
      pool.query(`SELECT COUNT(*)::int AS total FROM follow_requests fr WHERE ${waiting}`, [req.user!.id]),
    ]);
    res.set('Cache-Control', 'private, no-store');
    res.json({ requests: rows.slice(0, limit), total: count.total, has_more: rows.length > limit });
  } catch { res.status(500).json({ error: 'Failed to load follow requests' }); }
});

/** Ids of the people I asked and who have not answered yet. */
router.get('/follow-requests/sent', requireAuth, async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query('SELECT owner_id FROM follow_requests WHERE requester_id = $1 AND closed_at IS NULL', [req.user!.id]);
    res.set('Cache-Control', 'private, no-store');
    res.json(rows.map((r: { owner_id: string }) => r.owner_id));
  } catch { res.status(500).json({ error: 'Failed to load follow requests' }); }
});

/** Accepts or declines a request made to me. Declining is silent. Without a waiting request: 404. */
function answer(decide: (owner: string, requester: string) => Promise<boolean>, accepted: boolean) {
  return async (req: Request, res: Response) => {
    const requester = target(req, res); if (!requester) return;
    try {
      if (!await decide(req.user!.id, requester)) { res.status(404).json({ error: 'Follow request not found' }); return; }
      res.json({ accepted });
    } catch (err) {
      logger.error({ err: (err as Error).message }, 'Answering a follow request failed');
      res.status(500).json({ error: 'Could not answer this request' });
    }
  };
}
router.post('/follow-requests/:userId/accept', requireAuth, answer(acceptRequest, true));
router.delete('/follow-requests/:userId', requireAuth, answer(declineRequest, false));

const PRIVACY_FIELDS = {
  profile_visibility: ['public', 'followers', 'private'],
  default_comment_policy: ['everyone', 'followers', 'off'],
  message_policy: ['everyone', 'followers', 'nobody'],
  presence_visibility: ['everyone', 'nobody'],
} as const;
const PRIVACY_COLUMNS = 'profile_visibility, searchable, default_comment_policy, message_policy, show_reactions, presence_visibility, read_receipts';

router.get('/privacy', requireAuth, async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(`SELECT ${PRIVACY_COLUMNS} FROM user_profiles WHERE user_id=$1`, [req.user!.id]);
    res.set('Cache-Control', 'private, no-store');
    res.json(rows[0] ?? { profile_visibility: 'public', searchable: true, default_comment_policy: 'everyone', message_policy: 'everyone', show_reactions: true, presence_visibility: 'everyone', read_receipts: true });
  } catch { res.status(500).json({ error: 'Failed to load privacy settings' }); }
});

router.put('/privacy', requireAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const sets: string[] = []; const values: unknown[] = [];
  for (const [key, allowed] of Object.entries(PRIVACY_FIELDS)) {
    if (body[key] === undefined) continue;
    if (!(allowed as readonly string[]).includes(String(body[key]))) { res.status(422).json({ error: `${key} must be one of: ${allowed.join(', ')}` }); return; }
    values.push(body[key]); sets.push(`${key} = $${values.length}`);
  }
  for (const key of ['searchable', 'show_reactions', 'read_receipts']) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== 'boolean') { res.status(422).json({ error: `${key} must be true or false` }); return; }
    values.push(body[key]); sets.push(`${key} = $${values.length}`);
  }
  if (!sets.length) { res.status(400).json({ error: 'No privacy settings provided' }); return; }
  try {
    values.push(req.user!.id);
    const { rows } = await pool.query(
      `UPDATE user_profiles SET ${sets.join(', ')}, updated_at = NOW() WHERE user_id = $${values.length} RETURNING ${PRIVACY_COLUMNS}`,
      values,
    );
    if (!rows.length) { res.status(404).json({ error: 'Profile not found' }); return; }
    invalidateCache('posts:list').catch(() => undefined);
    res.json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to save privacy settings' }); }
});

module.exports = router;
