import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import pool from '../db/pool';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { requireSignInForPersonal } from '../lib/siteVisibility';
import { personProfileJoin } from '../lib/personProfile';
import { uuidParams } from '../lib/uuidParams';
import { notBlockedSql } from '../lib/socialGraph';
import { isEnabled } from '../lib/featureFlags';
import { isEmoji } from '../lib/emoji';
import { ownUpload } from '../lib/uploadLedger';
import { isAdminWithMfa } from '../lib/adminMfa';
import { recordAdminOverride } from '../lib/adminOverride';
import { isRetained } from '../lib/moderationRetention';
import { underReview } from '../lib/apiError';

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
 * A live story the viewer may interact with: it exists, has not expired or been removed, and
 * there is no block either way between the viewer and its author ("neither of
 * you sees or interacts with the other", routes/social.ts). Anything else
 * answers 404, so a blocked person cannot tell they were blocked.
 */
async function visibleStory(storyId: string, viewerId: string): Promise<{ id: string; user_id: string } | null> {
  const { rows } = await pool.query(
    `SELECT s.id, s.user_id FROM stories s
      WHERE s.id=$1 AND s.expires_at > NOW() AND s.removed_at IS NULL AND ${notBlockedSql('$2', 's.user_id')}`,
    [storyId, viewerId],
  );
  return (rows[0] as { id: string; user_id: string } | undefined) ?? null;
}

const engagementColumns = `
  (SELECT COUNT(*)::int FROM story_reactions sr WHERE sr.story_id = s.id) AS reaction_count,
  (SELECT COUNT(*)::int FROM story_comments sc WHERE sc.story_id = s.id) AS comment_count`;

router.get('/', optionalAuth, requireSignInForPersonal, async (req: Request, res: Response) => {
  try {
    const realFilter = req.realOnly ? 'AND u.is_seed=FALSE AND u.is_demo=FALSE' : '';
    const { rows } = await pool.query(
      `SELECT s.*, up.display_name, up.avatar_url, ${engagementColumns},
              EXISTS(SELECT 1 FROM story_reactions mine WHERE mine.story_id=s.id AND mine.user_id=$1) AS reacted
       FROM stories s ${personProfileJoin('s.user_id', 'up')} JOIN users u ON u.id=s.user_id
       WHERE s.expires_at > NOW() AND s.removed_at IS NULL ${realFilter} AND ${notBlockedSql('$1', 's.user_id')}
       ORDER BY s.created_at DESC LIMIT 200`,
      [req.user?.id ?? null],
    );
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch stories' }); }
});

router.get('/user/:userId', optionalAuth, requireSignInForPersonal, async (req: Request, res: Response) => {
  try {
    const realFilter = req.realOnly ? 'AND u.is_seed=FALSE AND u.is_demo=FALSE' : '';
    const { rows } = await pool.query(
      `SELECT s.*, ${engagementColumns},
              EXISTS(SELECT 1 FROM story_reactions mine WHERE mine.story_id=s.id AND mine.user_id=$2) AS reacted
       FROM stories s JOIN users u ON u.id=s.user_id
       WHERE s.user_id=$1 AND s.expires_at > NOW() AND s.removed_at IS NULL ${realFilter} AND ${notBlockedSql('$2', 's.user_id')}
       ORDER BY s.created_at DESC`,
      [req.params.userId, req.user?.id ?? null],
    );
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch stories' }); }
});

router.post('/', requireAuth, async (req: Request, res: Response) => {
  const { media_url, media_type, caption } = req.body as Record<string, unknown>;
  if (typeof media_url !== 'string' || !media_url.trim() || media_url.length > 2048) {
    res.status(400).json({ error: 'media_url is required' }); return;
  }
  if (media_type !== undefined && media_type !== 'image' && media_type !== 'video') {
    res.status(400).json({ error: 'media_type must be "image" or "video"' }); return;
  }
  if (caption !== undefined && caption !== null && typeof caption !== 'string') {
    res.status(400).json({ error: 'caption must be text' }); return;
  }
  try {
    // Only the person's own upload (POST /api/upload): media from anywhere else
    // skipped the upload checks and showed viewers' IP addresses to that host
    // (NB-532). The type comes from the checked upload, not from the request.
    const upload = await ownUpload(req.user!.id, media_url);
    const kind = upload?.mime_type?.startsWith('video/') ? 'video' : upload?.mime_type?.startsWith('image/') ? 'image' : null;
    if (!upload || !kind) {
      res.status(400).json({ error: 'Upload the photo or video first, then share it as a story.', code: 'STORY_MEDIA_NOT_UPLOADED' });
      return;
    }
    const { rows } = await pool.query(
      `INSERT INTO stories (user_id, media_url, media_type, caption) VALUES ($1,$2,$3,$4) RETURNING *`,
      [req.user!.id, media_url, kind, caption ?? null],
    );
    res.status(201).json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to create story' }); }
});

router.post('/:id/view', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!await visibleStory(req.params.id, req.user!.id)) { res.status(404).json({ error: 'Story not found or expired' }); return; }
    await pool.query('INSERT INTO story_views (story_id, viewer_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.params.id, req.user!.id]);
    await pool.query('UPDATE stories SET view_count=view_count+1 WHERE id=$1', [req.params.id]);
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
    // One emoji, as for message and comment reactions (NB-532).
    const { emoji = '❤️' } = req.body as { emoji?: unknown };
    if (!isEmoji(emoji)) { res.status(400).json({ error: 'emoji must be a single emoji' }); return; }
    await pool.query('INSERT INTO story_reactions (story_id, user_id, emoji) VALUES ($1,$2,$3)', [req.params.id, req.user!.id, emoji]);
    res.status(201).json({ reacted: true });
  } catch { res.status(500).json({ error: 'Failed to react to story' }); }
});

router.get('/:id/comments', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!await visibleStory(req.params.id, req.user!.id)) { res.status(404).json({ error: 'Story not found or expired' }); return; }
    const { rows } = await pool.query('SELECT * FROM story_comments WHERE story_id=$1 ORDER BY created_at ASC', [req.params.id]);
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
    const { rows } = await pool.query('SELECT user_id, removed_at FROM stories WHERE id=$1', [req.params.id]);
    if (!rows.length || rows[0].removed_at) { res.status(404).json({ error: 'Story not found' }); return; }
    if (rows[0].user_id !== req.user!.id && !isAdminWithMfa(req.user)) { res.status(403).json({ error: 'Forbidden' }); return; }
    recordAdminOverride(req, rows[0].user_id);
    // Reported, held or under appeal: kept as moderators found it, like posts (NB-116, NB-506).
    if (await isRetained(pool, 'story', req.params.id)) {
      underReview(res);
      return;
    }
    await pool.query('DELETE FROM stories WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to delete story' }); }
});

module.exports = router;
