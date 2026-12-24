import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import { cacheMiddleware, invalidateCache } from '../middleware/cache';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { listRecords, getRecord, createRecord, updateRecord } from '../utils/crud';
import * as apiError from '../lib/apiError';
import { getBusinessSubscriptionAccess, isBusinessOwnerBlocked } from '../lib/businessSubscriptionPolicy';
import pool from '../db/pool';
import { businessOverview } from '../services/businessOverview';
import { redactContactFields, parsePublicContactFields } from '../lib/contactPrivacy';
import { locationFieldError } from '../lib/locationPrivacy';
import { businessViewGate, isBusinessVisibility, rejectViewGate } from '../lib/siteVisibility';
import { uuidParams } from '../lib/uuidParams';
import { businessTypeFieldError } from '../lib/businessTaxonomy';
import { auditLog } from '../lib/auditLogger';
import rateLimit from 'express-rate-limit';
import { buildRateLimitStore } from '../lib/rateLimitStore';
import { requireStepUp } from '../lib/stepUp';
import { escapeHtml, sendCustomEmail } from '../utils/mailer';
import { isAdminWithMfa } from '../lib/adminMfa';
import {
  businessActivity, isFresh, deleteBusinessRecord, closingNotice, CLOSING_DAYS, DELETION_REASONS, type DeletionReason,
} from '../lib/businessDeletion';
import { businessHasEvidence } from '../lib/moderationRetention';

// Admin overrides follow the admin two-factor rule, like requireAdmin (audit NB-574).
const adminOverride = (req: Request) => isAdminWithMfa(req.user);
const canSeeAll = (req: Request, ownerId: unknown) => !!req.user && (req.user.id === ownerId || adminOverride(req));
/** Last 4 characters only: audit entries never hold a full account number. */
const maskAccount = (v: unknown) => (typeof v === 'string' && v.length > 4 ? `…${v.slice(-4)}` : v ? '…' : null);
/**
 * Where buyers send money (audit NB-575): every change needs a fresh
 * "confirm it's you" (lib/stepUp.ts), at most 20 changes an hour, an audit
 * entry, and an email to the business owner with the masked number, so a
 * change they did not make is seen before buyers pay the wrong account.
 */
const paymentAccountLimiter = rateLimit({
  // Shared through Redis when configured, so each instance does not get its own allowance (NB-085).
  store: buildRateLimitStore('rl:businesses:paymentAccount:', 'sensitive'),
  windowMs: 60 * 60 * 1000, max: 20, skip: () => process.env.NODE_ENV === 'test',
  keyGenerator: (req) => `user:${(req as Request).user?.id ?? 'anon'}`,
  standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many payment account changes. Try again later.', code: 'RATE_LIMITED' },
});
const PAYMENT_ACCOUNT_WRITE = [requireAuth, paymentAccountLimiter, requireStepUp];

const PAYMENT_NOTICE: Record<string, string> = {
  'payment_account.create': 'A payment account was added',
  'payment_account.update': 'A payment account was changed',
  'payment_account.delete': 'A payment account was removed',
};
async function notifyPaymentChange(businessId: string, action: string, details: Record<string, unknown>): Promise<void> {
  const { rows } = await pool.query<{ email: string | null; business_name: string | null }>(
    'SELECT u.email, b.business_name FROM businesses b JOIN users u ON u.id = b.owner_id WHERE b.id = $1', [businessId],
  );
  const owner = rows[0];
  if (!owner?.email) return;
  const number = details.after_account_number ?? details.account_number;
  const what = [details.provider_name ?? details.after_provider_name, number ? maskAccount(number) : null].filter(Boolean).join(' ');
  const title = PAYMENT_NOTICE[action] ?? 'Your payment accounts changed';
  await sendCustomEmail(owner.email, `${title} on ${owner.business_name ?? 'your business'}`,
    `<p>${escapeHtml(title)}${what ? `: ${escapeHtml(what)}` : ''} on <b>${escapeHtml(owner.business_name ?? 'your business')}</b>.</p>
     <p>Buyers see these accounts when they pay you. If you did not make this change, sign in, check your payment accounts and change your password.</p>`);
}

function paymentAudit(req: Request, action: string, accountId: string | null, details: Record<string, unknown>): void {
  const masked: Record<string, unknown> = { ...details };
  for (const k of Object.keys(masked)) if (k.endsWith('account_number')) masked[k] = maskAccount(masked[k]);
  void auditLog({ actor_id: req.user!.id, action, entity_type: 'business_payment_account', entity_id: accountId,
    metadata: { business_id: req.params.id, by_admin: isAdminWithMfa(req.user), ...masked }, ip_address: req.ip ?? null });
  notifyPaymentChange(String(req.params.id), action, details)
    .catch((err) => logger.warn({ err: (err as Error).message }, 'payment account notice email failed'));
}

/**
 * Columns an owner may set when creating or editing a business (audit NB-038):
 * the fields of the business form (views/BusinessCreate.tsx) and of the
 * Studio publish dialog, plus business_hours. Ratings, review counts,
 * ownership, timestamps and migration markers are server-managed.
 */
const OWNER_EDITABLE_BUSINESS_FIELDS = [
  'business_name', 'business_category', 'business_main_category', 'business_subcategory', 'business_type',
  'business_template', 'business_description', 'business_logo_url', 'business_cover_url', 'business_sections',
  'business_theme_color', 'business_contact_email', 'business_contact_phone', 'business_address', 'business_hours',
  'pickup_address', 'public_contact_fields', 'visibility', 'latitude', 'longitude',
] as const;
const OWNER_EDITABLE = new Set<string>(OWNER_EDITABLE_BUSINESS_FIELDS);
/** Identity and ownership keys clients send back (the web form sends owner_id): ignored, never written. */
const IGNORED_BUSINESS_FIELDS = new Set(['id', 'owner_id', 'created_at', 'updated_at']);

/**
 * The owner-editable fields of a create or edit body. Any other key (for
 * example average_rating or review_count) answers 422 instead of being
 * written; returns null after answering.
 */
function ownerBusinessFields(body: unknown, res: Response): Record<string, unknown> | null {
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : {};
  const unknownKeys = Object.keys(input).filter((key) => !OWNER_EDITABLE.has(key) && !IGNORED_BUSINESS_FIELDS.has(key));
  if (unknownKeys.length) {
    apiError.validationError(
      res,
      `These business fields cannot be set: ${unknownKeys.join(', ')}`,
      unknownKeys.map((field) => ({ field, message: 'Unknown or read-only field' })),
    );
    return null;
  }
  return Object.fromEntries(Object.entries(input).filter(([key, value]) => OWNER_EDITABLE.has(key) && value !== undefined));
}

/** Validates owner-editable privacy fields; returns an error message or null. */
function privacyFieldError(updates: Record<string, unknown>): string | null {
  if (updates.public_contact_fields !== undefined) {
    const parsed = parsePublicContactFields(updates.public_contact_fields);
    if (!parsed) return 'public_contact_fields must list only business_contact_phone, business_contact_email or business_address';
    updates.public_contact_fields = parsed;
  }
  if (updates.visibility !== undefined && !isBusinessVisibility(updates.visibility)) {
    return "visibility must be 'public' or 'private'";
  }
  if (updates.pickup_address !== undefined && updates.pickup_address !== null && (typeof updates.pickup_address !== 'string' || updates.pickup_address.length > 500)) {
    return 'pickup_address must be text of at most 500 characters';
  }
  return locationFieldError(updates);
}

import { parseUuidList } from '../lib/uuidList';
import { recordAdminOverride } from '../lib/adminOverride';

const router = Router();

// Malformed IDs answer 404 instead of reaching Postgres (audit F-034).
uuidParams(router, ['id', 'accountId']);
const businessListCache = cacheMiddleware('businesses:list', 30, { varyByAuth: true });

/**
 * An owner's own list is never cached, in Redis or the browser: it was sent
 * with max-age=15 and stale-while-revalidate=30, so after creating, renaming
 * or deleting a business the profile showed the old list for up to 45 s, and
 * owners created the same business again.
 */
function cacheUnlessOwnList(req: Request, res: Response, next: () => void): void {
  if (req.user && req.query.owner_id === req.user.id) {
    res.set('Cache-Control', 'private, no-store');
    next();
    return;
  }
  void businessListCache(req, res, next);
}

router.get('/', optionalAuth, cacheUnlessOwnList, async (req: Request, res: Response) => {
  try {
    const { owner_id, sort = '-created_at', limit = '50' } = req.query as Record<string, string>;
    // Batched lookup for feeds: ?owner_ids=a,b,c (max 50) in one request
    // instead of one request per post author.
    const ownerIds = parseUuidList(req.query.owner_ids);
    if (ownerIds && !ownerIds.length) { res.json([]); return; }
    const filter: Record<string, string | string[]> = {};
    if (owner_id) filter.owner_id = owner_id;
    else if (ownerIds) filter.owner_id = ownerIds;
    if (owner_id && req.user?.id === owner_id && await isBusinessOwnerBlocked(owner_id)) {
      res.status(423).json({ error: 'business_profile_blocked', message: 'This business profile is blocked until its subscription is renewed.' });
      return;
    }
    const rows = await listRecords('businesses', {
      filter, sort, limit: ownerIds ? Math.min(200, ownerIds.length * 10) : limit, realOnly: req.realOnly,
      paidBusinessGrace: !owner_id || owner_id !== req.user?.id,
      publicOnly: !req.user,
    }) as Array<Record<string, unknown>>;
    res.json(rows.map((row) => redactContactFields(row, canSeeAll(req, row.owner_id))));
  } catch { res.status(500).json({ error: 'Failed to fetch businesses' }); }
});

// My business (/business): the signed-in owner's businesses and what waits for them.
router.get('/mine/overview', requireAuth, async (req: Request, res: Response) => {
  try {
    res.set('Cache-Control', 'private, no-store');
    res.json(await businessOverview(req.user!.id));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'business overview failed');
    apiError.serverError(res, 'Failed to load your businesses');
  }
});

router.get('/:id', optionalAuth, async (req: Request, res: Response) => {
  try {
    const biz = await getRecord('businesses', req.params.id, { realOnly: req.realOnly });
    if (!biz) { res.status(404).json({ error: 'Business not found' }); return; }
    const ownerId = String((biz as Record<string, unknown>).owner_id ?? '');
    const access = await getBusinessSubscriptionAccess(req.params.id);
    const isOwner = req.user?.id === ownerId;
    if (!isOwner && rejectViewGate(res, businessViewGate(access, req), 'Business not found')) return;
    res.json(redactContactFields(biz as Record<string, unknown>, canSeeAll(req, ownerId)));
  } catch { res.status(500).json({ error: 'Failed to fetch business' }); }
});

router.post('/', requireAuth, async (req: Request, res: Response) => {
  try {
    if (await isBusinessOwnerBlocked(req.user!.id)) {
      res.status(423).json({ error: 'business_creation_blocked', message: 'You can create a new business profile after the restriction period ends.' });
      return;
    }
    const { business_name, business_category } = req.body as Record<string, string>;
    if (!business_name || !business_category) {
      res.status(400).json({ error: 'business_name and business_category are required' }); return;
    }
    const fields = ownerBusinessFields(req.body, res);
    if (!fields) return;
    const typeError = businessTypeFieldError(fields);
    if (typeError) { res.status(422).json({ error: typeError }); return; }
    const privacyError = privacyFieldError(fields);
    if (privacyError) { res.status(422).json({ error: privacyError }); return; }
    // A double tap or a retried request must not create the same business
    // twice: the same owner and name within two minutes is the same request.
    const { rows: [recent] } = await pool.query(
      `SELECT * FROM businesses
        WHERE owner_id = $1 AND lower(btrim(business_name)) = lower(btrim($2))
          AND created_at > NOW() - INTERVAL '2 minutes'
        ORDER BY created_at DESC LIMIT 1`,
      [req.user!.id, business_name],
    );
    if (recent) { res.status(200).json(recent); return; }
    const biz = await createRecord('businesses', { ...fields, owner_id: req.user!.id });
    // The owner's profile lists businesses through the cached list: without
    // this a new business stayed missing for up to 30 s and was created again.
    await invalidateCache('businesses:list').catch(() => undefined);
    res.status(201).json(biz);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Create business error');
    res.status(500).json({ error: 'Failed to create business' });
  }
});

router.put('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const existing = await getRecord<{ owner_id: string }>('businesses', req.params.id);
    if (!existing) { res.status(404).json({ error: 'Business not found' }); return; }
    if (existing.owner_id !== req.user!.id && !adminOverride(req)) { res.status(403).json({ error: 'Forbidden' }); return; }
    const updates = ownerBusinessFields(req.body, res);
    if (!updates) return;
    if (!Object.keys(updates).length) { res.status(400).json({ error: 'No updatable business fields provided' }); return; }
    const typeError = businessTypeFieldError(updates);
    if (typeError) { res.status(422).json({ error: typeError }); return; }
    const privacyError = privacyFieldError(updates);
    if (privacyError) { res.status(422).json({ error: privacyError }); return; }
    const updated = await updateRecord('businesses', req.params.id, updates);
    await invalidateCache('businesses:list').catch(() => undefined);
    if (existing.owner_id !== req.user!.id) {
      void auditLog({ actor_id: req.user!.id, action: 'business.admin_update', entity_type: 'business', entity_id: req.params.id, metadata: { fields: Object.keys(updates) }, ip_address: req.ip ?? null });
    }
    res.json(updated);
  } catch { res.status(500).json({ error: 'Failed to update business' }); }
});

/**
 * Delete a business and its website. The owner may do this only while the
 * business is fresh (no customer activity, lib/businessDeletion.ts); an active
 * business is closed through a deletion request reviewed by the Nodbusiness
 * team. Admins may delete directly (moderation). Orders and billing receipts
 * are kept.
 */
router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  const client = await pool.connect();
  try {
    const { rows: [existing] } = await client.query<{ owner_id: string }>(
      'SELECT owner_id FROM businesses WHERE id = $1', [req.params.id],
    );
    if (!existing) { res.status(404).json({ error: 'Business not found' }); return; }
    const isAdmin = adminOverride(req);
    if (existing.owner_id !== req.user!.id && !isAdmin) { res.status(403).json({ error: 'Forbidden' }); return; }
    if (!isAdmin) {
      const activity = await businessActivity(req.params.id, client);
      if (!isFresh(activity)) {
        res.status(409).json({
          error: 'This business already has customers, so it is closed through a deletion request reviewed by the Nodbusiness team.',
          code: 'BUSINESS_ACTIVE',
          activity,
        });
        return;
      }
    }
    if (await businessHasEvidence(client, req.params.id)) {
      apiError.underReview(res);
      return;
    }
    await client.query('BEGIN');
    await deleteBusinessRecord(client, req.params.id, existing.owner_id);
    await client.query('COMMIT');
    await invalidateCache('businesses:list').catch(() => undefined);
    if (isAdmin && existing.owner_id !== req.user!.id) {
      void auditLog({ actor_id: req.user!.id, action: 'business.delete', entity_type: 'business', entity_id: req.params.id });
    }
    res.json({ success: true });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    logger.error({ err: (err as Error).message }, 'Delete business error');
    res.status(500).json({ error: 'Failed to delete business' });
  } finally {
    client.release();
  }
});

// ── Deletion requests (decision 2026-12-08) ──────────────────────────────────

const REQUEST_COLUMNS = `id, business_id, business_name, reason, details, announcement_title, announcement_message,
  status, review_note, reviewed_at, closes_at, customers_notified, completed_at, created_at`;

async function loadOwnedBusiness(req: Request, res: Response): Promise<{ owner_id: string; business_name: string } | null> {
  const { rows: [biz] } = await pool.query<{ owner_id: string; business_name: string }>(
    'SELECT owner_id, business_name FROM businesses WHERE id = $1', [req.params.id],
  );
  if (!biz) { res.status(404).json({ error: 'Business not found' }); return null; }
  if (biz.owner_id !== req.user!.id && !adminOverride(req)) { res.status(403).json({ error: 'Forbidden' }); return null; }
  recordAdminOverride(req, biz.owner_id);
  return biz;
}

/** What the owner can do: delete now (fresh) or request deletion, and any request in progress. */
router.get('/:id/deletion', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!await loadOwnedBusiness(req, res)) return;
    const [activity, { rows: [request] }] = await Promise.all([
      businessActivity(req.params.id),
      pool.query(`SELECT ${REQUEST_COLUMNS} FROM business_deletion_requests WHERE business_id = $1 ORDER BY created_at DESC LIMIT 1`, [req.params.id]),
    ]);
    res.set('Cache-Control', 'private, no-store');
    res.json({ fresh: isFresh(activity), activity, closing_days: CLOSING_DAYS, request: request ?? null });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Business deletion status error');
    res.status(500).json({ error: 'Failed to load deletion status' });
  }
});

function text(value: unknown, min: number, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length >= min && trimmed.length <= max ? trimmed : null;
}

/** Apply to close an active business; the customer announcement is written in the same form. */
router.post('/:id/deletion-requests', requireAuth, async (req: Request, res: Response) => {
  try {
    const biz = await loadOwnedBusiness(req, res);
    if (!biz) return;
    if (biz.owner_id !== req.user!.id) { res.status(403).json({ error: 'Only the owner can apply to delete this business' }); return; }
    const body = req.body as Record<string, unknown>;
    const reason = DELETION_REASONS.includes(body.reason as DeletionReason) ? body.reason as DeletionReason : null;
    const details = text(body.details, 10, 2000);
    const title = text(body.announcement_title, 3, 120);
    const message = text(body.announcement_message, 20, 2000);
    const errors: Record<string, string> = {};
    if (!reason) errors.reason = `Choose one of: ${DELETION_REASONS.join(', ')}`;
    if (!details) errors.details = 'Explain why, in 10 to 2000 characters';
    if (!title) errors.announcement_title = 'Give the announcement a title of 3 to 120 characters';
    if (!message) errors.announcement_message = 'Write the message to your customers in 20 to 2000 characters';
    if (body.confirm_announcement !== true) errors.confirm_announcement = 'Confirm that this announcement may be sent to your customers';
    if (Object.keys(errors).length) { res.status(422).json({ error: 'Please complete the form', code: 'INVALID_REQUEST', fields: errors }); return; }

    const activity = await businessActivity(req.params.id);
    if (isFresh(activity)) {
      res.status(409).json({ error: 'This business has no customers yet, so you can delete it yourself.', code: 'BUSINESS_FRESH' });
      return;
    }
    const { rows: [created] } = await pool.query(
      `INSERT INTO business_deletion_requests
         (business_id, business_name, owner_id, reason, details, announcement_title, announcement_message, activity)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT DO NOTHING
       RETURNING ${REQUEST_COLUMNS}`,
      [req.params.id, biz.business_name, req.user!.id, reason, details, title, message, JSON.stringify(activity)],
    );
    if (!created) { res.status(409).json({ error: 'A deletion request for this business is already open.', code: 'REQUEST_OPEN' }); return; }
    res.status(201).json(created);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Create deletion request error');
    res.status(500).json({ error: 'Failed to send the deletion request' });
  }
});

/** The owner withdraws a request the team has not decided yet. */
router.post('/:id/deletion-requests/cancel', requireAuth, async (req: Request, res: Response) => {
  try {
    const biz = await loadOwnedBusiness(req, res);
    if (!biz) return;
    const { rows: [cancelled] } = await pool.query(
      `UPDATE business_deletion_requests SET status = 'cancelled', updated_at = NOW()
        WHERE business_id = $1 AND status = 'pending' RETURNING ${REQUEST_COLUMNS}`,
      [req.params.id],
    );
    if (!cancelled) { res.status(409).json({ error: 'There is no pending request to withdraw.', code: 'NO_PENDING_REQUEST' }); return; }
    res.json(cancelled);
  } catch { res.status(500).json({ error: 'Failed to withdraw the request' }); }
});

/** Public: the closing notice customers see on the business and its website. */
router.get('/:id/closing-notice', async (req: Request, res: Response) => {
  try {
    // 200 with null when the business is not closing, so every visit to an open business is not a 404 in the console.
    const notice = await closingNotice(req.params.id);
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ notice });
  } catch { res.status(500).json({ error: 'Failed to load the closing notice' }); }
});

// ── Seller payment accounts (buyers pay sellers directly; decision §2) ───────

const PAYMENT_METHODS = ['bank', 'mobile_money', 'other'];
const MAX_PAYMENT_ACCOUNTS = 10;
const PAYMENT_ACCOUNT_COLUMNS = 'id, business_id, method, provider_name, account_name, account_number, instructions, is_active, sort_order, created_at, updated_at';

/** Loads the business and checks the caller may manage it; sends the error response otherwise. */
async function loadManagedBusiness(req: Request, res: Response): Promise<Record<string, unknown> | null> {
  const biz = await getRecord<Record<string, unknown>>('businesses', req.params.id);
  if (!biz) { res.status(404).json({ error: 'Business not found' }); return null; }
  if (biz.owner_id !== req.user!.id && !adminOverride(req)) { res.status(403).json({ error: 'Forbidden' }); return null; }
  recordAdminOverride(req, biz.owner_id);
  return biz;
}

function paymentAccountInput(body: Record<string, unknown>, partial: boolean): { values: Record<string, unknown> } | { error: string } {
  const values: Record<string, unknown> = {};
  const text = (key: string, max: number, required: boolean) => {
    const raw = body[key];
    if (raw === undefined) {
      if (required && !partial) throw new Error(`${key} is required`);
      return;
    }
    if (raw === null && !required) { values[key] = null; return; }
    if (typeof raw !== 'string' || !raw.trim() || raw.trim().length > max) throw new Error(`${key} must be 1-${max} characters`);
    values[key] = raw.trim();
  };
  try {
    if (body.method !== undefined || !partial) {
      if (!PAYMENT_METHODS.includes(String(body.method))) throw new Error('method must be bank, mobile_money or other');
      values.method = body.method;
    }
    text('provider_name', 80, true);
    text('account_name', 120, true);
    text('account_number', 60, true);
    text('instructions', 500, false);
    if (body.is_active !== undefined) {
      if (typeof body.is_active !== 'boolean') throw new Error('is_active must be true or false');
      values.is_active = body.is_active;
    }
    if (body.sort_order !== undefined) {
      if (!Number.isInteger(body.sort_order)) throw new Error('sort_order must be an integer');
      values.sort_order = body.sort_order;
    }
  } catch (err) { return { error: (err as Error).message }; }
  return { values };
}

router.get('/:id/payment-accounts', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!await loadManagedBusiness(req, res)) return;
    const { rows } = await pool.query(`SELECT ${PAYMENT_ACCOUNT_COLUMNS} FROM business_payment_accounts WHERE business_id=$1 ORDER BY sort_order, created_at`, [req.params.id]);
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to load payment accounts' }); }
});

router.post('/:id/payment-accounts', ...PAYMENT_ACCOUNT_WRITE, async (req: Request, res: Response) => {
  try {
    if (!await loadManagedBusiness(req, res)) return;
    const parsed = paymentAccountInput(req.body as Record<string, unknown>, false);
    if ('error' in parsed) { res.status(422).json({ error: parsed.error }); return; }
    const { rows: count } = await pool.query('SELECT COUNT(*)::int AS n FROM business_payment_accounts WHERE business_id=$1', [req.params.id]);
    if ((count[0]?.n ?? 0) >= MAX_PAYMENT_ACCOUNTS) { res.status(422).json({ error: `A business can list at most ${MAX_PAYMENT_ACCOUNTS} payment accounts` }); return; }
    const v = parsed.values;
    const { rows } = await pool.query(
      `INSERT INTO business_payment_accounts (business_id, method, provider_name, account_name, account_number, instructions, is_active, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${PAYMENT_ACCOUNT_COLUMNS}`,
      [req.params.id, v.method, v.provider_name, v.account_name, v.account_number, v.instructions ?? null, v.is_active ?? true, v.sort_order ?? 0],
    );
    paymentAudit(req, 'payment_account.create', rows[0]?.id ?? null, { method: v.method, provider_name: v.provider_name, account_number: v.account_number });
    res.status(201).json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to add payment account' }); }
});

router.put('/:id/payment-accounts/:accountId', ...PAYMENT_ACCOUNT_WRITE, async (req: Request, res: Response) => {
  try {
    if (!await loadManagedBusiness(req, res)) return;
    const parsed = paymentAccountInput(req.body as Record<string, unknown>, true);
    if ('error' in parsed) { res.status(422).json({ error: parsed.error }); return; }
    const entries = Object.entries(parsed.values);
    if (!entries.length) { res.status(422).json({ error: 'No updatable fields provided' }); return; }
    // Keys come from paymentAccountInput's fixed list, never from the request.
    const sets = entries.map(([key], i) => `${key}=$${i + 3}`).join(', ');
    const { rows: [before] } = await pool.query(`SELECT ${PAYMENT_ACCOUNT_COLUMNS} FROM business_payment_accounts WHERE id=$1 AND business_id=$2`, [req.params.accountId, req.params.id]);
    const { rows } = await pool.query(
      `UPDATE business_payment_accounts SET ${sets}, updated_at=NOW() WHERE id=$1 AND business_id=$2 RETURNING ${PAYMENT_ACCOUNT_COLUMNS}`,
      [req.params.accountId, req.params.id, ...entries.map(([, value]) => value)],
    );
    if (!rows.length) { res.status(404).json({ error: 'Payment account not found' }); return; }
    const change: Record<string, unknown> = {};
    for (const [key, value] of entries) { change[`before_${key}`] = before?.[key] ?? null; change[`after_${key}`] = value; }
    paymentAudit(req, 'payment_account.update', req.params.accountId, change);
    res.json(rows[0]);
  } catch { res.status(500).json({ error: 'Failed to update payment account' }); }
});

router.delete('/:id/payment-accounts/:accountId', ...PAYMENT_ACCOUNT_WRITE, async (req: Request, res: Response) => {
  try {
    if (!await loadManagedBusiness(req, res)) return;
    const { rows: [removed] } = await pool.query('DELETE FROM business_payment_accounts WHERE id=$1 AND business_id=$2 RETURNING method, provider_name, account_number', [req.params.accountId, req.params.id]);
    if (!removed) { res.status(404).json({ error: 'Payment account not found' }); return; }
    paymentAudit(req, 'payment_account.delete', req.params.accountId, removed);
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to delete payment account' }); }
});

/**
 * Public seller details for the Buy view: business identity, the contact fields
 * the owner made public, and active payment accounts. Never the pickup address.
 */
router.get('/:id/checkout-info', optionalAuth, async (req: Request, res: Response) => {
  try {
    const biz = await getRecord<Record<string, unknown>>('businesses', req.params.id, { realOnly: req.realOnly });
    if (!biz) { res.status(404).json({ error: 'Business not found' }); return; }
    const access = await getBusinessSubscriptionAccess(req.params.id);
    if (!canSeeAll(req, biz.owner_id) && rejectViewGate(res, businessViewGate(access, req), 'Business not found')) return;
    const visible = redactContactFields(biz, false);
    const { rows: accounts } = await pool.query(
      `SELECT id, method, provider_name, account_name, account_number, instructions FROM business_payment_accounts
        WHERE business_id=$1 AND is_active=TRUE ORDER BY sort_order, created_at`,
      [req.params.id],
    );
    res.json({
      business: {
        id: biz.id,
        owner_id: biz.owner_id,
        business_name: biz.business_name,
        business_category: biz.business_category,
        business_logo_url: biz.business_logo_url ?? null,
        business_contact_phone: visible.business_contact_phone ?? null,
        business_contact_email: visible.business_contact_email ?? null,
        business_address: visible.business_address ?? null,
      },
      payment_accounts: accounts,
      // Integrated providers that settle straight to the seller arrive in Phase 2.
      payment_options: { direct: accounts.length > 0, providers: [] as string[] },
    });
  } catch { res.status(500).json({ error: 'Failed to load checkout details' }); }
});

module.exports = router;
