import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import pool from '../db/pool';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { requireSignInForPersonal, notPrivateBusinessSql, ownerActiveSql } from '../lib/siteVisibility';
import { personProfileJoin } from '../lib/personProfile';
import { uuidParams } from '../lib/uuidParams';
import { authorVisibleSql, notBlockedSql } from '../lib/socialGraph';
import { cursorKeySql, readCursor, readLimit } from '../lib/commentCursor';
import { isEnabled } from '../lib/featureFlags';
import { liveSubscriptionSql } from '../lib/liveBusinessSql';
import { isAdminWithMfa } from '../lib/adminMfa';
import { recordAdminOverride } from '../lib/adminOverride';

const router = Router();

// Malformed IDs answer 404 instead of reaching Postgres (audit F-034).
uuidParams(router, ['userId', 'id']);
// Inline engagement avoids N+1 correlated subqueries by being in same query
// (Task 9 fix: these are still correlated but on a LIMIT 200 result — acceptable
//  until story_reactions/story_comments tables grow; add denormalized counters then)
/**
 * Stories can be switched off with the `stories` feature flag (FF_STORIES=false
 * or the admin flag), e.g. pending a patent check (DECISIONS 2026-11-24). Off:
 * every list answers an empty list, so older app versions show nothing, and
 * every other story request answers 503. Stored stories are kept.
 */
router.use(async (req: Request, res: Response, next: NextFunction) => {
  let on = true;
  try { on = await isEnabled('stories', null); } catch { on = true; }
  if (on) { next(); return; }
  if (req.method === 'GET') { res.json([]); return; }
  res.status(503).json({ error: 'Stories are not available right now', code: 'FEATURE_DISABLED' });
});

/**
 * SQL: personal stories follow their author's "who can see my posts" (DECISIONS 2026-12-28 "Follow requests").
 * Business stories are for customers, so they do not.
 */
function personalStorySql(viewer: string): string {
  return `(s.business_id IS NOT NULL OR ${authorVisibleSql(viewer, 's.user_id')})`;
}

/**
 * A live story the viewer may interact with: it exists, has not expired, its author shares it with them, and
 * there is no block either way between the viewer and its author ("neither of
 * you sees or interacts with the other", routes/social.ts). Anything else
 * answers 404, so a blocked person cannot tell they were blocked.
 */
async function visibleStory(storyId: string, viewerId: string): Promise<{ id: string; user_id: string } | null> {
  const { rows } = await pool.query(
    `SELECT s.id, s.user_id FROM stories s
      WHERE s.id=$1 AND s.expires_at > NOW() AND ${notBlockedSql('$2', 's.user_id')} AND ${personalStorySql('$2')}`,
    [storyId, viewerId],
  );
  return (rows[0] as { id: string; user_id: string } | undefined) ?? null;
}

/**
 * Personal and business stories (DECISIONS 2026-12-25, "Stories on profile pictures").
 * `?kind=personal` lists stories without a business (signed-in only, like personal posts);
 * `?kind=business` lists business stories, which guests may see unless the business is private.
 * Without `kind` the lists answer both, signed-in only, as before.
 */
type StoryKind = 'personal' | 'business' | 'all';
function storyKind(req: Request): StoryKind {
  const kind = String(req.query.kind ?? '');
  return kind === 'personal' || kind === 'business' ? kind : 'all';
}
function kindSql(kind: StoryKind): string {
  if (kind === 'personal') return 'AND s.business_id IS NULL';
  if (kind === 'business') return 'AND s.business_id IS NOT NULL';
  return '';
}
/** Guests may list business stories; everything else needs a sign-in. */
function signInUnlessBusiness(req: Request, res: Response, next: NextFunction): void {
  if (storyKind(req) === 'business') { next(); return; }
  requireSignInForPersonal(req, res, next);
}
const businessColumns = `b.business_name, b.business_logo_url`;
/** SQL: the business at `expr` has a live plan, the rule that lists a business at all (utils/crud.ts). */
function liveBusinessSql(expr: string): string {
  return `EXISTS (SELECT 1 FROM business_subscriptions live_sub WHERE live_sub.business_id = ${expr} AND ${liveSubscriptionSql('live_sub')})`;
}

function businessVisibleSql(req: Request, viewerParam: string): string {
  // Private businesses' stories stay with signed-in people; deleted owners' never show. A business
  // without a live plan is hidden from everyone else, and so are its stories; its owner still sees
  // them (owner, 26 Dec 2026; DECISIONS 2026-12-25 "Stories on profile pictures…", update).
  return `AND ${ownerActiveSql('s.user_id')}`
    + ` AND (s.business_id IS NULL OR s.user_id = ${viewerParam}::uuid OR ${liveBusinessSql('s.business_id')})`
    + (req.user ? '' : ` AND (s.business_id IS NULL OR ${notPrivateBusinessSql('s.business_id')})`);
}

const engagementColumns = `
  (SELECT COUNT(*)::int FROM story_reactions sr WHERE sr.story_id = s.id) AS reaction_count,
  (SELECT COUNT(*)::int FROM story_comments sc WHERE sc.story_id = s.id) AS comment_count`;

router.get('/', optionalAuth, signInUnlessBusiness, async (req: Request, res: Response) => {
  try {
    const realFilter = req.realOnly ? 'AND u.is_seed=FALSE AND u.is_demo=FALSE' : '';
    const { rows } = await pool.query(
      `SELECT s.*, up.display_name, up.avatar_url, ${businessColumns}, ${engagementColumns},
              EXISTS(SELECT 1 FROM story_reactions mine WHERE mine.story_id=s.id AND mine.user_id=$1) AS reacted
       FROM stories s ${personProfileJoin('s.user_id', 'up')} JOIN users u ON u.id=s.user_id
       LEFT JOIN businesses b ON b.id=s.business_id
       WHERE s.expires_at > NOW() ${realFilter} ${kindSql(storyKind(req))} ${businessVisibleSql(req, '$1')}
         AND ${notBlockedSql('$1', 's.user_id')} AND ${personalStorySql('$1')}
       ORDER BY s.created_at DESC LIMIT 200`,
      [req.user?.id ?? null],
    );
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch stories' }); }
});

router.get('/user/:userId', optionalAuth, signInUnlessBusiness, async (req: Request, res: Response) => {
  try {
    const realFilter = req.realOnly ? 'AND u.is_seed=FALSE AND u.is_demo=FALSE' : '';
    const { rows } = await pool.query(
      `SELECT s.*, ${businessColumns}, ${engagementColumns},
              EXISTS(SELECT 1 FROM story_reactions mine WHERE mine.story_id=s.id AND mine.user_id=$2) AS reacted
       FROM stories s JOIN users u ON u.id=s.user_id LEFT JOIN businesses b ON b.id=s.business_id
       WHERE s.user_id=$1 AND s.expires_at > NOW() ${realFilter} ${kindSql(storyKind(req))} ${businessVisibleSql(req, '$2')}
         AND ${notBlockedSql('$2', 's.user_id')} AND ${personalStorySql('$2')}
       ORDER BY s.created_at DESC`,
      [req.params.userId, req.user?.id ?? null],
    );
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch stories' }); }
});

router.post('/', requireAuth, async (req: Request, res: Response) => {
  const { media_url, media_type, caption, business_id } = req.body as Record<string, string | undefined>;
  if (!media_url) { res.status(400).json({ error: 'media_url is required' }); return; }
  try {
    // A business story: only the business's owner may post as it. Anything else answers 404,
    // so the call does not reveal whether someone else's business exists.
    let businessId: string | null = null;
    if (business_id != null && business_id !== '') {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const owned = uuid.test(business_id)
        ? (await pool.query(
          `SELECT id, ${liveBusinessSql('businesses.id')} AS live FROM businesses WHERE id=$1 AND owner_id=$2`,
          [business_id, req.user!.id],
        )).rows[0] as { id: string; live: boolean } | undefined
        : undefined;
      if (!owned) { res.status(404).json({ error: 'Business not found' }); return; }
      // Nobody else can see a business without a live plan, so a story for it would reach no one.
      if (!owned.live) {
        res.status(403).json({ error: 'Renew your plan to post stories for this business.', code: 'BUSINESS_NOT_LIVE' });
        return;
      }
      businessId = business_id;
    }
    const { rows } = await pool.query(
      `INSERT INTO stories (user_id, media_url, media_type, caption, business_id) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.user!.id, media_url, media_type ?? 'image', caption ?? null, businessId],
    );
    res.status(201).json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to create story' }); }
});

router.post('/:id/view', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!await visibleStory(req.params.id, req.user!.id)) { res.status(404).json({ error: 'Story not found or expired' }); return; }
    // One view per person: the count goes up only when this viewer is new (QA pass 3, T-17).
    await pool.query(
      `WITH added AS (INSERT INTO story_views (story_id, viewer_id) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING story_id)
       UPDATE stories SET view_count=view_count+1 WHERE id IN (SELECT story_id FROM added)`,
      [req.params.id, req.user!.id],
    );
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to record view' }); }
});

router.post('/:id/reactions', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!await visibleStory(req.params.id, req.user!.id)) { res.status(404).json({ error: 'Story not found or expired' }); return; }
    const { rows: existing } = await pool.query('SELECT id FROM story_reactions WHERE story_id=$1 AND user_id=$2', [req.params.id, req.user!.id]);
    if (existing.length) {
      await pool.query('DELETE FROM story_reactions WHERE id=$1', [existing[0].id]);
      res.json({ reacted: false }); return;
    }
    const { emoji = '❤️' } = req.body as { emoji?: string };
    await pool.query('INSERT INTO story_reactions (story_id, user_id, emoji) VALUES ($1,$2,$3)', [req.params.id, req.user!.id, emoji]);
    res.status(201).json({ reacted: true });
  } catch { res.status(500).json({ error: 'Failed to react to story' }); }
});

const MAX_STORY_REPLIES = 100;

/** The newest replies, oldest first. `before` and `before_id` (the first reply you have) page back. */
router.get('/:id/comments', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!await visibleStory(req.params.id, req.user!.id)) { res.status(404).json({ error: 'Story not found or expired' }); return; }
    const before = readCursor(req.query.before, req.query.before_id);
    if (before === undefined) { res.status(400).json({ error: 'before must be a date and before_id a reply id' }); return; }
    const { rows } = await pool.query(
      `SELECT * FROM (
         SELECT sc.* FROM story_comments sc
          WHERE sc.story_id=$1 AND ${notBlockedSql('$2', 'sc.author_id')}
            ${before ? `AND (${cursorKeySql('sc')}) < ($4::timestamptz, $5::uuid)` : ''}
          ORDER BY date_trunc('milliseconds', sc.created_at) DESC, sc.id DESC LIMIT $3
       ) newest ORDER BY ${cursorKeySql('newest')}`,
      [req.params.id, req.user!.id, readLimit(req.query.limit, MAX_STORY_REPLIES), ...(before ? [before.at, before.id] : [])],
    );
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch story replies' }); }
});

router.post('/:id/comments', requireAuth, async (req: Request, res: Response) => {
  const content = typeof (req.body as Record<string, unknown>).content === 'string'
    ? ((req.body as Record<string, string>).content).trim() : '';
  if (!content) { res.status(400).json({ error: 'Reply is required' }); return; }
  if (content.length > 1000) { res.status(400).json({ error: 'Reply must be 1,000 characters or fewer' }); return; }
  try {
    if (!await visibleStory(req.params.id, req.user!.id)) { res.status(404).json({ error: 'Story not found or expired' }); return; }
    const { rows: profiles } = await pool.query('SELECT display_name, avatar_url FROM user_profiles WHERE user_id=$1', [req.user!.id]);
    const profile = profiles[0] as Record<string, string> ?? {};
    const { rows } = await pool.query(
      `INSERT INTO story_comments (story_id, author_id, author_name, author_avatar, content) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.params.id, req.user!.id, profile.display_name ?? null, profile.avatar_url ?? null, content],
    );
    res.status(201).json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to send story reply' }); }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query('SELECT user_id FROM stories WHERE id=$1', [req.params.id]);
    if (!rows.length) { res.status(404).json({ error: 'Story not found' }); return; }
    if (rows[0].user_id !== req.user!.id && !isAdminWithMfa(req.user)) { res.status(403).json({ error: 'Forbidden' }); return; }
    recordAdminOverride(req, rows[0].user_id);
    await pool.query('DELETE FROM stories WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to delete story' }); }
});

module.exports = router;
