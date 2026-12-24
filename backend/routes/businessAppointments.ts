/**
 * routes/businessAppointments.ts — bookable services, weekly hours and the
 * owner's appointment calendar (Health & Medical audit F-003, migrate105).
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
 *   GET    /staff                         owner: people, their services and own hours
 *   POST   /staff                         owner: { display_name, service_ids?, rules? }
 *   PUT    /staff/:staffId                owner: { display_name?, active?, service_ids?, rules? }
 *   DELETE /staff/:staffId                owner (hidden instead when it has bookings)
 * Booking itself is POST /api/direct-orders/appointments. Behind appointment_booking.
 *
 * Beauty & Personal Care audit (migrate106): services can ask for a deposit
 * (appointment_deposits); with appointment_staff, public services list the
 * people who do them (display name only) and ?staff_id= gives one person's
 * free times. Visitors never see how full a person is.
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import logger from '../lib/logger';
import * as apiError from '../lib/apiError';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { getBusinessSubscriptionAccess, takesOnlineBookings } from '../lib/businessSubscriptionPolicy';
import { refuseOverItemLimit } from '../lib/freeSite';
import { planLocked } from '../lib/planLock';
import { refuseWithoutFeature } from '../middleware/tierLimit';
import { businessViewGate, rejectViewGate } from '../lib/siteVisibility';
import { isUuid } from '../lib/uuidParams';
import { isOwnerOrAdmin } from '../lib/roomTypes';
import { isEnabled } from '../lib/featureFlags';
import { HOLDS_ROOMS_SQL } from '../lib/roomAvailability';
import { checkDate, freeSlots, freeStaffSlots, staffForService, UTC_OFFSET, type ServiceRow } from '../lib/slotAvailability';

const router = Router({ mergeParams: true });

/** How a consultation can take place (migrate110). */
export const MEETING_MODES = ['in_person', 'phone', 'video'] as const;
const SERVICE_COLUMNS = 'id, business_id, name, description, duration_minutes, buffer_minutes, price::float8 AS price, currency, capacity, active, sort_order, deposit_amount::float8 AS deposit_amount, deposit_hold_hours, is_free, start_times, meeting_modes, weekly_max_weeks';
const MAX_STAFF = 30;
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
  if (body.deposit_amount !== undefined) {
    const d = body.deposit_amount === null || body.deposit_amount === '' ? null : Number(body.deposit_amount);
    if (d !== null && (!Number.isFinite(d) || d <= 0 || d > 10_000_000)) return { error: 'Deposit must be more than 0, or empty for "pay at the visit"' };
    out.deposit_amount = d === null ? null : Math.round(d * 100) / 100;
  }
  if (body.is_free !== undefined) {
    // Free bookings (table reservations, Food audit F-005): confirmed straight away, nothing to pay.
    if (typeof body.is_free !== 'boolean') return { error: 'is_free must be true or false' };
    out.is_free = body.is_free;
    if (body.is_free) { out.price = null; out.deposit_amount = null; }
  }
  if (body.deposit_hold_hours !== undefined) {
    const n = Number(body.deposit_hold_hours);
    if (!Number.isInteger(n) || n < 1 || n > 24) return { error: 'Hold the time for 1 to 24 hours' };
    out.deposit_hold_hours = n;
  }
  if (body.start_times !== undefined) {
    // Fixed start times for a day tour or activity (Hospitality audit F-003): up to 12 'HH:MM'; empty = every step.
    if (body.start_times === null || (Array.isArray(body.start_times) && body.start_times.length === 0)) out.start_times = null;
    else {
      if (!Array.isArray(body.start_times) || body.start_times.length > 12) return { error: 'Add up to 12 start times' };
      const times = [...new Set(body.start_times.map((t) => String(t).trim()))];
      if (times.some((t) => !TIME_RE.test(t))) return { error: 'Start times must look like 09:00' };
      out.start_times = times.sort();
    }
  }
  if (body.meeting_modes !== undefined) {
    // How a consultation can take place (Professional Services audit F-003); empty = not asked.
    if (body.meeting_modes === null || (Array.isArray(body.meeting_modes) && body.meeting_modes.length === 0)) out.meeting_modes = null;
    else {
      if (!Array.isArray(body.meeting_modes)) return { error: 'Choose in person, phone or video' };
      const modes = MEETING_MODES.filter((m) => (body.meeting_modes as unknown[]).includes(m));
      if (modes.length !== new Set(body.meeting_modes as unknown[]).size) return { error: 'Choose in person, phone or video' };
      out.meeting_modes = modes;
    }
  }
  if (body.weekly_max_weeks !== undefined) {
    // Weekly lessons for a term (Education audit, owner decision 9 Dec 2026); empty = one time only.
    if (body.weekly_max_weeks === null || body.weekly_max_weeks === '') out.weekly_max_weeks = null;
    else {
      const n = Number(body.weekly_max_weeks);
      if (!Number.isInteger(n) || n < 2 || n > 12) return { error: 'Weekly booking is for 2 to 12 weeks' };
      out.weekly_max_weeks = n;
    }
  }
  const price = out.price as number | null | undefined;
  const deposit = out.deposit_amount as number | null | undefined;
  if (typeof deposit === 'number' && typeof price === 'number' && deposit > price) return { error: 'The deposit cannot be more than the price' };
  return out;
}

/** A database CHECK refused the row (e.g. a deposit above the saved price). */
const isCheckViolation = (err: unknown) => (err as { code?: string })?.code === '23514';

/** Validated weekly ranges: [{ weekday, from, to, open? }]. */
function parseRules(value: unknown): Array<{ weekday: number; from: string; to: string }> | { error: string } {
  if (!Array.isArray(value) || value.length > 50) return { error: 'rules must be a list of up to 50 time ranges' };
  const rules: Array<{ weekday: number; from: string; to: string }> = [];
  for (const r of value as Array<Record<string, unknown>>) {
    if (r?.open === false) continue;
    const weekday = Number(r?.weekday);
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 || !TIME_RE.test(String(r?.from)) || !TIME_RE.test(String(r?.to)) || String(r.to) <= String(r.from)) {
      return { error: 'Each range needs a weekday (0 = Sunday) and a start before its end (HH:MM)' };
    }
    rules.push({ weekday, from: String(r.from), to: String(r.to) });
  }
  return rules;
}

// ── Services ──────────────────────────────────────────────────────────────────

router.get('/services', optionalAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  try {
    const access = await getBusinessSubscriptionAccess(req.params.businessId);
    const owner = isOwnerOrAdmin(req, access?.ownerId);
    if (!owner && rejectViewGate(res, businessViewGate(access, req), 'Business not found')) return;
    const userId = req.user?.id ?? null;
    // Booking comes with a paid plan: on Free the owner prepares it and visitors see no bookable services.
    const planRequired = !takesOnlineBookings(access);
    const [enabled, staffOn, depositsOn] = await Promise.all([
      isEnabled('appointment_booking', userId), isEnabled('appointment_staff', userId), isEnabled('appointment_deposits', userId),
    ]);
    const { rows } = await pool.query(
      `SELECT ${SERVICE_COLUMNS} FROM appointment_services WHERE business_id=$1 ${owner ? '' : 'AND active'} ORDER BY sort_order, created_at`,
      [req.params.businessId],
    );
    // Who does each service: display names only (Beauty audit F-003).
    const { rows: links } = staffOn ? await pool.query<{ service_id: string; id: string; display_name: string }>(
      `SELECT ss.service_id, st.id, st.display_name FROM appointment_staff_services ss JOIN appointment_staff st ON st.id = ss.staff_id
        WHERE st.business_id=$1 AND st.active ORDER BY st.sort_order, st.created_at`,
      [req.params.businessId],
    ) : { rows: [] };
    const services = rows.map((s) => ({
      ...s,
      deposit_amount: depositsOn || owner ? s.deposit_amount : null,
      staff: links.filter((l) => l.service_id === s.id).map((l) => ({ id: l.id, display_name: l.display_name })),
    }));
    res.json({ enabled, staff_enabled: staffOn, deposits_enabled: depositsOn, services: (enabled && !planRequired) || owner ? services : [], ...(owner ? { plan_required: planRequired } : {}) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'List appointment services failed');
    apiError.serverError(res, 'Could not load the services');
  }
});

router.post('/services', requireAuth, planLocked(() => true, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  const fields = serviceFields((req.body ?? {}) as Record<string, unknown>, false);
  if ('error' in fields) { apiError.validationError(res, String(fields.error)); return; }
  try {
    if (await featureOff(req, res) || !(await ownedBusiness(req, res))) return;
    if (fields.deposit_amount && await refuseWithoutFeature(res, req.params.businessId, 'booking_deposits')) return;
    if (await refuseOverItemLimit(res, req.params.businessId, 1)) return;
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
    if (isCheckViolation(err)) { apiError.validationError(res, 'The deposit cannot be more than the price'); return; }
    logger.error({ err: (err as Error).message }, 'Create appointment service failed');
    apiError.serverError(res, 'Could not save the service');
  }
}));

router.put('/services/:serviceId', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res, 'serviceId')) return;
  const fields = serviceFields((req.body ?? {}) as Record<string, unknown>, true);
  if ('error' in fields) { apiError.validationError(res, String(fields.error)); return; }
  const keys = Object.keys(fields);
  if (!keys.length) { apiError.validationError(res, 'Nothing to change'); return; }
  try {
    if (await featureOff(req, res) || !(await ownedBusiness(req, res))) return;
    if (fields.deposit_amount) {
      // A deposit that is already there can be kept or changed; a new one needs Pro.
      const { rowCount } = await pool.query('SELECT 1 FROM appointment_services WHERE id=$1 AND business_id=$2 AND deposit_amount IS NULL', [req.params.serviceId, req.params.businessId]);
      if (rowCount && await refuseWithoutFeature(res, req.params.businessId, 'booking_deposits')) return;
    }
    const { rows } = await pool.query(
      `UPDATE appointment_services SET ${keys.map((k, i) => `${k}=$${i + 3}`).join(', ')}, updated_at=NOW()
        WHERE id=$1 AND business_id=$2 RETURNING ${SERVICE_COLUMNS}`,
      [req.params.serviceId, req.params.businessId, ...keys.map((k) => fields[k])],
    );
    if (!rows.length) { apiError.notFound(res, 'Service not found'); return; }
    res.json({ service: rows[0] });
  } catch (err) {
    if (isCheckViolation(err)) { apiError.validationError(res, 'The deposit cannot be more than the price'); return; }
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
    const owner = isOwnerOrAdmin(req, access?.ownerId);
    if (!owner && rejectViewGate(res, businessViewGate(access, req), 'Business not found')) return;
    if (!owner && !takesOnlineBookings(access)) { apiError.notFound(res, 'Service not found'); return; }
    const { rows } = await pool.query<ServiceRow>(
      `SELECT ${SERVICE_COLUMNS} FROM appointment_services WHERE id=$1 AND business_id=$2`, [req.params.serviceId, req.params.businessId],
    );
    if (!rows.length || !rows[0].active) { apiError.notFound(res, 'Service not found'); return; }
    if (!(await isEnabled('fixed_start_times', req.user?.id ?? null))) rows[0].start_times = null;
    res.set('Cache-Control', 'no-store');
    const staff = await isEnabled('appointment_staff', req.user?.id ?? null) ? await staffForService(pool, rows[0].id) : [];
    if (staff.length) {
      const wanted = typeof req.query.staff_id === 'string' && req.query.staff_id !== 'any' ? req.query.staff_id : null;
      if (wanted && !staff.some((p) => p.id === wanted)) { apiError.notFound(res, 'That person does not do this service'); return; }
      const slots = await freeStaffSlots(pool, rows[0], staff, date, party, wanted);
      res.json({ date, slots: slots.map(({ starts_at, ends_at }) => ({ starts_at, ends_at })) });
      return;
    }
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
  const rules = parseRules(body.rules);
  if ('error' in rules) { apiError.validationError(res, rules.error); return; }
  // Check the feature and ownership before taking one of the pool's few
  // connections, so non-owners cannot hold them all (audit NB-526).
  try {
    if (await featureOff(req, res) || !(await ownedBusiness(req, res))) return;
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Access check failed');
    apiError.serverError(res, 'Could not check access'); return;
  }
  const client = await pool.connect();
  try {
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
              o.no_show, o.deposit_amount, s.name AS service_name, st.display_name AS staff_name
         FROM orders o LEFT JOIN appointment_services s ON s.id = o.appointment_service_id
         LEFT JOIN appointment_staff st ON st.id = o.staff_id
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

// ── Staff (Beauty & Personal Care audit F-003) ────────────────────────────────

async function staffOff(req: Request, res: Response): Promise<boolean> {
  if (await isEnabled('appointment_staff', req.user?.id ?? null)) return false;
  res.status(503).json({ error: 'Choosing a person is not available right now', code: 'FEATURE_OFF' });
  return true;
}

async function loadStaff(businessId: string, staffId?: string) {
  const { rows } = await pool.query(
    `SELECT st.id, st.display_name, st.active, st.sort_order,
            COALESCE((SELECT array_agg(ss.service_id) FROM appointment_staff_services ss WHERE ss.staff_id = st.id), '{}') AS service_ids,
            COALESCE((SELECT json_agg(json_build_object('weekday', r.weekday, 'from', to_char(r.start_time, 'HH24:MI'), 'to', to_char(r.end_time, 'HH24:MI')) ORDER BY r.weekday, r.start_time)
                        FROM staff_availability_rules r WHERE r.staff_id = st.id), '[]') AS rules
       FROM appointment_staff st WHERE st.business_id=$1 ${staffId ? 'AND st.id=$2' : ''} ORDER BY st.sort_order, st.created_at`,
    staffId ? [businessId, staffId] : [businessId],
  );
  return rows;
}

/** Validated { display_name, active, service_ids, rules } from a body. */
function staffFields(body: Record<string, unknown>, partial: boolean) {
  const out: { display_name?: string; active?: boolean; service_ids?: string[]; rules?: Array<{ weekday: number; from: string; to: string }> } = {};
  if (body.display_name !== undefined || !partial) {
    const name = typeof body.display_name === 'string' ? body.display_name.trim() : '';
    if (!name || name.length > 60) return { error: 'Give a display name of up to 60 characters (a first name is enough)' };
    out.display_name = name;
  }
  if (body.active !== undefined) {
    if (typeof body.active !== 'boolean') return { error: 'active must be true or false' };
    out.active = body.active;
  }
  if (body.service_ids !== undefined) {
    if (!Array.isArray(body.service_ids) || body.service_ids.length > 50 || !body.service_ids.every((id) => isUuid(id))) return { error: 'service_ids must be a list of service ids' };
    out.service_ids = [...new Set(body.service_ids as string[])];
  }
  if (body.rules !== undefined) {
    const rules = parseRules(body.rules);
    if ('error' in rules) return rules;
    out.rules = rules;
  }
  return out;
}

async function writeStaffLinks(client: { query: typeof pool.query }, businessId: string, staffId: string, fields: ReturnType<typeof staffFields>) {
  if ('error' in fields) return;
  if (fields.service_ids) {
    await client.query('DELETE FROM appointment_staff_services WHERE staff_id=$1', [staffId]);
    // Only this business's services can be linked.
    await client.query(
      `INSERT INTO appointment_staff_services (staff_id, service_id)
       SELECT $1, s.id FROM appointment_services s WHERE s.business_id=$2 AND s.id = ANY($3::uuid[]) ON CONFLICT DO NOTHING`,
      [staffId, businessId, fields.service_ids],
    );
  }
  if (fields.rules) {
    await client.query('DELETE FROM staff_availability_rules WHERE staff_id=$1', [staffId]);
    for (const r of fields.rules) {
      await client.query('INSERT INTO staff_availability_rules (staff_id, weekday, start_time, end_time) VALUES ($1,$2,$3,$4)', [staffId, r.weekday, r.from, r.to]);
    }
  }
}

router.get('/staff', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  try {
    if (!(await ownedBusiness(req, res))) return;
    res.json({ staff: await loadStaff(req.params.businessId) });
  } catch { apiError.serverError(res, 'Could not load your team'); }
});

router.post('/staff', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  const fields = staffFields((req.body ?? {}) as Record<string, unknown>, false);
  if ('error' in fields) { apiError.validationError(res, String(fields.error)); return; }
  // Check the feature and ownership before taking one of the pool's few
  // connections, so non-owners cannot hold them all (audit NB-526).
  try {
    if (await featureOff(req, res) || await staffOff(req, res) || !(await ownedBusiness(req, res))) return;
    if (await refuseWithoutFeature(res, req.params.businessId, 'staff_booking')) return; // people already listed stay bookable
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Access check failed');
    apiError.serverError(res, 'Could not check access'); return;
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT id FROM businesses WHERE id=$1 FOR UPDATE', [req.params.businessId]);
    const { rows: [count] } = await client.query('SELECT COUNT(*)::int AS n FROM appointment_staff WHERE business_id=$1', [req.params.businessId]);
    if (count.n >= MAX_STAFF) { await client.query('ROLLBACK'); res.status(409).json({ error: `A business can list up to ${MAX_STAFF} people` }); return; }
    const { rows: [row] } = await client.query(
      'INSERT INTO appointment_staff (business_id, display_name, active, sort_order) VALUES ($1,$2,$3,$4) RETURNING id',
      [req.params.businessId, fields.display_name, fields.active ?? true, count.n],
    );
    await writeStaffLinks(client, req.params.businessId, row.id, fields);
    await client.query('COMMIT');
    res.status(201).json({ staff: (await loadStaff(req.params.businessId, row.id))[0] });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    logger.error({ err: (err as Error).message }, 'Create staff failed');
    apiError.serverError(res, 'Could not save this person');
  } finally {
    client.release();
  }
});

router.put('/staff/:staffId', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res, 'staffId')) return;
  const fields = staffFields((req.body ?? {}) as Record<string, unknown>, true);
  if ('error' in fields) { apiError.validationError(res, String(fields.error)); return; }
  // Check the feature and ownership before taking one of the pool's few
  // connections, so non-owners cannot hold them all (audit NB-526).
  try {
    if (await featureOff(req, res) || await staffOff(req, res) || !(await ownedBusiness(req, res))) return;
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Access check failed');
    apiError.serverError(res, 'Could not check access'); return;
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query(
      `UPDATE appointment_staff SET display_name=COALESCE($3, display_name), active=COALESCE($4, active), updated_at=NOW()
        WHERE id=$1 AND business_id=$2`,
      [req.params.staffId, req.params.businessId, fields.display_name ?? null, fields.active ?? null],
    );
    if (!rowCount) { await client.query('ROLLBACK'); apiError.notFound(res, 'Not found'); return; }
    await writeStaffLinks(client, req.params.businessId, req.params.staffId, fields);
    await client.query('COMMIT');
    res.json({ staff: (await loadStaff(req.params.businessId, req.params.staffId))[0] });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    logger.error({ err: (err as Error).message }, 'Update staff failed');
    apiError.serverError(res, 'Could not save this person');
  } finally {
    client.release();
  }
});

router.delete('/staff/:staffId', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res, 'staffId')) return;
  try {
    if (!(await ownedBusiness(req, res))) return;
    const { rows: [used] } = await pool.query('SELECT EXISTS (SELECT 1 FROM orders WHERE staff_id=$1) AS used', [req.params.staffId]);
    // Someone with bookings is hidden, so past bookings keep the name.
    const { rowCount } = used.used
      ? await pool.query('UPDATE appointment_staff SET active=FALSE, updated_at=NOW() WHERE id=$1 AND business_id=$2', [req.params.staffId, req.params.businessId])
      : await pool.query('DELETE FROM appointment_staff WHERE id=$1 AND business_id=$2', [req.params.staffId, req.params.businessId]);
    if (!rowCount) { apiError.notFound(res, 'Not found'); return; }
    res.json({ success: true, hidden: !!used.used });
  } catch { apiError.serverError(res, 'Could not remove this person'); }
});

module.exports = router;
