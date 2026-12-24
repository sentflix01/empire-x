/**
 * routes/memberships.ts — the Memberships website section (Pro, DECISIONS
 * 2026-12-24). Mounted at /api/showrooms. Ordering a plan is an order:
 * POST /api/direct-orders/memberships.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import { endMembership, listMembers, membershipsOf } from '../lib/memberships';
import { uuidParams } from '../lib/uuidParams';
import { requireAuth } from '../middleware/auth';
import { getRecord } from '../utils/crud';

const router = Router();
uuidParams(router, ['id', 'orderId']);

const read = (work: (businessId: string, userId: string) => Promise<unknown>, ownerOnly: boolean) => async (req: Request, res: Response) => {
  try {
    const site = await getRecord<{ business_id: string | null; owner_id: string }>('showrooms', req.params.id, { realOnly: req.realOnly });
    if (!site?.business_id || (ownerOnly && site.owner_id !== req.user!.id)) { res.status(404).json({ error: 'Showroom not found' }); return; }
    res.set('Cache-Control', 'private, no-store');
    res.json(await work(site.business_id, req.user!.id));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'memberships read failed');
    res.status(500).json({ error: 'Could not load the memberships' });
  }
};

/** The signed-in customer's own memberships at this business. */
router.get('/:id/memberships', requireAuth, read(membershipsOf, false));
/** The owner's list of members. */
router.get('/:id/memberships/members', requireAuth, read((businessId) => listMembers(businessId), true));

/** The owner ends a membership with all its paid periods; giving money back is between them and the member. */
router.post('/:id/memberships/members/:orderId/end', requireAuth, async (req: Request, res: Response) => {
  try {
    const site = await getRecord<{ business_id: string | null; owner_id: string }>('showrooms', req.params.id, { realOnly: req.realOnly });
    if (!site?.business_id || site.owner_id !== req.user!.id) { res.status(404).json({ error: 'Showroom not found' }); return; }
    const result = await endMembership(site.business_id, req.params.orderId);
    if (result === 'not_found') { res.status(404).json({ error: 'This membership is not running' }); return; }
    if (result === 'open_problem') { res.status(409).json({ error: 'open_problem', message: 'The customer reported a problem with this order. Settle it first, then end the membership.' }); return; }
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'membership end failed');
    res.status(500).json({ error: 'Could not end the membership' });
  }
});

module.exports = router;
