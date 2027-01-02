/**
 * routes/businessRewards.ts — the numbers behind a business's rewards (DECISIONS 2027-01-02).
 *
 * Mounted at /api/businesses/:businessId/rewards. Visitors do not need it: the rewards themselves are on the business
 * (reward_customers, reward_highly_rated).
 * GET: the owner and admins. PUT /:kind: an admin takes a reward away, with a reason the owner gets, or gives it back.
 */
import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import pool from '../db/pool';
import logger from '../lib/logger';
import * as apiError from '../lib/apiError';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { isUuid } from '../lib/uuidParams';
import { isAdminWithMfa } from '../lib/adminMfa';
import { recordAdminOverride } from '../lib/adminOverride';
import { auditActor, auditLog } from '../lib/auditLogger';
import { readRewardProgress, REWARD_KINDS, setRewardRemoved, type RewardKind } from '../lib/businessRewards';
import { removalReason, rewardNotice, saveNotice } from '../lib/notices';
import { emitNotification } from '../socket';
import { getRecord } from '../utils/crud';

const router = Router({ mergeParams: true });
router.use((req: Request, res: Response, next: NextFunction) => { if (isUuid(req.params.businessId)) next(); else apiError.notFound(res, 'Business not found'); });

interface Owned extends Record<string, unknown> { owner_id: string; business_name: string | null }

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const business = await getRecord<Owned>('businesses', req.params.businessId, { realOnly: req.realOnly });
    // Someone else's numbers answer like a business that is not there.
    if (!business || (business.owner_id !== req.user!.id && !isAdminWithMfa(req.user))) { apiError.notFound(res, 'Business not found'); return; }
    recordAdminOverride(req, business.owner_id);
    res.set('Cache-Control', 'private, no-store');
    res.json(await readRewardProgress(req.params.businessId));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'read business rewards failed');
    apiError.serverError(res, 'Failed to load the rewards');
  }
});

router.put('/:kind', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { businessId } = req.params;
    const kind = req.params.kind as RewardKind;
    if (!REWARD_KINDS.includes(kind)) { apiError.notFound(res, 'Not found'); return; }
    const removed = (req.body as Record<string, unknown> | undefined)?.removed;
    if (typeof removed !== 'boolean') { apiError.validationError(res, 'removed must be true or false'); return; }
    const reason = removalReason(req.body);
    if (removed && !reason) { apiError.validationError(res, 'Write a reason of 5 to 500 characters', [{ field: 'reason', message: 'Write a reason of 5 to 500 characters' }]); return; }
    const business = await getRecord<Owned>('businesses', businessId);
    if (!business) { apiError.notFound(res, 'Business not found'); return; }
    const before = (await readRewardProgress(businessId))[kind].removed;
    if (before !== removed) {
      await setRewardRemoved(businessId, kind, removed);
      await auditLog({ ...auditActor(req), action: removed ? 'business_reward.remove' : 'business_reward.restore', entity_type: 'business', entity_id: businessId, metadata: { kind, ...(removed ? { reason } : {}) } });
      // The change stands even when the message cannot be saved.
      await saveNotice(pool, business.owner_id, 'business', rewardNotice(business.business_name, kind, removed ? reason : null), '/profile?view=business')
        .then((saved) => emitNotification(business.owner_id, saved), (err: Error) => logger.warn({ err: err.message }, 'reward notice not saved'));
    }
    res.json(await readRewardProgress(businessId));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'change business reward failed');
    apiError.serverError(res, 'Failed to change the reward');
  }
});

module.exports = router;
