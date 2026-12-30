/**
 * routes/publishAcknowledgements.ts — "Before you publish" (owner decision
 * 29 Nov 2026; migrate108). Mounted at /api/businesses/:businessId:
 *   POST /publish-check     owner: { sections } → topics (with guide links), missing, risky phrases
 *   POST /acknowledgements  owner only (not admin): { topics: [...] } → records them at the current guide versions
 * Publishing itself (routes/showrooms.ts) refuses with 409 acknowledgement_required until every topic is acknowledged.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import * as apiError from '../lib/apiError';
import { requireAuth } from '../middleware/auth';
import { isUuid } from '../lib/uuidParams';
import { acknowledge, publishCheck } from '../lib/publishAcknowledgements';
import { isAdminWithMfa } from '../lib/adminMfa';
import { recordAdminOverride } from '../lib/adminOverride';

const router = Router({ mergeParams: true });

async function owned(req: Request, res: Response, ownerOnly = false): Promise<boolean> {
  if (!isUuid(req.params.businessId)) { apiError.notFound(res, 'Not found'); return false; }
  const { rows } = await pool.query('SELECT owner_id FROM businesses WHERE id=$1', [req.params.businessId]);
  if (!rows.length) { apiError.notFound(res, 'Business not found'); return false; }
  if (rows[0].owner_id !== req.user!.id && (ownerOnly || !isAdminWithMfa(req.user))) { res.status(403).json({ error: 'Forbidden' }); return false; }
  if (req.method !== 'GET') recordAdminOverride(req, rows[0].owner_id);
  return true;
}

router.post('/publish-check', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!(await owned(req, res))) return;
    res.json(await publishCheck(pool, req.params.businessId, req.body?.sections ?? [], req.user!.id));
  } catch { apiError.serverError(res, 'Could not check the website'); }
});

router.post('/acknowledgements', requireAuth, async (req: Request, res: Response) => {
  const topics = Array.isArray(req.body?.topics) ? (req.body.topics as unknown[]).filter((t): t is string => typeof t === 'string').slice(0, 40) : [];
  if (!topics.length) { apiError.validationError(res, 'Choose the topics you have read'); return; }
  try {
    // The owner's own confirmation: an admin cannot confirm on their behalf.
    if (!(await owned(req, res, true))) return;
    res.status(201).json({ acknowledged: await acknowledge(pool, req.params.businessId, req.user!.id, topics) });
  } catch { apiError.serverError(res, 'Could not save'); }
});

module.exports = router;
