/**
 * routes/credentials.ts — certificates and awards on a person's profile
 * (DECISIONS 2027-01-01 "Certificates, awards and a readiness checklist").
 *
 * GET /?user_id=   a person's list, for signed-in people: it is about the person, and
 *                  personal details need an account (platform model decisions §7).
 * POST /, PUT /:id the person's own. DELETE /:id the person, or an admin removing a false one:
 *                  the admin gives a reason and the person gets it.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import logger from '../lib/logger';
import * as apiError from '../lib/apiError';
import { requireAuth } from '../middleware/auth';
import { isUuid, uuidParams } from '../lib/uuidParams';
import { isAdminWithMfa } from '../lib/adminMfa';
import { recordAdminOverride } from '../lib/adminOverride';
import { auditActor, auditLog } from '../lib/auditLogger';
import { isBlockedEitherWay } from '../lib/socialGraph';
import { credentialRemovedNotice, removalReason, saveNotice } from '../lib/notices';
import { emitNotification } from '../socket';
import { addCredential, changeCredential, listCredentials, MAX_CREDENTIALS, parseCredential } from '../lib/credentials';

const router = Router();
uuidParams(router, ['id']);

const failed = (res: Response, err: unknown, what: string) => {
  logger.error({ err: (err as Error).message }, `${what} credential failed`);
  apiError.serverError(res, 'Something went wrong. Please try again.');
};

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.query.user_id;
    if (!isUuid(userId)) { apiError.validationError(res, 'Give user_id'); return; }
    if (userId !== req.user!.id) {
      const { rows } = await pool.query(
        `SELECT 1 FROM users WHERE id = $1 ${req.realOnly ? 'AND is_seed = FALSE AND is_demo = FALSE' : ''}`, [userId]);
      // Blocked either way answers as if the person did not exist, like the profile itself.
      if (!rows.length || await isBlockedEitherWay(req.user!.id, userId)) { apiError.notFound(res, 'Profile not found'); return; }
    }
    res.set('Cache-Control', 'private, no-store');
    res.json(await listCredentials(userId));
  } catch (err) { failed(res, err, 'list'); }
});

router.post('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const { value, errors } = parseCredential(req.body);
    if (errors.length) { apiError.validationError(res, errors[0].message, errors); return; }
    const added = await addCredential(req.user!.id, value);
    if (!added) { apiError.validationError(res, `You can add up to ${MAX_CREDENTIALS} certificates and awards`); return; }
    res.status(201).json(added);
  } catch (err) { failed(res, err, 'add'); }
});

router.put('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const { value, errors } = parseCredential(req.body);
    if (errors.length) { apiError.validationError(res, errors[0].message, errors); return; }
    const changed = await changeCredential(req.user!.id, req.params.id, value);
    if (!changed) { apiError.notFound(res, 'Not found'); return; }
    res.json(changed);
  } catch (err) { failed(res, err, 'change'); }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const { rows: [found] } = await pool.query<{ user_id: string }>('SELECT user_id FROM owner_credentials WHERE id = $1', [req.params.id]);
    const own = found?.user_id === req.user!.id;
    if (!found || (!own && !isAdminWithMfa(req.user))) { apiError.notFound(res, 'Not found'); return; }
    const reason = own ? null : removalReason(req.body);
    if (!own && !reason) { apiError.validationError(res, 'Write a reason of 5 to 500 characters', [{ field: 'reason', message: 'Write a reason of 5 to 500 characters' }]); return; }
    const { rows: [gone] } = await pool.query<{ user_id: string; name: string }>('DELETE FROM owner_credentials WHERE id = $1 RETURNING user_id, name', [req.params.id]);
    if (!gone) { apiError.notFound(res, 'Not found'); return; }
    recordAdminOverride(req, gone.user_id);
    if (reason) {
      await auditLog({ ...auditActor(req), action: 'credential.remove', entity_type: 'owner_credential', entity_id: req.params.id, metadata: { user_id: gone.user_id, reason } });
      await saveNotice(pool, gone.user_id, 'moderation', credentialRemovedNotice(gone.name, reason), '/profile')
        .then((saved) => emitNotification(gone.user_id, saved), (err: Error) => logger.warn({ err: err.message }, 'credential notice not saved'));
    }
    res.status(204).end();
  } catch (err) { failed(res, err, 'delete'); }
});

module.exports = router;
