/**
 * routes/businessTours.ts — a business's tours and their departure dates
 * (Hospitality & Tourism audit F-002; flag tour_departures). Builder A.
 *
 * Mounted at /api/businesses/:businessId/tours:
 *   GET    /                                   tours with departures (public: active tours, upcoming active departures, seats left only)
 *   POST   /                                   add a tour (owner)
 *   PUT    /:tourId                            change a tour (owner)
 *   DELETE /:tourId                            remove (hidden when it has bookings)
 *   POST   /:tourId/departures                 add a departure { start_date, seats } (owner)
 *   PUT    /:tourId/departures/:departureId    change seats or active (owner; never below seats booked)
 *   DELETE /:tourId/departures/:departureId    remove (hidden when it has bookings)
 * Booking seats is POST /api/direct-orders/tour-bookings.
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
import { MAX_DEPARTURES_PER_TOUR, MAX_TOURS_PER_BUSINESS, TOUR_COLUMNS, departureDate, departuresFor, publicTour, tourFields } from '../lib/tours';

const router = Router({ mergeParams: true });
router.use((req: Request, res: Response, next: NextFunction) => { if (isUuid(req.params.businessId)) next(); else apiError.notFound(res, 'Business not found'); });
uuidParams(router, ['tourId', 'departureId']);

async function featureOff(req: Request, res: Response): Promise<boolean> {
  if (await isEnabled('tour_departures', req.user?.id ?? null)) return false;
  res.status(503).json({ error: 'Tours are not available right now', code: 'FEATURE_OFF' });
  return true;
}

async function ownedBusiness(req: Request, res: Response): Promise<boolean> {
  const { rows } = await pool.query('SELECT owner_id FROM businesses WHERE id = $1', [req.params.businessId]);
  if (!rows.length) { apiError.notFound(res, 'Business not found'); return false; }
  if (!isOwnerOrAdmin(req, rows[0].owner_id)) { res.status(403).json({ error: 'Forbidden' }); return false; }
  return true;
}

async function ownedTour(req: Request, res: Response): Promise<Record<string, any> | null> {
  if (!(await ownedBusiness(req, res))) return null;
  const { rows } = await pool.query(`SELECT ${TOUR_COLUMNS} FROM tours WHERE id = $1 AND business_id = $2`, [req.params.tourId, req.params.businessId]);
  if (!rows.length) { apiError.notFound(res, 'Tour not found'); return null; }
  return rows[0];
}

router.get('/', optionalAuth, async (req: Request, res: Response) => {
  const { businessId } = req.params;
  try {
    if (await featureOff(req, res)) return;
    const access = await getBusinessSubscriptionAccess(businessId);
    const owner = isOwnerOrAdmin(req, access?.ownerId);
    if (!owner && rejectViewGate(res, businessViewGate(access, req), 'Business not found')) return;
    const { rows } = await pool.query(
      `SELECT ${TOUR_COLUMNS} FROM tours WHERE business_id = $1 ${owner ? '' : 'AND active'} ORDER BY sort_order, created_at`, [businessId],
    );
    const departures = await departuresFor(pool, rows.map((t) => t.id), !owner);
    res.set('Cache-Control', 'no-store');
    res.json({
      tours: rows.map((t) => ({
        ...publicTour(t),
        departures: departures.filter((d) => d.tour_id === t.id && (owner || d.active))
          // Visitors learn only how many seats are left, not how many were booked.
          .map(({ tour_id: _t, booked, ...d }) => (owner ? { ...d, booked } : { id: d.id, start_date: d.start_date, seats_left: d.seats_left })),
      })),
    });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'List tours failed');
    apiError.serverError(res, 'Could not load the tours');
  }
});

router.post('/', requireAuth, planLocked(() => true, async (req: Request, res: Response) => {
  const fields = tourFields((req.body ?? {}) as Record<string, unknown>, false);
  if ('error' in fields) { apiError.validationError(res, fields.error as string); return; }
  try {
    if (await featureOff(req, res)) return;
    if (!(await ownedBusiness(req, res))) return;
    if (await refuseOverItemLimit(res, req.params.businessId, 1)) return;
    const { rows: [count] } = await pool.query('SELECT COUNT(*)::int AS n FROM tours WHERE business_id = $1', [req.params.businessId]);
    if (count.n >= MAX_TOURS_PER_BUSINESS) { res.status(409).json({ error: `A business can list up to ${MAX_TOURS_PER_BUSINESS} tours` }); return; }
    const keys = Object.keys(fields);
    const { rows } = await pool.query(
      `INSERT INTO tours (business_id, sort_order, ${keys.join(', ')}) VALUES ($1, $2, ${keys.map((_, i) => `$${i + 3}`).join(', ')}) RETURNING ${TOUR_COLUMNS}`,
      [req.params.businessId, count.n, ...keys.map((k) => fields[k])],
    );
    res.status(201).json({ tour: { ...publicTour(rows[0]), departures: [] } });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Create tour failed');
    apiError.serverError(res, 'Could not save the tour');
  }
}));

router.put('/:tourId', requireAuth, async (req: Request, res: Response) => {
  const fields = tourFields((req.body ?? {}) as Record<string, unknown>, true);
  if ('error' in fields) { apiError.validationError(res, fields.error as string); return; }
  const keys = Object.keys(fields);
  if (!keys.length) { apiError.validationError(res, 'Nothing to change'); return; }
  try {
    if (await featureOff(req, res)) return;
    if (!(await ownedBusiness(req, res))) return;
    const { rows } = await pool.query(
      `UPDATE tours SET ${keys.map((k, i) => `${k} = $${i + 3}`).join(', ')}, updated_at = NOW() WHERE id = $1 AND business_id = $2 RETURNING ${TOUR_COLUMNS}`,
      [req.params.tourId, req.params.businessId, ...keys.map((k) => fields[k])],
    );
    if (!rows.length) { apiError.notFound(res, 'Tour not found'); return; }
    res.json({ tour: publicTour(rows[0]) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Update tour failed');
    apiError.serverError(res, 'Could not save the tour');
  }
});

router.delete('/:tourId', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!(await ownedBusiness(req, res))) return;
    const { rows: [used] } = await pool.query(
      'SELECT EXISTS (SELECT 1 FROM orders o JOIN tour_departures d ON d.id = o.tour_departure_id WHERE d.tour_id = $1) AS used', [req.params.tourId],
    );
    const { rowCount } = used.used
      ? await pool.query('UPDATE tours SET active = FALSE, updated_at = NOW() WHERE id = $1 AND business_id = $2', [req.params.tourId, req.params.businessId])
      : await pool.query('DELETE FROM tours WHERE id = $1 AND business_id = $2', [req.params.tourId, req.params.businessId]);
    if (!rowCount) { apiError.notFound(res, 'Tour not found'); return; }
    res.json({ deleted: !used.used, hidden: !!used.used });
  } catch {
    apiError.serverError(res, 'Could not remove the tour');
  }
});

router.post('/:tourId/departures', requireAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const day = departureDate(body.start_date);
  if (typeof day !== 'string') { apiError.validationError(res, day.error); return; }
  const seats = Number(body.seats);
  if (!Number.isInteger(seats) || seats < 1 || seats > 500) { apiError.validationError(res, 'Seats must be 1 to 500'); return; }
  try {
    if (await featureOff(req, res)) return;
    const tour = await ownedTour(req, res);
    if (!tour) return;
    const { rows: [count] } = await pool.query('SELECT COUNT(*)::int AS n FROM tour_departures WHERE tour_id = $1 AND start_date >= CURRENT_DATE', [tour.id]);
    if (count.n >= MAX_DEPARTURES_PER_TOUR) { res.status(409).json({ error: `A tour can have up to ${MAX_DEPARTURES_PER_TOUR} upcoming departures` }); return; }
    const { rows } = await pool.query(
      `INSERT INTO tour_departures (tour_id, start_date, seats) VALUES ($1, $2, $3) ON CONFLICT (tour_id, start_date) DO NOTHING
       RETURNING id`, [tour.id, day, seats],
    );
    if (!rows.length) { res.status(409).json({ error: 'This tour already leaves on that date', code: 'DEPARTURE_EXISTS' }); return; }
    const [departure] = (await departuresFor(pool, [tour.id], false)).filter((d) => d.id === rows[0].id);
    res.status(201).json({ departure });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Create departure failed');
    apiError.serverError(res, 'Could not save the departure');
  }
});

router.put('/:tourId/departures/:departureId', requireAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const sets: string[] = [];
  const values: unknown[] = [];
  if (body.seats !== undefined) {
    const seats = Number(body.seats);
    if (!Number.isInteger(seats) || seats < 1 || seats > 500) { apiError.validationError(res, 'Seats must be 1 to 500'); return; }
    values.push(seats); sets.push(`seats = $${values.length + 2}`);
  }
  if (body.active !== undefined) {
    if (typeof body.active !== 'boolean') { apiError.validationError(res, 'active must be true or false'); return; }
    values.push(body.active); sets.push(`active = $${values.length + 2}`);
  }
  if (!sets.length) { apiError.validationError(res, 'Nothing to change'); return; }
  try {
    if (await featureOff(req, res)) return;
    const tour = await ownedTour(req, res);
    if (!tour) return;
    const [current] = (await departuresFor(pool, [tour.id], false)).filter((d) => d.id === req.params.departureId);
    if (!current) { apiError.notFound(res, 'Departure not found'); return; }
    if (body.seats !== undefined && Number(body.seats) < current.booked) {
      apiError.validationError(res, `${current.booked} seats are already booked; seats cannot be fewer`); return;
    }
    await pool.query(`UPDATE tour_departures SET ${sets.join(', ')} WHERE id = $1 AND tour_id = $2`, [current.id, tour.id, ...values]);
    const [departure] = (await departuresFor(pool, [tour.id], false)).filter((d) => d.id === current.id);
    res.json({ departure });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Update departure failed');
    apiError.serverError(res, 'Could not save the departure');
  }
});

router.delete('/:tourId/departures/:departureId', requireAuth, async (req: Request, res: Response) => {
  try {
    const tour = await ownedTour(req, res);
    if (!tour) return;
    const { rows: [used] } = await pool.query('SELECT EXISTS (SELECT 1 FROM orders WHERE tour_departure_id = $1) AS used', [req.params.departureId]);
    const { rowCount } = used.used
      ? await pool.query('UPDATE tour_departures SET active = FALSE WHERE id = $1 AND tour_id = $2', [req.params.departureId, tour.id])
      : await pool.query('DELETE FROM tour_departures WHERE id = $1 AND tour_id = $2', [req.params.departureId, tour.id]);
    if (!rowCount) { apiError.notFound(res, 'Departure not found'); return; }
    res.json({ deleted: !used.used, hidden: !!used.used });
  } catch {
    apiError.serverError(res, 'Could not remove the departure');
  }
});

module.exports = router;
