/**
 * routes/credentials.ts — certificates and awards on a person's profile
 * (DECISIONS 2027-01-01 "Certificates, awards and a readiness checklist").
 *
 * GET /?user_id=   a person's list, for signed-in people: it is about the person, and
 *                  personal details need an account (platform model decisions §7).
 * POST /, PUT /:id the person's own. DELETE /:id the person, or an admin removing a false one.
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
import { isBlockedEitherWay } from '../lib/socialGraph';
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
    const { rows: [gone] } = await pool.query<{ user_id: string }>(
      'DELETE FROM owner_credentials WHERE id = $1 AND (user_id = $2 OR $3::boolean) RETURNING user_id',
      [req.params.id, req.user!.id, isAdminWithMfa(req.user)]);
    if (!gone) { apiError.notFound(res, 'Not found'); return; }
    recordAdminOverride(req, gone.user_id);
    res.status(204).end();
  } catch (err) { failed(res, err, 'delete'); }
});

module.exports = router;
