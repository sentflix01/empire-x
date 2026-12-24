/**
 * routes/loyalty.ts — the Loyalty card website section (Pro, DECISIONS
 * 2026-12-24). Mounted at /api/showrooms, after routes/showrooms.ts.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import logger from '../lib/logger';
import { getBusinessSubscriptionAccess, withoutSectionsAbovePlan } from '../lib/businessSubscriptionPolicy';
import { isEnabled } from '../lib/featureFlags';
import { cardOf, dropCard, giveReward, listCards, loyaltyRule, takeCard, undoReward } from '../lib/loyalty';
import { businessViewGate, rejectViewGate } from '../lib/siteVisibility';
import { uuidParams } from '../lib/uuidParams';
import { requireAuth } from '../middleware/auth';
import { getRecord } from '../utils/crud';

const router = Router();
uuidParams(router, ['id', 'cardId']);

const NOT_FOUND = { error: 'Showroom not found' };
/** Per person: many customers share one address (a café's Wi-Fi, a mobile network). */
const limiter = rateLimit({
  keyGenerator: (req) => `user:${(req as Request).user?.id ?? 'none'}`,
  windowMs: 15 * 60 * 1000, max: 60, skip: () => process.env.NODE_ENV === 'test', standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});
type Site = Record<string, unknown>;
type SiteRequest = Request & { site?: Site };

const handle = (what: string, work: (req: SiteRequest, res: Response, site: Site, businessId: string) => Promise<void>, ownerOnly = false) =>
  async (req: Request, res: Response) => {
    try {
      const site = await getRecord<Site>('showrooms', req.params.id, { realOnly: req.realOnly });
      if (!site?.business_id || (ownerOnly && site.owner_id !== req.user!.id)) { res.status(404).json(NOT_FOUND); return; }
      res.set('Cache-Control', 'private, no-store');
      await work(req, res, site, String(site.business_id));
    } catch (err) {
      logger.error({ err: (err as Error).message }, `loyalty card: ${what} failed`);
      if (!res.headersSent) res.status(500).json({ error: 'Something went wrong with the loyalty card' });
    }
  };
/** The rule on the website now: only while the plan includes the section and the switch is on. */
const currentRule = async (site: Site, userId: string) =>
  (await isEnabled('loyalty_card', userId)) ? loyaltyRule((await withoutSectionsAbovePlan([site]))[0].sections) : null;

/** The customer's own card. A card taken earlier stays readable while the website does. */
router.get('/:id/loyalty', requireAuth, limiter, handle('read', async (req, res, _site, businessId) => {
  res.json({ card: await cardOf(businessId, req.user!.id) });
}));

router.post('/:id/loyalty', requireAuth, limiter, handle('take', async (req, res, site, businessId) => {
  const live = site.status === 'published' && !(site.expires_at && new Date(String(site.expires_at)).getTime() <= Date.now());
  const rule = live ? await currentRule(site, req.user!.id) : null;
  if (!rule) { res.status(404).json(NOT_FOUND); return; }
  if (site.owner_id === req.user!.id) { res.status(403).json({ error: 'own_business', message: 'You cannot collect stamps at your own business.' }); return; }
  if (rejectViewGate(res, businessViewGate(await getBusinessSubscriptionAccess(businessId), req), NOT_FOUND.error)) return;
  res.status(201).json({ card: await takeCard(businessId, req.user!.id, rule) });
}));

router.delete('/:id/loyalty', requireAuth, limiter, handle('drop', async (req, res, _site, businessId) => {
  await dropCard(businessId, req.user!.id);
  res.status(204).end();
}));

router.get('/:id/loyalty/cards', requireAuth, handle('list', async (_req, res, _site, businessId) => {
  res.json(await listCards(businessId));
}, true));

/** A full card is a promise: the owner can give its reward also after the plan ended. */
router.post('/:id/loyalty/cards/:cardId/reward', requireAuth, handle('give', async (req, res, site, businessId) => {
  const result = await giveReward(businessId, req.params.cardId, await currentRule(site, req.user!.id));
  if (!result) { res.status(404).json({ error: 'Card not found' }); return; }
  if (result === 'not_full') { res.status(409).json({ error: 'not_full', message: 'This card is not full yet.' }); return; }
  res.json({ ok: true });
}, true));

router.delete('/:id/loyalty/cards/:cardId/reward', requireAuth, handle('undo', async (req, res, _site, businessId) => {
  if (!(await undoReward(businessId, req.params.cardId))) { res.status(409).json({ error: 'too_late', message: 'This reward can no longer be taken back.' }); return; }
  res.json({ ok: true });
}, true));

module.exports = router;
