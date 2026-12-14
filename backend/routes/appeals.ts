/**
 * routes/appeals.ts — appeals against moderation decisions (audit NB-012).
 *
 * The person a decision was about (signed in, or with an appeal token from the
 * signed-out /appeal page):
 *   GET  /api/appeals/mine          their appealable decisions and appeal state
 *   POST /api/appeals               { decision_id, statement } — one per decision, within 180 days
 *
 * Signed out, for example while suspended (answers never say whether an
 * account exists):
 *   POST /api/appeals/start         { email }        → always { sent: true }
 *   POST /api/appeals/verify        { email, code }  → { appeal_token, expires_in }
 *   The appeal token works only on /mine and POST /; requireAuth refuses it.
 *
 * Admin:
 *   GET  /api/appeals/queue?status=pending|upheld|reversed|all
 *   POST /api/appeals/:id/decide    { outcome: upheld | reversed, note }
 *
 * Business rules live in lib/appeals.ts.
 */
import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import logger from '../lib/logger';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { isUuid, uuidParams } from '../lib/uuidParams';
import {
  APPEAL_STATUSES, AppealError, type Appellant, decideAppeal, listAppeals, listMyDecisions, loadAppellant,
  normalizeEmail, readAppealToken, startCodeFlow, submitAppeal, verifyCode,
} from '../lib/appeals';

const router = Router();
uuidParams(router, ['id']);

function sendError(res: Response, err: unknown, what: string): void {
  if (err instanceof AppealError) { res.status(err.status).json({ error: err.message, code: err.code }); return; }
  logger.error({ err: (err as Error).message }, `appeals: ${what} failed`);
  res.status(500).json({ error: `Failed to ${what}` });
}

/**
 * An appeal token (signed-out flow, suspended accounts included) or a normal
 * signed-in session. Puts the person on res.locals.appellant.
 */
async function appellantAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  const userId = header?.startsWith('Bearer ') ? readAppealToken(header.slice(7)) : null;
  if (userId) {
    try {
      const appellant = await loadAppellant(userId);
      if (!appellant) { res.status(401).json({ error: 'Your appeal session has ended. Request a new code.', code: 'APPEAL_SESSION_INVALID' }); return; }
      res.locals.appellant = appellant;
    } catch (err) { sendError(res, err, 'check the appeal session'); return; }
    next();
    return;
  }
  await requireAuth(req, res, () => {
    res.locals.appellant = { id: req.user!.id, email: String(req.user!.email ?? ''), is_banned: false, via: 'session' } satisfies Appellant;
    next();
  });
}

router.get('/mine', appellantAuth, async (_req: Request, res: Response) => {
  try {
    res.set('Cache-Control', 'private, no-store');
    res.json({ decisions: await listMyDecisions((res.locals.appellant as Appellant).id) });
  } catch (err) { sendError(res, err, 'load your decisions'); }
});

router.post('/', appellantAuth, async (req: Request, res: Response) => {
  const { decision_id, statement } = (req.body ?? {}) as Record<string, unknown>;
  if (!isUuid(decision_id)) { res.status(400).json({ error: 'decision_id must be an id', code: 'VALIDATION_ERROR' }); return; }
  try {
    res.status(201).json({ appeal: await submitAppeal(res.locals.appellant as Appellant, decision_id, statement) });
  } catch (err) { sendError(res, err, 'submit the appeal'); }
});

router.post('/start', async (req: Request, res: Response) => {
  const email = normalizeEmail((req.body as { email?: unknown } | undefined)?.email);
  if (!email) { res.status(422).json({ error: 'Enter a valid email address.', code: 'VALIDATION_ERROR' }); return; }
  try {
    await startCodeFlow(email);
  } catch (err) {
    // Same answer either way: a failure must not reveal anything about the address.
    logger.error({ err: (err as Error).message }, 'appeals: code request failed');
  }
  res.json({ sent: true });
});

router.post('/verify', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as { email?: unknown; code?: unknown };
  const email = normalizeEmail(body.email);
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  if (!email || !/^\d{6}$/.test(code)) { res.status(422).json({ error: 'Enter your email and the 6-digit code.', code: 'VALIDATION_ERROR' }); return; }
  try {
    const { token, expires_in } = await verifyCode(email, code);
    res.set('Cache-Control', 'no-store');
    res.json({ appeal_token: token, expires_in });
  } catch (err) { sendError(res, err, 'check the code'); }
});

router.get('/queue', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { status = 'pending', limit = '50', offset = '0' } = req.query as Record<string, string>;
  if (status !== 'all' && !(APPEAL_STATUSES as readonly string[]).includes(status)) { res.status(400).json({ error: 'Invalid status' }); return; }
  const lim = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
  const off = Math.max(parseInt(offset, 10) || 0, 0);
  try {
    res.set('Cache-Control', 'private, no-store');
    res.json(await listAppeals(status, lim, off, req.user!.id));
  } catch (err) { sendError(res, err, 'load appeals'); }
});

router.post('/:id/decide', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { outcome, note } = (req.body ?? {}) as Record<string, unknown>;
  try {
    res.json(await decideAppeal(req.params.id, outcome, note, { id: req.user!.id, email: req.user!.email ?? null }));
  } catch (err) { sendError(res, err, 'decide the appeal'); }
});

module.exports = router;
