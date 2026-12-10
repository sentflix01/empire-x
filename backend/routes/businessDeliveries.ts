/**
 * routes/businessDeliveries.ts — parcel tracking by reference number
 * (Transport & Logistics audit F-003; flag parcel_tracking). Builder A.
 *
 * Mounted at /api/businesses/:businessId/deliveries (owner or admin only):
 *   GET    /                  the business's deliveries, newest first (up to 200)
 *   POST   /                  { label?, order_id? } a new delivery with a reference number, status "booked"
 *   PUT    /:deliveryId       { status?, label? } move it on (booked → picked up → on the way → delivered)
 *   DELETE /:deliveryId       remove it; its number stops working
 * Anyone with the number sees the status and times only: GET /api/track/:ref.
 * The label is the owner's own note and never shown publicly; no live location
 * is kept (live GPS is a builder-B plan).
 */
import crypto from 'crypto';
import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import pool from '../db/pool';
import logger from '../lib/logger';
import * as apiError from '../lib/apiError';
import { requireAuth } from '../middleware/auth';
import { isUuid, uuidParams } from '../lib/uuidParams';
import { isOwnerOrAdmin } from '../lib/roomTypes';
import { isEnabled } from '../lib/featureFlags';
import { MAX_OPEN_DELIVERIES, TRACKING_STATUSES, newTrackingRef } from '../lib/transport';

const router = Router({ mergeParams: true });
router.use((req: Request, res: Response, next: NextFunction) => { if (isUuid(req.params.businessId)) next(); else apiError.notFound(res, 'Business not found'); });
uuidParams(router, ['deliveryId']);

const COLUMNS = 'id, ref, order_id, label, status, events, created_at, updated_at';

async function ready(req: Request, res: Response): Promise<boolean> {
  if (!(await isEnabled('parcel_tracking', req.user?.id ?? null))) {
    res.status(503).json({ error: 'Parcel tracking is not available right now', code: 'FEATURE_OFF' });
    return false;
  }
  const { rows } = await pool.query('SELECT owner_id FROM businesses WHERE id = $1', [req.params.businessId]);
  if (!rows.length) { apiError.notFound(res, 'Business not found'); return false; }
  if (!isOwnerOrAdmin(req, rows[0].owner_id)) { res.status(403).json({ error: 'Forbidden' }); return false; }
  return true;
}

/** The owner's label: undefined when not sent, false when not valid. */
function label(body: Record<string, unknown>): string | null | undefined | false {
  if (body.label === undefined) return undefined;
  if (body.label === null || body.label === '') return null;
  if (typeof body.label !== 'string' || body.label.trim().length > 120) return false;
  return body.label.replace(/\s+/g, ' ').trim() || null;
}

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!(await ready(req, res))) return;
    const { rows } = await pool.query(`SELECT ${COLUMNS} FROM parcel_trackings WHERE business_id = $1 ORDER BY created_at DESC LIMIT 200`, [req.params.businessId]);
    res.json({ deliveries: rows });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'List deliveries failed');
    apiError.serverError(res, 'Could not load the deliveries');
  }
});

router.post('/', requireAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const note = label(body);
  if (note === false) { apiError.validationError(res, 'The label can be up to 120 characters'); return; }
  const orderId = body.order_id === undefined || body.order_id === null ? null : String(body.order_id);
  if (orderId && !isUuid(orderId)) { apiError.validationError(res, 'Choose an order from your list'); return; }
  try {
    if (!(await ready(req, res))) return;
    if (orderId) {
      const { rows: [o] } = await pool.query('SELECT 1 FROM orders WHERE id = $1 AND business_id = $2', [orderId, req.params.businessId]);
      if (!o) { apiError.notFound(res, 'Order not found'); return; }
      const { rows: [taken] } = await pool.query('SELECT ref FROM parcel_trackings WHERE order_id = $1', [orderId]);
      if (taken) { res.status(409).json({ error: `This order already has the tracking number ${String(taken.ref)}`, code: 'ALREADY_TRACKED' }); return; }
    }
    const { rows: [open] } = await pool.query(`SELECT COUNT(*)::int AS n FROM parcel_trackings WHERE business_id = $1 AND status <> 'delivered'`, [req.params.businessId]);
    if (open.n >= MAX_OPEN_DELIVERIES) { res.status(409).json({ error: `Up to ${MAX_OPEN_DELIVERIES} deliveries can be open at a time; mark delivered ones first` }); return; }
    const events = JSON.stringify([{ status: 'booked', at: new Date().toISOString() }]);
    // A clash of random numbers is very unlikely; try again a few times if it happens.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO parcel_trackings (business_id, ref, order_id, label, events) VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING ${COLUMNS}`,
          [req.params.businessId, newTrackingRef(crypto.randomBytes), orderId, note ?? null, events],
        );
        res.status(201).json({ delivery: rows[0] });
        return;
      } catch (err) {
        // Two taps at once on the same order: the unique index (migrate104) keeps one number (seventh review).
        if ((err as { code?: string }).code === '23505' && String((err as { constraint?: string }).constraint ?? '').includes('order')) {
          res.status(409).json({ error: 'This order already has a tracking number', code: 'ALREADY_TRACKED' }); return;
        }
        if ((err as { code?: string }).code !== '23505') throw err;
      }
    }
    apiError.serverError(res, 'Could not create a tracking number');
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Create delivery failed');
    apiError.serverError(res, 'Could not create the delivery');
  }
});

router.put('/:deliveryId', requireAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const note = label(body);
  if (note === false) { apiError.validationError(res, 'The label can be up to 120 characters'); return; }
  const status = body.status === undefined ? undefined : (TRACKING_STATUSES as readonly string[]).find((x) => x === body.status);
  if (body.status !== undefined && !status) { apiError.validationError(res, 'Choose booked, picked up, on the way or delivered'); return; }
  if (status === undefined && note === undefined) { apiError.validationError(res, 'Nothing to change'); return; }
  try {
    if (!(await ready(req, res))) return;
    const { rows } = await pool.query(
      `UPDATE parcel_trackings SET
          label = CASE WHEN $3::boolean THEN $4 ELSE label END,
          events = CASE WHEN $5::text IS NOT NULL AND $5::text <> status THEN events || jsonb_build_array(jsonb_build_object('status', $5::text, 'at', to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))) ELSE events END,
          status = COALESCE($5::text, status),
          updated_at = NOW()
        WHERE id = $1 AND business_id = $2 RETURNING ${COLUMNS}`,
      [req.params.deliveryId, req.params.businessId, note !== undefined, note ?? null, status ?? null],
    );
    if (!rows.length) { apiError.notFound(res, 'Delivery not found'); return; }
    res.json({ delivery: rows[0] });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Update delivery failed');
    apiError.serverError(res, 'Could not save the delivery');
  }
});

router.delete('/:deliveryId', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!(await ready(req, res))) return;
    const { rowCount } = await pool.query('DELETE FROM parcel_trackings WHERE id = $1 AND business_id = $2', [req.params.deliveryId, req.params.businessId]);
    if (!rowCount) { apiError.notFound(res, 'Delivery not found'); return; }
    res.json({ deleted: true });
  } catch {
    apiError.serverError(res, 'Could not remove the delivery');
  }
});

module.exports = router;
