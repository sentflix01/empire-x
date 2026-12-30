import { publishCheck } from '../lib/publishAcknowledgements';
import { activateFreeSite } from '../lib/freeSite';
import { liveSubscriptionSql } from '../lib/liveBusinessSql';
import { findSamplePhotos, findSampleSiteImages } from '../lib/samplePhotos';
import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import { cacheMiddleware, invalidateCache } from '../middleware/cache';
import pool from '../db/pool';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { listRecords, getRecord, createRecord, updateRecord, deleteRecord } from '../utils/crud';
import { runDoctor } from '../lib/showroomDoctor';
import { recordEvent } from '../lib/telemetry';
import { canPublishBusinessSite, getBusinessSubscriptionAccess, getRequiredBusinessTier, isBusinessOwnerBlocked, publishRefusal, withoutSectionsAbovePlan } from '../lib/businessSubscriptionPolicy';
import { announceShowroomPublished, type PublishedShowroom } from '../lib/showroomAnnouncement';
import { businessViewGate, notPrivateBusinessSql, rejectViewGate } from '../lib/siteVisibility';
import rateLimit from 'express-rate-limit';
import { addSignup, hasNewsletterSection, listSignups, normaliseSignupEmail } from '../lib/newsletterSignups';
import { hasLatestNews, siteNews } from '../lib/siteNews';
import { isUuid, uuidParams } from '../lib/uuidParams';
import { checkShowroomInput, checkSpotlight, slugBase } from '../lib/showroomInput';
import { isEnabled } from '../lib/featureFlags';
import { planLocked } from '../lib/planLock';
import { itemAllowance, unassignedProductsOf } from '../lib/freeSite';
import { takeAiHour } from '../lib/aiHourlyLimit';
import { refuseWithoutFeature } from '../middleware/tierLimit';
import { deleteVersion, getVersion, listVersions, updateShowroomKeepingHistory } from '../lib/showroomHistory';
import { isAdminWithMfa } from '../lib/adminMfa';
import { recordAdminOverride } from '../lib/adminOverride';

const router = Router();

// Malformed IDs answer 404 instead of reaching Postgres (audit F-034).
uuidParams(router, ['id', 'versionId']);
const showroomListCache = cacheMiddleware('showrooms:list', 30, { varyByAuth: true });

/** An owner's own sites are never cached, so a publish or delete shows at once on their profile. */
function cacheUnlessOwnList(req: Request, res: Response, next: () => void): void {
  if (req.user && req.query.owner_id === req.user.id) {
    res.set('Cache-Control', 'private, no-store');
    next();
    return;
  }
  void showroomListCache(req, res, next);
}

/** Drop cached public site lists after a change (fire and forget). */
const siteListChanged = () => { invalidateCache('showrooms:list').catch(() => undefined); };

router.get('/', optionalAuth, cacheUnlessOwnList, async (req: Request, res: Response) => {
  try {
    const { owner_id, category, sort = '-created_at', limit = '50' } = req.query as Record<string, string>;
    const requestedStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    // Only a signed-in owner asking for their own list sees every status. Without the owner_id
    // check, a signed-out request (undefined === undefined) listed drafts and taken-down sites.
    const ownList = Boolean(owner_id) && owner_id === req.user?.id;
    const status = requestedStatus ?? (ownList ? undefined : 'published');
    if (owner_id && owner_id === req.user?.id && await isBusinessOwnerBlocked(owner_id)) {
      res.status(423).json({ error: 'business_profile_blocked', message: 'This business profile is blocked until its subscription is renewed.' });
      return;
    }
    if (status && status !== 'published' && owner_id !== req.user?.id && !isAdminWithMfa(req.user)) {
      res.status(404).json({ error: 'Showroom not found' });
      return;
    }
    const filter: Record<string, string> = {};
    if (owner_id) filter.owner_id = owner_id;
    if (status)   filter.status   = status;
    if (category) filter.category = category;
    const sites = await listRecords<Record<string, unknown>>('showrooms', {
      filter, sort, limit, realOnly: req.realOnly,
      paidBusinessGrace: status === 'published' && owner_id !== req.user?.id,
      publicOnly: !req.user,
    });
    res.json(ownList ? sites : await withoutSectionsAbovePlan(sites));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Failed to fetch showrooms');
    res.status(500).json({ error: 'Failed to fetch showrooms' });
  }
});

/** Answer to an edit, publish or delete of a site moderation took down (DECISIONS 2026-12-18). */
const SITE_TAKEN_DOWN = {
  error: 'site_taken_down',
  message: 'This website was taken down by our team, so it cannot be changed, published or deleted. Check your notifications for the reason; you can appeal in Privacy & Security → Account standing.',
};

/**
 * A site taken down by moderation answers "unavailable" (410), not "not found" (DECISIONS 2026-12-18).
 * Only its owner is told why; visitors see no reason and no business details.
 */
function answerTakenDown(res: Response, site: { owner_id?: unknown; removal_reason?: unknown; removed_at?: unknown }, viewerId?: string): void {
  const isOwner = Boolean(viewerId) && site.owner_id === viewerId;
  res.status(410).json({
    error: 'site_unavailable', message: 'This website is unavailable.',
    ...(isOwner ? { is_owner: true, removal_reason: site.removal_reason, removed_at: site.removed_at } : {}),
  });
}

router.get('/slug/:slug', optionalAuth, async (req: Request, res: Response) => {
  try {
    // Not for the owner: their hidden website is kept, so "not found" would be wrong (audit PB-10).
    const realFilter = req.realOnly ? `AND (owner_id=$2 OR (owner_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)
      AND EXISTS (SELECT 1 FROM business_subscriptions paid_sub
        WHERE paid_sub.business_id=showrooms.business_id AND ${liveSubscriptionSql('paid_sub')})))` : '';
    // business_type (public, as in link previews) lets the page pick
    // type-specific wording, e.g. the confidentiality note for legal and
    // financial sites (Professional Services audit F-003).
    const { rows } = await pool.query(`SELECT showrooms.*, (SELECT b.business_type FROM businesses b WHERE b.id = showrooms.business_id) AS business_type
      FROM showrooms WHERE slug=$1 AND status='published' ${realFilter} AND (expires_at IS NULL OR expires_at > NOW())`, req.realOnly ? [req.params.slug, req.user?.id ?? null] : [req.params.slug]);
    if (!rows.length) {
      const { rows: [down] } = await pool.query<{ owner_id: string; removal_reason: string | null; removed_at: Date }>(
        'SELECT owner_id, removal_reason, removed_at FROM showrooms WHERE slug=$1 AND removed_at IS NOT NULL', [req.params.slug]);
      if (down) { answerTakenDown(res, down, req.user?.id); return; }
      res.status(404).json({ error: 'Showroom not found' }); return;
    }
    const access = rows[0].business_id ? await getBusinessSubscriptionAccess(String(rows[0].business_id)) : null;
    const isOwner = rows[0].owner_id === req.user?.id;
    if (!isOwner && rejectViewGate(res, businessViewGate(access, req), 'Showroom not found')) return;
    // The owner looking at their own site is not a visitor. Neither is the
    // server render of the public page (search engines and link previews fetch
    // it too): it passes ?count_view=false and the browser's request counts.
    if (isOwner) { res.json({ ...rows[0], hidden_from_customers: Boolean(rows[0].business_id) && (!access || access.hiddenFromPublic) }); return; }
    const [site] = await withoutSectionsAbovePlan(rows);
    if (req.query.count_view === 'false') { res.json(site); return; }
    await pool.query('UPDATE showrooms SET view_count=view_count+1 WHERE id=$1', [rows[0].id]);
    res.json({ ...site, view_count: rows[0].view_count + 1 });
  } catch { res.status(500).json({ error: 'Failed to fetch showroom' }); }
});


// ── Re-check an external source (Doctor fix action) ─────────────────────────
router.post('/:id/recheck/:sectionKey', requireAuth, async (req: Request, res: Response) => {
  try {
    const showroom = await getRecord<Record<string, unknown>>('showrooms', req.params.id);
    if (!showroom) { res.status(404).json({ error: 'Showroom not found' }); return; }
    if (showroom.owner_id !== req.user!.id && !isAdminWithMfa(req.user)) {
      res.status(403).json({ error: 'Forbidden' }); return;
    }
    recordAdminOverride(req, showroom.owner_id);
    const { getRedis } = await import('../lib/redis');
    const { fetchSection, buildCacheKey } = await import('../services/proxyGateway');
    const redis = getRedis();
    const key = buildCacheKey(req.params.id, req.params.sectionKey);
    // Drop fresh + stale copies so the next fetch is truly live.
    await redis.del(key, `stale:${key}`).catch(() => undefined);
    const result = await fetchSection(pool, redis, {
      showroomId: req.params.id, sectionKey: req.params.sectionKey, ip: req.ip ?? '0.0.0.0',
    });
    const ok = Array.isArray(result);
    res.json({ ok, result: ok ? { count: (result as unknown[]).length } : result });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'source recheck failed');
    res.status(500).json({ error: 'Re-check failed' });
  }
});

// ── Showroom Doctor (owner or admin) — sector-aware diagnosis ────────────────
router.get('/:id/doctor', requireAuth, async (req: Request, res: Response) => {
  try {
    const showroom = await getRecord<Record<string, unknown>>('showrooms', req.params.id);
    if (!showroom) { res.status(404).json({ error: 'Showroom not found' }); return; }
    if (showroom.owner_id !== req.user!.id && !isAdminWithMfa(req.user)) {
      res.status(403).json({ error: 'Forbidden' }); return;
    }
    recordAdminOverride(req, showroom.owner_id);
    const result = await runDoctor(pool, req.params.id);
    if (!result) { res.status(404).json({ error: 'Showroom not found' }); return; }
    // Score history — every run is recorded so owners see trends over time.
    recordEvent('showroom_doctor_score', {
      showroomId: req.params.id, score: result.report.score, sector: result.report.sector,
    });
    // Phase 2: optional LLM narrative over the deterministic findings.
    // The FACTS come from the rule engine — the model only explains and
    // prioritizes them, so the audit stays hallucination-free.
    if (req.query.narrate === '1') {
      try {
        const { chat, isConfigured } = await import('../lib/ai');
        if (isConfigured() && (await takeAiHour(req.user!.id, 'generate')).ok) {
          const { findings, score, grades, sector } = result.report;
          const system = 'You are a Showroom Growth Advisor for a social-commerce platform. ' +
            'You receive a deterministic audit (score, grades, findings) for a tenant showroom and write a concise, encouraging, actionable report. ' +
            'Rules: never invent problems not listed in the findings; prioritize by severity; group into (1) one-paragraph summary, ' +
            '(2) prioritized fix list referencing the finding messages, (3) a 30-day plan with 3-5 bullet steps. Keep under 220 words. Plain text.';
          const user = 'Sector: ' + sector +
            '\nScore: ' + score + '/100 (completeness ' + grades.completeness + ', health ' + grades.health + ', freshness ' + grades.freshness + ')' +
            '\nShowroom title: ' + String(result.showroom.title ?? '') +
            '\nFindings:\n' + findings.map(f => '- [' + f.severity + '] ' + f.message).join('\n');
          const narrative = await chat(
            [{ role: 'system', content: system }, { role: 'user', content: user }],
            { maxTokens: 600 },
          ).catch(() => null);
          if (narrative) (result.report as unknown as Record<string, unknown>).narrative = narrative;
        }
      } catch { /* narrative is best-effort — findings are the source of truth */ }
      const history = await pool.query(
        `SELECT payload->>'score' AS score, created_at FROM telemetry_events
         WHERE type='showroom_doctor_score' AND payload->>'showroomId'=$1
         ORDER BY created_at DESC LIMIT 12`, [req.params.id]);
      (result.report as unknown as Record<string, unknown>).history = history.rows;
      res.json(result.report);
    } else {
      const history = await pool.query(
        `SELECT payload->>'score' AS score, created_at FROM telemetry_events
         WHERE type='showroom_doctor_score' AND payload->>'showroomId'=$1
         ORDER BY created_at DESC LIMIT 12`, [req.params.id]);
      (result.report as unknown as Record<string, unknown>).history = history.rows;
      res.json(result.report);
    }
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'showroom doctor failed');
    res.status(500).json({ error: 'Doctor analysis failed' });
  }
});

// ── Sitemap data (public) — returns all published showrooms for SEO ──────────
router.get('/sitemap-data', async (req: Request, res: Response) => {
  try {
    const realFilter = req.realOnly ? `AND owner_id IN (SELECT id FROM users WHERE is_seed=FALSE AND is_demo=FALSE)
      AND EXISTS (SELECT 1 FROM business_subscriptions paid_sub
        WHERE paid_sub.business_id=showrooms.business_id AND ${liveSubscriptionSql('paid_sub')})` : '';
    // One URL per distinct page: an owner who publishes the same template several times
    // gets copies with identical content and timestamped slugs. Search engines treat those
    // as duplicates, so list one of them: a clean slug first, then the oldest copy.
    const { rows } = await pool.query(
      `SELECT slug, id, updated_at FROM (
         SELECT DISTINCT ON (owner_id, title, COALESCE(description, ''), md5(COALESCE(sections, '')))
                slug, id, updated_at
           FROM showrooms WHERE status='published' AND (expires_at IS NULL OR expires_at > NOW()) ${realFilter}
            AND ${notPrivateBusinessSql('showrooms.business_id')}
          ORDER BY owner_id, title, COALESCE(description, ''), md5(COALESCE(sections, '')),
                   (slug IS NULL OR slug ~ '-[0-9a-z]{8,}-?[0-9a-z]{4}$') ASC, created_at ASC
       ) distinct_pages ORDER BY updated_at DESC LIMIT 5000`
    );
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch sitemap data' }); }
});

// ── Newsletter section: visitors sign up, the owner reads the list ─────────────
const newsletterLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 10, skip: () => process.env.NODE_ENV === 'test', standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many sign-ups. Please try again later.' },
});

router.post('/:id/newsletter', newsletterLimiter, optionalAuth, async (req: Request, res: Response) => {
  try {
    const email = normaliseSignupEmail((req.body as Record<string, unknown> | undefined)?.email);
    if (!email) { res.status(422).json({ error: 'invalid_email', message: 'Enter a valid email address.' }); return; }
    const showroom = await getRecord<Record<string, unknown>>('showrooms', req.params.id, { realOnly: req.realOnly });
    const live = showroom && showroom.status === 'published'
      && !(showroom.expires_at && new Date(String(showroom.expires_at)).getTime() <= Date.now());
    if (!showroom || !live || !hasNewsletterSection((await withoutSectionsAbovePlan([showroom]))[0].sections)) { res.status(404).json({ error: 'Showroom not found' }); return; }
    const access = showroom.business_id ? await getBusinessSubscriptionAccess(String(showroom.business_id)) : null;
    if (showroom.owner_id !== req.user?.id && rejectViewGate(res, businessViewGate(access, req), 'Showroom not found')) return;
    await addSignup(String(showroom.id), email);
    res.status(201).json({ ok: true });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'newsletter signup failed');
    res.status(500).json({ error: 'Could not save your sign-up' });
  }
});

router.get('/:id/newsletter', requireAuth, async (req: Request, res: Response) => {
  try {
    const showroom = await getRecord<Record<string, unknown>>('showrooms', req.params.id, { realOnly: req.realOnly });
    if (!showroom || showroom.owner_id !== req.user!.id) { res.status(404).json({ error: 'Showroom not found' }); return; }
    res.set('Cache-Control', 'private, no-store');
    res.json(await listSignups(String(showroom.id)));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'newsletter list failed');
    res.status(500).json({ error: 'Could not load sign-ups' });
  }
});

// ── Latest news section: the owner's newest feed posts, for every visitor ─────
router.get('/:id/news', optionalAuth, async (req: Request, res: Response) => {
  try {
    const showroom = await getRecord<Record<string, unknown>>('showrooms', req.params.id, { realOnly: req.realOnly });
    const live = showroom && showroom.status === 'published'
      && !(showroom.expires_at && new Date(String(showroom.expires_at)).getTime() <= Date.now());
    // Only sites whose owner added the section: it must not open anyone else's posts to guests.
    if (!showroom || !live || !hasLatestNews((await withoutSectionsAbovePlan([showroom]))[0].sections)) { res.status(404).json({ error: 'Showroom not found' }); return; }
    const access = showroom.business_id ? await getBusinessSubscriptionAccess(String(showroom.business_id)) : null;
    if (rejectViewGate(res, businessViewGate(access, req), 'Showroom not found')) return;
    res.set('Cache-Control', 'no-store');
    res.json({ posts: await isEnabled('latest_news', req.user?.id ?? null) ? await siteNews(String(showroom.owner_id)) : [] });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'site news failed');
    res.status(500).json({ error: 'Could not load the news' });
  }
});

// ── Feed Spotlight config (owner-only) ───────────────────────────────────────
router.patch('/:id/spotlight', requireAuth, async (req: Request, res: Response) => {
  try {
    const showroom = await getRecord<Record<string, unknown>>('showrooms', req.params.id, { realOnly: req.realOnly });
    if (!showroom) { res.status(404).json({ error: 'Showroom not found' }); return; }
    if (showroom.owner_id !== req.user!.id && !isAdminWithMfa(req.user)) {
      res.status(403).json({ error: 'Forbidden' }); return;
    }
    recordAdminOverride(req, showroom.owner_id);
    const { spotlight_mode, spotlight_section_ids, spotlight_carousel_count } = req.body as Record<string, unknown>;
    // Shared with create/update (lib/showroomInput.ts checkSpotlight).
    const spot = checkSpotlight(spotlight_mode, spotlight_section_ids);
    if (!spot.ok) { res.status(422).json({ error: spot.error }); return; }
    const sectionIds = spot.ids;
    // Automatic and off are on every level; choosing the sections needs Premium.
    if ((spotlight_mode === 'single' || spotlight_mode === 'carousel') && showroom.business_id && !isAdminWithMfa(req.user) && !req.user!.is_demo
      && await refuseWithoutFeature(res, String(showroom.business_id), 'spotlight_choice')) return;
    const count = spotlight_carousel_count !== undefined
      ? parseInt(String(spotlight_carousel_count), 10) : 1;
    if (isNaN(count) || count < 1) {
      res.status(422).json({ error: 'spotlight_carousel_count must be an integer >= 1' }); return;
    }
    const updates: Record<string, unknown> = {
      spotlight_mode: spotlight_mode ?? null,
      // JSON text, not a JS array: node-pg sends arrays as Postgres array
      // syntax, so [] was stored as the object {} (which crashed the feed) and
      // ['menu'] as {"menu"}, which isn't JSON and failed with a 500.
      spotlight_section_ids: JSON.stringify(sectionIds),
      spotlight_carousel_count: count,
    };
    const updated = await updateRecord('showrooms', req.params.id, updates);
    siteListChanged();
    res.json(updated);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'spotlight update failed');
    res.status(500).json({ error: 'Failed to update spotlight config' });
  }
});

router.get('/:id', optionalAuth, async (req: Request, res: Response) => {
  try {
    const showroom = await getRecord<Record<string, unknown>>('showrooms', req.params.id, { realOnly: req.realOnly });
    if (!showroom) { res.status(404).json({ error: 'Showroom not found' }); return; }
    if (showroom.removed_at) { answerTakenDown(res, showroom, req.user?.id); return; }
    const access = showroom.business_id ? await getBusinessSubscriptionAccess(String(showroom.business_id)) : null;
    const isOwner = showroom.owner_id === req.user?.id;
    if (showroom.status === 'published' && !isOwner && rejectViewGate(res, businessViewGate(access, req), 'Showroom not found')) return;
    if (showroom.status !== 'published' && showroom.owner_id !== req.user?.id) { res.status(404).json({ error: 'Showroom not found' }); return; }
    if (showroom.expires_at && new Date(String(showroom.expires_at)).getTime() <= Date.now()) { res.status(404).json({ error: 'Showroom not found' }); return; }
    res.json(isOwner ? showroom : (await withoutSectionsAbovePlan([showroom]))[0]);
  } catch { res.status(500).json({ error: 'Failed to fetch showroom' }); }
});

// ── Website history: versions an Update replaced (Step 14, flag website_history) ──
// Only the owner, not admins: moderation decides on the live site. There is no
// restore route; Studio opens a version and the owner's Update publishes it.
async function openHistory(req: Request, res: Response): Promise<boolean> {
  res.set('Cache-Control', 'private, no-store');
  const { rows: [site] } = await pool.query<{ owner_id: string; removed_at: Date | null }>('SELECT owner_id, removed_at FROM showrooms WHERE id=$1', [req.params.id]);
  if (!site || site.owner_id !== req.user!.id || !await isEnabled('website_history', req.user!.id)) {
    res.status(404).json({ error: 'Showroom not found' });
    return false;
  }
  if (site.removed_at) { res.status(423).json(SITE_TAKEN_DOWN); return false; }
  return true;
}

router.get('/:id/versions', requireAuth, async (req: Request, res: Response) => {
  try {
    if (await openHistory(req, res)) res.json({ versions: await listVersions(req.params.id) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Failed to list website versions');
    res.status(500).json({ error: 'Failed to fetch website history' });
  }
});

router.get('/:id/versions/:versionId', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!await openHistory(req, res)) return;
    const version = await getVersion(req.params.id, req.params.versionId);
    if (!version) { res.status(404).json({ error: 'version_not_found', message: 'This version is no longer kept.' }); return; }
    res.json(version);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Failed to fetch website version');
    res.status(500).json({ error: 'Failed to fetch website history' });
  }
});

// The owner can remove words or photos from the history at once, not only from the live site.
router.delete('/:id/versions/:versionId', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!await openHistory(req, res)) return;
    if (!await deleteVersion(req.params.id, req.params.versionId)) { res.status(404).json({ error: 'version_not_found', message: 'This version is no longer kept.' }); return; }
    res.json({ success: true });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Failed to delete website version');
    res.status(500).json({ error: 'Failed to delete this version' });
  }
});

const publishing = (req: Request) => !req.user!.is_demo && (req.body?.status === 'published' || req.body?.business_id !== undefined);

router.post('/', requireAuth, planLocked(publishing, async (req: Request, res: Response) => {
  try {
    const checked = checkShowroomInput(req.body);
    if (!checked.ok) { res.status(checked.status).json({ error: checked.error, message: checked.message, field: checked.field }); return; }
    const input = checked.fields;
    const title = typeof input.title === 'string' ? input.title : '';
    const category = typeof input.category === 'string' ? input.category : '';
    if (!title || !category) { res.status(400).json({ error: 'title and category are required' }); return; }
    if (!req.user!.is_demo && await isBusinessOwnerBlocked(req.user!.id)) {
      res.status(423).json({ error: 'business_creation_blocked', message: 'You can create a new business profile after the restriction period ends.' });
      return;
    }
    const requestedStatus = typeof input.status === 'string' ? input.status : 'draft';
    const requestedBusinessId = typeof input.business_id === 'string' ? input.business_id : undefined;
    if (requestedBusinessId && !isUuid(requestedBusinessId)) { res.status(400).json({ error: 'invalid_field', message: 'business_id must be a business id.', field: 'business_id' }); return; }
    let businessId = requestedBusinessId;
    let businessSelectionRequired = false;
    if (!req.user!.is_demo && !businessId) {
      const { rows } = await pool.query<{ id: string }>('SELECT id FROM businesses WHERE owner_id=$1 ORDER BY created_at ASC LIMIT 2', [req.user!.id]);
      if (rows.length === 1) businessId = rows[0].id;
      else if (rows.length > 1 && requestedStatus === 'published') businessSelectionRequired = true;
    }
    if (businessId) {
      const owned = await pool.query('SELECT id FROM businesses WHERE id=$1 AND owner_id=$2', [businessId, req.user!.id]);
      if (!owned.rowCount && !isAdminWithMfa(req.user)) { res.status(403).json({ error: 'You can only link a website to your own Business profile.' }); return; }
    }
    const businessProfileRequired = requestedStatus === 'published' && !req.user!.is_demo && !businessId && !businessSelectionRequired;
    const requestedSections = input.sections;
    const requiredTier = getRequiredBusinessTier(requestedSections);
    if (requestedStatus === 'published' && !req.user!.is_demo && !requiredTier) {
      res.status(400).json({ error: 'invalid_showroom_sections', message: 'Website sections must be a valid JSON array before publishing.' });
      return;
    }
    const subscriptionRequired = requestedStatus === 'published' && !req.user!.is_demo && !!businessId
      && !await canPublishBusinessSite(businessId, req.user!.id, requestedSections);
    // Before you publish (owner decision 29 Nov 2026): every topic the site touches must be acknowledged.
    const ackCheck = requestedStatus === 'published' && !req.user!.is_demo && !!businessId && !subscriptionRequired
      ? await publishCheck(pool, businessId, requestedSections, req.user!.id) : null;
    const acknowledgementRequired = !!ackCheck && ackCheck.missing.length > 0;
    // Template photos are examples only (owner decision 10 Dec 2026): never published as the business's own.
    const samplePhotosLeft = requestedStatus === 'published' ? [...findSamplePhotos(requestedSections), ...findSampleSiteImages(input)] : [];
    // Readable and stable: the title (or "site" for non-Latin titles), with a
    // short random suffix only when that address is taken.
    const base = slugBase(title);
    const slug = typeof input.slug === 'string' ? input.slug : base;
    const { rows: existing } = await pool.query('SELECT id FROM showrooms WHERE slug=$1', [slug]);
    const finalSlug = existing.length ? `${base}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` : slug;
    const fields: Record<string, unknown> = { ...input };
    delete fields.slug;
    fields.business_id = businessId ?? null;
    const saveAsDraft = businessProfileRequired || businessSelectionRequired || subscriptionRequired || acknowledgementRequired || samplePhotosLeft.length > 0;
    fields.status = saveAsDraft ? 'draft' : requestedStatus;
    if (req.user!.is_demo && fields.status === 'published') {
      fields.expires_at = new Date(Date.now() + 24 * 60 * 60 * 1000);
    } else if (!req.user!.is_demo && fields.status === 'draft') {
      fields.expires_at = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    }
    // Without a paid plan this business publishes on Free; nothing changes while a plan runs.
    if (fields.status === 'published' && businessId && !req.user!.is_demo) await activateFreeSite(businessId);
    const showroom = await createRecord('showrooms', { ...fields, slug: finalSlug, owner_id: req.user!.id });
    if (businessProfileRequired) {
      res.status(409).json({ error: 'business_profile_required', draftId: showroom.id, message: 'Your draft is saved. Create a Business profile, then link it before publishing.' });
      return;
    }
    if (businessSelectionRequired) {
      res.status(409).json({ error: 'business_selection_required', draftId: showroom.id, message: 'Your draft is saved. Choose which Business profile this website belongs to.' });
      return;
    }
    if (subscriptionRequired) {
      const refusal = await publishRefusal(businessId!, req.user!.id, String(showroom.id), requestedSections);
      res.status(refusal.status).json(refusal.body);
      return;
    }
    if (samplePhotosLeft.length) {
      res.status(409).json({ error: 'sample_photos', draftId: showroom.id, photos: samplePhotosLeft,
        message: 'Your draft is saved. Replace the sample photos with your own, or remove them, then publish.' });
      return;
    }
    if (acknowledgementRequired) {
      res.status(409).json({ error: 'acknowledgement_required', businessId, draftId: showroom.id, topics: ackCheck!.topics, missing: ackCheck!.missing,
        message: 'Your draft is saved. Read and confirm the topics your website touches, then publish.' });
      return;
    }
    if (showroom.status === 'published') void announceShowroomPublished(showroom as unknown as PublishedShowroom);
    siteListChanged();
    res.status(201).json(showroom);
  } catch (err) {
    // Someone took the address between the check above and the insert (QA pass 3, T-19).
    if ((err as { code?: string }).code === '23505' && String((err as { constraint?: string }).constraint).includes('slug')) {
      res.status(409).json({ error: 'slug_taken', field: 'slug', message: 'That web address was just taken. Try again.' }); return;
    }
    logger.error({ err: (err as Error).message }, 'Create showroom error');
    res.status(500).json({ error: 'Failed to create website' });
  }
}));

router.put('/:id', requireAuth, planLocked(publishing, async (req: Request, res: Response) => {
  try {
    const { rows: currentRows } = await pool.query<{ owner_id: string; status: string; expires_at: Date | null; business_id: string | null; sections: unknown; cover_image: string | null; logo_url: string | null; removed_at: Date | null }>('SELECT owner_id, status, expires_at, business_id, sections, cover_image, logo_url, removed_at FROM showrooms WHERE id=$1', [req.params.id]);
    const existing = currentRows[0];
    if (!existing) { res.status(404).json({ error: 'Showroom not found' }); return; }
    if (existing.owner_id !== req.user!.id && !isAdminWithMfa(req.user)) { res.status(403).json({ error: 'Forbidden' }); return; }
    recordAdminOverride(req, existing.owner_id);
    if (existing.removed_at) { res.status(423).json(SITE_TAKEN_DOWN); return; }
    if (existing.status === 'draft' && existing.expires_at && new Date(existing.expires_at).getTime() <= Date.now()) {
      res.status(410).json({ error: 'draft_expired', message: 'This website draft expired after three days. Start a new draft to continue.' });
      return;
    }
    const checked = checkShowroomInput(req.body);
    if (!checked.ok) { res.status(checked.status).json({ error: checked.error, message: checked.message, field: checked.field }); return; }
    const updates: Record<string, unknown> = { ...checked.fields };
    // A site's address never changes by accident (shared links and QR codes
    // keep working); a different slug is only taken when it is free.
    if (typeof updates.slug === 'string') {
      const { rows: slugRows } = await pool.query<{ slug: string | null }>('SELECT slug FROM showrooms WHERE id=$1', [req.params.id]);
      if (updates.slug === slugRows[0]?.slug) delete updates.slug;
      else {
        const { rowCount } = await pool.query('SELECT 1 FROM showrooms WHERE slug=$1 AND id<>$2', [updates.slug, req.params.id]);
        if (rowCount) { res.status(409).json({ error: 'slug_taken', field: 'slug', message: 'That web address is already used by another website.' }); return; }
      }
    }
    const currentAccess = existing.business_id ? await getBusinessSubscriptionAccess(existing.business_id) : null;
    // Moving a live site to another business must fit that business's level too.
    const movesBusiness = typeof updates.business_id === 'string' && updates.business_id !== existing.business_id;
    let businessId = typeof updates.business_id === 'string' ? updates.business_id : existing.business_id ?? undefined;
    if (!businessId && !req.user!.is_demo) {
      const { rows } = await pool.query<{ id: string }>('SELECT id FROM businesses WHERE owner_id=$1 ORDER BY created_at ASC LIMIT 2', [req.user!.id]);
      if (rows.length === 1) businessId = rows[0].id;
      else if (rows.length > 1 && updates.status === 'published') { res.status(409).json({ error: 'business_selection_required', draftId: req.params.id, message: 'Choose which Business profile this website belongs to.' }); return; }
    }
    if (businessId) {
      const owned = await pool.query('SELECT id FROM businesses WHERE id=$1 AND owner_id=$2', [businessId, req.user!.id]);
      if (!owned.rowCount && !isAdminWithMfa(req.user)) { res.status(403).json({ error: 'You can only link a website to your own Business profile.' }); return; }
    }
    updates.business_id = businessId ?? null;
    // Older products belong to a business only through their website, so they move with it.
    if (businessId && businessId !== existing.business_id && !req.user!.is_demo) {
      const allowance = await itemAllowance(businessId);
      if (allowance && await unassignedProductsOf(req.params.id) > allowance.room) {
        res.status(403).json({ error: 'product_limit', limit: allowance.limit, businessId,
          message: `This website's products do not fit the plan of the other business (up to ${allowance.limit.toLocaleString('en-US')} products and services). Remove some, or choose a higher plan.` });
        return;
      }
    }
    // Re-check entitlements whenever the result is a published site with new
    // sections, not only when status:'published' is sent: otherwise a live
    // site could be edited to add sections above its plan.
    const publishesSections = updates.status === 'published'
      || (updates.status === undefined && existing.status === 'published' && (updates.sections !== undefined || movesBusiness));
    // Template photos are examples only (owner decision 10 Dec 2026), for every account.
    const samplePhotosLeft = publishesSections ? [...findSamplePhotos(updates.sections ?? existing.sections), ...findSampleSiteImages({
      cover_image: updates.cover_image !== undefined ? updates.cover_image : existing.cover_image,
      logo_url: updates.logo_url !== undefined ? updates.logo_url : existing.logo_url,
    })] : [];
    if (samplePhotosLeft.length) {
      if (existing.status === 'draft') {
        updates.status = 'draft';
        updates.expires_at = existing.expires_at ?? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
        await updateRecord('showrooms', req.params.id, updates);
      }
      res.status(409).json({ error: 'sample_photos', draftId: req.params.id, photos: samplePhotosLeft,
        message: 'Replace the sample photos with your own, or remove them, then publish.' });
      return;
    }
    if (publishesSections && !req.user!.is_demo) {
      if (!businessId) { res.status(409).json({ error: 'business_profile_required', draftId: req.params.id, message: 'Create a Business profile before publishing this website.' }); return; }
      const requestedSections = updates.sections ?? existing.sections;
      if (!getRequiredBusinessTier(requestedSections)) { res.status(400).json({ error: 'invalid_showroom_sections', message: 'Website sections must be a valid JSON array before publishing.' }); return; }
      if (!await canPublishBusinessSite(businessId, req.user!.id, requestedSections, req.params.id)) {
        if (existing.status === 'draft') {
          updates.status = 'draft';
          updates.expires_at = existing.expires_at ?? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
          await updateRecord('showrooms', req.params.id, updates);
        }
        const refusal = await publishRefusal(businessId, req.user!.id, req.params.id, requestedSections);
        res.status(refusal.status).json(refusal.body);
        return;
      }
      // Before you publish (owner decision 29 Nov 2026): every topic the site touches must be acknowledged.
      // Only the owner confirms: an admin moderating someone else's site is not asked to (and cannot confirm for them).
      const ackCheck = existing.owner_id === req.user!.id ? await publishCheck(pool, businessId, requestedSections, req.user!.id) : null;
      if (ackCheck && ackCheck.missing.length) {
        if (existing.status === 'draft') {
          updates.status = 'draft';
          updates.expires_at = existing.expires_at ?? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
          await updateRecord('showrooms', req.params.id, updates);
        }
        res.status(409).json({ error: 'acknowledgement_required', businessId, draftId: req.params.id, topics: ackCheck.topics, missing: ackCheck.missing,
          message: 'Read and confirm the topics your website touches, then publish.' });
        return;
      }
      await activateFreeSite(businessId); // Free level; nothing changes while a paid plan runs.
      updates.expires_at = null;
    } else if (!req.user!.is_demo && updates.status === 'draft' && existing.status !== 'draft') {
      updates.expires_at = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    }
    if (req.user!.is_demo && updates.status === 'published') {
      updates.expires_at = new Date(Date.now() + 24 * 60 * 60 * 1000);
    }
    if (!Object.keys(updates).length) { res.status(400).json({ error: 'No updatable showroom fields provided' }); return; }
    const updated = await isEnabled('website_history', existing.owner_id)
      ? await updateShowroomKeepingHistory(req.params.id, updates)
      : await updateRecord('showrooms', req.params.id, updates);
    // First transition to published puts the site in followers' feeds.
    if (updated && existing.status !== 'published' && (updated as Record<string, unknown>).status === 'published') {
      void announceShowroomPublished(updated as unknown as PublishedShowroom);
    }
    siteListChanged();
    res.json(updated);
  } catch { res.status(500).json({ error: 'Failed to update showroom' }); }
}));

router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const existing = await getRecord<{ owner_id: string; removed_at?: string | null }>('showrooms', req.params.id);
    if (!existing) { res.status(404).json({ error: 'Showroom not found' }); return; }
    if (existing.owner_id !== req.user!.id && !isAdminWithMfa(req.user)) { res.status(403).json({ error: 'Forbidden' }); return; }
    recordAdminOverride(req, existing.owner_id);
    // A taken-down site is evidence until the decision or an appeal is settled.
    if (existing.removed_at) { res.status(423).json(SITE_TAKEN_DOWN); return; }
    await deleteRecord('showrooms', req.params.id);
    siteListChanged();
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to delete showroom' }); }
});

module.exports = router;
