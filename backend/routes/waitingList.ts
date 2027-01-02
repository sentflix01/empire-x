/**
 * routes/waitingList.ts — the Waiting list website section (Pro, DECISIONS
 * 2026-12-24). Mounted at /api/showrooms, after routes/showrooms.ts.
 */
import { randomUUID } from 'crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import logger from '../lib/logger';
import { getBusinessSubscriptionAccess, withoutSectionsAbovePlan } from '../lib/businessSubscriptionPolicy';
import { isEnabled } from '../lib/featureFlags';
import { queueNotification } from '../lib/queue';
import { businessViewGate, rejectViewGate } from '../lib/siteVisibility';
import { isUuid, uuidParams } from '../lib/uuidParams';
import { checkJoin, choicesOf, join, leave, listWaiting, markTold, stillWaiting, tellWaiting, waitingListSection } from '../lib/waitingList';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { getRecord } from '../utils/crud';
import { someoneWaitingNotice } from '../lib/notices';

const router = Router();
uuidParams(router, ['id', 'entryId']);

type Site = Record<string, unknown>;
const NOT_FOUND = { error: 'Showroom not found' };
const limit = (max: number) => rateLimit({
  windowMs: 15 * 60 * 1000, max, skip: () => process.env.NODE_ENV === 'test', standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});
// Separate counts, so that tidying a long list never blocks the owner from telling people.
const joinLimiter = limit(10);
const checkLimiter = limit(120);
const leaveLimiter = limit(300);
const tellLimiter = limit(60);

const fail = (res: Response, err: unknown, what: string, message: string) => {
  logger.error({ err: (err as Error).message }, `waiting list: ${what} failed`);
  res.status(500).json({ error: message });
};
const siteOf = (req: Request) => getRecord<Site>('showrooms', req.params.id, { realOnly: req.realOnly });
/** The section as visitors see it: only while the plan includes it. */
const liveSection = async (site: Site) => waitingListSection((await withoutSectionsAbovePlan([site]))[0].sections);
const ownSite = async (req: Request, res: Response): Promise<Site | null> => {
  const site = await siteOf(req);
  if (site && site.owner_id === req.user!.id) return site;
  res.status(404).json(NOT_FOUND);
  return null;
};

router.post('/:id/waiting-list', joinLimiter, optionalAuth, async (req: Request, res: Response) => {
  try {
    const site = await siteOf(req);
    const live = site && site.status === 'published' && !(site.expires_at && new Date(String(site.expires_at)).getTime() <= Date.now());
    const section = live ? await liveSection(site) : null;
    if (!site || !section || !(await isEnabled('waiting_list', req.user?.id ?? null))) { res.status(404).json(NOT_FOUND); return; }
    const access = site.business_id ? await getBusinessSubscriptionAccess(String(site.business_id)) : null;
    if (site.owner_id !== req.user?.id && rejectViewGate(res, businessViewGate(access, req), NOT_FOUND.error)) return;
    const input = checkJoin((req.body ?? {}) as Record<string, unknown>, choicesOf(section), req.user?.id ?? null);
    if ('error' in input) { res.status(422).json(input); return; }
    const id = await join(String(site.id), req.user?.id ?? null, input);
    if (id === 'full') { res.status(409).json({ error: 'list_full', message: 'This waiting list is full. Contact the business.' }); return; }
    if (id === 'busy') { res.status(429).json({ error: 'list_busy', message: 'This waiting list takes no more people today. Try again tomorrow or contact the business.' }); return; }
    // The owner hears about the first person waiting, not about each one.
    if (id) {
      const { entries } = await listWaiting(String(site.id));
      if (entries.filter((e) => !e.told_at && e.choice === input.choice).length === 1) {
        await queueNotification({ userId: String(site.owner_id), type: 'business', ...someoneWaitingNotice(input.choice || String(site.title ?? '')), link: `/showrooms/${site.id}` }).catch(() => undefined);
      }
    }
    // Someone already waiting gets an id too, one that removes nothing, so that typing another
    // person's email or phone does not tell whether they are on the list (owner, 24 Dec 2026).
    res.status(201).json({ ok: true, entry_id: id ?? randomUUID() });
  } catch (err) { fail(res, err, 'join', 'Could not add you to the list'); }
});

/** The entries a browser kept: which ones still wait. The random ids are the key, so nothing else is told. */
router.post('/:id/waiting-list/check', checkLimiter, async (req: Request, res: Response) => {
  try {
    const ids = (req.body as Record<string, unknown> | undefined)?.entry_ids;
    if (!Array.isArray(ids) || ids.length > 50 || !ids.every(isUuid)) { res.status(422).json({ error: 'entry_ids must be a list of at most 50 ids' }); return; }
    res.set('Cache-Control', 'private, no-store');
    res.json({ waiting: await stillWaiting(req.params.id, ids as string[]) });
  } catch (err) { fail(res, err, 'check', 'Could not check the list'); }
});

/** Leave the list, or the owner removes someone: the entry's random id is the key. */
router.delete('/:id/waiting-list/:entryId', leaveLimiter, async (req: Request, res: Response) => {
  try {
    await leave(req.params.id, req.params.entryId);
    res.status(204).end();
  } catch (err) { fail(res, err, 'leave', 'Could not remove this from the list'); }
});

router.get('/:id/waiting-list', requireAuth, async (req: Request, res: Response) => {
  try {
    const site = await ownSite(req, res);
    if (!site) return;
    res.set('Cache-Control', 'private, no-store');
    res.json(await listWaiting(String(site.id)));
  } catch (err) { fail(res, err, 'list', 'Could not load the waiting list'); }
});

router.post('/:id/waiting-list/tell', tellLimiter, requireAuth, async (req: Request, res: Response) => {
  try {
    const site = await ownSite(req, res);
    if (!site) return;
    // After the plan ends the owner still sees the list and can contact people; sending is part of Pro.
    const access = site.business_id ? await getBusinessSubscriptionAccess(String(site.business_id)) : null;
    if (site.status !== 'published' || !access?.paid || !(await liveSection(site)) || !(await isEnabled('waiting_list', req.user!.id))) {
      res.status(403).json({ error: 'section_not_live', message: 'Publish your website with the Waiting list section to send messages.' }); return;
    }
    const choice = (req.body as Record<string, unknown> | undefined)?.choice;
    res.json(await tellWaiting({ id: String(site.id), title: String(site.title ?? '') }, typeof choice === 'string' ? choice : ''));
  } catch (err) { fail(res, err, 'tell', 'Could not send the messages'); }
});

router.post('/:id/waiting-list/:entryId/told', requireAuth, async (req: Request, res: Response) => {
  try {
    const site = await ownSite(req, res);
    if (!site) return;
    if (!(await markTold(String(site.id), req.params.entryId))) { res.status(404).json({ error: 'Not on the list' }); return; }
    res.json({ ok: true });
  } catch (err) { fail(res, err, 'mark told', 'Could not save this'); }
});

module.exports = router;
