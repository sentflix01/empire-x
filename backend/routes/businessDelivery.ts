/**
 * routes/businessDelivery.ts — a business's pickup and delivery choices.
 *
 * Mounted at /api/businesses/:businessId/delivery (audit 2026-11-27, F-004).
 * GET (owner or admin): { pickup_enabled, zones[] }.
 * PUT (owner or admin): replaces them as a whole, so the screen saves one
 * list: { pickup_enabled: boolean, zones: [{ name, fee, free_over?, eta_text? }] }.
 * Buyers see active zones through GET /api/direct-orders/checkout-info and the
 * fee is added by lib/checkoutPricing — never taken from the browser.
 * Behind the flag checkout_delivery.
 */
import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import pool from '../db/pool';
import logger from '../lib/logger';
import * as apiError from '../lib/apiError';
import { requireAuth } from '../middleware/auth';
import { isUuid } from '../lib/uuidParams';
import { isOwnerOrAdmin } from '../lib/roomTypes';
import { isEnabled } from '../lib/featureFlags';

const router = Router({ mergeParams: true });
router.use((req: Request, res: Response, next: NextFunction) => { if (isUuid(req.params.businessId)) next(); else apiError.notFound(res, 'Business not found'); });

const MAX_ZONES = 30;

async function ownedBusiness(req: Request, res: Response): Promise<boolean> {
  const { rows } = await pool.query('SELECT owner_id FROM businesses WHERE id = $1', [req.params.businessId]);
  if (!rows.length) { apiError.notFound(res, 'Business not found'); return false; }
  if (!isOwnerOrAdmin(req, rows[0].owner_id)) { res.status(403).json({ error: 'Forbidden' }); return false; }
  return true;
}

type Zone = { name: string; fee: number; free_over: number | null; eta_text: string | null };

/** Validates the owner's list; returns the clean zones or an error message. */
function parseZones(raw: unknown): Zone[] | string {
  if (!Array.isArray(raw)) return 'zones must be a list';
  if (raw.length > MAX_ZONES) return `Add up to ${MAX_ZONES} delivery areas`;
  const out: Zone[] = [];
  const names = new Set<string>();
  for (const z of raw as Array<Record<string, unknown>>) {
    const name = typeof z?.name === 'string' ? z.name.trim() : '';
    if (!name || name.length > 80) return 'Each delivery area needs a name of up to 80 characters';
    if (names.has(name.toLowerCase())) return `"${name}" is listed twice`;
    names.add(name.toLowerCase());
    const fee = Number(z.fee ?? 0);
    if (!Number.isFinite(fee) || fee < 0 || fee > 1_000_000) return `Enter a fee of 0 or more for ${name}`;
    const freeOver = z.free_over === null || z.free_over === undefined || z.free_over === '' ? null : Number(z.free_over);
    if (freeOver !== null && (!Number.isFinite(freeOver) || freeOver <= 0 || freeOver > 10_000_000)) return `Enter a free-delivery amount above 0 for ${name}, or leave it empty`;
    const eta = z.eta_text === null || z.eta_text === undefined || z.eta_text === '' ? null : String(z.eta_text).trim();
    if (eta !== null && eta.length > 60) return `Keep the time for ${name} under 60 characters`;
    out.push({ name, fee: Math.round(fee * 100) / 100, free_over: freeOver === null ? null : Math.round(freeOver * 100) / 100, eta_text: eta || null });
  }
  return out;
}

async function load(businessId: string) {
  const [{ rows: biz }, { rows: zones }] = await Promise.all([
    pool.query<{ pickup_enabled: boolean }>('SELECT pickup_enabled FROM businesses WHERE id=$1', [businessId]),
    pool.query(
      `SELECT id, name, fee::float8 AS fee, free_over::float8 AS free_over, eta_text FROM business_delivery_zones
        WHERE business_id=$1 AND is_active=TRUE ORDER BY sort_order, created_at`,
      [businessId],
    ),
  ]);
  return { pickup_enabled: biz[0]?.pickup_enabled !== false, zones };
}

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!(await ownedBusiness(req, res))) return;
    res.json(await load(req.params.businessId));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Load delivery options failed');
    apiError.serverError(res, 'Could not load delivery options');
  }
});

router.put('/', requireAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (typeof body.pickup_enabled !== 'boolean') { apiError.validationError(res, 'pickup_enabled must be true or false'); return; }
  const zones = parseZones(body.zones ?? []);
  if (typeof zones === 'string') { apiError.validationError(res, zones); return; }
  if (!body.pickup_enabled && zones.length === 0) { apiError.validationError(res, 'Offer pickup or at least one delivery area'); return; }
  const client = await pool.connect();
  try {
    if (!(await isEnabled('checkout_delivery', req.user!.id))) { res.status(503).json({ error: 'Delivery options are not available right now', code: 'FEATURE_OFF' }); return; }
    if (!(await ownedBusiness(req, res))) return;
    await client.query('BEGIN');
    await client.query('UPDATE businesses SET pickup_enabled=$2, updated_at=NOW() WHERE id=$1', [req.params.businessId, body.pickup_enabled]);
    // Old zones are kept (inactive) so past orders still name their area.
    await client.query('UPDATE business_delivery_zones SET is_active=FALSE, updated_at=NOW() WHERE business_id=$1 AND is_active', [req.params.businessId]);
    for (const [i, z] of zones.entries()) {
      await client.query(
        `INSERT INTO business_delivery_zones (business_id, name, fee, free_over, eta_text, sort_order) VALUES ($1,$2,$3,$4,$5,$6)`,
        [req.params.businessId, z.name, z.fee, z.free_over, z.eta_text, i],
      );
    }
    await client.query('COMMIT');
    res.json(await load(req.params.businessId));
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    logger.error({ err: (err as Error).message }, 'Save delivery options failed');
    apiError.serverError(res, 'Could not save delivery options');
  } finally {
    client.release();
  }
});

module.exports = router;
