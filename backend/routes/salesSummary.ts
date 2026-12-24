/**
 * routes/salesSummary.ts — totals for Business Analytics (GET /api/orders/sales-summary).
 * Mounted before routes/orders.ts, whose /:id would take the path.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import pool from '../db/pool';
import { requireAuth } from '../middleware/auth';
import * as apiError from '../lib/apiError';
import { isUuid } from '../lib/uuidParams';
import { salesSummary } from '../services/salesSummary';

const router = Router();

// Over all the signed-in seller's orders; ?business_id= narrows to one of their businesses.
router.get('/sales-summary', requireAuth, async (req: Request, res: Response) => {
  const businessId = req.query.business_id === undefined || req.query.business_id === '' ? null : req.query.business_id;
  if (businessId !== null && (typeof businessId !== 'string' || !isUuid(businessId))) { apiError.validationError(res, 'Invalid business_id'); return; }
  try {
    if (businessId) {
      const { rows } = await pool.query('SELECT 1 FROM businesses WHERE id=$1 AND owner_id=$2', [businessId, req.user!.id]);
      if (!rows.length) { apiError.notFound(res, 'Business not found'); return; }
    }
    res.json(await salesSummary(req.user!.id, businessId));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'sales summary failed');
    apiError.serverError(res, 'Failed to load the sales summary');
  }
});

export default router;
module.exports = router;
