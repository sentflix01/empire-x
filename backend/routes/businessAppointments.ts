/**
 * routes/businessAppointments.ts — bookable services, weekly hours and the
 * owner's appointment calendar (Health & Medical audit F-003, migrate94).
 *
 * Mounted at /api/businesses/:businessId:
 *   GET    /services                      public: active services (owner: all)
 *   POST   /services                      owner
 *   PUT    /services/:serviceId           owner
 *   DELETE /services/:serviceId           owner (hidden instead when it has bookings)
 *   GET    /services/:serviceId/slots     public: free times on ?date=YYYY-MM-DD (&party=n)
 *   GET    /availability                  owner: weekly hours, parallel bookings, closed times
 *   PUT    /availability                  owner: { parallel, rules: [{ weekday, from, to, open? }] }
 *   POST   /availability/blocks           owner: { starts_at, ends_at, note? }
 *   DELETE /availability/blocks/:blockId  owner
 *   GET    /appointments                  owner: bookings in ?from&to (YYYY-MM-DD)
 * Booking itself is POST /api/direct-orders/appointments. Behind appointment_booking.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import logger from '../lib/logger';
import * as apiError from '../lib/apiError';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { getBusinessSubscriptionAccess } from '../lib/businessSubscriptionPolicy';
import { businessViewGate, rejectViewGate } from '../lib/siteVisibility';
import { isUuid } from '../lib/uuidParams';
import { isOwnerOrAdmin } from '../lib/roomTypes';
import { isEnabled } from '../lib/featureFlags';
import { HOLDS_ROOMS_SQL } from '../lib/roomAvailability';
import { checkDate, freeSlots, UTC_OFFSET, type ServiceRow } from '../lib/slotAvailability';

const router = Router({ mergeParams: true });

const SERVICE_COLUMNS = 'id, business_id, name, description, duration_minutes, buffer_minutes, price::float8 AS price, currency, capacity, active, sort_order';
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** 404 for malformed ids; true when the request may go on. */
function idsOk(req: Request, res: Response, ...names: string[]): boolean {
  for (const n of ['businessId', ...names]) if (!isUuid(req.params[n])) { apiError.notFound(res, 'Not found'); return false; }
  return true;
}

async function featureOff(req: Request, res: Response): Promise<boolean> {
  if (await isEnabled('appointment_booking', req.user?.id ?? null)) return false;
  res.status(503).json({ error: 'Online booking is not available right now', code: 'FEATURE_OFF' });
  return true;
}

async function ownedBusiness(req: Request, res: Response): Promise<boolean> {
  const { rows } = await pool.query('SELECT owner_id FROM businesses WHERE id = $1', [req.params.businessId]);
  if (!rows.length) { apiError.notFound(res, 'Business not found'); return false; }
  if (!isOwnerOrAdmin(req, rows[0].owner_id)) { res.status(403).json({ error: 'Forbidden' }); return false; }
  return true;
}

/** Validated service fields; `partial` allows leaving fields out on update. */
function serviceFields(body: Record<string, unknown>, partial: boolean): Record<string, unknown> | { error: string } {
  const out: Record<string, unknown> = {};
  if (body.name !== undefined || !partial) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 120) return { error: 'Give the service a name of up to 120 characters' };
    out.name = name;
  }
  if (body.description !== undefined) {
    const d = body.description === null || body.description === '' ? null : String(body.description).trim();
    if (d && d.length > 500) return { error: 'Keep the description under 500 characters' };
    out.description = d;
  }
  if (body.duration_minutes !== undefined || !partial) {
    const n = Number(body.duration_minutes);
    if (!Number.isInteger(n) || n < 5 || n > 480) return { error: 'Duration must be 5 to 480 minutes' };
    out.duration_minutes = n;
  }
  if (body.buffer_minutes !== undefined) {
    const n = Number(body.buffer_minutes);
    if (!Number.isInteger(n) || n < 0 || n > 120) return { error: 'Break after must be 0 to 120 minutes' };
    out.buffer_minutes = n;
  }
  if (body.price !== undefined) {
    const p = body.price === null || body.price === '' ? null : Number(body.price);
    if (p !== null && (!Number.isFinite(p) || p <= 0 || p > 10_000_000)) return { error: 'Price must be more than 0, or empty for "price on request"' };
    out.price = p === null ? null : Math.round(p * 100) / 100;
  }
  if (body.capacity !== undefined) {
    const n = Number(body.capacity);
    if (!Number.isInteger(n) || n < 1 || n > 100) return { error: 'Places per time must be 1 to 100' };
    out.capacity = n;
  }
  if (body.active !== undefined) {
    if (typeof body.active !== 'boolean') return { error: 'active must be true or false' };
    out.active = body.active;
  }
  return out;
}

// ── Services ──────────────────────────────────────────────────────────────────

router.get('/services', optionalAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  try {
    const access = await getBusinessSubscriptionAccess(req.params.businessId);
    const owner = isOwnerOrAdmin(req, access?.ownerId);
    if (!owner && rejectViewGate(res, businessViewGate(access, req), 'Business not found')) return;
    const enabled = await isEnabled('appointment_booking', req.user?.id ?? null);
    const { rows } = await pool.query(
      `SELECT ${SERVICE_COLUMNS} FROM appointment_services WHERE business_id=$1 ${owner ? '' : 'AND active'} ORDER BY sort_order, created_at`,
      [req.params.businessId],
    );
    res.json({ enabled, services: enabled || owner ? rows : [] });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'List appointment services failed');
    apiError.serverError(res, 'Could not load the services');
  }
});

router.post('/services', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  const fields = serviceFields((req.body ?? {}) as Record<string, unknown>, false);
  if ('error' in fields) { apiError.validationError(res, String(fields.error)); return; }
  try {
    if (await featureOff(req, res) || !(await ownedBusiness(req, res))) return;
    const { rows: [count] } = await pool.query('SELECT COUNT(*)::int AS n FROM appointment_services WHERE business_id=$1', [req.params.businessId]);
    if (count.n >= 50) { res.status(409).json({ error: 'A business can list up to 50 bookable services' }); return; }
    const keys = Object.keys(fields);
    const { rows: [service] } = await pool.query(
      `INSERT INTO appointment_services (business_id, sort_order, ${keys.join(', ')}) VALUES ($1, $2, ${keys.map((_, i) => `$${i + 3}`).join(', ')})
       RETURNING ${SERVICE_COLUMNS}`,
      [req.params.businessId, count.n, ...keys.map((k) => fields[k])],
    );
    res.status(201).json({ service });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Create appointment service failed');
    apiError.serverError(res, 'Could not save the service');
  }
});

router.put('/services/:serviceId', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res, 'serviceId')) return;
  const fields = serviceFields((req.body ?? {}) as Record<string, unknown>, true);
  if ('error' in fields) { apiError.validationError(res, String(fields.error)); return; }
  const keys = Object.keys(fields);
  if (!keys.length) { apiError.validationError(res, 'Nothing to change'); return; }
  try {
    if (await featureOff(req, res) || !(await ownedBusiness(req, res))) return;
    const { rows } = await pool.query(
      `UPDATE appointment_services SET ${keys.map((k, i) => `${k}=$${i + 3}`).join(', ')}, updated_at=NOW()
        WHERE id=$1 AND business_id=$2 RETURNING ${SERVICE_COLUMNS}`,
      [req.params.serviceId, req.params.businessId, ...keys.map((k) => fields[k])],
    );
    if (!rows.length) { apiError.notFound(res, 'Service not found'); return; }
    res.json({ service: rows[0] });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Update appointment service failed');
    apiError.serverError(res, 'Could not save the service');
  }
});

router.delete('/services/:serviceId', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res, 'serviceId')) return;
  try {
    if (!(await ownedBusiness(req, res))) return;
    const { rows: [used] } = await pool.query('SELECT EXISTS (SELECT 1 FROM orders WHERE appointment_service_id=$1) AS used', [req.params.serviceId]);
    // A service with bookings is hidden, so past bookings keep their name.
    const { rowCount } = used.used
      ? await pool.query('UPDATE appointment_services SET active=FALSE, updated_at=NOW() WHERE id=$1 AND business_id=$2', [req.params.serviceId, req.params.businessId])
      : await pool.query('DELETE FROM appointment_services WHERE id=$1 AND business_id=$2', [req.params.serviceId, req.params.businessId]);
    if (!rowCount) { apiError.notFound(res, 'Service not found'); return; }
    res.json({ success: true, hidden: !!used.used });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Delete appointment service failed');
    apiError.serverError(res, 'Could not remove the service');
  }
});

router.get('/services/:serviceId/slots', optionalAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res, 'serviceId')) return;
  const date = String(req.query.date ?? '');
  const dateError = checkDate(date);
  if (dateError) { apiError.validationError(res, dateError); return; }
  const party = req.query.party === undefined ? 1 : Number(req.query.party);
  if (!Number.isInteger(party) || party < 1 || party > 100) { apiError.validationError(res, 'party must be 1 to 100'); return; }
  try {
    if (await featureOff(req, res)) return;
    const access = await getBusinessSubscriptionAccess(req.params.businessId);
    if (!isOwnerOrAdmin(req, access?.ownerId) && rejectViewGate(res, businessViewGate(access, req), 'Business not found')) return;
    const { rows } = await pool.query<ServiceRow>(
      `SELECT ${SERVICE_COLUMNS} FROM appointment_services WHERE id=$1 AND business_id=$2`, [req.params.serviceId, req.params.businessId],
    );
    if (!rows.length || !rows[0].active) { apiError.notFound(res, 'Service not found'); return; }
    res.set('Cache-Control', 'no-store');
    res.json({ date, slots: await freeSlots(pool, rows[0], date, party) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Load free slots failed');
    apiError.serverError(res, 'Could not load free times');
  }
});

// ── Hours and closed times ────────────────────────────────────────────────────

async function loadAvailability(businessId: string) {
  const [{ rows: biz }, { rows: rules }, { rows: blocks }] = await Promise.all([
    pool.query<{ appointment_parallel: number }>('SELECT appointment_parallel FROM businesses WHERE id=$1', [businessId]),
    pool.query(`SELECT weekday, to_char(start_time, 'HH24:MI') AS "from", to_char(end_time, 'HH24:MI') AS "to" FROM availability_rules WHERE business_id=$1 ORDER BY weekday, start_time`, [businessId]),
    pool.query('SELECT id, starts_at, ends_at, note FROM availability_blocks WHERE business_id=$1 AND ends_at > NOW() ORDER BY starts_at LIMIT 100', [businessId]),
  ]);
  return { parallel: Number(biz[0]?.appointment_parallel ?? 1), rules, blocks };
}

router.get('/availability', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  try {
    if (!(await ownedBusiness(req, res))) return;
    res.json(await loadAvailability(req.params.businessId));
  } catch { apiError.serverError(res, 'Could not load your hours'); }
});

router.put('/availability', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const parallel = body.parallel === undefined ? 1 : Number(body.parallel);
  if (!Number.isInteger(parallel) || parallel < 1 || parallel > 50) { apiError.validationError(res, 'Bookings at the same time must be 1 to 50'); return; }
  if (!Array.isArray(body.rules) || body.rules.length > 50) { apiError.validationError(res, 'rules must be a list of up to 50 time ranges'); return; }
  const rules: Array<{ weekday: number; from: string; to: string }> = [];
  for (const r of body.rules as Array<Record<string, unknown>>) {
    if (r?.open === false) continue;
    const weekday = Number(r?.weekday);
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 || !TIME_RE.test(String(r?.from)) || !TIME_RE.test(String(r?.to)) || String(r.to) <= String(r.from)) {
      apiError.validationError(res, 'Each range needs a weekday (0 = Sunday) and a start before its end (HH:MM)'); return;
    }
    rules.push({ weekday, from: String(r.from), to: String(r.to) });
  }
  const client = await pool.connect();
  try {
    if (await featureOff(req, res) || !(await ownedBusiness(req, res))) return;
    await client.query('BEGIN');
    await client.query('UPDATE businesses SET appointment_parallel=$2, updated_at=NOW() WHERE id=$1', [req.params.businessId, parallel]);
    await client.query('DELETE FROM availability_rules WHERE business_id=$1', [req.params.businessId]);
    for (const r of rules) {
      await client.query('INSERT INTO availability_rules (business_id, weekday, start_time, end_time) VALUES ($1,$2,$3,$4)', [req.params.businessId, r.weekday, r.from, r.to]);
    }
    await client.query('COMMIT');
    res.json(await loadAvailability(req.params.businessId));
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    logger.error({ err: (err as Error).message }, 'Save availability failed');
    apiError.serverError(res, 'Could not save your hours');
  } finally {
    client.release();
  }
});

router.post('/availability/blocks', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const startsAt = new Date(String(body.starts_at ?? ''));
  const endsAt = new Date(String(body.ends_at ?? ''));
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) { apiError.validationError(res, 'Give a start before the end'); return; }
  if (endsAt.getTime() - startsAt.getTime() > 92 * 24 * 60 * 60 * 1000) { apiError.validationError(res, 'Close at most 92 days at once'); return; }
  const note = body.note === undefined || body.note === null || body.note === '' ? null : String(body.note).trim().slice(0, 120);
  try {
    if (await featureOff(req, res) || !(await ownedBusiness(req, res))) return;
    const { rows: [block] } = await pool.query(
      'INSERT INTO availability_blocks (business_id, starts_at, ends_at, note) VALUES ($1,$2,$3,$4) RETURNING id, starts_at, ends_at, note',
      [req.params.businessId, startsAt, endsAt, note],
    );
    res.status(201).json({ block });
  } catch { apiError.serverError(res, 'Could not close that time'); }
});

router.delete('/availability/blocks/:blockId', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res, 'blockId')) return;
  try {
    if (!(await ownedBusiness(req, res))) return;
    const { rowCount } = await pool.query('DELETE FROM availability_blocks WHERE id=$1 AND business_id=$2', [req.params.blockId, req.params.businessId]);
    if (!rowCount) { apiError.notFound(res, 'Not found'); return; }
    res.json({ success: true });
  } catch { apiError.serverError(res, 'Could not reopen that time'); }
});

// ── Owner calendar ────────────────────────────────────────────────────────────

router.get('/appointments', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  const from = String(req.query.from ?? new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10));
  const to = String(req.query.to ?? new Date(Date.now() + 3 * 3600_000 + 30 * 86400_000).toISOString().slice(0, 10));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) { apiError.validationError(res, 'from and to must be dates (YYYY-MM-DD), from first'); return; }
  try {
    if (!(await ownedBusiness(req, res))) return;
    const { rows } = await pool.query(
      `SELECT o.id, o.status, o.starts_at, o.ends_at, o.party_size, o.buyer_name, o.buyer_phone, o.notes, o.total_price, o.currency,
              o.no_show, s.name AS service_name
         FROM orders o LEFT JOIN appointment_services s ON s.id = o.appointment_service_id
        WHERE o.business_id=$1 AND o.starts_at IS NOT NULL
          AND o.starts_at >= ($2 || 'T00:00:00${UTC_OFFSET}')::timestamptz AND o.starts_at < ($3 || 'T00:00:00${UTC_OFFSET}')::timestamptz + INTERVAL '1 day'
          AND ${HOLDS_ROOMS_SQL}
        ORDER BY o.starts_at LIMIT 500`,
      [req.params.businessId, from, to],
    );
    res.json({ appointments: rows });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Owner appointment calendar failed');
    apiError.serverError(res, 'Could not load your appointments');
  }
});

module.exports = router;
