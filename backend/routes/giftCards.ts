/**
 * routes/giftCards.ts — gift cards and packages a business sells (Beauty &
 * Personal Care audit F-005, migrate106; flag gift_cards). Builder A.
 *
 * Mounted at /api/businesses/:businessId:
 *   GET    /gift-offers                public: active offers (owner: all)
 *   POST   /gift-offers                owner: { kind, name, description?, price, value? | visits + service_id?, valid_days? }
 *   PUT    /gift-offers/:offerId       owner: same fields, all optional, plus active
 *   DELETE /gift-offers/:offerId       owner (hidden instead when it was sold)
 *   GET    /gift-codes                 owner: codes sold (last 4 characters only), balances
 *   POST   /gift-codes/lookup          owner: { code } → what is left
 *   POST   /gift-codes/redeem          owner: { code, amount | visits, note? }
 * Buying is POST /api/direct-orders/gifts; the code is issued when the owner
 * confirms the payment (routes/directOrders.ts).
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import pool from '../db/pool';
import logger from '../lib/logger';
import * as apiError from '../lib/apiError';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { getBusinessSubscriptionAccess } from '../lib/businessSubscriptionPolicy';
import { businessViewGate, rejectViewGate } from '../lib/siteVisibility';
import { isUuid } from '../lib/uuidParams';
import { isOwnerOrAdmin } from '../lib/roomTypes';
import { isEnabled } from '../lib/featureFlags';
import { findGiftCode, redeemGiftCode } from '../lib/giftCodes';
import { readIdempotencyKey } from '../lib/idempotencyKey';

const router = Router({ mergeParams: true });

const OFFER_COLUMNS = `id, business_id, kind, name, description, price::float8 AS price, currency, value::float8 AS value, visits,
  service_id, (SELECT s.name FROM appointment_services s WHERE s.id = service_id) AS service_name, valid_days, active, sort_order`;
const MAX_OFFERS = 20;

/** Typing codes at the counter: a few tries a minute per owner, so codes cannot be guessed. */
const codeLimiter = rateLimit({
  windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false,
  // Runs after requireAuth, so every request has a user.
  keyGenerator: (req) => `gift-code:${req.user?.id ?? 'none'}`,
  message: { error: 'Too many tries. Wait a minute and try again.' },
});

function idsOk(req: Request, res: Response, ...names: string[]): boolean {
  for (const n of ['businessId', ...names]) if (!isUuid(req.params[n])) { apiError.notFound(res, 'Not found'); return false; }
  return true;
}

async function featureOff(req: Request, res: Response): Promise<boolean> {
  if (await isEnabled('gift_cards', req.user?.id ?? null)) return false;
  res.status(503).json({ error: 'Gift cards are not available right now', code: 'FEATURE_OFF' });
  return true;
}

async function ownedBusiness(req: Request, res: Response): Promise<boolean> {
  const { rows } = await pool.query('SELECT owner_id FROM businesses WHERE id = $1', [req.params.businessId]);
  if (!rows.length) { apiError.notFound(res, 'Business not found'); return false; }
  if (!isOwnerOrAdmin(req, rows[0].owner_id)) { res.status(403).json({ error: 'Forbidden' }); return false; }
  return true;
}

const money = (v: unknown) => Math.round(Number(v) * 100) / 100;

/** Validated offer fields; `partial` allows leaving fields out (kind cannot change). */
function offerFields(body: Record<string, unknown>, partial: boolean): Record<string, unknown> | { error: string } {
  const out: Record<string, unknown> = {};
  if (!partial) {
    if (body.kind !== 'gift_card' && body.kind !== 'package') return { error: 'kind must be gift_card or package' };
    out.kind = body.kind;
  }
  if (body.name !== undefined || !partial) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 120) return { error: 'Give it a name of up to 120 characters' };
    out.name = name;
  }
  if (body.description !== undefined) {
    const d = body.description === null || body.description === '' ? null : String(body.description).trim();
    if (d && d.length > 500) return { error: 'Keep the description under 500 characters' };
    out.description = d;
  }
  if (body.price !== undefined || !partial) {
    const p = Number(body.price);
    if (!Number.isFinite(p) || p <= 0 || p > 1_000_000) return { error: 'Price must be more than 0' };
    out.price = money(p);
  }
  const kind = out.kind ?? body.kind;
  if (kind === 'gift_card' && (body.value !== undefined || !partial)) {
    const v = body.value === undefined ? Number(out.price) : Number(body.value);
    if (!Number.isFinite(v) || v <= 0 || v > 1_000_000) return { error: 'The card value must be more than 0' };
    out.value = money(v);
  }
  if (kind === 'package') {
    if (body.visits !== undefined || !partial) {
      const n = Number(body.visits);
      if (!Number.isInteger(n) || n < 1 || n > 100) return { error: 'A package has 1 to 100 visits' };
      out.visits = n;
    }
    if (body.service_id !== undefined) {
      if (body.service_id !== null && !isUuid(body.service_id)) return { error: 'Choose one of your services' };
      out.service_id = body.service_id;
    }
  }
  if (body.valid_days !== undefined) {
    const n = Number(body.valid_days);
    if (!Number.isInteger(n) || n < 30 || n > 1095) return { error: 'Valid for 30 to 1095 days' };
    out.valid_days = n;
  }
  if (body.active !== undefined) {
    if (typeof body.active !== 'boolean') return { error: 'active must be true or false' };
    out.active = body.active;
  }
  return out;
}

/** A package's service must belong to this business. */
async function serviceOk(businessId: string, serviceId: unknown): Promise<boolean> {
  if (!serviceId) return true;
  const { rows } = await pool.query('SELECT 1 FROM appointment_services WHERE id=$1 AND business_id=$2', [serviceId, businessId]);
  return rows.length > 0;
}

router.get('/gift-offers', optionalAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  try {
    const access = await getBusinessSubscriptionAccess(req.params.businessId);
    const owner = isOwnerOrAdmin(req, access?.ownerId);
    if (!owner && rejectViewGate(res, businessViewGate(access, req), 'Business not found')) return;
    const enabled = await isEnabled('gift_cards', req.user?.id ?? null);
    const { rows } = await pool.query(
      `SELECT ${OFFER_COLUMNS} FROM gift_offers WHERE business_id=$1 ${owner ? '' : 'AND active'} ORDER BY sort_order, created_at`,
      [req.params.businessId],
    );
    res.json({ enabled, offers: enabled || owner ? rows : [] });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'List gift offers failed');
    apiError.serverError(res, 'Could not load the gift cards');
  }
});

router.post('/gift-offers', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  const fields = offerFields((req.body ?? {}) as Record<string, unknown>, false);
  if ('error' in fields) { apiError.validationError(res, String(fields.error)); return; }
  try {
    if (await featureOff(req, res) || !(await ownedBusiness(req, res))) return;
    if (!(await serviceOk(req.params.businessId, fields.service_id))) { apiError.validationError(res, 'Choose one of your services'); return; }
    const { rows: [count] } = await pool.query('SELECT COUNT(*)::int AS n FROM gift_offers WHERE business_id=$1', [req.params.businessId]);
    if (count.n >= MAX_OFFERS) { res.status(409).json({ error: `A business can list up to ${MAX_OFFERS} gift cards and packages` }); return; }
    const keys = Object.keys(fields);
    const { rows: [inserted] } = await pool.query(
      `INSERT INTO gift_offers (business_id, sort_order, ${keys.join(', ')}) VALUES ($1, $2, ${keys.map((_, i) => `$${i + 3}`).join(', ')}) RETURNING id`,
      [req.params.businessId, count.n, ...keys.map((k) => fields[k])],
    );
    const { rows: [offer] } = await pool.query(`SELECT ${OFFER_COLUMNS} FROM gift_offers WHERE id=$1`, [inserted.id]);
    res.status(201).json({ offer });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Create gift offer failed');
    apiError.serverError(res, 'Could not save the gift card');
  }
});

router.put('/gift-offers/:offerId', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res, 'offerId')) return;
  try {
    if (await featureOff(req, res) || !(await ownedBusiness(req, res))) return;
    const { rows: existing } = await pool.query('SELECT kind FROM gift_offers WHERE id=$1 AND business_id=$2', [req.params.offerId, req.params.businessId]);
    if (!existing.length) { apiError.notFound(res, 'Not found'); return; }
    const fields = offerFields({ ...(req.body ?? {}), kind: existing[0].kind } as Record<string, unknown>, true);
    if ('error' in fields) { apiError.validationError(res, String(fields.error)); return; }
    const keys = Object.keys(fields);
    if (!keys.length) { apiError.validationError(res, 'Nothing to change'); return; }
    if (!(await serviceOk(req.params.businessId, fields.service_id))) { apiError.validationError(res, 'Choose one of your services'); return; }
    await pool.query(
      `UPDATE gift_offers SET ${keys.map((k, i) => `${k}=$${i + 3}`).join(', ')}, updated_at=NOW() WHERE id=$1 AND business_id=$2`,
      [req.params.offerId, req.params.businessId, ...keys.map((k) => fields[k])],
    );
    const { rows: [offer] } = await pool.query(`SELECT ${OFFER_COLUMNS} FROM gift_offers WHERE id=$1`, [req.params.offerId]);
    res.json({ offer });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Update gift offer failed');
    apiError.serverError(res, 'Could not save the gift card');
  }
});

router.delete('/gift-offers/:offerId', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res, 'offerId')) return;
  try {
    if (!(await ownedBusiness(req, res))) return;
    const { rows: [sold] } = await pool.query('SELECT EXISTS (SELECT 1 FROM orders WHERE gift_offer_id=$1) AS sold', [req.params.offerId]);
    const { rowCount } = sold.sold
      ? await pool.query('UPDATE gift_offers SET active=FALSE, updated_at=NOW() WHERE id=$1 AND business_id=$2', [req.params.offerId, req.params.businessId])
      : await pool.query('DELETE FROM gift_offers WHERE id=$1 AND business_id=$2', [req.params.offerId, req.params.businessId]);
    if (!rowCount) { apiError.notFound(res, 'Not found'); return; }
    res.json({ success: true, hidden: !!sold.sold });
  } catch { apiError.serverError(res, 'Could not remove the gift card'); }
});

// ── Codes at the counter ─────────────────────────────────────────────────────

router.get('/gift-codes', requireAuth, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  try {
    if (!(await ownedBusiness(req, res))) return;
    const { rows } = await pool.query(
      `SELECT c.id, c.kind, c.name, c.code_last4, c.currency, c.balance::float8 AS balance, c.initial_value::float8 AS initial_value,
              c.visits_left, c.initial_visits, c.expires_at, (c.expires_at <= NOW()) AS expired, c.created_at,
              o.buyer_name, o.gift_recipient_name
         FROM gift_codes c LEFT JOIN orders o ON o.id = c.order_id
        WHERE c.business_id=$1 ORDER BY c.created_at DESC LIMIT 200`,
      [req.params.businessId],
    );
    res.json({ codes: rows });
  } catch { apiError.serverError(res, 'Could not load the codes'); }
});

router.post('/gift-codes/lookup', requireAuth, codeLimiter, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  try {
    if (await featureOff(req, res) || !(await ownedBusiness(req, res))) return;
    const found = await findGiftCode(pool, req.params.businessId, String(req.body?.code ?? ''));
    if (!found) { apiError.notFound(res, 'No gift card or package with that code at this business'); return; }
    const { rows: uses } = await pool.query(
      'SELECT amount::float8 AS amount, visits, note, created_at FROM gift_redemptions WHERE gift_code_id=$1 ORDER BY created_at DESC LIMIT 50',
      [found.id],
    );
    res.json({ code: found, uses });
  } catch { apiError.serverError(res, 'Could not check the code'); }
});

router.post('/gift-codes/redeem', requireAuth, codeLimiter, async (req: Request, res: Response) => {
  if (!idsOk(req, res)) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  // An optional Idempotency-Key: a retried tap takes the amount once (QA pass 2 D-6).
  const idempotency = readIdempotencyKey(req);
  if (!idempotency.ok) { apiError.validationError(res, idempotency.error); return; }
  const use = { amount: body.amount === undefined ? undefined : Number(body.amount), visits: body.visits === undefined ? undefined : Number(body.visits), note: (body.note as string) ?? null, idempotencyKey: idempotency.key };
  const client = await pool.connect();
  try {
    if (await featureOff(req, res) || !(await ownedBusiness(req, res))) return;
    await client.query('BEGIN');
    const result = await redeemGiftCode(client as never, req.params.businessId, String(body.code ?? ''), use, req.user!.id);
    if (!result.ok) {
      await client.query('ROLLBACK');
      res.status(result.status).json({ error: result.error });
      return;
    }
    await client.query('COMMIT');
    if (result.replayed) res.set('Idempotent-Replayed', 'true');
    res.json({ code: result.view });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    // The same key arrived twice at once: the other request took the amount; answer with the code as it is now.
    if ((err as { code?: string }).code === '23505' && use.idempotencyKey) {
      const found = await findGiftCode(pool, req.params.businessId, String(body.code ?? '')).catch(() => null);
      if (found) { res.set('Idempotent-Replayed', 'true').json({ code: found }); return; }
    }
    logger.error({ err: (err as Error).message }, 'Redeem gift code failed');
    apiError.serverError(res, 'Could not use the code');
  } finally {
    client.release();
  }
});

module.exports = router;
