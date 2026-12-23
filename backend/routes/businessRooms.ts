/**
 * routes/businessRooms.ts — a business's room types and its bookings calendar.
 *
 * Mounted at /api/businesses/:businessId/rooms (decision 2026-11-12 "Room
 * bookings: availability calendar and 48-hour hold"): list (public: active
 * rooms only), create, update, remove (a room type with bookings is hidden),
 * and GET /bookings for the owner's calendar. Availability per night and
 * closed nights are in routes/rooms.ts; booking is POST
 * /api/direct-orders/bookings.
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
import { HOLDS_ROOMS_SQL } from '../lib/roomAvailability';
import { ROOM_COLUMNS, dateRange, isOwnerOrAdmin, isRental, publicRoom, roomFields } from '../lib/roomTypes';
import { rentalFields } from '../lib/transport';
import { equipmentFields } from '../lib/construction';
import { isEnabled } from '../lib/featureFlags';

const router = Router({ mergeParams: true });
// :businessId comes from the mount path, where router.param does not fire.
router.use((req: Request, res: Response, next: NextFunction) => { if (isUuid(req.params.businessId)) next(); else apiError.notFound(res, 'Business not found'); });
uuidParams(router, ['roomId']);

async function ownedBusiness(req: Request, res: Response): Promise<boolean> {
  const { rows } = await pool.query('SELECT owner_id FROM businesses WHERE id = $1', [req.params.businessId]);
  if (!rows.length) { apiError.notFound(res, 'Business not found'); return false; }
  if (!isOwnerOrAdmin(req, rows[0].owner_id)) { res.status(403).json({ error: 'Forbidden' }); return false; }
  return true;
}

router.get('/', optionalAuth, async (req: Request, res: Response) => {
  const { businessId } = req.params;
  try {
    const access = await getBusinessSubscriptionAccess(businessId);
    const owner = isOwnerOrAdmin(req, access?.ownerId);
    if (!owner && rejectViewGate(res, businessViewGate(access, req), 'Business not found')) return;
    // ?kind=room | vehicle | equipment (rentals by day, Hospitality F-005; machines, Construction F-008); none = all.
    const kind = req.query.kind === 'room' || req.query.kind === 'vehicle' || req.query.kind === 'equipment' ? req.query.kind : null;
    const { rows } = await pool.query(
      `SELECT ${ROOM_COLUMNS} FROM room_types WHERE business_id = $1 ${owner ? '' : 'AND active'} AND ($2::text IS NULL OR kind = $2)
          AND ($3::boolean OR kind <> 'equipment') ORDER BY sort_order, created_at`,
      // Visitors do not see machines while equipment hire is off (they could not book them) (seventh review).
      [businessId, kind, owner || await isEnabled('equipment_hire', req.user?.id ?? null)],
    );
    res.json({ rooms: rows.map(publicRoom) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'List rooms failed');
    apiError.serverError(res, 'Could not load the rooms');
  }
});

/** Rental options (Transport audit F-004): a driver for a price per day, a deposit, a licence rule. Ignored when the flag is off. */
async function withRentalOptions(req: Request, res: Response, fields: Record<string, unknown>, isVehicle: boolean, current: Record<string, unknown> | null): Promise<boolean> {
  const options = rentalFields((req.body ?? {}) as Record<string, unknown>, isVehicle);
  if ('error' in options) { apiError.validationError(res, options.error as string); return false; }
  if (!Object.keys(options).length || !(await isEnabled('rental_options', req.user?.id ?? null))) return true;
  const selfDrive = options.self_drive ?? current?.self_drive ?? true;
  const driverPrice = options.driver_price_per_day !== undefined ? options.driver_price_per_day : current?.driver_price_per_day ?? null;
  if (selfDrive === false && driverPrice === null) { apiError.validationError(res, fields.kind === 'equipment' || current?.kind === 'equipment' ? 'A machine that always comes with an operator needs an operator price per day' : 'A vehicle that is not self-drive needs a driver price per day'); return false; }
  Object.assign(fields, options);
  return true;
}

/** A machine's minimum hire and delivery to the site (Construction audit F-008). Refused when equipment hire is off. */
async function withEquipment(req: Request, res: Response, fields: Record<string, unknown>, isEquipment: boolean): Promise<boolean> {
  const extra = equipmentFields((req.body ?? {}) as Record<string, unknown>, isEquipment);
  if ('error' in extra) { apiError.validationError(res, extra.error as string); return false; }
  if (isEquipment && !(await isEnabled('equipment_hire', req.user?.id ?? null))) {
    res.status(503).json({ error: 'Equipment hire is not available right now', code: 'FEATURE_OFF' }); return false;
  }
  Object.assign(fields, extra);
  return true;
}

router.post('/', requireAuth, planLocked(() => true, async (req: Request, res: Response) => {
  const fields = roomFields((req.body ?? {}) as Record<string, unknown>, false);
  if ('error' in fields) { apiError.validationError(res, fields.error as string); return; }
  try {
    if (!(await ownedBusiness(req, res))) return;
    if (!(await withRentalOptions(req, res, fields, isRental(fields.kind), null))) return;
    if (!(await withEquipment(req, res, fields, fields.kind === 'equipment'))) return;
    if (isRental(fields.kind) && !(await isEnabled('rentals_by_day', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Rentals by day are not available right now', code: 'FEATURE_OFF' }); return;
    }
    if (await refuseOverItemLimit(res, req.params.businessId, 1)) return;
    const { rows: [count] } = await pool.query('SELECT COUNT(*)::int AS n FROM room_types WHERE business_id = $1', [req.params.businessId]);
    if (count.n >= 50) { res.status(409).json({ error: 'A business can list up to 50 room types' }); return; }
    const keys = Object.keys(fields);
    const { rows } = await pool.query(
      `INSERT INTO room_types (business_id, sort_order, ${keys.join(', ')}) VALUES ($1, $2, ${keys.map((_, i) => `$${i + 3}`).join(', ')}) RETURNING ${ROOM_COLUMNS}`,
      [req.params.businessId, count.n, ...keys.map((k) => fields[k])],
    );
    res.status(201).json({ room: publicRoom(rows[0]) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Create room failed');
    apiError.serverError(res, 'Could not save the room');
  }
}));

router.put('/:roomId', requireAuth, async (req: Request, res: Response) => {
  const fields = roomFields((req.body ?? {}) as Record<string, unknown>, true);
  if ('error' in fields) { apiError.validationError(res, fields.error as string); return; }
  try {
    if (!(await ownedBusiness(req, res))) return;
    const { rows: [current] } = await pool.query('SELECT kind, self_drive, driver_price_per_day FROM room_types WHERE id = $1 AND business_id = $2', [req.params.roomId, req.params.businessId]);
    if (!current) { apiError.notFound(res, 'Room not found'); return; }
    if (!(await withRentalOptions(req, res, fields, isRental(current.kind), current))) return;
    // With equipment hire off an owner can still hide or reorder a machine (seventh review).
    const onlyHiding = Object.keys(fields).every((k) => k === 'active' || k === 'sort_order');
    if (!(await withEquipment(req, res, fields, current.kind === 'equipment' && !onlyHiding))) return;
    const keys = Object.keys(fields);
    if (!keys.length) { apiError.validationError(res, 'Nothing to change'); return; }
    const { rows } = await pool.query(
      `UPDATE room_types SET ${keys.map((k, i) => `${k} = $${i + 3}`).join(', ')}, updated_at = NOW()
        WHERE id = $1 AND business_id = $2 RETURNING ${ROOM_COLUMNS}`,
      [req.params.roomId, req.params.businessId, ...keys.map((k) => fields[k])],
    );
    if (!rows.length) { apiError.notFound(res, 'Room not found'); return; }
    res.json({ room: publicRoom(rows[0]) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Update room failed');
    apiError.serverError(res, 'Could not save the room');
  }
});

// A room type with bookings is hidden (kept for the bookings' history); one without is deleted.
router.delete('/:roomId', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!(await ownedBusiness(req, res))) return;
    const { rows: [used] } = await pool.query('SELECT EXISTS (SELECT 1 FROM orders WHERE room_type_id = $1) AS used', [req.params.roomId]);
    const { rowCount } = used.used
      ? await pool.query('UPDATE room_types SET active = FALSE, updated_at = NOW() WHERE id = $1 AND business_id = $2', [req.params.roomId, req.params.businessId])
      : await pool.query('DELETE FROM room_types WHERE id = $1 AND business_id = $2', [req.params.roomId, req.params.businessId]);
    if (!rowCount) { apiError.notFound(res, 'Room not found'); return; }
    res.json({ deleted: !used.used, hidden: !!used.used });
  } catch {
    apiError.serverError(res, 'Could not remove the room');
  }
});

// The owner's calendar: open bookings overlapping [from, to).
router.get('/bookings', requireAuth, async (req: Request, res: Response) => {
  const range = dateRange(req, res);
  if (!range) return;
  try {
    if (!(await ownedBusiness(req, res))) return;
    const { rows } = await pool.query(
      `SELECT o.id, o.room_type_id, to_char(o.check_in, 'YYYY-MM-DD') AS check_in, to_char(o.check_out, 'YYYY-MM-DD') AS check_out,
              o.nights, o.guests, o.rooms, o.status, o.buyer_name, o.total_price, o.currency, o.created_at
         FROM orders o JOIN room_types r ON r.id = o.room_type_id
        WHERE r.business_id = $1 AND o.check_in < $3::date AND o.check_out > $2::date AND ${HOLDS_ROOMS_SQL}
        ORDER BY o.check_in, o.created_at`,
      [req.params.businessId, range.from, range.to],
    );
    res.json({ bookings: rows.map((r) => ({ ...r, total_price: Number(r.total_price) })), ...range });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'List room bookings failed');
    apiError.serverError(res, 'Could not load the bookings');
  }
});

module.exports = router;
