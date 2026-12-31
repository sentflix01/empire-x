/**
 * routes/businessDetails.ts — contact links, legal details and the return
 * policy of a business (DECISIONS 2026-12-31).
 *
 * Mounted at /api/businesses/:businessId/details.
 * GET: what customers may see; the owner and admins get everything, or the
 *      customers' view with ?view=public. {} when nothing is saved.
 * PUT (owner or admin): saves the fields sent and leaves the others.
 */
import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import logger from '../lib/logger';
import * as apiError from '../lib/apiError';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { isUuid } from '../lib/uuidParams';
import { isAdminWithMfa } from '../lib/adminMfa';
import { recordAdminOverride } from '../lib/adminOverride';
import { auditActor, auditLog } from '../lib/auditLogger';
import { getRecord } from '../utils/crud';
import { getBusinessSubscriptionAccess } from '../lib/businessSubscriptionPolicy';
import { businessViewGate, rejectViewGate } from '../lib/siteVisibility';
import { parseBusinessDetails, readBusinessDetails, saveBusinessDetails } from '../lib/businessDetails';

const router = Router({ mergeParams: true });
router.use((req: Request, res: Response, next: NextFunction) => { if (isUuid(req.params.businessId)) next(); else apiError.notFound(res, 'Business not found'); });

const manages = (req: Request, ownerId: string) => !!req.user && (req.user.id === ownerId || isAdminWithMfa(req.user));

router.get('/', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { businessId } = req.params;
    const business = await getRecord<{ owner_id: string }>('businesses', businessId, { realOnly: req.realOnly });
    if (!business) { apiError.notFound(res, 'Business not found'); return; }
    const access = await getBusinessSubscriptionAccess(businessId);
    const manager = manages(req, business.owner_id);
    if (!manager && rejectViewGate(res, businessViewGate(access, req), 'Business not found')) return;
    // The answer depends on who asks, and an owner must see a change at once.
    res.set('Cache-Control', 'private, no-store');
    res.json(await readBusinessDetails(businessId, manager && req.query.view !== 'public'));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'read business details failed');
    apiError.serverError(res, 'Failed to load the business details');
  }
});

router.put('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const { businessId } = req.params;
    const business = await getRecord<{ owner_id: string }>('businesses', businessId);
    if (!business) { apiError.notFound(res, 'Business not found'); return; }
    if (!manages(req, business.owner_id)) { res.status(403).json({ error: 'Forbidden' }); return; }
    recordAdminOverride(req, business.owner_id);
    const { values, errors } = parseBusinessDetails(req.body);
    if (errors.length) { apiError.validationError(res, errors[0].message, errors); return; }
    await saveBusinessDetails(businessId, values);
    // Which fields changed, never their values: some are personal data.
    void auditLog({ ...auditActor(req), action: 'business_details.update', entity_type: 'business', entity_id: businessId, metadata: { fields: Object.keys(values) } });
    res.json(await readBusinessDetails(businessId, true));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'save business details failed');
    apiError.serverError(res, 'Failed to save the business details');
  }
});

module.exports = router;
