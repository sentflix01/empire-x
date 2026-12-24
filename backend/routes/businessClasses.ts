/**
 * routes/businessClasses.ts — a school's course intakes and classes with a
 * class size (Education audit F-002, F-003; flag class_enrolment). Builder A.
 *
 * Mounted at /api/businesses/:businessId/classes:
 *   GET    /             classes (public: active ones not yet started, with seats left only;
 *                        owner: all, with seats held and the waiting list count)
 *   POST   /             add a class (owner)
 *   PUT    /:classId     change a class (owner; the size never below the seats held)
 *   DELETE /:classId     remove (hidden when it has enrolments)
 * Enrolling is POST /api/direct-orders/enrolments; offering a freed seat to the
 * waiting list is POST /api/direct-orders/:id/offer-place.
 */
import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import pool from '../db/pool';
import { refuseOverItemLimit } from '../lib/freeSite';
import { planLocked } from '../lib/planLock';
import logger from '../lib/logger';
import * as apiError from '../lib/apiError';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { getBusinessSubscriptionAccess } from '../lib/businessSubscriptionPolicy';
import { businessViewGate, rejectViewGate } from '../lib/siteVisibility';
import { isUuid, uuidParams } from '../lib/uuidParams';
import { isOwnerOrAdmin } from '../lib/roomTypes';
import { isEnabled } from '../lib/featureFlags';
import { ENROLMENT_HOLD_DAYS, MAX_CLASSES_PER_BUSINESS, SEATS_HELD_SQL, classEndOfDay, classFields, classOrderTitle, classesFor, publicClass } from '../lib/classes';

const router = Router({ mergeParams: true });
router.use((req: Request, res: Response, next: NextFunction) => { if (isUuid(req.params.businessId)) next(); else apiError.notFound(res, 'Business not found'); });
uuidParams(router, ['classId']);

async function featureOff(req: Request, res: Response): Promise<boolean> {
  if (await isEnabled('class_enrolment', req.user?.id ?? null)) return false;
  res.status(503).json({ error: 'Classes are not available right now', code: 'FEATURE_OFF' });
  return true;
}

async function ownedBusiness(req: Request, res: Response): Promise<boolean> {
  const { rows } = await pool.query('SELECT owner_id FROM businesses WHERE id = $1', [req.params.businessId]);
  if (!rows.length) { apiError.notFound(res, 'Business not found'); return false; }
  if (!isOwnerOrAdmin(req, rows[0].owner_id)) { res.status(403).json({ error: 'Forbidden' }); return false; }
  return true;
}

async function oneClass(businessId: string, classId: string): Promise<Record<string, unknown> | null> {
  const rows = await classesFor(pool, businessId, false);
  return rows.find((c) => c.id === classId) ?? null;
}

router.get('/', optionalAuth, async (req: Request, res: Response) => {
  const { businessId } = req.params;
  try {
    if (await featureOff(req, res)) return;
    const access = await getBusinessSubscriptionAccess(businessId);
    const owner = isOwnerOrAdmin(req, access?.ownerId);
    if (!owner && rejectViewGate(res, businessViewGate(access, req), 'Business not found')) return;
    const rows = await classesFor(pool, businessId, !owner);
    res.set('Cache-Control', 'no-store');
    res.json({ classes: rows.map((c) => publicClass(c, owner)) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'List classes failed');
    apiError.serverError(res, 'Could not load the classes');
  }
});

router.post('/', requireAuth, planLocked(() => true, async (req: Request, res: Response) => {
  const fields = classFields((req.body ?? {}) as Record<string, unknown>, false);
  if ('error' in fields) { apiError.validationError(res, fields.error as string); return; }
  try {
    if (await featureOff(req, res)) return;
    if (!(await ownedBusiness(req, res))) return;
    if (await refuseOverItemLimit(res, req.params.businessId, 1)) return;
    const { rows: [count] } = await pool.query('SELECT COUNT(*)::int AS n FROM classes WHERE business_id = $1 AND starts_on >= CURRENT_DATE', [req.params.businessId]);
    if (count.n >= MAX_CLASSES_PER_BUSINESS) { res.status(409).json({ error: `A business can list up to ${MAX_CLASSES_PER_BUSINESS} upcoming classes` }); return; }
    const keys = Object.keys(fields);
    const { rows } = await pool.query(
      `INSERT INTO classes (business_id, sort_order, ${keys.join(', ')}) VALUES ($1, $2, ${keys.map((_, i) => `$${i + 3}`).join(', ')}) RETURNING id`,
      [req.params.businessId, count.n, ...keys.map((k) => fields[k])],
    );
    const created = await oneClass(req.params.businessId, rows[0].id);
    res.status(201).json({ class: publicClass(created!, true) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Create class failed');
    apiError.serverError(res, 'Could not save the class');
  }
}));

router.put('/:classId', requireAuth, async (req: Request, res: Response) => {
  const body = { ...((req.body ?? {}) as Record<string, unknown>) };
  try {
    if (await featureOff(req, res)) return;
    if (!(await ownedBusiness(req, res))) return;
    const current = await oneClass(req.params.businessId, req.params.classId);
    if (!current) { apiError.notFound(res, 'Class not found'); return; }
    // An unchanged start date is not checked again, so a class that has started can still be renamed or resized (review 2026-12-09).
    if (body.starts_on === current.starts_on) delete body.starts_on;
    const fields = classFields(body, true);
    if ('error' in fields) { apiError.validationError(res, fields.error as string); return; }
    const keys = Object.keys(fields);
    if (!keys.length) { res.json({ class: publicClass(current, true) }); return; }
    // Free or priced must still hold after the change (the table checks it too).
    const isFree = fields.is_free !== undefined ? fields.is_free : current.is_free;
    const price = fields.price !== undefined ? fields.price : current.price;
    if (!isFree && (price === null || price === undefined)) { apiError.validationError(res, 'Enter the price, or make the class free'); return; }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Locked like an enrolment, so the size is checked against the seats really held (review 2026-12-09).
      await client.query('SELECT id FROM classes WHERE id = $1 AND business_id = $2 FOR UPDATE', [req.params.classId, req.params.businessId]);
      if (fields.capacity !== undefined) {
        const { rows: [held] } = await client.query(`SELECT ${SEATS_HELD_SQL} AS n FROM classes c WHERE c.id = $1`, [req.params.classId]);
        if (Number(fields.capacity) < Number(held.n)) {
          await client.query('ROLLBACK');
          apiError.validationError(res, `${held.n} seats are already taken; the class cannot be smaller`); return;
        }
      }
      await client.query(
        `UPDATE classes SET ${keys.map((k, i) => `${k} = $${i + 3}`).join(', ')}, updated_at = NOW() WHERE id = $1 AND business_id = $2`,
        [req.params.classId, req.params.businessId, ...keys.map((k) => fields[k])],
      );
      // A new start date or name moves the open enrolments with it: their title, date and holds (review 2026-12-09).
      if (fields.starts_on !== undefined || fields.name !== undefined) {
        const startsOn = String(fields.starts_on ?? current.starts_on);
        const name = String(fields.name ?? current.name);
        await client.query(
          `UPDATE orders SET event_date = $2::date, product_title = $3,
                  payment_expires_at = CASE
                    WHEN status <> 'requested' OR payment_expires_at IS NULL THEN payment_expires_at
                    WHEN waitlisted THEN $4::timestamptz
                    ELSE LEAST(created_at + make_interval(days => $5), $4::timestamptz) END,
                  updated_at = NOW()
            WHERE class_id = $1 AND status IN ('requested', 'awaiting_payment', 'payment_reported', 'confirmed')`,
          [req.params.classId, startsOn, classOrderTitle(name, startsOn), classEndOfDay(startsOn), ENROLMENT_HOLD_DAYS],
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
    const updated = await oneClass(req.params.businessId, req.params.classId);
    res.json({ class: publicClass(updated!, true) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Update class failed');
    apiError.serverError(res, 'Could not save the class');
  }
});

router.delete('/:classId', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!(await ownedBusiness(req, res))) return;
    const { rows: [used] } = await pool.query('SELECT EXISTS (SELECT 1 FROM orders WHERE class_id = $1) AS used', [req.params.classId]);
    const { rowCount } = used.used
      ? await pool.query('UPDATE classes SET active = FALSE, updated_at = NOW() WHERE id = $1 AND business_id = $2', [req.params.classId, req.params.businessId])
      : await pool.query('DELETE FROM classes WHERE id = $1 AND business_id = $2', [req.params.classId, req.params.businessId]);
    if (!rowCount) { apiError.notFound(res, 'Class not found'); return; }
    res.json({ deleted: !used.used, hidden: !!used.used });
  } catch {
    apiError.serverError(res, 'Could not remove the class');
  }
});

module.exports = router;
