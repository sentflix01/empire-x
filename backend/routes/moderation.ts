/**
 * routes/moderation.ts — Reports and the moderation queue
 *
 * This is the only report API; the admin duplicate was removed (audit NB-036/NB-060).
 *
 *   POST /api/moderation/report               anyone signed in reports something; a
 *                                             child-safety reason hides it pending review,
 *                                             holds the evidence and alerts every admin
 *   GET  /api/moderation/reports              admin queue, most severe first, with target preview
 *   PUT  /api/moderation/reports/:id          admin: change status only (with a note)
 *   POST /api/moderation/reports/:id/action   admin: remove_content | warn | ban | dismiss
 *                                             (one moderation_decisions row each)
 *
 * Business rules live in lib/moderation.ts.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { isUuid, uuidParams } from '../lib/uuidParams';
import {
  MODERATION_ACTIONS, REPORT_REASONS, REPORT_STATUSES, REPORT_TARGET_TYPES, ModerationError,
  actOnReport, cleanReason, createReport, listReports, setReportStatus, type ModerationAction, type ReportTargetType,
} from '../lib/moderation';

const router = Router();
uuidParams(router, ['id']);

router.post('/report', requireAuth, async (req: Request, res: Response) => {
  const { target_id, target_type, reason, details } = req.body as Record<string, string>;
  if (!target_id || !target_type || !reason) {
    res.status(400).json({ error: 'target_id, target_type, and reason are required' }); return;
  }
  if (!(REPORT_TARGET_TYPES as readonly string[]).includes(target_type)) {
    res.status(400).json({ error: `target_type must be one of: ${REPORT_TARGET_TYPES.join(', ')}` }); return;
  }
  if (!isUuid(target_id)) { res.status(400).json({ error: 'target_id must be an id' }); return; }
  if (typeof reason !== 'string' || !REPORT_REASONS.includes(reason)) {
    res.status(400).json({ error: `reason must be one of: ${REPORT_REASONS.join(', ')}` }); return;
  }
  try {
    const created = await createReport(req.user!.id, {
      targetId: target_id, targetType: target_type as ReportTargetType, reason,
      details: typeof details === 'string' ? details.slice(0, 2000) : null,
    });
    // The reporter is not told whether the content was hidden.
    res.status(201).json({ reported: true, report: created.report });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Submit report error');
    res.status(500).json({ error: 'Failed to submit report' });
  }
});

router.get('/reports', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { status = 'pending', limit = '50', offset = '0' } = req.query as Record<string, string>;
  if (status !== 'all' && !(REPORT_STATUSES as readonly string[]).includes(status)) { res.status(400).json({ error: 'Invalid status' }); return; }
  const lim = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
  const off = Math.max(parseInt(offset, 10) || 0, 0);
  try {
    res.set('Cache-Control', 'private, no-store');
    res.json(await listReports(status, lim, off));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'List reports error');
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

router.put('/reports/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { status, resolution_note } = req.body as Record<string, unknown>;
  if (typeof status !== 'string' || !(REPORT_STATUSES as readonly string[]).includes(status)) { res.status(400).json({ error: 'Invalid status' }); return; }
  try {
    const report = await setReportStatus(req.params.id, status, cleanReason(resolution_note), { id: req.user!.id, email: req.user!.email ?? null });
    if (!report) { res.status(404).json({ error: 'Report not found' }); return; }
    res.json(report);
  } catch (err) {
    if (err instanceof ModerationError) { res.status(err.status).json({ error: err.message, code: err.code }); return; }
    logger.error({ err: (err as Error).message }, 'Update report error');
    res.status(500).json({ error: 'Failed to update report' });
  }
});

router.post('/reports/:id/action', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { action, reason } = req.body as Record<string, unknown>;
  if (typeof action !== 'string' || !(MODERATION_ACTIONS as readonly string[]).includes(action)) {
    res.status(400).json({ error: `action must be one of: ${MODERATION_ACTIONS.join(', ')}` }); return;
  }
  try {
    const result = await actOnReport(req.params.id, action as ModerationAction, cleanReason(reason), { id: req.user!.id, email: req.user!.email ?? null });
    res.json(result);
  } catch (err) {
    if (err instanceof ModerationError) { res.status(err.status).json({ error: err.message, code: err.code }); return; }
    logger.error({ err: (err as Error).message }, 'Moderation action error');
    res.status(500).json({ error: 'Failed to apply the action' });
  }
});

module.exports = router;
