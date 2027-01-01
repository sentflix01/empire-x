/**
 * routes/directOrders.ts — Buy by paying the seller directly (guest or signed in).
 *
 * Mounted at /api/direct-orders. NodBusiness never holds funds
 * (docs/decisions/platform-model-decisions.md §2): the buyer sees the seller's
 * payment accounts, pays outside NodBusiness, reports the payment (optional
 * reference and receipt), and only the seller confirms it. Guests need no
 * account: they get a private order link (a random token; only its SHA-256
 * hash is stored). Orders not confirmed within 7 days expire.
 *
 * States: awaiting_payment → payment_reported → paid (seller) → existing
 * fulfilment states; awaiting_payment/payment_reported → expired | cancelled.
 *
 * Request to order (website items that are not catalogue products, e.g. a
 * service typed into a website section): requested → (seller sets the price)
 * awaiting_payment → … as above; requested → cancelled (seller declines) |
 * expired (no answer within 7 days).
 *
 * Room bookings (POST /bookings): a request for a room type and dates. It
 * holds the rooms for 48 hours while the hotel answers (lib/roomAvailability);
 * the hotel confirms the price with set-price, then it is paid as above.
 */
import crypto from 'crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import type { PoolClient } from 'pg';
import pool from '../db/pool';
import logger from '../lib/logger';
import * as apiError from '../lib/apiError';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { getBusinessSubscriptionAccess, takesBookingsFor, takesOnlineBookings, withoutSectionsAbovePlan } from '../lib/businessSubscriptionPolicy';
import { businessViewGate, rejectViewGate } from '../lib/siteVisibility';
import { getPrimaryFrontendUrl } from '../lib/frontendUrl';
import { sendCustomEmail } from '../utils/mailer';
import { emitNotification } from '../socket';
import { PAYMENT_REMINDER_HOURS, alertPaymentReported, alertReportedOrderClosed } from '../lib/paymentReportAlerts';
import { reserveOrderInventory, releaseOrderInventory, InventoryUnavailableError } from '../services/orderInventory';
import { validateFileBytes } from '../middleware/upload';
import { resolvePartnerAttribution } from './profilePartnerships';
import { RECEIPT_MIME_TYPES, receiptUploadsAvailable, signedReceiptUrl, uploadReceipt } from '../lib/privateReceipts';
import { resolveProductBusiness, soleBusinessOf } from '../lib/productBusiness';
import { HoldLimitError, UNCONFIRMED_HOLD_MINUTES, checkContactHolds, confirmLink, confirmSentence, guestConfirmation, hashCode, holdLimitBody, sendConfirmationEmail, type Contact } from '../lib/bookingHolds';
import { BOOKING_TIME_ZONE, HOLDS_ROOMS_SQL, ROOM_REQUEST_HOLD_HOURS, nightlyAvailability, validateStay } from '../lib/roomAvailability';
import { freeSlots, freeStaffSlots, staffForService, type ServiceRow } from '../lib/slotAvailability';
import { issueGiftCode, replaceGiftCode, type GiftCodeView } from '../lib/giftCodes';
import { emailLanguage, giftCodeEmail, giftExpiredEmail, giftOrderedEmail, giftPaymentMissingEmail, type EmailLanguage, type GiftEmail } from '../lib/giftEmails';
import { loadSiteMenu, priceMenuOrder, readyTimes, type PricedMenuOrder } from '../lib/menuOrders';
import { membershipPeriod, membershipPlans, startMembership } from '../lib/memberships';
import { tellWhenFull } from '../lib/loyalty';
import { isEnabled } from '../lib/featureFlags';
import { MAX_PEOPLE_PER_BOOKING, departuresFor } from '../lib/tours';
import { ENROLMENT_HOLD_DAYS, classOrderTitle } from '../lib/classes';
import { checkChoices, itemChoiceLists, priceForPicks, titleWithChoices } from '../lib/itemChoices';
import { parseDay } from '../lib/roomAvailability';
import { EDUCATION_SHOPS } from '../lib/contentRules';
import { PROJECT_BUDGETS, UNIT_ENQUIRY_KINDS, UNIT_ENQUIRY_OPEN_DAYS, describeJob, equipmentDelivery, guardsInput, jobQuoteMode, projectInput, solarInput, visitInput, visitMode, type JobDetails } from '../lib/construction';
import { ANIMAL_ENQUIRY_KINDS, LOT_REQUEST_KINDS, describeFarm, exportInput, farmQuoteMode, fieldVisitInput, fieldWorkInput, itemRules, requestTerms, vetVisitInput, visitKind } from '../lib/agriculture';
import { ENQUIRY_KINDS, ENQUIRY_OPEN_DAYS, bookingMode, describeTransport, moveInput, parcelInput, quoteMode, rentalChoice, tripInput, vehicleInput, type Details, type RentalOptions } from '../lib/transport';
import { MAX_DAYS_AHEAD as BOOKING_DAYS_AHEAD } from '../lib/slotAvailability';
import { CheckoutError, assertDeliveryChosen, priceCheckout, reserveCouponUse, orderTitle, publicPricing, type CheckoutFeatures, type CheckoutInput, type LineInput } from '../lib/checkoutPricing';
import { readIdempotencyKey, isIdempotencyConflict, sameOrderRequest, KEY_REUSED_MESSAGE, deriveOrderLinkToken, guestKeyExpired } from '../lib/idempotencyKey';
import { isAdminWithMfa } from '../lib/adminMfa';
import { recordAdminOverride } from '../lib/adminOverride';

const router = Router();

export const PAYMENT_WINDOW_DAYS = 7;
const OPEN_STATES = ['awaiting_payment', 'payment_reported'];
const isDev = process.env.NODE_ENV === 'development';

const guestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 10, skip: () => isDev, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many orders from this connection. Please try again later.' },
});
const reportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 20, skip: () => isDev, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again later.' },
});
const receiptUpload = multer({
  storage: multer.memoryStorage(),
  // Only the receipt and the reference: text fields and parts are bounded too, because multer reads the
  // whole form into memory before the order link is checked (QA 24 Dec 2026).
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 4, parts: 5, fieldSize: 1024 },
  fileFilter: (_req, file, cb) => cb(null, RECEIPT_MIME_TYPES.includes(file.mimetype)),
});

export const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');
const orderUrl = (token: string) => `${getPrimaryFrontendUrl()}/order/${token}`;

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9\s-]{7,20}$/;

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
}

async function notifyUser(userId: string | null, title: string, body: string, link: string): Promise<void> {
  if (!userId) return;
  try {
    const { rows } = await pool.query(
      `INSERT INTO notifications (user_id, type, title, body, link, is_read) VALUES ($1,'order',$2,$3,$4,false) RETURNING *`,
      [userId, title, body, link],
    );
    if (rows[0]) emitNotification(userId, rows[0] as Record<string, unknown>);
  } catch (err) { logger.warn({ err: (err as Error).message }, 'direct order notification failed'); }
}

async function emailUser(userId: string | null, subject: string, html: string): Promise<void> {
  if (!userId) return;
  const { rows } = await pool.query<{ email: string }>('SELECT email FROM users WHERE id=$1', [userId]).catch(() => ({ rows: [] as Array<{ email: string }> }));
  if (rows[0]?.email) await sendCustomEmail(rows[0].email, subject, html).catch(() => undefined);
}

async function emailBuyer(order: Record<string, unknown>, subject: string, html: string): Promise<void> {
  if (typeof order.buyer_email === 'string' && EMAIL_RE.test(order.buyer_email)) {
    await sendCustomEmail(order.buyer_email, subject, html).catch(() => undefined);
  }
}

/** Public payment details for an order: business identity, active accounts, and the pickup address (post-order only). */
async function sellerPaymentDetails(businessId: string | null): Promise<Record<string, unknown>> {
  if (!businessId) return { business: null, payment_accounts: [] };
  const { rows: biz } = await pool.query(
    `SELECT b.id, b.business_name, b.business_logo_url, b.business_contact_phone, b.business_contact_email, b.business_address,
            b.public_contact_fields, b.pickup_address, d.legal_name, d.return_policy
       FROM businesses b LEFT JOIN business_details d ON d.business_id = b.id WHERE b.id=$1`,
    [businessId],
  );
  const { rows: accounts } = await pool.query(
    `SELECT id, method, provider_name, account_name, account_number, instructions FROM business_payment_accounts
      WHERE business_id=$1 AND is_active=TRUE ORDER BY sort_order, created_at`,
    [businessId],
  );
  const b = biz[0] as Record<string, unknown> | undefined;
  if (!b) return { business: null, payment_accounts: accounts };
  const visible = new Set(Array.isArray(b.public_contact_fields) ? (b.public_contact_fields as string[]) : []);
  return {
    business: {
      id: b.id, business_name: b.business_name, business_logo_url: b.business_logo_url ?? null,
      business_contact_phone: visible.has('business_contact_phone') ? b.business_contact_phone : null,
      business_contact_email: visible.has('business_contact_email') ? b.business_contact_email : null,
      business_address: visible.has('business_address') ? b.business_address : null,
      legal_name: b.legal_name ?? null, return_policy: b.return_policy ?? null,
      // Shared with the buyer only because they have an order (decision §2.3).
      pickup_address: b.pickup_address ?? null,
    },
    payment_accounts: accounts,
  };
}

const PUBLIC_ORDER_COLUMNS = `id, product_id, product_title, listed_price_text, quantity, unit_price, total_price, currency, status, buyer_name,
  delivery_address, notes, payment_reference, receipt_key IS NOT NULL AS has_receipt, payment_reported_at,
  payment_confirmed_at, payment_expires_at, unconfirmed_until, created_at, updated_at, business_id, seller_id, buyer_id, buyer_email,
  room_type_id, to_char(check_in, 'YYYY-MM-DD') AS check_in, to_char(check_out, 'YYYY-MM-DD') AS check_out, nights, guests, rooms,
  subtotal, discount_amount, coupon_code, delivery_method, delivery_zone_name, delivery_fee, variant_label, item_count,
  product_type, appointment_service_id, starts_at, ends_at, party_size, no_show, deposit_amount, ready_at, event_date, guest_count, tour_departure_id, meeting_mode, budget_text, to_char(needed_by, 'YYYY-MM-DD') AS needed_by,
  class_id, waitlisted, learner_name, learner_age, to_char(learner_birth_date, 'YYYY-MM-DD') AS learner_birth_date, start_term, guardian_consent_at, series_id, transport_details, job_details, amount::float8 AS amount, unit, deliveries,
  (SELECT st.display_name FROM appointment_staff st WHERE st.id = staff_id) AS staff_name,
  gift_offer_id, gift_recipient_name`;

function publicOrder(row: Record<string, unknown>): Record<string, unknown> {
  const { buyer_email: _email, buyer_id: _buyer, seller_id: _seller, ...rest } = row;
  return rest;
}

// ── Before ordering: seller details for the Buy view ─────────────────────────

/**
 * GET /api/direct-orders/checkout-info?product_id=… | ?showroom_id=…
 * Public business identity, public contact fields and active payment accounts.
 * The pickup address is withheld until an order exists.
 */
router.get('/checkout-info', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { product_id: productId, showroom_id: showroomId, business_id: requestedBusinessId, seller_id: sellerId } = req.query as Record<string, string | undefined>;
    let businessId: string | null = null;
    if (productId) {
      const { rows } = await pool.query(
        `SELECT COALESCE(p.business_id, s.business_id) AS business_id, p.seller_id FROM products p
           LEFT JOIN showrooms s ON s.id = p.showroom_id WHERE p.id=$1 AND p.status IN ('active','sold_out')`,
        [productId],
      );
      if (!rows.length) { apiError.notFound(res, 'Product not found'); return; }
      // Unlinked products fall back to the seller's only business (audit FUNC-03).
      businessId = await resolveProductBusiness(rows[0]);
    } else if (showroomId) {
      const { rows } = await pool.query(`SELECT business_id FROM showrooms WHERE id=$1 AND status='published'`, [showroomId]);
      if (!rows.length) { apiError.notFound(res, 'Showroom not found'); return; }
      businessId = rows[0].business_id ?? null;
    } else if (requestedBusinessId && UUID_RE.test(requestedBusinessId)) {
      const { rows } = await pool.query('SELECT id FROM businesses WHERE id=$1', [requestedBusinessId]);
      if (!rows.length) { apiError.notFound(res, 'Business not found'); return; }
      businessId = rows[0].id;
    } else if (sellerId && UUID_RE.test(sellerId)) {
      businessId = await primaryBusinessOf(sellerId);
    } else { apiError.validationError(res, 'product_id, showroom_id, business_id or seller_id is required'); return; }
    if (businessId) {
      const access = await getBusinessSubscriptionAccess(businessId);
      // A private business sells to signed-in buyers only (decision §7).
      if (rejectViewGate(res, businessViewGate(access, req), 'Business not found')) return;
    }
    const details = await sellerPaymentDetails(businessId);
    const business = details.business as Record<string, unknown> | null;
    if (business) delete business.pickup_address;
    const features = await checkoutFeatures(req.user?.id ?? null);
    res.json({
      ...details,
      payment_window_days: PAYMENT_WINDOW_DAYS,
      // What checkout can offer here (audit 2026-11-27): the buyer sees choices, the server prices them.
      features: { coupons: features.coupons, variants: features.variants, delivery: features.delivery, multi_item: features.multiItem },
      delivery: features.delivery && businessId ? await deliveryOptions(businessId) : null,
      options: features.variants && productId && UUID_RE.test(productId) ? await productOptions(productId) : [],
    });
  } catch (err) { logger.error({ err: (err as Error).message }, 'checkout-info failed'); apiError.serverError(res, 'Could not load seller details'); }
});

/** The business's pickup choice and active delivery zones, or null when it offers no choice. */
async function deliveryOptions(businessId: string): Promise<Record<string, unknown> | null> {
  const [{ rows: biz }, { rows: zones }] = await Promise.all([
    pool.query<{ pickup_enabled: boolean }>('SELECT pickup_enabled FROM businesses WHERE id=$1', [businessId]),
    pool.query(
      `SELECT id, name, fee::float8 AS fee, free_over::float8 AS free_over, eta_text FROM business_delivery_zones
        WHERE business_id=$1 AND is_active=TRUE ORDER BY sort_order, created_at`,
      [businessId],
    ),
  ]);
  if (!zones.length) return null;
  return { pickup: biz[0]?.pickup_enabled !== false, zones };
}

/** A product's options (size, colour…) for the buy view: price override and whether any are left. */
async function productOptions(productId: string): Promise<Array<Record<string, unknown>>> {
  const { rows } = await pool.query(
    `SELECT id, name, value, price::float8 AS price, (stock > 0) AS in_stock FROM product_variants
      WHERE product_id=$1 ORDER BY name, created_at, value`,
    [productId],
  );
  return rows as Array<Record<string, unknown>>;
}

// ── Create ────────────────────────────────────────────────────────────────────

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The seller's business when there is exactly one (a profile page names the seller, not the business). */
async function primaryBusinessOf(sellerId: string): Promise<string | null> {
  return soleBusinessOf(sellerId);
}

/**
 * Finds a priced item (service, package, best seller…) by its title in the
 * seller's own website content: published sites, Business profiles and the
 * profile's business sections. Returns the price text shown to buyers, or
 * null when the seller never offered such an item (requests for made-up
 * items are refused). Cars, flats and animals for sale are enquiry-only
 * (Transport F-005, Construction F-005, Agriculture F-008): their sections are
 * never searched, so they cannot become priced, payable requests (seventh
 * review, 2026-12-10).
 */
const ENQUIRY_ONLY_SECTIONS: ReadonlySet<string> = new Set(['vehicles_for_sale', 'properties', 'animals']);
export async function findWebsiteItem(sellerId: string, title: string, scope: { showroomId?: string | null; businessId?: string | null }, prefer: Array<(item: Record<string, unknown>) => boolean> = []): Promise<{ priceText: string | null; item: Record<string, unknown> } | null> {
  const sources: unknown[] = [];
  const { rows: sites } = await pool.query<{ sections: unknown }>(
    `SELECT sections FROM showrooms WHERE owner_id=$1 AND status='published' AND ($2::uuid IS NULL OR id=$2) AND ($3::uuid IS NULL OR business_id=$3)`,
    [sellerId, scope.showroomId ?? null, scope.businessId ?? null],
  );
  sources.push(...sites.map((r) => r.sections));
  if (!scope.showroomId) {
    const { rows: biz } = await pool.query<{ business_sections: unknown }>(
      `SELECT business_sections FROM businesses WHERE owner_id=$1 AND ($2::uuid IS NULL OR id=$2)`,
      [sellerId, scope.businessId ?? null],
    );
    sources.push(...biz.map((r) => r.business_sections));
    const { rows: profile } = await pool.query<{ business_sections: unknown }>('SELECT business_sections FROM user_profiles WHERE user_id=$1', [sellerId]);
    sources.push(...profile.map((r) => r.business_sections));
  }
  const wanted = title.trim().toLowerCase();
  // Every item with this name, in order: the same name can sit on two sites or in two sections.
  const found: Array<{ priceText: string | null; item: Record<string, unknown> }> = [];
  const visit = (node: unknown, depth: number): void => {
    if (found.length >= 50 || depth > 8 || node === null || node === undefined) return;
    if (typeof node === 'string') {
      if (depth === 0 && node.trim().startsWith('[')) { try { visit(JSON.parse(node), depth + 1); } catch { /* not JSON */ } }
      return;
    }
    if (Array.isArray(node)) { node.forEach((child) => visit(child, depth + 1)); return; }
    if (typeof node !== 'object') return;
    const item = node as Record<string, unknown>;
    if (typeof item.type === 'string' && ENQUIRY_ONLY_SECTIONS.has(item.type)) return;
    const name = typeof item.name === 'string' ? item.name : typeof item.title === 'string' ? item.title : null;
    if (name && name.trim().toLowerCase() === wanted && ('price' in item || 'cta' in item)) {
      found.push({ priceText: typeof item.price === 'string' || typeof item.price === 'number' ? String(item.price).slice(0, 60) : null, item });
      return;
    }
    Object.values(item).forEach((child) => visit(child, depth + 1));
  };
  sources.forEach((source) => visit(source, 0));
  // The first test that an item passes decides.
  for (const test of prefer) { const hit = found.find((f) => test(f.item)); if (hit) return hit; }
  return found[0] ?? null;
}

/**
 * POST /api/direct-orders/requests — request a website item that is not a
 * catalogue product. Guests welcome. No price is taken: the seller sets it.
 */
router.post('/requests', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const itemTitle = text(body.item_title, 200);
  const buyerName = text(body.buyer_name, 200);
  const buyerPhone = text(body.buyer_phone, 30);
  const buyerEmail = text(body.buyer_email, 320)?.toLowerCase() ?? null;
  if (!itemTitle) { apiError.validationError(res, 'Choose an item to request'); return; }
  if (body.amount === undefined && body.quantity !== undefined && (!Number.isFinite(Number(body.quantity)) || Number(body.quantity) <= 0)) { apiError.validationError(res, 'A valid quantity is required'); return; }
  if (!buyerName) { apiError.validationError(res, 'Your name is required'); return; }
  if (!buyerPhone || !PHONE_RE.test(buyerPhone)) { apiError.validationError(res, 'A valid phone number is required'); return; }
  if (!buyerEmail || !EMAIL_RE.test(buyerEmail)) { apiError.validationError(res, 'A valid email address is required'); return; }
  const deliveryAddress = body.delivery_address === undefined ? null : text(body.delivery_address, 2000);
  const notes = body.notes === undefined ? null : text(body.notes, 2000);

  try {
    // Who sells it: the website's owner, the business's owner, or the named seller.
    let sellerId: string | null = null;
    let businessId: string | null = null;
    let showroomId: string | null = null;
    if (typeof body.showroom_id === 'string' && UUID_RE.test(body.showroom_id)) {
      const { rows } = await pool.query(`SELECT id, owner_id, business_id FROM showrooms WHERE id=$1 AND status='published'`, [body.showroom_id]);
      if (!rows.length) { apiError.notFound(res, 'This website is not available'); return; }
      ({ id: showroomId, owner_id: sellerId, business_id: businessId } = rows[0]);
    } else if (typeof body.business_id === 'string' && UUID_RE.test(body.business_id)) {
      const { rows } = await pool.query('SELECT id, owner_id FROM businesses WHERE id=$1', [body.business_id]);
      if (!rows.length) { apiError.notFound(res, 'This business is not available'); return; }
      ({ id: businessId, owner_id: sellerId } = rows[0]);
    } else if (typeof body.seller_id === 'string' && UUID_RE.test(body.seller_id)) {
      const { rows } = await pool.query('SELECT id FROM users WHERE id=$1 AND deleted_at IS NULL', [body.seller_id]);
      if (!rows.length) { apiError.notFound(res, 'This seller is not available'); return; }
      sellerId = rows[0].id;
      businessId = await primaryBusinessOf(sellerId!);
    } else { apiError.validationError(res, 'showroom_id, business_id or seller_id is required'); return; }
    if (!sellerId) { apiError.notFound(res, 'This seller is not available'); return; }
    if (req.user?.id === sellerId) { apiError.validationError(res, 'You cannot order from your own business'); return; }
    if (businessId) {
      const access = await getBusinessSubscriptionAccess(businessId);
      if (rejectViewGate(res, businessViewGate(access, req), 'This business is not available')) return;
    }

    // Of two items with the same name, the one the buyer saw: with picks (size, colour), the one whose
    // choices accept them; without, the one that has no choices.
    const sentPicks = !!body.choices && typeof body.choices === 'object' && !Array.isArray(body.choices) && Object.keys(body.choices).length > 0;
    const fits = (candidate: Record<string, unknown>) => {
      const fit = checkChoices(candidate, body.choices);
      return !('error' in fit) && (fit.choices.length > 0) === sentPicks;
    };
    // The price the buyer saw only picks between items of the same name, such as "Basic" in two price lists;
    // the price that is recorded is always the website's own.
    const seenPrice = text(body.listed_price, 60);
    // A plan shows its period after the price ("3,000 ETB/month").
    const showsPrice = (candidate: Record<string, unknown>, seen: string) => {
      const price = String(candidate.price ?? '').trim();
      return price !== '' && (seen === price || (seen.startsWith(price) && seen.slice(price.length).trim() === String(candidate.period ?? '').trim()));
    };
    const item = await findWebsiteItem(sellerId, itemTitle, { showroomId, businessId: showroomId ? null : businessId }, [(candidate) => fits(candidate) && seenPrice !== null && showsPrice(candidate, seenPrice), fits]);
    if (!item) { apiError.notFound(res, 'This item is not offered by the seller'); return; }
    // The unit, minimum, availability and repeat the owner set on the item (Agriculture audit F-002 to F-005, F-009).
    const [unitsOn, repeatsOn, lotsOn] = await Promise.all([
      isEnabled('farm_units', req.user?.id ?? null), isEnabled('repeat_orders', req.user?.id ?? null), isEnabled('export_lots', req.user?.id ?? null)]);
    const terms = requestTerms(body, itemRules(item.item), { units: unitsOn, repeats: repeatsOn, exportLots: lotsOn });
    if ('error' in terms) {
      if (terms.status === 409) res.status(409).json({ error: terms.error, code: terms.code });
      else apiError.validationError(res, terms.error);
      return;
    }
    const quantity = terms.quantity;
    // Size, colour or other choices the item lists (reference-sites review, Dec 2026).
    let requestTitle = itemTitle;
    let listedPrice = item.priceText;
    if (await isEnabled('item_choices', req.user?.id ?? null)) {
      const picked = checkChoices(item.item, body.choices);
      if ('error' in picked) { apiError.validationError(res, picked.error); return; }
      requestTitle = titleWithChoices(itemTitle, picked.choices);
      // Price per size (owner decision 11 Dec 2026): the price the owner set for the picked size, from the saved item.
      listedPrice = priceForPicks(itemChoiceLists(item.item), Object.fromEntries(picked.choices.map((c) => [c.label, c.value]))) ?? listedPrice;
    }

    const token = crypto.randomBytes(32).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO orders (product_id, seller_id, business_id, product_title, listed_price_text, product_type, quantity, unit_price, total_price, currency,
                           buyer_id, buyer_name, buyer_phone, buyer_email, delivery_address, notes,
                           status, payment_provider, access_token_hash, payment_expires_at, amount, unit, deliveries, job_details)
       VALUES (NULL,$1,$2,$3,$4,'service',$5,NULL,0,'ETB',$6,$7,$8,$9,$10,$11,'requested','direct',$12, NOW() + make_interval(days => $13), $14, $15, $16, $17)
       RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [sellerId, businessId, requestTitle, listedPrice, quantity, req.user?.id ?? null, buyerName, buyerPhone, buyerEmail,
        deliveryAddress, notes, hashToken(token), PAYMENT_WINDOW_DAYS, terms.amount, terms.unit, terms.deliveries, terms.details],
    );
    const order = rows[0] as Record<string, unknown>;
    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link, ...(await sellerPaymentDetails(businessId)) });

    const listed = listedPrice ? ` (listed as ${listedPrice})` : '';
    const what = terms.details ? `${requestTitle} (${describeFarm(terms.details) || `${quantity}×`})` : `${quantity}× ${requestTitle}`;
    const per = terms.unit ? ` Set the price per ${terms.unit} to confirm it${terms.deliveries ? `; the total counts all ${terms.deliveries} deliveries` : ''}.` : ' Set the price to confirm it.';
    void notifyUser(sellerId, `New request: ${itemTitle}`, `${buyerName} requested ${what}${listed}.${per}`, '/orders');
    void emailUser(sellerId, `New request: ${itemTitle}`,
      `<p>${escapeHtml(buyerName)} requested ${escapeHtml(what)}${escapeHtml(listed)}.${escapeHtml(per)}</p><p>Open Orders in NodBusiness to set the price and confirm it, or decline it. Requests without an answer expire after ${PAYMENT_WINDOW_DAYS} days.</p>`);
    void emailBuyer(order, `Request sent: ${itemTitle}`,
      `<p>Thank you, ${escapeHtml(buyerName)}. The seller will confirm the price of ${escapeHtml(itemTitle)}. You will then pay them directly.</p>
       <p><a href="${escapeHtml(link)}">View your request</a></p>
       <p>Keep this link private: anyone with it can see your request.</p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Order request failed');
    apiError.serverError(res, 'Could not send the request');
  }
});

// ── Room booking: a request for dates, checked against availability ────────────

/** Stops two guests getting the last room: thrown inside the booking transaction. */
class RoomsUnavailableError extends Error {
  constructor(public nights: string[]) { super('Not available'); }
}

router.post('/bookings', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const buyerName = text(body.buyer_name, 200);
  const buyerPhone = text(body.buyer_phone, 30);
  const buyerEmail = text(body.buyer_email, 320)?.toLowerCase() ?? null;
  const notes = body.notes === undefined ? null : text(body.notes, 2000);
  if (typeof body.room_type_id !== 'string' || !UUID_RE.test(body.room_type_id)) { apiError.validationError(res, 'Choose a room'); return; }
  if (!buyerName) { apiError.validationError(res, 'Your name is required'); return; }
  if (!buyerPhone || !PHONE_RE.test(buyerPhone)) { apiError.validationError(res, 'A valid phone number is required'); return; }
  if (!buyerEmail || !EMAIL_RE.test(buyerEmail)) { apiError.validationError(res, 'A valid email address is required'); return; }

  try {
    const { rows: [room] } = await pool.query(
      `SELECT r.id, r.business_id, r.kind, r.name, r.price_per_night, r.currency, r.max_guests, r.units, b.owner_id,
              r.self_drive, r.driver_price_per_day, r.deposit_amount, r.licence_required, r.min_days, r.delivery_offered
         FROM room_types r JOIN businesses b ON b.id = r.business_id WHERE r.id = $1 AND r.active`,
      [body.room_type_id],
    );
    if (!room) { apiError.notFound(res, 'This room is not available'); return; }
    if (req.user?.id === room.owner_id) { apiError.validationError(res, 'You cannot book your own business'); return; }
    const access = await getBusinessSubscriptionAccess(room.business_id);
    if (rejectViewGate(res, businessViewGate(access, req), 'This business is not available')) return;
    if (!await takesBookingsFor(access, room.kind === 'room' ? 'rooms' : 'rentals')) { apiError.notFound(res, 'This room is not available'); return; }
    const stay = validateStay(body as never, room);
    if ('error' in stay) { apiError.validationError(res, stay.error); return; }
    // A vehicle rented by the day (Hospitality audit F-005): same calendar, its own words.
    // A machine hired by the day (Construction audit F-008): with or without an operator, delivered to the site.
    const machine = room.kind === 'equipment';
    const car = room.kind === 'vehicle' || machine;
    if (car && !(await isEnabled('rentals_by_day', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Rentals are not available right now', code: 'FEATURE_OFF' }); return;
    }
    if (machine && !(await isEnabled('equipment_hire', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Equipment hire is not available right now', code: 'FEATURE_OFF' }); return;
    }
    const per = car ? 'day' : 'night';
    // With a driver or self-drive, a deposit and a licence rule (Transport audit F-004).
    let transport: Details | null = null;
    let job: JobDetails | null = null;
    let driverPrice = 0;
    if (machine) {
      // The operator is the machine's "driver": with_operator maps to the same rental choice.
      if (body.with_operator !== undefined) body.with_driver = body.with_operator;
      const delivery = equipmentDelivery(body, !!room.delivery_offered);
      if ('error' in delivery) { apiError.validationError(res, delivery.error); return; }
      job = delivery.details;
    }
    if (car && (await isEnabled('rental_options', req.user?.id ?? null))) {
      const options: RentalOptions = {
        self_drive: room.self_drive !== false,
        driver_price_per_day: room.driver_price_per_day === null ? null : Number(room.driver_price_per_day),
        deposit_amount: room.deposit_amount === null ? null : Number(room.deposit_amount),
        licence_required: !!room.licence_required,
      };
      const choice = rentalChoice(body, options);
      if ('error' in choice) { apiError.validationError(res, machine ? choice.error.replace('self-drive only', 'hired without an operator only').replace('comes with a driver', 'comes with an operator').replace('self-drive or with a driver', 'with or without an operator').replace('the driver has a valid driving licence', 'your operator holds a valid licence') : choice.error); return; }
      if (machine) {
        job = { ...job, with_operator: choice.withDriver, deposit: options.deposit_amount, licence_confirmed: choice.details.licence_confirmed as boolean | null };
      } else transport = choice.details;
      if (choice.withDriver) driverPrice = Number(options.driver_price_per_day);
    }

    const price = Number(room.price_per_night) + driverPrice;
    const total = Math.round(price * stay.nights * stay.rooms * 100) / 100;
    const title = `${String(room.name)}${driverPrice ? (machine ? ' with operator' : ' with driver') : ''} · ${stay.nights} ${per}${stay.nights === 1 ? '' : 's'}`;
    const token = crypto.randomBytes(32).toString('base64url');
    const confirm = guestConfirmation(req.user?.id ?? null);
    const client = await pool.connect();
    let order: Record<string, unknown>;
    try {
      await client.query('BEGIN');
      // One booking at a time per room type: the second waits, then sees the first.
      await client.query('SELECT id FROM room_types WHERE id = $1 FOR UPDATE', [room.id]);
      const nights = await nightlyAvailability(client as never, room.id, room.units, stay.checkIn, stay.checkOut);
      const short = nights.filter((n) => n.free < stay.rooms).map((n) => n.night);
      if (short.length) throw new RoomsUnavailableError(short);
      await checkContactHolds(client, room.business_id, contactOf({ buyerEmail, buyerPhone }, req.user?.id ?? null), stay.rooms);
      const { rows } = await client.query(
        `INSERT INTO orders (product_id, seller_id, business_id, product_title, listed_price_text, product_type, quantity, unit_price, total_price, currency,
                             buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider, access_token_hash, payment_expires_at,
                             room_type_id, check_in, check_out, nights, guests, rooms, transport_details, job_details)
         VALUES (NULL,$1,$2,$3,$4,$21,$5,$6,$7,$8,$9,$10,$11,$12,$13,'requested','direct',$14, NOW() + make_interval(hours => $15),
                 $16,$17,$18,$19,$20,$5,$22,$23)
         RETURNING ${PUBLIC_ORDER_COLUMNS}`,
        [room.owner_id, room.business_id, title, `${price.toLocaleString('en-US')} ${String(room.currency)} / ${per}`, stay.rooms, price, total, room.currency,
          req.user?.id ?? null, buyerName, buyerPhone, buyerEmail, notes, hashToken(token), ROOM_REQUEST_HOLD_HOURS,
          room.id, stay.checkIn, stay.checkOut, stay.nights, stay.guests, car ? 'rental' : 'room', transport, job],
      );
      order = await markUnconfirmed(client, rows[0] as Record<string, unknown>, confirm);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      if (err instanceof HoldLimitError) { res.status(429).json(holdLimitBody(err)); return; }
      if (err instanceof RoomsUnavailableError) {
        res.status(409).json({ error: `Not available on: ${err.nights.join(', ')}`, code: 'ROOMS_UNAVAILABLE', nights: err.nights });
        return;
      }
      throw err;
    } finally {
      client.release();
    }

    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link, ...(await sellerPaymentDetails(room.business_id)) });

    const when = `${stay.checkIn} to ${stay.checkOut}`;
    const amount = `${total.toLocaleString('en-US')} ${String(room.currency)}`;
    const unit = machine ? 'machine' : car ? 'vehicle' : 'room';
    const rentalNote = [describeTransport(transport), describeJob(job)].filter(Boolean).join(' · ');
    const tellOwner = !order.unconfirmed_until;
    if (tellOwner) void notifyUser(room.owner_id, `New ${car ? 'rental' : 'booking'} request: ${String(room.name)}`, `${buyerName} asks for ${stay.rooms} ${unit}${stay.rooms === 1 ? '' : 's'}, ${when} (${amount}${rentalNote ? `, ${rentalNote}` : ''}). Confirm within ${ROOM_REQUEST_HOLD_HOURS} hours.`, '/orders');
    if (tellOwner) void emailUser(room.owner_id, `New booking request: ${String(room.name)}`,
      `<p>${escapeHtml(buyerName)} asks for ${stay.rooms}× ${escapeHtml(room.name)} from ${escapeHtml(stay.checkIn)} to ${escapeHtml(stay.checkOut)} (${stay.nights} ${per}${stay.nights === 1 ? '' : 's'}, ${stay.guests} ${car ? 'people' : `guest${stay.guests === 1 ? '' : 's'}`}): ${escapeHtml(amount)}.</p>
       ${rentalNote ? `<p>${escapeHtml(rentalNote)}</p>` : ''}<p>The ${unit}s are held for ${ROOM_REQUEST_HOLD_HOURS} hours. Open Orders in NodBusiness to confirm the price or decline.</p>`);
    void emailGuestBooking(order, confirm.code, `Booking request sent: ${String(room.name)}`,
      `<p>Thank you, ${escapeHtml(buyerName)}. Your request for ${escapeHtml(room.name)} from ${escapeHtml(stay.checkIn)} to ${escapeHtml(stay.checkOut)} is held for ${ROOM_REQUEST_HOLD_HOURS} hours while the ${car ? 'business' : 'hotel'} confirms it. You will then pay the ${car ? 'business' : 'hotel'} directly.</p>
       ${job?.deposit ? `<p>A deposit of ${escapeHtml(Number(job.deposit).toLocaleString('en-US'))} ${escapeHtml(room.currency)} is paid before the hire and returned with the machine.</p>` : ''}${job?.deliver_to_site ? '<p>The business will tell you the price of delivery to your site.</p>' : ''}
       ${transport?.deposit ? `<p>A deposit of ${escapeHtml(Number(transport.deposit).toLocaleString('en-US'))} ${escapeHtml(room.currency)} is paid at pick-up and returned with the vehicle.</p>` : ''}${transport?.licence_confirmed ? '<p>Bring the driver\'s valid driving licence and ID to pick-up.</p>' : ''}
       <p><a href="${escapeHtml(confirmLink(link, confirm.code))}">View your booking</a></p>
       <p>Keep this link private: anyone with it can see your booking.</p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Room booking failed');
    apiError.serverError(res, 'Could not send the booking request');
  }
});

// ── Tour seats on a departure date (Hospitality & Tourism audit F-002) ────────

/** Stops two travellers getting the last seats: thrown inside the booking transaction. */
class SeatsUnavailableError extends Error {
  constructor(public left: number) { super('Not enough seats'); }
}

/**
 * POST /tour-bookings — { departure_id, people, buyer_name, buyer_phone, buyer_email, notes? }.
 * A request for seats, held for 48 hours while the operator confirms (like a room request);
 * the total is the price per person × people. Then it is paid to the operator directly.
 */
router.post('/tour-bookings', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (typeof body.departure_id !== 'string' || !UUID_RE.test(body.departure_id)) { apiError.validationError(res, 'Choose a departure date'); return; }
  const people = Number(body.people);
  if (!Number.isInteger(people) || people < 1 || people > MAX_PEOPLE_PER_BOOKING) { apiError.validationError(res, `Book 1 to ${MAX_PEOPLE_PER_BOOKING} people`); return; }
  const contact = buyerContact(res, body);
  if (!contact) return;
  try {
    if (!(await isEnabled('tour_departures', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Tour bookings are not available right now', code: 'FEATURE_OFF' }); return;
    }
    const { rows: [dep] } = await pool.query(
      `SELECT d.id, d.seats, d.active AS dep_active, to_char(d.start_date, 'YYYY-MM-DD') AS start_date,
              t.id AS tour_id, t.name, t.days, t.price_per_person, t.currency, t.active, t.business_id, b.owner_id
         FROM tour_departures d JOIN tours t ON t.id = d.tour_id JOIN businesses b ON b.id = t.business_id WHERE d.id = $1`,
      [body.departure_id],
    );
    if (!dep || !dep.active || !dep.dep_active) { apiError.notFound(res, 'This departure is not available'); return; }
    if (req.user?.id === dep.owner_id) { apiError.validationError(res, 'You cannot book your own business'); return; }
    const access = await getBusinessSubscriptionAccess(dep.business_id);
    if (rejectViewGate(res, businessViewGate(access, req), 'This business is not available')) return;
    if (!await takesBookingsFor(access, 'tours')) { apiError.notFound(res, 'This departure is not available'); return; }
    const todayAddis = new Intl.DateTimeFormat('en-CA', { timeZone: BOOKING_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    if (dep.start_date <= todayAddis) { apiError.validationError(res, 'This departure has already left'); return; }

    const price = Number(dep.price_per_person);
    const total = Math.round(price * people * 100) / 100;
    const pretty = new Date(`${dep.start_date}T12:00:00+03:00`).toLocaleDateString('en-GB', { timeZone: BOOKING_TIME_ZONE, day: 'numeric', month: 'short', year: 'numeric' });
    const title = `${String(dep.name)} · ${pretty} · ${people} ${people === 1 ? 'person' : 'people'}`;
    const token = crypto.randomBytes(32).toString('base64url');
    const confirm = guestConfirmation(req.user?.id ?? null);
    const client = await pool.connect();
    let order: Record<string, unknown>;
    try {
      await client.query('BEGIN');
      // One booking at a time per departure: the second waits, then counts the first.
      await client.query('SELECT id FROM tour_departures WHERE id = $1 FOR UPDATE', [dep.id]);
      const [now] = (await departuresFor(client as never, [dep.tour_id], false)).filter((d) => d.id === dep.id);
      if (!now || now.seats_left < people) throw new SeatsUnavailableError(now?.seats_left ?? 0);
      await checkContactHolds(client, dep.business_id, contactOf(contact, req.user?.id ?? null), people);
      const { rows } = await client.query(
        `INSERT INTO orders (product_id, seller_id, business_id, product_title, listed_price_text, product_type, quantity, unit_price, total_price, currency,
                             buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider, access_token_hash, payment_expires_at,
                             tour_departure_id, event_date, guest_count)
         VALUES (NULL,$1,$2,$3,$4,'tour',$5,$6,$7,$8,$9,$10,$11,$12,$13,'requested','direct',$14, NOW() + make_interval(hours => $15), $16, $17, $5)
         RETURNING ${PUBLIC_ORDER_COLUMNS}`,
        [dep.owner_id, dep.business_id, title, `${price.toLocaleString('en-US')} ${String(dep.currency)} per person`, people, price, total, dep.currency,
          req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail, contact.notes, hashToken(token), ROOM_REQUEST_HOLD_HOURS,
          dep.id, dep.start_date],
      );
      order = await markUnconfirmed(client, rows[0] as Record<string, unknown>, confirm);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      if (err instanceof HoldLimitError) { res.status(429).json(holdLimitBody(err)); return; }
      if (err instanceof SeatsUnavailableError) {
        res.status(409).json({ error: err.left ? `Only ${err.left} seat${err.left === 1 ? '' : 's'} left on this date` : 'This date is full', code: 'SEATS_UNAVAILABLE', seats_left: err.left });
        return;
      }
      throw err;
    } finally {
      client.release();
    }

    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link, ...(await sellerPaymentDetails(dep.business_id)) });
    const amount = `${total.toLocaleString('en-US')} ${String(dep.currency)}`;
    const tellOwner = !order.unconfirmed_until;
    if (tellOwner) void notifyUser(dep.owner_id, `New tour booking: ${String(dep.name)}`, `${contact.buyerName} asks for ${people} seat${people === 1 ? '' : 's'} on ${pretty} (${amount}). Confirm within ${ROOM_REQUEST_HOLD_HOURS} hours.`, '/orders');
    if (tellOwner) void emailUser(dep.owner_id, `New tour booking: ${String(dep.name)}`,
      `<p>${escapeHtml(contact.buyerName)} asks for <strong>${people}</strong> seat${people === 1 ? '' : 's'} on ${escapeHtml(dep.name)}, leaving <strong>${escapeHtml(pretty)}</strong>: ${escapeHtml(amount)}.</p>
       <p>The seats are held for ${ROOM_REQUEST_HOLD_HOURS} hours. Open Orders in NodBusiness to confirm the price or decline.</p>`);
    void emailGuestBooking(order, confirm.code, `Tour booking request sent: ${String(dep.name)}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. Your ${people} seat${people === 1 ? '' : 's'} on ${escapeHtml(dep.name)} (${escapeHtml(pretty)}) are held for ${ROOM_REQUEST_HOLD_HOURS} hours while the operator confirms. You will then pay the operator directly.</p>
       <p><a href="${escapeHtml(confirmLink(link, confirm.code))}">View your booking</a></p>
       <p>Keep this link private: anyone with it can see your booking.</p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Tour booking failed');
    apiError.serverError(res, 'Could not send the booking request');
  }
});

// ── Buy: one product, or a whole cart from one shop ──────────────────────────

/** Which Business & Commerce checkout features are on for this buyer (flags, audit 2026-11-27). */
async function checkoutFeatures(userId: string | null): Promise<CheckoutFeatures & { multiItem: boolean }> {
  const [coupons, variants, delivery, multiItem] = await Promise.all([
    isEnabled('checkout_coupons', userId), isEnabled('product_variants', userId),
    isEnabled('checkout_delivery', userId), isEnabled('multi_item_checkout', userId),
  ]);
  return { coupons, variants, delivery, multiItem };
}

function sendCheckoutError(res: Response, err: CheckoutError): void {
  res.status(err.status).json({ error: err.message, code: err.code });
}

/** Buyer contact fields shared by single and cart orders; null with the response sent when invalid. */
function buyerContact(res: Response, body: Record<string, unknown>) {
  const buyerName = text(body.buyer_name, 200);
  const buyerPhone = text(body.buyer_phone, 30);
  const buyerEmail = text(body.buyer_email, 320)?.toLowerCase() ?? null;
  if (!buyerName) { apiError.validationError(res, 'Your name is required'); return null; }
  if (!buyerPhone || !PHONE_RE.test(buyerPhone)) { apiError.validationError(res, 'A valid phone number is required'); return null; }
  if (!buyerEmail || !EMAIL_RE.test(buyerEmail)) { apiError.validationError(res, 'A valid email address is required'); return null; }
  const deliveryAddress = body.delivery_address === undefined ? null : text(body.delivery_address, 2000);
  const notes = body.notes === undefined ? null : text(body.notes, 2000);
  return { buyerName, buyerPhone, buyerEmail, deliveryAddress, notes };
}

/**
 * Prices, checks the seller can be paid, and stores one order with its line
 * items and stock holds. Shared by POST / (one product) and POST /cart.
 */
async function createDirectOrder(req: Request, res: Response, body: Record<string, unknown>, input: CheckoutInput): Promise<void> {
  const contact = buyerContact(res, body);
  if (!contact) return;
  // Optional Idempotency-Key (audit NB-047; guests: DECISIONS 2026-12-09 App
  // batch, decision 9): a retry gets the order the first request made. A
  // signed-in buyer's key is scoped to them; a guest key (32+ characters) is
  // scoped to guest orders, honoured for 24 hours, and must come with the
  // same email, first product and number of units.
  const idempotency = readIdempotencyKey(req);
  if (!idempotency.ok) { apiError.validationError(res, idempotency.error); return; }
  const idempotencyKey = idempotency.key;
  const guestKey = idempotency.scope === 'guest';
  const productId = String(input.lines[0]?.product_id ?? '');
  const quantity = input.lines.reduce((n, l) => n + (l.quantity === undefined ? 1 : Number(l.quantity)), 0);
  const buyerEmail = contact.buyerEmail;
  /**
   * Answers with the order this key already made, if any. The private link of
   * an order made with a key is derived from the key and the order id, so the
   * replay returns it again; an order whose stored hash does not match (made
   * before links were derived) answers access_token null, as before.
   */
  const replay = async (): Promise<boolean> => {
    if (!idempotencyKey) return false;
    const { rows } = guestKey
      ? await pool.query(
        `SELECT ${PUBLIC_ORDER_COLUMNS}, payment_provider, access_token_hash FROM orders WHERE buyer_id IS NULL AND idempotency_key=$1`,
        [idempotencyKey],
      )
      : await pool.query(
        `SELECT ${PUBLIC_ORDER_COLUMNS}, payment_provider, access_token_hash FROM orders WHERE buyer_id=$1 AND idempotency_key=$2`,
        [req.user!.id, idempotencyKey],
      );
    const existing = rows[0] as Record<string, unknown> | undefined;
    if (!existing) return false;
    if (guestKey && guestKeyExpired(existing.created_at)) {
      // Past the 24-hour window: free the key so this request makes a new order.
      await pool.query(
        `UPDATE orders SET idempotency_key=NULL WHERE id=$1 AND buyer_id IS NULL AND idempotency_key=$2`,
        [existing.id, idempotencyKey],
      );
      return false;
    }
    if (!sameOrderRequest(existing, { productId, quantity, paymentProvider: 'direct', ...(guestKey ? { buyerEmail: buyerEmail ?? '' } : {}) })) {
      apiError.validationError(res, KEY_REUSED_MESSAGE); return true;
    }
    const { payment_provider: _provider, access_token_hash: storedHash, ...existingOrder } = existing;
    const derived = deriveOrderLinkToken(idempotencyKey, String(existing.id));
    const token = storedHash === hashToken(derived) ? derived : null;
    res.status(201).set('Idempotent-Replayed', 'true').json({
      order: publicOrder(existingOrder), access_token: token, order_url: token ? orderUrl(token) : null,
      ...(await sellerPaymentDetails(existingOrder.business_id as string | null)),
    });
    return true;
  };
  let orderId: string | null = null;
  try {
    if (await replay()) return;
    const features = await checkoutFeatures(req.user?.id ?? null);
    const priced = await priceCheckout(input, features, req.user?.id ?? null);
    await assertDeliveryChosen(priced, features);
    if (priced.businessId) {
      const access = await getBusinessSubscriptionAccess(priced.businessId);
      if (rejectViewGate(res, businessViewGate(access, req), 'This product is not available')) return;
    }
    const details = await sellerPaymentDetails(priced.businessId);
    if (!(details.payment_accounts as unknown[]).length) {
      res.status(409).json({ error: 'This seller has not added payment details yet. Contact them to arrange payment.', code: 'NO_PAYMENT_ACCOUNTS' });
      return;
    }
    if (priced.deliveryMethod === 'delivery' && !contact.deliveryAddress) { apiError.validationError(res, 'Add your delivery address'); return; }

    // Creator partnership links attribute a one-product sale (decision §1).
    let partner: Awaited<ReturnType<typeof resolvePartnerAttribution>> = null;
    if (priced.lines.length === 1) {
      try { partner = await resolvePartnerAttribution(body.partnership_code, priced.lines[0].productId, req.user?.id ?? ''); }
      catch (err) { apiError.validationError(res, err instanceof Error ? err.message : 'Invalid partnership link'); return; }
    }

    const single = priced.lines.length === 1 ? priced.lines[0] : null;
    const title = orderTitle(priced.lines);
    // With a key, the order id is chosen here so the link token can be derived
    // from the key and the id (a replay recomputes it); otherwise it is random.
    const newOrderId = crypto.randomUUID();
    const token = idempotencyKey ? deriveOrderLinkToken(idempotencyKey, newOrderId) : crypto.randomBytes(32).toString('base64url');
    const client = await pool.connect();
    let order: Record<string, unknown>;
    try {
      await client.query('BEGIN');
      await reserveCouponUse(client, priced.coupon?.id);
      const { rows } = await client.query(
        `INSERT INTO orders (id, product_id, seller_id, business_id, product_title, quantity, unit_price, total_price, currency,
                             buyer_id, buyer_name, buyer_phone, buyer_email, delivery_address, notes,
                             status, payment_provider, access_token_hash, payment_expires_at,
                             profile_partnership_id, profile_owner_id, profile_commission_rate, profile_eligible_subtotal,
                             subtotal, discount_amount, coupon_id, coupon_code, delivery_method, delivery_zone_id, delivery_zone_name,
                             delivery_fee, variant_id, variant_label, item_count, idempotency_key)
         VALUES ($33,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'awaiting_payment','direct',$15, NOW() + make_interval(days => $16),
                 $17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32)
         RETURNING ${PUBLIC_ORDER_COLUMNS}`,
        [priced.lines[0].productId, priced.sellerId, priced.businessId, title, priced.unitCount,
          single ? single.unitPrice : null, priced.total, priced.currency,
          req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail, contact.deliveryAddress, contact.notes,
          hashToken(token), PAYMENT_WINDOW_DAYS,
          partner?.partnershipId ?? null, partner?.profileOwnerId ?? null, partner?.rate ?? null, partner ? priced.subtotal - priced.discount : null,
          priced.subtotal, priced.discount, priced.coupon?.id ?? null, priced.coupon?.code ?? null,
          priced.deliveryMethod, priced.deliveryZone?.id ?? null, priced.deliveryZone?.name ?? null, priced.deliveryFee,
          single?.variantId ?? null, single?.variantLabel ?? null, priced.itemCount,
          idempotencyKey, newOrderId],
      );
      order = rows[0] as Record<string, unknown>;
      orderId = String(order.id);
      for (const l of priced.lines) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, variant_id, title, variant_label, quantity, unit_price, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [orderId, l.productId, l.variantId, l.title, l.variantLabel, l.quantity, l.unitPrice, l.lineTotal],
        );
      }
      await reserveOrderInventory(client, orderId, priced.lines.map((l) => ({ productId: l.productId, quantity: l.quantity, variantId: l.variantId })));
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      // A concurrent request with the same key committed first: answer with its order.
      if (isIdempotencyConflict(err) && await replay()) return;
      throw err;
    } finally {
      client.release();
    }

    const link = orderUrl(token);
    const pricing = publicPricing(priced);
    res.status(201).json({ order: { ...publicOrder(order), items: pricing.items }, pricing, access_token: token, order_url: link, ...details });

    const summary = priced.lines.map((l) => `${l.quantity}× ${l.title}${l.variantLabel ? ` (${l.variantLabel})` : ''}`).join(', ');
    const extras = [priced.discount ? `discount ${priced.discount} (${priced.coupon?.code})` : '', priced.deliveryMethod === 'delivery' ? `delivery to ${priced.deliveryZone?.name} ${priced.deliveryFee}` : priced.deliveryMethod === 'pickup' ? 'pickup' : ''].filter(Boolean).join(', ');
    void notifyUser(priced.sellerId, `New order: ${title}`, `${contact.buyerName} ordered ${summary} and will pay you directly.`, '/orders');
    void emailUser(priced.sellerId, `New order: ${title}`,
      `<p>${escapeHtml(contact.buyerName)} ordered ${escapeHtml(summary)}${extras ? ` (${escapeHtml(extras)})` : ''}. Total ${priced.total} ${escapeHtml(priced.currency)}.</p><p>They will pay you directly. Confirm the payment in your Orders once you receive it.</p>`);
    void emailBuyer(order, `Your order: ${title}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. Your total is ${priced.total} ${escapeHtml(priced.currency)}. Pay the seller directly using the details on your order page, then tap "I've paid".</p>
       <p><a href="${escapeHtml(link)}">View your order and payment details</a></p>
       <p>Keep this link private: anyone with it can see your order. Unpaid orders expire after ${PAYMENT_WINDOW_DAYS} days.</p>`);
  } catch (err) {
    if (err instanceof CheckoutError) { sendCheckoutError(res, err); return; }
    if (err instanceof InventoryUnavailableError) { apiError.validationError(res, 'Some items just sold out. Refresh and try again.'); return; }
    logger.error({ err: (err as Error).message, orderId }, 'Direct order creation failed');
    apiError.serverError(res, 'Could not place the order');
  }
}

/** POST / — buy one product: { product_id, variant_id?, quantity, coupon_code?, delivery_method?, delivery_zone_id?, buyer_* }. */
router.post('/', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  await createDirectOrder(req, res, body, {
    lines: [{ product_id: body.product_id, variant_id: body.variant_id, quantity: body.quantity }],
    coupon_code: body.coupon_code, delivery_method: body.delivery_method, delivery_zone_id: body.delivery_zone_id,
  });
});

/**
 * POST /cart — buy several products from one shop as one order (audit F-003):
 * { items: [{ product_id, variant_id?, quantity }], coupon_code?, delivery_method?, delivery_zone_id?, buyer_* }.
 * Items from different shops are refused; the cart sends one order per shop.
 */
router.post('/cart', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  try {
    if (!(await isEnabled('multi_item_checkout', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Checking out a whole cart is not available right now. Buy items one at a time.', code: 'FEATURE_OFF' }); return;
    }
  } catch { apiError.serverError(res, 'Could not place the order'); return; }
  await createDirectOrder(req, res, body, {
    lines: Array.isArray(body.items) ? body.items as LineInput[] : [],
    coupon_code: body.coupon_code, delivery_method: body.delivery_method, delivery_zone_id: body.delivery_zone_id,
  });
});

const quoteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 120, skip: () => isDev, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});

/**
 * POST /quote — the full price before ordering (items, discount, delivery fee,
 * total), so the buyer sees every cost up front (Baymard: extra costs are the
 * top reason to abandon). Same body as POST / or POST /cart; nothing is stored.
 */
router.post('/quote', quoteLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  try {
    const features = await checkoutFeatures(req.user?.id ?? null);
    const lines = Array.isArray(body.items) ? body.items as LineInput[] : [{ product_id: body.product_id, variant_id: body.variant_id, quantity: body.quantity }];
    if (lines.length > 1 && !features.multiItem) { res.status(503).json({ error: 'Checking out a whole cart is not available right now.', code: 'FEATURE_OFF' }); return; }
    const priced = await priceCheckout({ lines, coupon_code: body.coupon_code, delivery_method: body.delivery_method, delivery_zone_id: body.delivery_zone_id }, features, req.user?.id ?? null);
    if (priced.businessId) {
      const access = await getBusinessSubscriptionAccess(priced.businessId);
      if (rejectViewGate(res, businessViewGate(access, req), 'This product is not available')) return;
    }
    res.json(publicPricing(priced));
  } catch (err) {
    if (err instanceof CheckoutError) { sendCheckoutError(res, err); return; }
    logger.error({ err: (err as Error).message }, 'checkout quote failed');
    apiError.serverError(res, 'Could not work out the price');
  }
});

// ── Order access: private link (token) or signed-in buyer/seller (id) ────────

type Access = { order: Record<string, unknown>; role: 'buyer' | 'seller' | 'admin' };

/** Line items of an order (migrate104); empty for orders placed before line items existed. */
export async function orderItems(orderId: string): Promise<Array<Record<string, unknown>>> {
  const { rows } = await pool.query(
    `SELECT product_id, variant_id, title, variant_label, quantity, unit_price::float8 AS unit_price, line_total::float8 AS line_total
       FROM order_items WHERE order_id=$1 ORDER BY created_at, id`,
    [orderId],
  );
  return rows as Array<Record<string, unknown>>;
}

/** GET /:id/items — line items for the signed-in buyer, seller or an admin. */
router.get('/:id/items', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!UUID_RE.test(req.params.id)) { apiError.notFound(res, 'Order not found'); return; }
    const access = await orderForUser(req);
    if (!access) { apiError.notFound(res, 'Order not found'); return; }
    res.json({ items: await orderItems(req.params.id) });
  } catch { apiError.serverError(res, 'Could not load the order items'); }
});

/** Stores the guest's confirmation on a new capacity booking (and its weekly series); returns the order as stored. */
async function markUnconfirmed(db: { query: typeof pool.query }, order: Record<string, unknown>, confirm: ReturnType<typeof guestConfirmation>): Promise<Record<string, unknown>> {
  if (!confirm.code) return order;
  const { rows } = await db.query(
    `UPDATE orders SET unconfirmed_until = $2, contact_code_hash = $3
      WHERE id = $1 OR (series_id IS NOT NULL AND series_id = $4) RETURNING ${PUBLIC_ORDER_COLUMNS}`,
    [order.id, confirm.until, confirm.hash, order.series_id ?? null],
  );
  return (rows.find((r) => r.id === order.id) as Record<string, unknown>) ?? order;
}

/** The business hears of a guest's booking once the guest opened the emailed link (lib/bookingHolds.ts). */
function tellOwnerConfirmed(order: Record<string, unknown>): void {
  const title = String(order.product_title);
  const who = String(order.buyer_name || 'A customer');
  void notifyUser(String(order.seller_id), `New booking: ${title}`, `${who} confirmed this booking from their email. Open Orders to answer it.`, '/orders');
  void emailUser(String(order.seller_id), `New booking: ${title}`,
    `<p>${escapeHtml(who)} booked <strong>${escapeHtml(title)}</strong> and confirmed it from their email.</p><p>Open Orders in NodBusiness to see it and answer.</p>`);
}

/** The guest's email for a new booking: with the confirmation sentence and code when they are not signed in. */
async function emailGuestBooking(order: Record<string, unknown>, code: string | null, subject: string, html: string): Promise<void> {
  if (!code || typeof order.buyer_email !== 'string' || !EMAIL_RE.test(order.buyer_email)) { await emailBuyer(order, subject, html); return; }
  const to = order.buyer_email;
  await sendConfirmationEmail(String(order.id), true, () => sendCustomEmail(to, subject, confirmSentence(code) + html), () => tellOwnerConfirmed(order));
}

const contactOf = (c: { buyerEmail: string | null; buyerPhone: string | null }, buyerId: string | null): Contact =>
  ({ email: c.buyerEmail, phone: c.buyerPhone, buyerId });

/** An open order whose hold time is over: its room, seat or time may already be someone else's. */
const lapsedHold = (order: Record<string, unknown>): boolean =>
  (!!order.payment_expires_at && new Date(String(order.payment_expires_at)).getTime() <= Date.now())
  || (!!order.unconfirmed_until && new Date(String(order.unconfirmed_until)).getTime() <= Date.now());
const HOLD_LAPSED = { error: 'This order was not confirmed in time and no longer holds its place. Ask the customer to order again.', code: 'HOLD_LAPSED' };

async function orderByToken(token: string): Promise<Record<string, unknown> | null> {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
  const { rows } = await pool.query(`SELECT ${PUBLIC_ORDER_COLUMNS}, receipt_key FROM orders WHERE access_token_hash=$1`, [hashToken(token)]);
  return (rows[0] as Record<string, unknown>) ?? null;
}

async function orderForUser(req: Request): Promise<Access | null> {
  const { rows } = await pool.query(`SELECT ${PUBLIC_ORDER_COLUMNS}, receipt_key FROM orders WHERE id=$1`, [req.params.id]);
  const order = rows[0] as Record<string, unknown> | undefined;
  if (!order) return null;
  if (isAdminWithMfa(req.user)) {
    if (req.method !== 'GET') recordAdminOverride(req, [order.buyer_id, order.seller_id]);
    return { order, role: 'admin' };
  }
  if (order.seller_id === req.user!.id) return { order, role: 'seller' };
  if (order.buyer_id === req.user!.id) return { order, role: 'buyer' };
  return null;
}

/**
 * POST /link/:token/confirm-contact — the guest opened the link in their confirmation email (lib/bookingHolds.ts).
 * The code is only in the email, so the page shown after booking cannot confirm; a POST from the page means a
 * mail scanner that opens links does not confirm either. Confirms the whole weekly series, then tells the business.
 */
router.post('/link/:token/confirm-contact', reportLimiter, async (req: Request, res: Response) => {
  const code = (req.body as Record<string, unknown> | undefined)?.code;
  if (typeof code !== 'string' || code.length < 10 || code.length > 100) { apiError.validationError(res, 'The confirmation link is not complete'); return; }
  try {
    const token = req.params.token;
    if (typeof token !== 'string' || token.length < 20 || token.length > 100) { apiError.notFound(res, 'Order not found'); return; }
    const { rows: [found] } = await pool.query(
      `SELECT id, series_id, contact_code_hash, unconfirmed_until FROM orders WHERE access_token_hash = $1`, [hashToken(token)]);
    if (!found) { apiError.notFound(res, 'Order not found'); return; }
    if (!found.unconfirmed_until) { res.json({ confirmed: true, already: true }); return; }
    const given = Buffer.from(hashCode(code), 'hex');
    const stored = Buffer.from(String(found.contact_code_hash ?? ''), 'hex');
    if (stored.length !== given.length || !crypto.timingSafeEqual(stored, given)) {
      res.status(400).json({ error: 'This confirmation link is not valid. Open the newest link in your email.', code: 'CONFIRM_CODE_INVALID' }); return;
    }
    const { rows } = await pool.query(
      `UPDATE orders SET unconfirmed_until = NULL, contact_code_hash = NULL, updated_at = NOW()
        WHERE (id = $1 OR (series_id IS NOT NULL AND series_id = $2)) AND unconfirmed_until > NOW()
          AND status NOT IN ('cancelled','expired','refunded','payment_failed')
        RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [found.id, found.series_id],
    );
    const order = rows.find((r) => r.id === found.id) as Record<string, unknown> | undefined;
    if (!order) { res.status(409).json({ ...HOLD_LAPSED, error: `This booking was not confirmed within ${UNCONFIRMED_HOLD_MINUTES} minutes, so its place was released. Please book again.` }); return; }
    res.json({ confirmed: true, order: publicOrder(order) });
    tellOwnerConfirmed(order);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'confirm booking contact failed');
    apiError.serverError(res, 'Could not confirm the booking');
  }
});

router.get('/link/:token', reportLimiter, async (req: Request, res: Response) => {
  try {
    const order = await orderByToken(req.params.token);
    if (!order) { apiError.notFound(res, 'Order not found'); return; }
    const { receipt_key: _key, ...rest } = order;
    res.set('Cache-Control', 'private, no-store');
    // A gift's code is only ever emailed; the page shows its last 4 characters and what is left (Beauty audit F-005).
    const { rows: gift } = order.product_type === 'gift'
      ? await pool.query(
        `SELECT kind, code_last4, currency, balance::float8 AS balance, visits_left, expires_at, (expires_at <= NOW()) AS expired
           FROM gift_codes WHERE order_id=$1`, [order.id])
      : { rows: [] };
    const membership = order.product_type === 'membership' ? await membershipPeriod(String(order.id)) : null;
    res.json({ order: { ...publicOrder(rest), items: await orderItems(String(order.id)) }, ...(await sellerPaymentDetails(order.business_id as string | null)), receipt_uploads: receiptUploadsAvailable(), ...(order.product_type === 'gift' ? { gift: gift[0] ?? null } : {}), ...(membership ? { membership } : {}) });
  } catch (err) { logger.error({ err: (err as Error).message }, 'direct order link view failed'); apiError.serverError(res, 'Could not load the order'); }
});

// ── Buyer reports payment ────────────────────────────────────────────────────

async function reportPayment(req: Request, res: Response, order: Record<string, unknown>): Promise<void> {
  if (!OPEN_STATES.includes(String(order.status))) { res.status(409).json({ error: `This order is ${String(order.status).replace('_', ' ')}` }); return; }
  const reference = req.body?.payment_reference === undefined || req.body.payment_reference === '' ? null : text(req.body.payment_reference, 120);
  if (req.body?.payment_reference && !reference) { apiError.validationError(res, 'Payment reference must be at most 120 characters'); return; }
  let receiptKey: string | null = null;
  if (req.file) {
    if (!receiptUploadsAvailable()) { res.status(503).json({ error: 'Receipt upload is not available. Add the transaction reference instead.', code: 'RECEIPTS_UNAVAILABLE' }); return; }
    const invalid = await validateFileBytes(req.file.buffer, req.file.mimetype);
    if (invalid) { apiError.validationError(res, invalid); return; }
    receiptKey = await uploadReceipt(String(order.id), req.file.buffer, req.file.mimetype);
  }
  const { rows } = await pool.query(
    // `prev` tells a new report from an update to one; a report in the last day counts as the reminder, because its email gives the closing time.
    `WITH prev AS (SELECT id, status FROM orders WHERE id=$1 AND status IN ('awaiting_payment','payment_reported') FOR UPDATE),
     upd AS (UPDATE orders SET status='payment_reported', payment_reported_at=NOW(),
            payment_reference=COALESCE($2, payment_reference), receipt_key=COALESCE($3, receipt_key), updated_at=NOW(),
            payment_reminder_sent_at=CASE WHEN payment_expires_at <= NOW() + make_interval(hours => $4) THEN COALESCE(payment_reminder_sent_at, NOW()) ELSE payment_reminder_sent_at END
      WHERE id IN (SELECT id FROM prev) RETURNING ${PUBLIC_ORDER_COLUMNS})
     SELECT upd.*, prev.status AS prev_status FROM upd JOIN prev USING (id)`,
    [order.id, reference, receiptKey, PAYMENT_REMINDER_HOURS],
  );
  if (!rows.length) { res.status(409).json({ error: 'Order changed; refresh and try again' }); return; }
  const { prev_status: before, ...reported } = rows[0] as Record<string, unknown>;
  res.json({ order: publicOrder(reported) });
  // Push and email once per report; a buyer adding a reference or receipt later only updates the app.
  if (before === 'awaiting_payment') void alertPaymentReported(reported);
  void notifyUser(String(order.seller_id), `Payment reported: ${String(order.product_title)}`,
    `${String(order.buyer_name || 'The buyer')} says they paid${reference ? ` (ref ${reference})` : ''}. Check your account, then confirm the payment.`, '/orders');
}

router.post('/link/:token/report-payment', reportLimiter, receiptUpload.single('receipt'), async (req: Request, res: Response) => {
  try {
    const order = await orderByToken(req.params.token);
    if (!order) { apiError.notFound(res, 'Order not found'); return; }
    await reportPayment(req, res, order);
  } catch (err) { logger.error({ err: (err as Error).message }, 'report payment failed'); apiError.serverError(res, 'Could not report the payment'); }
});

router.post('/:id/report-payment', requireAuth, receiptUpload.single('receipt'), async (req: Request, res: Response) => {
  try {
    const access = await orderForUser(req);
    if (!access || access.role === 'seller') { apiError.notFound(res, 'Order not found'); return; }
    await reportPayment(req, res, access.order);
  } catch (err) { logger.error({ err: (err as Error).message }, 'report payment failed'); apiError.serverError(res, 'Could not report the payment'); }
});

// ── Seller confirms or rejects ───────────────────────────────────────────────

router.post('/:id/confirm-payment', requireAuth, async (req: Request, res: Response) => {
  try {
    const access = await orderForUser(req);
    if (!access || access.role === 'buyer') { apiError.notFound(res, 'Order not found'); return; }
    const { rows } = await pool.query(
      // A lapsed hold no longer keeps its room, seat or time, so someone else may have it; the expiry job
      // closes it within 15 minutes (QA 24 Dec 2026, and DECISIONS 2026-12-22: the order closes after its window).
      `UPDATE orders SET status='paid', payment_confirmed_at=NOW(), updated_at=NOW()
        WHERE id=$1 AND status IN ('awaiting_payment','payment_reported') AND (payment_expires_at IS NULL OR payment_expires_at > NOW()) AND (unconfirmed_until IS NULL OR unconfirmed_until > NOW())
        RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [req.params.id],
    );
    if (!rows.length) {
      if (OPEN_STATES.includes(String(access.order.status)) && lapsedHold(access.order)) { res.status(409).json(HOLD_LAPSED); return; }
      res.status(409).json({ error: 'Only an order awaiting payment can be confirmed' }); return;
    }
    const order = rows[0] as Record<string, unknown>;
    // A coupon counts as used once, when the seller confirms the money arrived
    // (the same rule the retired online checkout followed; audit F-005).
    await pool.query(
      `WITH o AS (UPDATE orders SET coupon_counted=TRUE WHERE id=$1 AND coupon_id IS NOT NULL AND coupon_counted=FALSE RETURNING coupon_id)
       UPDATE coupons c SET usage_count=c.usage_count+1 FROM o WHERE c.id=o.coupon_id`,
      [req.params.id],
    ).catch((err: Error) => logger.error({ err: err.message, orderId: req.params.id }, 'coupon usage count failed'));
    // A gift card or package gets its code now that the money arrived (Beauty audit F-005).
    const gift = order.product_type === 'gift' ? await issueGiftCode(pool, String(order.id)) : null;
    // A membership starts now that the money arrived; if this fails, the job membership-reminders starts it.
    const member = order.product_type === 'membership'
      ? await startMembership(String(order.id)).catch((err: Error) => { logger.error({ err: err.message, orderId: order.id }, 'membership start failed'); return null; }) : null;
    const untilText = member ? ` Your membership runs until ${new Date(member.ends_at).toLocaleDateString('en-GB', { timeZone: BOOKING_TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' })}. It does not renew by itself.` : '';
    res.json({ order: publicOrder(order), ...(order.product_type === 'gift' ? { gift_code_issued: !!gift } : {}) });
    void tellWhenFull(access.order);
    void notifyUser(order.buyer_id as string | null, `Payment confirmed: ${String(order.product_title)}`, `The seller confirmed your payment.${untilText}`, '/orders');
    if (gift) void emailGiftCode(order, gift.code, gift.view);
    else void emailBuyer(order, `Payment confirmed: ${String(order.product_title)}`, `<p>The seller confirmed your payment for ${escapeHtml(order.product_title)}.${escapeHtml(untilText)}</p>`);
  } catch { apiError.serverError(res, 'Could not confirm the payment'); }
});

router.post('/:id/reject-payment', requireAuth, async (req: Request, res: Response) => {
  try {
    const access = await orderForUser(req);
    if (!access || access.role === 'buyer') { apiError.notFound(res, 'Order not found'); return; }
    const { rows } = await pool.query(
      `UPDATE orders SET status='awaiting_payment', updated_at=NOW() WHERE id=$1 AND status='payment_reported' RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [req.params.id],
    );
    if (!rows.length) { res.status(409).json({ error: 'Only a reported payment can be marked as not received' }); return; }
    const order = rows[0] as Record<string, unknown>;
    res.json({ order: publicOrder(order) });
    void notifyUser(order.buyer_id as string | null, `Payment not received: ${String(order.product_title)}`, 'The seller has not received your payment yet. Check the details and try again.', '/orders');
    if (order.product_type === 'gift') void emailGiftBuyer(order, (lang) => giftPaymentMissingEmail(lang, String(order.product_title)));
    else void emailBuyer(order, `Payment not received: ${String(order.product_title)}`, `<p>The seller has not received your payment for ${escapeHtml(order.product_title)} yet. Please check the payment details on your order page.</p>`);
  } catch { apiError.serverError(res, 'Could not update the payment'); }
});

// ── Menu orders and catering requests (Food & Beverage audit F-002, F-004, F-006) ──

/** A menu order is held until a few hours after its ready time (paid on collection or by transfer). */
const MENU_ORDER_HOLD_HOURS = 6;

async function menuFeatures(userId: string | null) {
  const [base, menu, orderTimes] = await Promise.all([checkoutFeatures(userId), isEnabled('menu_ordering', userId), isEnabled('order_times', userId)]);
  return { ...base, menu, orderTimes };
}

function menuPricing(p: PricedMenuOrder) {
  return {
    currency: p.currency,
    items: p.lines.map((l) => ({ title: l.title, quantity: l.quantity, unit_price: l.unitPrice, line_total: l.lineTotal })),
    subtotal: p.subtotal, coupon_code: p.coupon?.code ?? null, discount: p.discount,
    delivery_method: p.deliveryMethod, delivery_zone: p.deliveryZone?.name ?? null, delivery_fee: p.deliveryFee,
    total: p.total, ready_at: p.readyAt ? p.readyAt.toISOString() : null,
  };
}

/** GET /menu/times?showroom_id= — when a menu order can be ready (null = as soon as possible). */
router.get('/menu/times', quoteLimiter, async (req: Request, res: Response) => {
  try {
    const showroomId = String(req.query.showroom_id ?? '');
    if (!UUID_RE.test(showroomId)) { apiError.validationError(res, 'Choose a menu'); return; }
    const site = await loadSiteMenu(pool, showroomId);
    if (!site) { apiError.notFound(res, 'This menu is not available'); return; }
    const on = await isEnabled('order_times', req.user?.id ?? null);
    res.set('Cache-Control', 'no-store');
    res.json({ times: on ? readyTimes(site.hours, site.prepMinutes) : null, prep_minutes: site.prepMinutes });
  } catch { apiError.serverError(res, 'Could not load the times'); }
});

/** POST /menu/quote — the full price of a basket of dishes, nothing stored. */
// Same limit as product quotes: the basket re-prices on every change (review 2026-11-29).
router.post('/menu/quote', quoteLimiter, optionalAuth, async (req: Request, res: Response) => {
  try {
    const features = await menuFeatures(req.user?.id ?? null);
    if (!features.menu) { res.status(503).json({ error: 'Ordering from the menu is not available right now', code: 'FEATURE_OFF' }); return; }
    const priced = await priceMenuOrder(pool, { ...(req.body ?? {}), ready_at: req.body?.ready_at ?? null }, { ...features, orderTimes: false }, req.user?.id ?? null);
    res.json(menuPricing(priced));
  } catch (err) {
    if (err instanceof CheckoutError) { sendCheckoutError(res, err); return; }
    logger.error({ err: (err as Error).message }, 'menu quote failed');
    apiError.serverError(res, 'Could not price the order');
  }
});

/**
 * POST /menu — { showroom_id, items: [{ dish, group?, quantity }], delivery_method?, delivery_zone_id?, ready_at?,
 * coupon_code?, buyer_name, buyer_phone, buyer_email, delivery_address?, notes? }. Guests welcome. Prices come from the
 * published menu; the buyer pays the business directly (by transfer, on collection or on delivery).
 */
router.post('/menu', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const contact = buyerContact(res, body);
  if (!contact) return;
  let orderId: string | null = null;
  try {
    const features = await menuFeatures(req.user?.id ?? null);
    if (!features.menu) { res.status(503).json({ error: 'Ordering from the menu is not available right now', code: 'FEATURE_OFF' }); return; }
    const priced = await priceMenuOrder(pool, body as never, features, req.user?.id ?? null);
    await assertDeliveryChosen({ deliveryMethod: priced.deliveryMethod, businessId: priced.site.businessId } as never, features);
    if (priced.site.businessId) {
      const access = await getBusinessSubscriptionAccess(priced.site.businessId);
      if (rejectViewGate(res, businessViewGate(access, req), 'This menu is not available')) return;
    }
    if (priced.deliveryMethod === 'delivery' && !contact.deliveryAddress) { apiError.validationError(res, 'Add your delivery address'); return; }
    const title = priced.lines.length === 1 ? `${priced.lines[0].quantity}× ${priced.lines[0].title}` : `${priced.lines[0].title} + ${priced.lines.length - 1} more`;
    const unitCount = priced.lines.reduce((n, l) => n + l.quantity, 0);
    const holdUntil = new Date((priced.readyAt ?? new Date()).getTime() + MENU_ORDER_HOLD_HOURS * 3_600_000);
    const token = crypto.randomBytes(32).toString('base64url');
    const client = await pool.connect();
    let order: Record<string, unknown>;
    try {
      await client.query('BEGIN');
      await reserveCouponUse(client, priced.coupon?.id);
      const { rows } = await client.query(
        `INSERT INTO orders (seller_id, business_id, showroom_id, product_title, product_type, quantity, unit_price, total_price, currency,
                             buyer_id, buyer_name, buyer_phone, buyer_email, delivery_address, notes,
                             status, payment_provider, access_token_hash, payment_expires_at,
                             subtotal, discount_amount, coupon_id, coupon_code, delivery_method, delivery_zone_id, delivery_zone_name,
                             delivery_fee, item_count, ready_at)
         VALUES ($1,$2,$3,$4,'menu',$5,NULL,$6,$7,$8,$9,$10,$11,$12,$13,'awaiting_payment','direct',$14,$15,
                 $16,$17,$18,$19,$20,$21,$22,$23,$24,$25)
         RETURNING ${PUBLIC_ORDER_COLUMNS}`,
        [priced.site.ownerId, priced.site.businessId, priced.site.showroomId, title, unitCount, priced.total, priced.currency,
          req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail, contact.deliveryAddress, contact.notes,
          hashToken(token), holdUntil,
          priced.subtotal, priced.discount, priced.coupon?.id ?? null, priced.coupon?.code ?? null,
          priced.deliveryMethod, priced.deliveryZone?.id ?? null, priced.deliveryZone?.name ?? null, priced.deliveryFee,
          priced.lines.length, priced.readyAt],
      );
      order = rows[0] as Record<string, unknown>;
      orderId = String(order.id);
      for (const l of priced.lines) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, title, quantity, unit_price, line_total) VALUES ($1,$2,$3,$4,$5,$6)`,
          [orderId, l.productId, l.title, l.quantity, l.unitPrice, l.lineTotal],
        );
      }
      // Dishes sold as catalogue products hold their stock, like product checkout (review 2026-11-29).
      const stocked = priced.lines.filter((l) => l.productId).map((l) => ({ productId: l.productId as string, quantity: l.quantity }));
      if (stocked.length) await reserveOrderInventory(client, orderId, stocked);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
    const details = await sellerPaymentDetails(priced.site.businessId);
    const link = orderUrl(token);
    const pricing = menuPricing(priced);
    res.status(201).json({ order: { ...publicOrder(order), items: pricing.items }, pricing, access_token: token, order_url: link, ...details });
    const when = priced.readyAt ? priced.readyAt.toLocaleString('en-GB', { timeZone: BOOKING_TIME_ZONE, weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'as soon as possible';
    const summary = priced.lines.map((l) => `${l.quantity}× ${l.title}`).join(', ');
    const how = priced.deliveryMethod === 'delivery' ? `delivery to ${priced.deliveryZone?.name}` : 'pickup';
    void notifyUser(priced.site.ownerId, `New order: ${title}`, `${contact.buyerName} ordered ${summary} for ${how}, ready ${when}.`, '/orders');
    void emailUser(priced.site.ownerId, `New order: ${title}`,
      `<p>${escapeHtml(contact.buyerName)} ordered ${escapeHtml(summary)} for ${escapeHtml(how)}, ready <strong>${escapeHtml(when)}</strong>. Total ${priced.total} ${escapeHtml(priced.currency)}.</p><p>See it in your Orders.</p>`);
    void emailBuyer(order, `Your order: ${title}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. Your order (${escapeHtml(summary)}) is for ${escapeHtml(how)}, ready ${escapeHtml(when)}. Total ${priced.total} ${escapeHtml(priced.currency)}, paid to the business directly.</p>
       <p><a href="${escapeHtml(link)}">View your order</a></p><p>Keep this link private: anyone with it can see your order.</p>`);
  } catch (err) {
    if (err instanceof CheckoutError) { sendCheckoutError(res, err); return; }
    if (err instanceof InventoryUnavailableError) { apiError.validationError(res, 'Some dishes just sold out. Refresh the menu and try again.'); return; }
    logger.error({ err: (err as Error).message, orderId }, 'menu order failed');
    apiError.serverError(res, 'Could not place the order');
  }
});

/** Event types a venue request may name (Hospitality audit F-004). */
export const EVENT_TYPES = ['Wedding', 'Engagement', 'Birthday', 'Meeting or conference', 'Holiday party', 'Other'] as const;

/**
 * POST /catering — { showroom_id, event_date (YYYY-MM-DD), guest_count, details, buyer_name, buyer_phone, buyer_email }.
 * POST /event-request — the same plus event_type, for venues (Hospitality audit F-004, "Check a date").
 * A request the business prices (set-price), like any request. Only for a published site with that section.
 */
function dateRequestHandler(kind: 'catering' | 'event') {
  const section = kind === 'catering' ? 'catering' : 'event_request';
  const flag = kind === 'catering' ? 'catering_requests' : 'date_requests';
  return async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const showroomId = typeof body.showroom_id === 'string' && UUID_RE.test(body.showroom_id) ? body.showroom_id : '';
  const eventDate = typeof body.event_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.event_date) ? body.event_date : '';
  const guests = Number(body.guest_count);
  const details = text(body.details, 2000);
  const eventType = kind === 'event' ? (EVENT_TYPES as readonly string[]).find((t) => t === body.event_type) ?? null : null;
  if (!showroomId) { apiError.validationError(res, 'Send the request from a website'); return; }
  if (!eventDate) { apiError.validationError(res, 'Choose the event date'); return; }
  const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
  const latest = new Date(Date.now() + 3 * 3_600_000 + 730 * 86_400_000).toISOString().slice(0, 10);
  if (eventDate < today || eventDate > latest) { apiError.validationError(res, 'Choose a date from today up to two years ahead'); return; }
  if (!Number.isInteger(guests) || guests < 1 || guests > 100_000) { apiError.validationError(res, 'Enter the number of guests'); return; }
  if (kind === 'event' && !eventType) { apiError.validationError(res, 'Choose the kind of event'); return; }
  if (!details && kind === 'catering') { apiError.validationError(res, 'Tell the business what you would like'); return; }
  const contact = buyerContact(res, body);
  if (!contact) return;
  try {
    if (!(await isEnabled(flag, req.user?.id ?? null))) {
      res.status(503).json({ error: kind === 'catering' ? 'Catering requests are not available right now' : 'Date requests are not available right now', code: 'FEATURE_OFF' }); return;
    }
    const { rows: sites } = await pool.query<{ owner_id: string; business_id: string | null; sections: unknown }>(
      `SELECT owner_id, business_id, sections, kept_sections FROM showrooms WHERE id=$1 AND status='published'`, [showroomId],
    );
    const [site] = await withoutSectionsAbovePlan(sites);
    const sections = site ? (typeof site.sections === 'string' ? (() => { try { return JSON.parse(site.sections as string); } catch { return []; } })() : site.sections) : [];
    if (!site || !Array.isArray(sections) || !sections.some((s: { type?: string }) => s?.type === section)) {
      apiError.notFound(res, kind === 'catering' ? 'This business does not take catering requests here' : 'This business does not take date requests here'); return;
    }
    if (req.user?.id && req.user.id === site.owner_id) { apiError.validationError(res, 'You cannot send a request to your own business'); return; }
    if (site.business_id) {
      const access = await getBusinessSubscriptionAccess(site.business_id);
      if (rejectViewGate(res, businessViewGate(access, req), 'This business is not available')) return;
    }
    const pretty = new Date(`${eventDate}T12:00:00+03:00`).toLocaleDateString('en-GB', { timeZone: BOOKING_TIME_ZONE, day: 'numeric', month: 'short', year: 'numeric' });
    const what = kind === 'catering' ? 'Catering' : String(eventType);
    const guestWord = Number(guests) === 1 ? 'guest' : 'guests';
    const title = `${what} · ${pretty} · ${guests} ${guestWord}`;
    const notes = details ?? null;
    const token = crypto.randomBytes(32).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO orders (seller_id, business_id, showroom_id, product_title, product_type, quantity, unit_price, total_price, currency,
                           buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider, access_token_hash, payment_expires_at,
                           event_date, guest_count)
       VALUES ($1,$2,$3,$4,$14,1,NULL,0,'ETB',$5,$6,$7,$8,$9,'requested','direct',$10, NOW() + make_interval(days => $11), $12, $13)
       RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [site.owner_id, site.business_id, showroomId, title, req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail,
        notes, hashToken(token), PAYMENT_WINDOW_DAYS, eventDate, guests, kind],
    );
    const order = rows[0] as Record<string, unknown>;
    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link });
    const subject = kind === 'catering' ? `Catering request: ${pretty}` : `Date request: ${what}, ${pretty}`;
    const asks = kind === 'catering' ? `asks for catering for ${guests} ${guestWord}` : `asks about ${pretty} for a ${what.toLowerCase()} with ${guests} ${guestWord}`;
    void notifyUser(site.owner_id, subject, `${contact.buyerName} ${asks}. Set the price to reply.`, '/orders');
    void emailUser(site.owner_id, subject,
      `<p>${escapeHtml(contact.buyerName)} ${kind === 'catering' ? 'asks for catering' : `asks about a <strong>${escapeHtml(what.toLowerCase())}</strong>`} on <strong>${escapeHtml(pretty)}</strong> for <strong>${guests}</strong> ${guestWord}${notes ? ':' : '.'}</p>${notes ? `<p>${escapeHtml(notes)}</p>` : ''}<p>Set the price in your Orders to reply.</p>`);
    void emailBuyer(order, kind === 'catering' ? `Your catering request: ${pretty}` : `Your date request: ${pretty}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. The business will reply with a price. Nothing is charged now.</p><p><a href="${escapeHtml(link)}">View your request</a></p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message, kind }, 'date request failed');
    apiError.serverError(res, 'Could not send the request');
  }
  };
}
router.post('/catering', guestLimiter, optionalAuth, dateRequestHandler('catering'));
router.post('/event-request', guestLimiter, optionalAuth, dateRequestHandler('event'));

// ── Quote requests and job applications (Professional Services audit F-002, F-005) ──

export const BUDGET_RANGES = ['Under 10,000 ETB', '10,000 – 50,000 ETB', '50,000 – 200,000 ETB', 'Over 200,000 ETB', 'Not sure yet'] as const;
/** Applications that get no answer close after this many days. */
export const APPLICATION_OPEN_DAYS = 30;

type SiteRow = { owner_id: string; business_id: string | null; sections: unknown; business_type?: string | null };

/** A published site of a teaching business: Education by the site's or the business's category, not a supply shop. */
async function isEducationSite(showroomId: string): Promise<boolean> {
  const { rows: [r] } = await pool.query(
    `SELECT s.category, b.business_main_category, b.business_type FROM showrooms s LEFT JOIN businesses b ON b.id = s.business_id WHERE s.id = $1`, [showroomId]);
  if (!r || EDUCATION_SHOPS.has(String(r.business_type ?? ''))) return false;
  return r.category === 'Education' || r.business_main_category === 'Education';
}
/** A published website and its sections, or null; refuses the owner and hidden businesses. */
async function publishedSite(req: Request, res: Response, showroomId: string, missing: string): Promise<{ site: SiteRow; sections: Array<Record<string, unknown>> } | null> {
  const { rows } = await pool.query<SiteRow>(
    `SELECT s.owner_id, s.business_id, s.sections, s.kept_sections, b.business_type FROM showrooms s LEFT JOIN businesses b ON b.id = s.business_id
      WHERE s.id=$1 AND s.status='published'`, [showroomId]);
  const [site] = await withoutSectionsAbovePlan(rows); // a section above the plan takes no requests
  if (!site) { apiError.notFound(res, missing); return null; }
  const raw = typeof site.sections === 'string' ? (() => { try { return JSON.parse(site.sections as string); } catch { return []; } })() : site.sections;
  const sections = Array.isArray(raw) ? raw.filter((x) => x && typeof x === 'object') as Array<Record<string, unknown>> : [];
  if (req.user?.id && req.user.id === site.owner_id) { apiError.validationError(res, 'You cannot send a request to your own business'); return null; }
  if (site.business_id) {
    const access = await getBusinessSubscriptionAccess(site.business_id);
    if (rejectViewGate(res, businessViewGate(access, req), 'This business is not available')) return null;
  }
  return { site, sections };
}

/**
 * POST /quote-request — a visitor (no account needed) asks for a quote: what they
 * need, an optional budget range and deadline. A `requested` order the owner
 * prices with set-price, like a catering request.
 */
router.post('/quote-request', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const showroomId = typeof body.showroom_id === 'string' && UUID_RE.test(body.showroom_id) ? body.showroom_id : '';
  const service = text(body.service, 120);
  const details = text(body.details, 2000);
  // Project bands in millions for building quotes (Construction audit F-002); checked against the site's type below.
  const budget = body.budget === undefined || body.budget === null || body.budget === ''
    ? null : ([...BUDGET_RANGES, ...PROJECT_BUDGETS] as readonly string[]).find((b) => b === body.budget) ?? undefined;
  const neededBy = body.needed_by === undefined || body.needed_by === null || body.needed_by === '' ? null
    : typeof body.needed_by === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.needed_by) ? body.needed_by : undefined;
  if (!showroomId) { apiError.validationError(res, 'Send the request from a website'); return; }
  if (!service) { apiError.validationError(res, 'Say which service you need'); return; }
  if (!details) { apiError.validationError(res, 'Describe what you need'); return; }
  if (budget === undefined) { apiError.validationError(res, 'Choose a budget range from the list'); return; }
  if (neededBy === undefined) { apiError.validationError(res, 'Choose a valid date'); return; }
  if (neededBy) {
    const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
    const latest = new Date(Date.now() + 3 * 3_600_000 + 730 * 86_400_000).toISOString().slice(0, 10);
    if (neededBy < today || neededBy > latest) { apiError.validationError(res, 'Choose a date from today up to two years ahead'); return; }
  }
  const contact = buyerContact(res, body);
  if (!contact) return;
  try {
    if (!(await isEnabled('quote_requests', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Quote requests are not available right now', code: 'FEATURE_OFF' }); return;
    }
    const found = await publishedSite(req, res, showroomId, 'This website is not available');
    if (!found) return;
    const { site } = found;
    // From where to where, and what (Transport audit F-003): asked by business type.
    const mode = (await isEnabled('transport_details', req.user?.id ?? null)) ? quoteMode(site.business_type) : null;
    let transport: Details | null = null;
    if (mode) {
      const got = mode === 'parcel' ? parcelInput(body) : moveInput(body);
      if ('error' in got) { apiError.validationError(res, got.error); return; }
      transport = got.details;
    }
    // Where, how big and what exactly (Construction audit F-002, F-007, F-009): asked by business type.
    const jobMode = (await isEnabled('job_details', req.user?.id ?? null)) ? jobQuoteMode(site.business_type) : null;
    const bands: readonly string[] = jobMode === 'project' ? PROJECT_BUDGETS : BUDGET_RANGES;
    if (budget && !bands.includes(budget)) { apiError.validationError(res, 'Choose a budget range from the list'); return; }
    let job: JobDetails | null = null;
    if (jobMode) {
      const got = jobMode === 'project' ? projectInput(body) : jobMode === 'solar' ? solarInput(body) : guardsInput(body);
      if ('error' in got) { apiError.validationError(res, got.error); return; }
      job = got.details;
    }
    // Export quotes and field work (Agriculture audit F-006, F-010): asked by business type.
    const farmMode = farmQuoteMode(site.business_type);
    if (farmMode && await isEnabled(farmMode === 'export' ? 'export_lots' : 'farm_details', req.user?.id ?? null)) {
      const got = farmMode === 'export' ? exportInput(body) : fieldWorkInput(body);
      if ('error' in got) { apiError.validationError(res, got.error); return; }
      job = got.details;
    }
    const title = `Quote: ${service}`;
    const token = crypto.randomBytes(32).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO orders (seller_id, business_id, showroom_id, product_title, product_type, quantity, unit_price, total_price, currency,
                           buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider, access_token_hash, payment_expires_at,
                           budget_text, needed_by, transport_details, job_details)
       VALUES ($1,$2,$3,$4,'quote',1,NULL,0,'ETB',$5,$6,$7,$8,$9,'requested','direct',$10, NOW() + make_interval(days => $11), $12, $13, $14, $15)
       RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [site.owner_id, site.business_id, showroomId, title, req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail,
        details, hashToken(token), PAYMENT_WINDOW_DAYS, budget, neededBy, transport, job],
    );
    const order = rows[0] as Record<string, unknown>;
    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link });
    const by = neededBy ? new Date(`${neededBy}T12:00:00+03:00`).toLocaleDateString('en-GB', { timeZone: BOOKING_TIME_ZONE, day: 'numeric', month: 'short', year: 'numeric' }) : null;
    const extra = [describeTransport(transport) || null, (farmMode ? describeFarm(job) : describeJob(job)) || null, budget ? `budget ${budget}` : null, by ? `needed by ${by}` : null].filter(Boolean).join(', ');
    void notifyUser(site.owner_id, `Quote request: ${service}`, `${contact.buyerName} asks for a quote${extra ? ` (${extra})` : ''}. Set the price to reply.`, '/orders');
    void emailUser(site.owner_id, `Quote request: ${service}`,
      `<p>${escapeHtml(contact.buyerName)} asks for a quote for <strong>${escapeHtml(service)}</strong>${extra ? ` (${escapeHtml(extra)})` : ''}:</p><p>${escapeHtml(details)}</p><p>Set the price in your Orders to reply, or decline.</p>`);
    void emailBuyer(order, `Your quote request: ${service}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. The business will reply with a price. Nothing is charged now.</p><p><a href="${escapeHtml(link)}">View your request</a></p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'quote request failed');
    apiError.serverError(res, 'Could not send the request');
  }
});

/**
 * POST /job-application — a job seeker applies for a job listed in the site's
 * "We're hiring" section: name, contact, a short note and an optional link.
 * No file upload: no CVs are stored (owner decision 5 Dec 2026). An application
 * has no price; the owner answers outside the platform or declines it, and it
 * closes after APPLICATION_OPEN_DAYS.
 */
router.post('/job-application', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const showroomId = typeof body.showroom_id === 'string' && UUID_RE.test(body.showroom_id) ? body.showroom_id : '';
  const jobTitle = text(body.job_title, 120);
  const note = body.note === undefined ? null : text(body.note, 1000);
  const rawLink = text(body.link, 300);
  let linkUrl: string | null = null;
  if (rawLink) {
    try { const u = new URL(rawLink); if (u.protocol !== 'https:') throw new Error('not https'); linkUrl = u.toString(); } catch { apiError.validationError(res, 'The link must start with https://'); return; }
  }
  if (!showroomId) { apiError.validationError(res, 'Apply from the website'); return; }
  if (!jobTitle) { apiError.validationError(res, 'Choose the job'); return; }
  const contact = buyerContact(res, body);
  if (!contact) return;
  try {
    if (!(await isEnabled('job_applications', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Applications are not available right now', code: 'FEATURE_OFF' }); return;
    }
    const found = await publishedSite(req, res, showroomId, 'This website is not available');
    if (!found) return;
    const { site, sections } = found;
    const jobs = sections.filter((x) => x.type === 'job_openings').flatMap((x) => (Array.isArray(x.jobs) ? x.jobs as Array<{ title?: unknown }> : []));
    const job = jobs.find((j) => typeof j?.title === 'string' && j.title.trim().toLowerCase() === jobTitle.toLowerCase());
    if (!job) { apiError.notFound(res, 'This job is no longer listed'); return; }
    const title = `Application: ${String(job.title).trim()}`;
    const notes = [note, linkUrl ? `Link: ${linkUrl}` : null].filter(Boolean).join('\n') || null;
    const token = crypto.randomBytes(32).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO orders (seller_id, business_id, showroom_id, product_title, product_type, quantity, unit_price, total_price, currency,
                           buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider, access_token_hash, payment_expires_at)
       VALUES ($1,$2,$3,$4,'application',1,NULL,0,'ETB',$5,$6,$7,$8,$9,'requested','direct',$10, NOW() + make_interval(days => $11))
       RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [site.owner_id, site.business_id, showroomId, title, req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail,
        notes, hashToken(token), APPLICATION_OPEN_DAYS],
    );
    const order = rows[0] as Record<string, unknown>;
    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link });
    void notifyUser(site.owner_id, `New application: ${String(job.title).trim()}`, `${contact.buyerName} applied. Contact them directly, or decline in Orders.`, '/orders');
    void emailUser(site.owner_id, `New application: ${String(job.title).trim()}`,
      `<p>${escapeHtml(contact.buyerName)} applied for <strong>${escapeHtml(String(job.title).trim())}</strong>.</p>${notes ? `<p>${escapeHtml(notes)}</p>` : ''}<p>Their contact details are in your Orders. Applications close after ${APPLICATION_OPEN_DAYS} days.</p>`);
    void emailBuyer(order, `Application sent: ${String(job.title).trim()}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. Your application was sent; the business will contact you if it goes further.</p><p><a href="${escapeHtml(link)}">View your application</a></p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'job application failed');
    apiError.serverError(res, 'Could not send the application');
  }
});

// ── Vehicle enquiries (Transport & Logistics audit F-005) ────────────────────

/** The vehicles listed in a site's "Vehicles for sale" sections. */
function siteVehicles(sections: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  return sections.filter((x) => x.type === 'vehicles_for_sale')
    .flatMap((x) => (Array.isArray(x.vehicles) ? x.vehicles as Array<Record<string, unknown>> : []))
    .filter((v) => v && typeof v.name === 'string' && v.name.trim());
}

/**
 * POST /vehicle-enquiry — a visitor (no account needed) asks about a car listed
 * in the site's "Vehicles for sale" section, or asks to view or test-drive it
 * on a preferred day. Stored as an 'enquiry' with no price (not a shop order);
 * the owner answers by phone or declines, and it closes after ENQUIRY_OPEN_DAYS.
 */
router.post('/vehicle-enquiry', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const showroomId = typeof body.showroom_id === 'string' && UUID_RE.test(body.showroom_id) ? body.showroom_id : '';
  const vehicleName = text(body.vehicle, 120);
  const kind = (ENQUIRY_KINDS as readonly string[]).find((k) => k === body.kind);
  const message = body.message === undefined || body.message === null || body.message === '' ? null : text(body.message, 1000);
  if (!showroomId) { apiError.validationError(res, 'Ask from the website'); return; }
  if (!vehicleName) { apiError.validationError(res, 'Choose the vehicle'); return; }
  if (!kind) { apiError.validationError(res, 'Choose a question or a viewing'); return; }
  if (body.message !== undefined && body.message !== null && body.message !== '' && !message) { apiError.validationError(res, 'The message can be up to 1000 characters'); return; }
  let preferred: string | null = null;
  if (kind === 'viewing') {
    preferred = typeof body.preferred_date === 'string' ? parseDay(body.preferred_date) : null;
    const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
    const latest = new Date(Date.now() + 3 * 3_600_000 + 60 * 86_400_000).toISOString().slice(0, 10);
    if (!preferred || preferred < today || preferred > latest) { apiError.validationError(res, 'Choose a day from today up to 60 days ahead'); return; }
  } else if (!message) { apiError.validationError(res, 'Write your question'); return; }
  const contact = buyerContact(res, body);
  if (!contact) return;
  try {
    if (!(await isEnabled('vehicle_enquiries', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Enquiries are not available right now', code: 'FEATURE_OFF' }); return;
    }
    const found = await publishedSite(req, res, showroomId, 'This website is not available');
    if (!found) return;
    const { site, sections } = found;
    const vehicle = siteVehicles(sections).find((v) => String(v.name).trim().toLowerCase() === vehicleName.toLowerCase());
    if (!vehicle) { apiError.notFound(res, 'This vehicle is no longer listed'); return; }
    const name = String(vehicle.name).trim();
    const title = kind === 'viewing' ? `Viewing: ${name}` : `Question: ${name}`;
    const listed = typeof vehicle.price === 'string' && vehicle.price.trim() ? vehicle.price.trim().slice(0, 120) : null;
    const details: Details = { enquiry: kind, vehicle: name };
    const token = crypto.randomBytes(32).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO orders (seller_id, business_id, showroom_id, product_title, listed_price_text, product_type, quantity, unit_price, total_price, currency,
                           buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider, access_token_hash, payment_expires_at,
                           event_date, transport_details)
       VALUES ($1,$2,$3,$4,$5,'enquiry',1,NULL,0,'ETB',$6,$7,$8,$9,$10,'requested','direct',$11, NOW() + make_interval(days => $12), $13, $14)
       RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [site.owner_id, site.business_id, showroomId, title, listed, req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail,
        message, hashToken(token), ENQUIRY_OPEN_DAYS, preferred, details],
    );
    const order = rows[0] as Record<string, unknown>;
    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link });
    const day = preferred ? new Date(`${preferred}T12:00:00+03:00`).toLocaleDateString('en-GB', { timeZone: BOOKING_TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short' }) : null;
    const what = kind === 'viewing' ? `would like to view ${name} on ${day}` : `has a question about ${name}`;
    void notifyUser(site.owner_id, title, `${contact.buyerName} ${what}. Call them back, or decline in Orders.`, '/orders');
    void emailUser(site.owner_id, title,
      `<p>${escapeHtml(contact.buyerName)} ${escapeHtml(what)}.</p>${message ? `<p>${escapeHtml(message)}</p>` : ''}<p>Their contact details are in your Orders. Enquiries close after ${ENQUIRY_OPEN_DAYS} days.</p>`);
    void emailBuyer(order, `Sent: ${title}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. The seller will contact you${kind === 'viewing' ? ' to agree a time' : ''}. Nothing is paid or reserved now.</p><p><a href="${escapeHtml(link)}">View your enquiry</a></p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'vehicle enquiry failed');
    apiError.serverError(res, 'Could not send the enquiry');
  }
});

// ── Property enquiries (Construction & Trade audit F-005) ─────────────────────

/** The units listed in a site's "Properties" sections. */
function siteUnits(sections: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  return sections.filter((x) => x.type === 'properties')
    .flatMap((x) => (Array.isArray(x.units) ? x.units as Array<Record<string, unknown>> : []))
    .filter((v) => v && typeof v.name === 'string' && v.name.trim());
}

/**
 * POST /unit-enquiry — a visitor (no account needed) asks about a flat, house
 * or plot listed in the site's "Properties" section, or asks for a site visit
 * on a preferred day. Stored as an 'enquiry' with no price (never a shop order:
 * nothing is paid or reserved on the website); the owner answers by phone or
 * declines, and it closes after UNIT_ENQUIRY_OPEN_DAYS.
 */
router.post('/unit-enquiry', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const showroomId = typeof body.showroom_id === 'string' && UUID_RE.test(body.showroom_id) ? body.showroom_id : '';
  const unitName = text(body.unit, 120);
  const kind = (UNIT_ENQUIRY_KINDS as readonly string[]).find((k) => k === body.kind);
  const message = body.message === undefined || body.message === null || body.message === '' ? null : text(body.message, 1000);
  if (!showroomId) { apiError.validationError(res, 'Ask from the website'); return; }
  if (!unitName) { apiError.validationError(res, 'Choose the property'); return; }
  if (!kind) { apiError.validationError(res, 'Choose a question or a site visit'); return; }
  if (body.message !== undefined && body.message !== null && body.message !== '' && !message) { apiError.validationError(res, 'The message can be up to 1000 characters'); return; }
  let preferred: string | null = null;
  if (kind === 'visit') {
    preferred = typeof body.preferred_date === 'string' ? parseDay(body.preferred_date) : null;
    const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
    const latest = new Date(Date.now() + 3 * 3_600_000 + 60 * 86_400_000).toISOString().slice(0, 10);
    if (!preferred || preferred < today || preferred > latest) { apiError.validationError(res, 'Choose a day from today up to 60 days ahead'); return; }
  } else if (!message) { apiError.validationError(res, 'Write your question'); return; }
  const contact = buyerContact(res, body);
  if (!contact) return;
  try {
    if (!(await isEnabled('unit_enquiries', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Enquiries are not available right now', code: 'FEATURE_OFF' }); return;
    }
    const found = await publishedSite(req, res, showroomId, 'This website is not available');
    if (!found) return;
    const { site, sections } = found;
    const unit = siteUnits(sections).find((v) => String(v.name).trim().toLowerCase() === unitName.toLowerCase());
    if (!unit) { apiError.notFound(res, 'This property is no longer listed'); return; }
    const name = String(unit.name).trim();
    const title = kind === 'visit' ? `Site visit: ${name}` : `Question: ${name}`;
    const listed = typeof unit.price === 'string' && unit.price.trim() ? unit.price.trim().slice(0, 120) : null;
    const details: JobDetails = { enquiry: kind, unit: name };
    const token = crypto.randomBytes(32).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO orders (seller_id, business_id, showroom_id, product_title, listed_price_text, product_type, quantity, unit_price, total_price, currency,
                           buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider, access_token_hash, payment_expires_at,
                           event_date, job_details)
       VALUES ($1,$2,$3,$4,$5,'enquiry',1,NULL,0,'ETB',$6,$7,$8,$9,$10,'requested','direct',$11, NOW() + make_interval(days => $12), $13, $14)
       RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [site.owner_id, site.business_id, showroomId, title, listed, req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail,
        message, hashToken(token), UNIT_ENQUIRY_OPEN_DAYS, preferred, details],
    );
    const order = rows[0] as Record<string, unknown>;
    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link });
    const day = preferred ? new Date(`${preferred}T12:00:00+03:00`).toLocaleDateString('en-GB', { timeZone: BOOKING_TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short' }) : null;
    const what = kind === 'visit' ? `would like to visit ${name} on ${day}` : `has a question about ${name}`;
    void notifyUser(site.owner_id, title, `${contact.buyerName} ${what}. Call them back, or decline in Orders.`, '/orders');
    void emailUser(site.owner_id, title,
      `<p>${escapeHtml(contact.buyerName)} ${escapeHtml(what)}.</p>${message ? `<p>${escapeHtml(message)}</p>` : ''}<p>Their contact details are in your Orders. Enquiries close after ${UNIT_ENQUIRY_OPEN_DAYS} days.</p>`);
    void emailBuyer(order, `Sent: ${title}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. The seller will contact you${kind === 'visit' ? ' to agree a time' : ''}. Nothing is paid or reserved now; never pay a deposit before you have seen the contract.</p><p><a href="${escapeHtml(link)}">View your enquiry</a></p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'unit enquiry failed');
    apiError.serverError(res, 'Could not send the enquiry');
  }
});

// ── Agriculture: animals, ask-first products, export lots (Agriculture audit F-006, F-008, F-009) ──

/** Every item in a site's sections (products, lots, animals), by name. */
function siteItems(sections: Array<Record<string, unknown>>, key?: string): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  for (const sec of sections) {
    for (const [k, v] of Object.entries(sec)) {
      if (key && k !== key) continue;
      if (Array.isArray(v)) for (const it of v) if (it && typeof it === 'object' && typeof (it as Record<string, unknown>).name === 'string') out.push(it as Record<string, unknown>);
    }
  }
  return out;
}
const byName = (list: Array<Record<string, unknown>>, name: string) => list.find((v) => String(v.name).trim().toLowerCase() === name.toLowerCase());

/**
 * An enquiry with no price about something listed on the site: an animal for
 * sale (question or viewing) or a product the owner sells only after a word
 * ("Ask before buying"). Nothing is paid or reserved; it closes after
 * ENQUIRY_OPEN_DAYS and set-price answers 409, as for cars and properties.
 */
async function storeEnquiry(req: Request, res: Response, opts: {
  flag: string; kinds: readonly string[]; itemField: string; listed: (sections: Array<Record<string, unknown>>) => Array<Record<string, unknown>>;
  missing: string; titleFor: (kind: string, name: string) => string; kindKey: string;
}) {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const showroomId = typeof body.showroom_id === 'string' && UUID_RE.test(body.showroom_id) ? body.showroom_id : '';
  const itemName = text(body[opts.itemField], 120);
  const kind = opts.kinds.find((k) => k === (body.kind ?? opts.kinds[0]));
  const message = body.message === undefined || body.message === null || body.message === '' ? null : text(body.message, 1000);
  if (!showroomId) { apiError.validationError(res, 'Ask from the website'); return; }
  if (!itemName) { apiError.validationError(res, 'Choose what you are asking about'); return; }
  if (!kind) { apiError.validationError(res, 'Choose a question or a viewing'); return; }
  if (body.message !== undefined && body.message !== null && body.message !== '' && !message) { apiError.validationError(res, 'The message can be up to 1000 characters'); return; }
  let preferred: string | null = null;
  if (kind === 'viewing') {
    preferred = typeof body.preferred_date === 'string' ? parseDay(body.preferred_date) : null;
    const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
    const latest = new Date(Date.now() + 3 * 3_600_000 + 60 * 86_400_000).toISOString().slice(0, 10);
    if (!preferred || preferred < today || preferred > latest) { apiError.validationError(res, 'Choose a day from today up to 60 days ahead'); return; }
  } else if (!message) { apiError.validationError(res, 'Write your question'); return; }
  const contact = buyerContact(res, body);
  if (!contact) return;
  try {
    if (!(await isEnabled(opts.flag, req.user?.id ?? null))) {
      res.status(503).json({ error: 'Enquiries are not available right now', code: 'FEATURE_OFF' }); return;
    }
    const found = await publishedSite(req, res, showroomId, 'This website is not available');
    if (!found) return;
    const { site, sections } = found;
    const listedItem = byName(opts.listed(sections), itemName);
    if (!listedItem) { apiError.notFound(res, opts.missing); return; }
    const name = String(listedItem.name).trim();
    const title = opts.titleFor(kind, name);
    const listed = typeof listedItem.price === 'string' && listedItem.price.trim() ? listedItem.price.trim().slice(0, 120) : null;
    const details: JobDetails = { enquiry: kind, [opts.kindKey]: name };
    const token = crypto.randomBytes(32).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO orders (seller_id, business_id, showroom_id, product_title, listed_price_text, product_type, quantity, unit_price, total_price, currency,
                           buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider, access_token_hash, payment_expires_at,
                           event_date, job_details)
       VALUES ($1,$2,$3,$4,$5,'enquiry',1,NULL,0,'ETB',$6,$7,$8,$9,$10,'requested','direct',$11, NOW() + make_interval(days => $12), $13, $14)
       RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [site.owner_id, site.business_id, showroomId, title, listed, req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail,
        message, hashToken(token), ENQUIRY_OPEN_DAYS, preferred, details],
    );
    const order = rows[0] as Record<string, unknown>;
    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link });
    const day = preferred ? new Date(`${preferred}T12:00:00+03:00`).toLocaleDateString('en-GB', { timeZone: BOOKING_TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short' }) : null;
    const what = kind === 'viewing' ? `would like to see ${name} on ${day}` : `has a question about ${name}`;
    void notifyUser(site.owner_id, title, `${contact.buyerName} ${what}. Call them back, or decline in Orders.`, '/orders');
    void emailUser(site.owner_id, title,
      `<p>${escapeHtml(contact.buyerName)} ${escapeHtml(what)}.</p>${message ? `<p>${escapeHtml(message)}</p>` : ''}<p>Their contact details are in your Orders. Enquiries close after ${ENQUIRY_OPEN_DAYS} days.</p>`);
    void emailBuyer(order, `Sent: ${title}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. The seller will contact you${kind === 'viewing' ? ' to agree a time' : ''}. Nothing is paid or reserved now.</p><p><a href="${escapeHtml(link)}">View your enquiry</a></p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'enquiry failed');
    apiError.serverError(res, 'Could not send the enquiry');
  }
}

/** POST /animal-enquiry — ask about an animal in the site's "Animals for sale" section, or ask to see it (F-008). */
router.post('/animal-enquiry', guestLimiter, optionalAuth, (req: Request, res: Response) => storeEnquiry(req, res, {
  flag: 'animal_enquiries', kinds: ANIMAL_ENQUIRY_KINDS, itemField: 'animal', kindKey: 'animal_for_sale',
  listed: (sections) => siteItems(sections.filter((x) => x.type === 'animals'), 'animals'),
  missing: 'This animal is no longer listed',
  titleFor: (kind, name) => (kind === 'viewing' ? `Viewing: ${name}` : `Question: ${name}`),
}));

/** POST /item-enquiry — a product the owner sells only after a word ("Ask before buying", F-009). */
router.post('/item-enquiry', guestLimiter, optionalAuth, (req: Request, res: Response) => storeEnquiry(req, res, {
  flag: 'farm_units', kinds: ['question'], itemField: 'item', kindKey: 'product',
  listed: (sections) => siteItems(sections).filter((v) => v.askFirst === true),
  missing: 'This product is not listed with "Ask before buying"',
  titleFor: (_kind, name) => `Question: ${name}`,
}));

/**
 * POST /lot-request — a sample or an offer for an export lot (F-006):
 * { showroom_id, lot, kind: 'sample'|'offer', amount, unit, destination_country,
 *   port?, incoterm?, message?, buyer_* }. Stored as a quote the owner prices or
 *   declines; a sample may be priced for its shipping or sent free (declined
 *   and handled outside).
 */
router.post('/lot-request', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const showroomId = typeof body.showroom_id === 'string' && UUID_RE.test(body.showroom_id) ? body.showroom_id : '';
  const kind = (LOT_REQUEST_KINDS as readonly string[]).find((k) => k === body.kind);
  const message = body.message === undefined || body.message === null || body.message === '' ? null : text(body.message, 1000);
  if (!showroomId) { apiError.validationError(res, 'Send the request from the website'); return; }
  if (!kind) { apiError.validationError(res, 'Choose a sample or an offer'); return; }
  if (body.message !== undefined && body.message !== null && body.message !== '' && !message) { apiError.validationError(res, 'The message can be up to 1000 characters'); return; }
  const got = exportInput(body, { lotRequired: true });
  if ('error' in got) { apiError.validationError(res, got.error); return; }
  const contact = buyerContact(res, body);
  if (!contact) return;
  try {
    if (!(await isEnabled('export_lots', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Lot requests are not available right now', code: 'FEATURE_OFF' }); return;
    }
    const found = await publishedSite(req, res, showroomId, 'This website is not available');
    if (!found) return;
    const { site, sections } = found;
    const lot = byName(siteItems(sections).filter((v) => v.exportLot === true), String(got.details.lot));
    if (!lot) { apiError.notFound(res, 'This lot is no longer listed'); return; }
    const name = String(lot.name).trim();
    const details: JobDetails = { ...got.details, lot: name, lot_request: kind };
    const title = kind === 'sample' ? `Sample: ${name}` : `Offer: ${name}`;
    const token = crypto.randomBytes(32).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO orders (seller_id, business_id, showroom_id, product_title, listed_price_text, product_type, quantity, unit_price, total_price, currency,
                           buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider, access_token_hash, payment_expires_at, job_details)
       VALUES ($1,$2,$3,$4,$5,'quote',1,NULL,0,'ETB',$6,$7,$8,$9,$10,'requested','direct',$11, NOW() + make_interval(days => $12), $13)
       RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [site.owner_id, site.business_id, showroomId, title, typeof lot.price === 'string' ? lot.price.slice(0, 120) : null,
        req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail, message, hashToken(token), PAYMENT_WINDOW_DAYS, details],
    );
    const order = rows[0] as Record<string, unknown>;
    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link });
    const extra = describeFarm(details);
    void notifyUser(site.owner_id, title, `${contact.buyerName} asks for ${kind === 'sample' ? 'a sample' : 'an offer'} (${extra}). Reply with a price, or decline.`, '/orders');
    void emailUser(site.owner_id, title,
      `<p>${escapeHtml(contact.buyerName)} asks for ${kind === 'sample' ? 'a sample' : 'an offer'}: ${escapeHtml(extra)}.</p>${message ? `<p>${escapeHtml(message)}</p>` : ''}<p>Set the price in your Orders to reply, or decline.</p>`);
    void emailBuyer(order, `Sent: ${title}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. The seller will reply. Nothing is charged now.</p><p><a href="${escapeHtml(link)}">View your request</a></p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'lot request failed');
    apiError.serverError(res, 'Could not send the request');
  }
});

// ── Education: enrolments, waiting lists, school applications (Education audit F-002 to F-005) ──

/** School applications that get no answer close after this many days. */
export const ADMISSION_OPEN_DAYS = 60;

type Learner = { learnerName: string | null; learnerAge: string | null; consentAt: Date | null };
/**
 * Who a lesson or class is for. "For my child" needs the child's first name
 * and the parent's or guardian's confirmation that they may share it
 * (Proclamation 1321/2024: a minor is under 16). Returns null after an error reply.
 */
export function learnerInput(res: Response, body: Record<string, unknown>, childRequired = false): Learner | null {
  const forChild = body.for_child === true;
  if (childRequired && !forChild) { apiError.validationError(res, 'This class is for children: a parent or guardian enrols them'); return null; }
  const learnerName = text(body.learner_name, 60);
  const learnerAge = body.learner_age === undefined ? null : text(body.learner_age, 20);
  if (forChild) {
    if (!learnerName) { apiError.validationError(res, "Enter your child's first name"); return null; }
    if (body.guardian_consent !== true) { apiError.validationError(res, "Confirm you are the child's parent or guardian and may share these details"); return null; }
    return { learnerName, learnerAge, consentAt: new Date() };
  }
  return { learnerName, learnerAge: null, consentAt: null };
}

/** The end of a day in Addis Ababa, when a hold on that day's class lapses. */
const endOfDay = (day: string) => new Date(`${day}T23:59:00+03:00`);
const todayAddis = () => new Intl.DateTimeFormat('en-CA', { timeZone: BOOKING_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
/** "9,000 ETB" -> 9000; null when the text has no single clear amount. */
export function listedAmount(textValue: string): number | null {
  const m = textValue.replace(/,/g, '').match(/(\d+(?:\.\d{1,2})?)/g);
  if (!m || m.length !== 1) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) && n > 0 && n <= 10_000_000 ? n : null;
}

/**
 * POST /enrolments — a learner (or a parent for a child) enrols, no account needed.
 * - { class_id, ... }: a class the owner manages. The class row is locked while
 *   seats are counted, so two visitors never take the same last seat. A full
 *   class puts the learner on the waiting list (no seat held). Otherwise a free
 *   class is a confirmed sign-up, and a priced one a request at the listed
 *   price, holding the seat ENROLMENT_HOLD_DAYS (never past the start) until
 *   the owner confirms it; the learner then pays as for other orders.
 * - { showroom_id, item_title, ... }: a typed row of the site's schedule
 *   section: the same, without counting seats.
 */
router.post('/enrolments', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const classId = typeof body.class_id === 'string' && UUID_RE.test(body.class_id) ? body.class_id : '';
  const showroomId = typeof body.showroom_id === 'string' && UUID_RE.test(body.showroom_id) ? body.showroom_id : '';
  const itemTitle = text(body.item_title, 120);
  if (!classId && !(showroomId && itemTitle)) { apiError.validationError(res, 'Choose the class'); return; }
  const contact = buyerContact(res, body);
  if (!contact) return;
  try {
    if (!(await isEnabled('class_enrolment', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Enrolment is not available right now', code: 'FEATURE_OFF' }); return;
    }
    const token = crypto.randomBytes(32).toString('base64url');
    let confirm = guestConfirmation(null);
    let order: Record<string, unknown>;
    let ownerId: string;
    let what: string;
    if (classId) {
      const { rows: [cls] } = await pool.query(
        `SELECT c.id, c.business_id, c.name, to_char(c.starts_on, 'YYYY-MM-DD') AS starts_on, c.schedule_text, c.price, c.is_free, c.currency,
                c.capacity, c.for_children, c.active, b.owner_id
           FROM classes c JOIN businesses b ON b.id = c.business_id WHERE c.id = $1`, [classId]);
      if (!cls || !cls.active || cls.starts_on < todayAddis()) { apiError.notFound(res, 'This class is no longer open for enrolment'); return; }
      if (req.user?.id && req.user.id === cls.owner_id) { apiError.validationError(res, 'You cannot enrol in your own class'); return; }
      const access = await getBusinessSubscriptionAccess(cls.business_id);
      if (rejectViewGate(res, businessViewGate(access, req), 'This class is not available')) return;
      if (!await takesBookingsFor(access, 'classes')) { apiError.notFound(res, 'This class is not available'); return; }
      const learner = learnerInput(res, body, cls.for_children);
      if (!learner) return;
      ownerId = cls.owner_id;
      what = String(cls.name);
      const price = cls.is_free ? null : Number(cls.price);
      const title = classOrderTitle(cls.name, cls.starts_on);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT id FROM classes WHERE id = $1 FOR UPDATE', [cls.id]);
        const { rows: [held] } = await client.query(
          `SELECT COUNT(*)::int AS n FROM orders o WHERE o.class_id = $1 AND NOT o.waitlisted AND ${HOLDS_ROOMS_SQL}`, [cls.id]);
        const waitlisted = held.n >= cls.capacity;
        // A waiting-list place holds nothing, so it needs neither the limit nor the email check.
        if (!waitlisted) {
          await checkContactHolds(client, cls.business_id, contactOf(contact, req.user?.id ?? null), 1);
          confirm = guestConfirmation(req.user?.id ?? null);
        }
        const status = !waitlisted && cls.is_free ? 'confirmed' : 'requested';
        const holdUntil = waitlisted ? endOfDay(cls.starts_on)
          : cls.is_free ? null
            : new Date(Math.min(Date.now() + ENROLMENT_HOLD_DAYS * 86_400_000, endOfDay(cls.starts_on).getTime()));
        const { rows } = await client.query(
          `INSERT INTO orders (seller_id, business_id, product_title, listed_price_text, product_type, quantity, unit_price, total_price, currency,
                               buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider, access_token_hash, payment_expires_at,
                               class_id, waitlisted, event_date, learner_name, learner_age, guardian_consent_at)
           VALUES ($1,$2,$3,$4,'enrolment',1,$5,$6,$7,$8,$9,$10,$11,$12,$13,'direct',$14,$15,$16,$17,$18,$19,$20,$21)
           RETURNING ${PUBLIC_ORDER_COLUMNS}`,
          [cls.owner_id, cls.business_id, title, price === null ? 'Free' : `${price.toLocaleString('en-US')} ${cls.currency}`, price, price ?? 0, cls.currency,
            req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail, contact.notes, status, hashToken(token), holdUntil,
            cls.id, waitlisted, cls.starts_on, learner.learnerName, learner.learnerAge, learner.consentAt],
        );
        order = await markUnconfirmed(client, rows[0] as Record<string, unknown>, confirm);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        if (err instanceof HoldLimitError) { res.status(429).json(holdLimitBody(err)); return; }
        throw err;
      } finally {
        client.release();
      }
    } else {
      const found = await publishedSite(req, res, showroomId, 'This website is not available');
      if (!found) return;
      const { site, sections } = found;
      // Schedule rows enrol only on Education sites, as the website shows it (review 2026-12-09); elsewhere a row is a shop request.
      if (!(await isEducationSite(showroomId))) { apiError.notFound(res, 'This website does not take enrolments'); return; }
      const rows = sections.filter((x) => x.type === 'event_schedule').flatMap((x) => (Array.isArray(x.events) ? x.events as Array<Record<string, unknown>> : []));
      // Two rows may share a title (the same course in January and March): the date tells them apart.
      const itemDate = text(body.item_date, 80)?.toLowerCase() ?? null;
      const same = (v: unknown, want: string) => typeof v === 'string' && v.trim().toLowerCase() === want;
      const titled = rows.filter((r) => same(r?.title, itemTitle!.toLowerCase()));
      const row = itemDate ? titled.find((r) => same(r?.date, itemDate)) : titled.length === 1 ? titled[0] : undefined;
      if (!row) { apiError.notFound(res, titled.length > 1 && !itemDate ? 'Choose the course date' : 'This class is no longer listed'); return; }
      const learner = learnerInput(res, body);
      if (!learner) return;
      ownerId = site.owner_id;
      what = String(row.title).trim();
      const priceText = typeof row.price === 'string' ? row.price.trim().slice(0, 60) : '';
      // Only "Free" (or "Included") is a sign-up; an empty price is on request and the owner prices it.
      const free = /^(free|included)\b/i.test(priceText);
      const amount = free || !priceText ? null : listedAmount(priceText);
      const dateText = typeof row.date === 'string' && row.date.trim() ? ` · ${row.date.trim().slice(0, 80)}` : '';
      const { rows: inserted } = await pool.query(
        `INSERT INTO orders (seller_id, business_id, showroom_id, product_title, listed_price_text, product_type, quantity, unit_price, total_price, currency,
                             buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider, access_token_hash, payment_expires_at,
                             learner_name, learner_age, guardian_consent_at)
         VALUES ($1,$2,$3,$4,$5,'enrolment',1,$6,$7,'ETB',$8,$9,$10,$11,$12,$13,'direct',$14,$15,$16,$17,$18)
         RETURNING ${PUBLIC_ORDER_COLUMNS}`,
        [site.owner_id, site.business_id, showroomId, `${what}${dateText}`, priceText || 'Price on request', amount, amount ?? 0,
          req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail, contact.notes,
          free ? 'confirmed' : 'requested', hashToken(token), free ? null : new Date(Date.now() + ENROLMENT_HOLD_DAYS * 86_400_000),
          learner.learnerName, learner.learnerAge, learner.consentAt],
      );
      order = inserted[0] as Record<string, unknown>;
    }
    const link = orderUrl(token);
    const waitlisted = !!order.waitlisted;
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link, waitlisted });
    const who = order.learner_name ? ` for ${String(order.learner_name)}` : '';
    if (waitlisted) {
      void notifyUser(ownerId, `Waiting list: ${what}`, `${contact.buyerName} joined the waiting list${who}. Offer the place in Orders when a seat is free.`, '/orders');
      void emailBuyer(order, `Waiting list: ${what}`, `<p>Thank you, ${escapeHtml(contact.buyerName)}. ${escapeHtml(what)} is full, so you are on the waiting list${escapeHtml(who)}. The school will offer you a place if one becomes free. Nothing is charged now.</p><p><a href="${escapeHtml(link)}">View your enrolment</a></p>`);
      return;
    }
    const tellOwner = !order.unconfirmed_until;
    if (order.status === 'confirmed') {
      if (tellOwner) void notifyUser(ownerId, `New sign-up: ${what}`, `${contact.buyerName} signed up${who}.`, '/orders');
      void emailGuestBooking(order, confirm.code, `You're signed up: ${what}`, `<p>Thank you, ${escapeHtml(contact.buyerName)}. You are signed up for <strong>${escapeHtml(String(order.product_title))}</strong>${escapeHtml(who)}.</p><p><a href="${escapeHtml(confirmLink(link, confirm.code))}">View or keep this link</a></p>`);
      return;
    }
    if (tellOwner) void notifyUser(ownerId, `New enrolment: ${what}`, `${contact.buyerName} asks to enrol${who}. Confirm it in Orders.`, '/orders');
    if (tellOwner) void emailUser(ownerId, `New enrolment: ${what}`, `<p>${escapeHtml(contact.buyerName)} asks to enrol${escapeHtml(who)} in <strong>${escapeHtml(String(order.product_title))}</strong>.</p><p>Confirm it in your Orders within ${ENROLMENT_HOLD_DAYS} days, or decline.</p>`);
    void emailGuestBooking(order, confirm.code, `Enrolment sent: ${what}`, `<p>Thank you, ${escapeHtml(contact.buyerName)}. The school will confirm your place in <strong>${escapeHtml(String(order.product_title))}</strong>; you then pay them as shown on your enrolment page. Nothing is charged now.</p><p><a href="${escapeHtml(confirmLink(link, confirm.code))}">View your enrolment</a></p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'enrolment failed');
    apiError.serverError(res, 'Could not send the enrolment');
  }
});

/** POST /:id/offer-place — the owner gives a freed seat to someone on the waiting list. */
router.post('/:id/offer-place', requireAuth, async (req: Request, res: Response) => {
  try {
    const access = await orderForUser(req);
    if (!access || access.role === 'buyer') { apiError.notFound(res, 'Order not found'); return; }
    const o = access.order;
    if (o.product_type !== 'enrolment' || !o.waitlisted || o.status !== 'requested' || !o.class_id) {
      res.status(409).json({ error: 'Only someone on a waiting list can be offered a place' }); return;
    }
    const client = await pool.connect();
    let order: Record<string, unknown> | null = null;
    try {
      await client.query('BEGIN');
      const { rows: [cls] } = await client.query(
        `SELECT id, capacity, is_free, active, to_char(starts_on, 'YYYY-MM-DD') AS starts_on FROM classes WHERE id = $1 FOR UPDATE`, [o.class_id]);
      // A class that started, was hidden, or a waiting-list place that already lapsed cannot be offered (review 2026-12-09).
      if (!cls || !cls.active || cls.starts_on < todayAddis() || (o.payment_expires_at && new Date(String(o.payment_expires_at)).getTime() <= Date.now())) {
        await client.query('ROLLBACK'); res.status(409).json({ error: 'This class has started or closed, so the place cannot be offered.', code: 'CLASS_CLOSED' }); return;
      }
      const { rows: [held] } = await client.query(
        `SELECT COUNT(*)::int AS n FROM orders o WHERE o.class_id = $1 AND NOT o.waitlisted AND ${HOLDS_ROOMS_SQL}`, [o.class_id]);
      if (!cls || held.n >= cls.capacity) { await client.query('ROLLBACK'); res.status(409).json({ error: 'The class is still full. Make it bigger, or wait for a seat to free up.', code: 'CLASS_FULL' }); return; }
      const holdUntil = cls.is_free ? null : new Date(Math.min(Date.now() + ENROLMENT_HOLD_DAYS * 86_400_000, endOfDay(cls.starts_on).getTime()));
      const { rows } = await client.query(
        `UPDATE orders SET waitlisted = FALSE, status = $2, payment_expires_at = $3, updated_at = NOW()
          WHERE id = $1 AND waitlisted AND status = 'requested' RETURNING ${PUBLIC_ORDER_COLUMNS}`,
        [o.id, cls.is_free ? 'confirmed' : 'requested', holdUntil]);
      order = rows[0] as Record<string, unknown> | undefined ?? null;
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
    if (!order) { res.status(409).json({ error: 'This enrolment changed; refresh and try again' }); return; }
    res.json({ order: publicOrder(order) });
    void notifyUser(order.buyer_id as string | null, `A place is free: ${String(order.product_title)}`, order.status === 'confirmed' ? 'You have a place.' : 'The school will confirm your place and how to pay.', '/orders');
    void emailBuyer(order, `A place is free: ${String(order.product_title)}`, `<p>Good news: a place came free in <strong>${escapeHtml(String(order.product_title))}</strong>. ${order.status === 'confirmed' ? 'You have a place.' : 'The school will confirm it and tell you how to pay.'}</p>`);
  } catch { apiError.serverError(res, 'Could not offer the place'); }
});

/**
 * POST /school-application — a parent applies for a place for a child, no
 * account needed: the child's first name, date of birth, program, start term
 * and the parent's consent (Education audit F-004; owner decision 9 Dec 2026:
 * no medical or allergy notes). No price; the school contacts the parent or
 * declines ("no place offered"); it closes after ADMISSION_OPEN_DAYS.
 */
router.post('/school-application', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const showroomId = typeof body.showroom_id === 'string' && UUID_RE.test(body.showroom_id) ? body.showroom_id : '';
  const program = text(body.program, 120);
  const childName = text(body.child_first_name, 60);
  // parseDay refuses impossible dates such as 2020-02-31, which Date() would roll over (review 2026-12-09).
  const birth = parseDay(body.child_birth_date) ?? '';
  const term = text(body.start_term, 60);
  const note = body.note === undefined ? null : text(body.note, 500);
  if (!showroomId) { apiError.validationError(res, 'Apply from the website'); return; }
  if (!program) { apiError.validationError(res, 'Choose the program'); return; }
  if (!childName) { apiError.validationError(res, "Enter your child's first name"); return; }
  const now = todayAddis();
  const oldest = `${Number(now.slice(0, 4)) - 19}${now.slice(4)}`;
  if (!birth || Number.isNaN(new Date(`${birth}T12:00:00Z`).getTime()) || birth >= now || birth < oldest) { apiError.validationError(res, "Enter your child's date of birth"); return; }
  if (!term) { apiError.validationError(res, 'Choose when your child would start'); return; }
  if (body.guardian_consent !== true) { apiError.validationError(res, "Confirm you are the child's parent or guardian and may share these details"); return; }
  const contact = buyerContact(res, body);
  if (!contact) return;
  try {
    if (!(await isEnabled('school_applications', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Applications are not available right now', code: 'FEATURE_OFF' }); return;
    }
    const found = await publishedSite(req, res, showroomId, 'This website is not available');
    if (!found) return;
    const { site, sections } = found;
    const section = sections.find((x) => x.type === 'school_application');
    if (!section) { apiError.notFound(res, 'This school is not taking applications online'); return; }
    const listed = (v: unknown) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()).filter(Boolean) : []);
    const programs = listed(section.programs);
    const terms = listed(section.terms);
    const chosenProgram = programs.length ? programs.find((p) => p.toLowerCase() === program.toLowerCase()) : program;
    if (!chosenProgram) { apiError.validationError(res, 'Choose a program from the list'); return; }
    const chosenTerm = terms.length ? terms.find((t) => t.toLowerCase() === term.toLowerCase()) : term;
    if (!chosenTerm) { apiError.validationError(res, 'Choose a start from the list'); return; }
    const token = crypto.randomBytes(32).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO orders (seller_id, business_id, showroom_id, product_title, product_type, quantity, unit_price, total_price, currency,
                           buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider, access_token_hash, payment_expires_at,
                           learner_name, learner_birth_date, start_term, guardian_consent_at)
       VALUES ($1,$2,$3,$4,'admission',1,NULL,0,'ETB',$5,$6,$7,$8,$9,'requested','direct',$10, NOW() + make_interval(days => $11), $12, $13, $14, NOW())
       RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [site.owner_id, site.business_id, showroomId, `Application: ${chosenProgram}`, req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail,
        note, hashToken(token), ADMISSION_OPEN_DAYS, childName, birth, chosenTerm],
    );
    const order = rows[0] as Record<string, unknown>;
    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link });
    void notifyUser(site.owner_id, `New application: ${chosenProgram}`, `${contact.buyerName} applied for ${childName} (${chosenTerm}). Contact the parent, or decline in Orders.`, '/orders');
    void emailUser(site.owner_id, `New application: ${chosenProgram}`,
      `<p>${escapeHtml(contact.buyerName)} applied for a place for <strong>${escapeHtml(childName)}</strong> in ${escapeHtml(chosenProgram)}, starting ${escapeHtml(chosenTerm)}.</p><p>The parent's contact details are in your Orders. Applications close after ${ADMISSION_OPEN_DAYS} days.</p>`);
    void emailBuyer(order, `Application sent: ${chosenProgram}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. Your application for ${escapeHtml(childName)} was sent; the school will contact you. Nothing is charged.</p><p><a href="${escapeHtml(link)}">View your application</a></p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'school application failed');
    apiError.serverError(res, 'Could not send the application');
  }
});

// ── Gift cards and packages (Beauty & Personal Care audit F-005) ─────────────

/** Emails a gift card buyer in the language they ordered in (English when none was kept). */
async function emailGiftBuyer(order: Record<string, unknown>, write: (lang: EmailLanguage, business: string | null) => GiftEmail): Promise<void> {
  const { rows } = await pool.query<{ buyer_language: string | null; business_name: string | null }>(
    'SELECT o.buyer_language, b.business_name FROM orders o LEFT JOIN businesses b ON b.id = o.business_id WHERE o.id=$1', [order.id],
  ).catch(() => ({ rows: [] as Array<{ buyer_language: string | null; business_name: string | null }> }));
  const { subject, html } = write(emailLanguage(rows[0]?.buyer_language) ?? 'en', rows[0]?.business_name ?? null);
  await emailBuyer(order, subject, html);
}

/** Emails the gift code: the only place the plain code is ever shown. */
const emailGiftCode = (order: Record<string, unknown>, code: string, view: GiftCodeView): Promise<void> =>
  emailGiftBuyer(order, (lang, business) => giftCodeEmail(lang, { code, view, business, recipient: order.gift_recipient_name ? String(order.gift_recipient_name) : null }));

/**
 * POST /gifts — { offer_id, buyer_name, buyer_phone, buyer_email, recipient_name?, notes?, language? }.
 * Guests welcome. Paid to the business directly like any order; the code is
 * issued and emailed when the owner confirms the payment.
 */
router.post('/gifts', guestLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const offerId = typeof body.offer_id === 'string' && UUID_RE.test(body.offer_id) ? body.offer_id : '';
  if (!offerId) { apiError.validationError(res, 'Choose a gift card or package'); return; }
  const recipient = body.recipient_name === undefined || body.recipient_name === null || body.recipient_name === '' ? null : text(body.recipient_name, 80);
  const contact = buyerContact(res, body);
  if (!contact) return;
  try {
    if (!(await isEnabled('gift_cards', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Gift cards are not available right now', code: 'FEATURE_OFF' }); return;
    }
    const { rows: offers } = await pool.query(
      `SELECT g.id, g.business_id, g.kind, g.name, g.price, g.currency, g.active, g.value, g.visits, g.valid_days, b.owner_id
         FROM gift_offers g JOIN businesses b ON b.id = g.business_id WHERE g.id=$1`,
      [offerId],
    );
    const offer = offers[0];
    const giftWord = offer?.kind === 'package' ? 'package' : 'gift card';
    if (!offer || !offer.active) { apiError.notFound(res, `This ${giftWord} is not available`); return; }
    if (req.user?.id && offer.owner_id === req.user.id) { apiError.validationError(res, 'You cannot buy from your own business'); return; }
    const access = await getBusinessSubscriptionAccess(offer.business_id);
    if (rejectViewGate(res, businessViewGate(access, req), `This ${giftWord} is not available`)) return;
    if (!takesOnlineBookings(access)) { apiError.notFound(res, `This ${giftWord} is not available`); return; }
    const price = Number(offer.price);
    const token = crypto.randomBytes(32).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO orders (seller_id, business_id, product_title, product_type, quantity, unit_price, total_price, currency,
                           buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider,
                           access_token_hash, payment_expires_at, gift_offer_id, gift_recipient_name,
                           gift_kind, gift_value, gift_visits, gift_valid_days, buyer_language)
       VALUES ($1,$2,$3,'gift',1,$4,$4,$5,$6,$7,$8,$9,$10,'awaiting_payment','direct',$11, NOW() + make_interval(days => $12), $13, $14,
               $15, $16, $17, $18, $19)
       RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [offer.owner_id, offer.business_id, offer.name, price, offer.currency ?? 'ETB', req.user?.id ?? null,
        contact.buyerName, contact.buyerPhone, contact.buyerEmail, contact.notes, hashToken(token), PAYMENT_WINDOW_DAYS, offer.id, recipient,
        offer.kind, offer.value, offer.visits, offer.valid_days, emailLanguage(body.language)],
    );
    const order = rows[0] as Record<string, unknown>;
    const details = await sellerPaymentDetails(offer.business_id);
    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link, ...details });
    void notifyUser(offer.owner_id, `${giftWord === 'package' ? 'Package' : 'Gift card'} ordered: ${String(offer.name)}`, `${contact.buyerName} ordered ${String(offer.name)}. Confirm when you receive the payment; the code is then emailed.`, '/orders');
    void emailGiftBuyer(order, (lang) => giftOrderedEmail(lang, { name: String(offer.name), buyer: contact.buyerName, link }));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Gift order failed');
    apiError.serverError(res, 'Could not place the order');
  }
});

/**
 * POST /memberships — { showroom_id, plan, price, months, buyer_name, buyer_phone }.
 * An order for one period of a plan of the website's Memberships section (Pro).
 * Needs an account: the end date, the reminder and renewing belong to a person.
 * The plan is read from the website; price and months are what the customer saw,
 * so a plan changed in between is never sold at a price they did not see.
 */
router.post('/memberships', guestLimiter, requireAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const showroomId = typeof body.showroom_id === 'string' && UUID_RE.test(body.showroom_id) ? body.showroom_id : '';
  const planName = text(body.plan, 120);
  if (!showroomId || !planName) { apiError.validationError(res, 'Choose a membership'); return; }
  // Taken only for the transaction: the checks before it use connections of their own.
  let db: PoolClient | null = null;
  try {
    const { rows: [me] } = await pool.query<{ email: string | null }>('SELECT email FROM users WHERE id=$1', [req.user!.id]);
    // An account made with a phone may have no email; the reminders and receipts go there.
    if (!me?.email) { apiError.validationError(res, 'Add an email to your account in Settings first'); return; }
    const contact = buyerContact(res, { buyer_name: body.buyer_name, buyer_phone: body.buyer_phone, buyer_email: me?.email });
    if (!contact) return;
    const { rows: [site] } = await pool.query(
      `SELECT id, owner_id, business_id, sections, kept_sections FROM showrooms
        WHERE id=$1 AND status='published' AND business_id IS NOT NULL AND (expires_at IS NULL OR expires_at > NOW())`, [showroomId]);
    const gone = 'This membership is not available';
    if (!site || !(await isEnabled('memberships', req.user!.id))) { apiError.notFound(res, gone); return; }
    if (site.owner_id === req.user!.id) { apiError.validationError(res, 'You cannot buy from your own business'); return; }
    const access = await getBusinessSubscriptionAccess(site.business_id);
    if (rejectViewGate(res, businessViewGate(access, req), gone)) return;
    const plan = membershipPlans((await withoutSectionsAbovePlan([site]))[0].sections).find((p) => p.name === planName);
    if (!plan) { apiError.notFound(res, gone); return; }
    if (Number(body.price) !== plan.price || Number(body.months) !== plan.months) {
      res.status(409).json({ error: 'This membership changed. Refresh the page to see the new price.', code: 'PLAN_CHANGED' }); return;
    }
    const token = crypto.randomBytes(32).toString('base64url');
    db = await pool.connect();
    await db.query('BEGIN');
    // One unpaid order per plan: pressing twice must not ask for the money twice.
    await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`membership:${site.business_id}:${req.user!.id}`]);
    const { rowCount: waiting } = await db.query(
      `SELECT 1 FROM memberships m JOIN orders o ON o.id=m.order_id
        WHERE m.business_id=$1 AND m.user_id=$2 AND m.plan_name=$3 AND o.status IN ('awaiting_payment','payment_reported')`,
      [site.business_id, req.user!.id, plan.name]);
    if (waiting) {
      await db.query('ROLLBACK');
      res.status(409).json({ error: 'You already ordered this membership. Open Orders to pay for it.', code: 'ALREADY_ORDERED' }); return;
    }
    const { rows } = await db.query(
      `INSERT INTO orders (seller_id, business_id, showroom_id, product_title, product_type, quantity, unit_price, total_price, currency,
                           buyer_id, buyer_name, buyer_phone, buyer_email, status, payment_provider, access_token_hash, payment_expires_at)
       VALUES ($1,$2,$3,$4,'membership',1,$5,$5,'ETB',$6,$7,$8,$9,'awaiting_payment','direct',$10, NOW() + make_interval(days => $11))
       RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [site.owner_id, site.business_id, site.id, `Membership: ${plan.name} (${plan.months} month${plan.months === 1 ? '' : 's'})`, plan.price, req.user!.id,
        contact.buyerName, contact.buyerPhone, contact.buyerEmail, hashToken(token), PAYMENT_WINDOW_DAYS]);
    const order = rows[0] as Record<string, unknown>;
    await db.query('INSERT INTO memberships (order_id, business_id, user_id, plan_name, months) VALUES ($1,$2,$3,$4,$5)', [order.id, site.business_id, req.user!.id, plan.name, plan.months]);
    await db.query('COMMIT');
    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link });
    void notifyUser(site.owner_id, `Membership ordered: ${plan.name}`, `${contact.buyerName} ordered a membership. Confirm when you receive the payment; it then starts.`, '/orders');
    void emailBuyer(order, `Your order: ${String(order.product_title)}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. Pay the business directly with the details on your order page. Your membership starts when they confirm your payment.</p>
       <p><a href="${escapeHtml(link)}">Open your order</a></p>`);
  } catch (err) {
    await db?.query('ROLLBACK').catch(() => undefined);
    logger.error({ err: (err as Error).message }, 'Membership order failed');
    if (!res.headersSent) apiError.serverError(res, 'Could not place the order');
  } finally { db?.release(); }
});

/** The seller re-sends a gift code (lost email): a new code replaces the old one. */
router.post('/:id/resend-gift-code', requireAuth, async (req: Request, res: Response) => {
  try {
    const access = await orderForUser(req);
    if (!access || access.role === 'buyer') { apiError.notFound(res, 'Order not found'); return; }
    if (access.order.product_type !== 'gift') { res.status(409).json({ error: 'Only a gift card or package order has a code' }); return; }
    // A paid order whose code was never issued (a fault after the payment was confirmed) gets its first code here (QA 24 Dec 2026).
    const paid = !!access.order.payment_confirmed_at && ['paid', 'confirmed', 'completed'].includes(String(access.order.status));
    const gift = await replaceGiftCode(pool, String(access.order.id)) ?? (paid ? await issueGiftCode(pool, String(access.order.id)) : null);
    if (!gift) { res.status(409).json({ error: 'The code is issued when you confirm the payment' }); return; }
    res.json({ sent: true, code_last4: gift.view.code_last4 });
    void emailGiftCode(access.order, gift.code, gift.view);
  } catch { apiError.serverError(res, 'Could not re-send the code'); }
});

// ── Appointments: book a free time for a service (Health & Medical audit F-003) ──

/** How long an unpaid or unpriced booking is held after its start (so "pay at the visit" works). */
const APPOINTMENT_GRACE_HOURS = 24;
const appointmentLimiter = guestLimiter;

/**
 * Status and hold of a new booking.
 * - Price on request: 'requested' (the business confirms the price).
 * - With appointment_deposits on (Beauty audit F-004):
 *   - a deposit: 'awaiting_payment' for the deposit, held deposit_hold_hours
 *     (never past an hour before the visit, never under 15 minutes), then
 *     released by the expiry job;
 *   - no deposit: 'confirmed', paid at the visit; held until the visit.
 * - Flag off: 'awaiting_payment' for the full price, held a day past the visit (as before).
 */
export function bookingTerms(price: number | null, deposit: number | null, holdHours: number, startsAt: Date, depositsOn: boolean, now = new Date(), isFree = false):
  { status: string; deposit: number | null; expiresAt: Date } {
  const graceEnd = new Date(startsAt.getTime() + APPOINTMENT_GRACE_HOURS * 3600_000);
  // A free booking (a table) is confirmed straight away (Food audit F-005).
  if (isFree) return { status: 'confirmed', deposit: null, expiresAt: graceEnd };
  if (price === null) return { status: 'requested', deposit: null, expiresAt: graceEnd };
  if (!depositsOn) return { status: 'awaiting_payment', deposit: null, expiresAt: graceEnd };
  if (deposit === null) return { status: 'confirmed', deposit: null, expiresAt: graceEnd };
  const hold = Math.min(now.getTime() + holdHours * 3600_000, startsAt.getTime() - 3600_000);
  return { status: 'awaiting_payment', deposit, expiresAt: new Date(Math.max(hold, now.getTime() + 15 * 60_000)) };
}

/**
 * POST /appointments — { service_id, starts_at, party_size?, staff_id? ('any' or an id), buyer_name, buyer_phone, buyer_email, notes? }.
 * Guests welcome. No health details are asked (owner decision 2026-11-28): the
 * note is for practical things only. The business row is locked while the
 * slot is re-checked, so two visitors can never take the same last place.
 * Priced services start awaiting payment (pay online to the business's
 * accounts or at the visit); "price on request" services start as requested.
 */
router.post('/appointments', appointmentLimiter, optionalAuth, async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const serviceId = typeof body.service_id === 'string' && UUID_RE.test(body.service_id) ? body.service_id : '';
  const startsAt = new Date(String(body.starts_at ?? ''));
  const party = body.party_size === undefined ? 1 : Number(body.party_size);
  const wantedStaff = typeof body.staff_id === 'string' && UUID_RE.test(body.staff_id) ? body.staff_id : null;
  if (body.staff_id !== undefined && body.staff_id !== null && body.staff_id !== 'any' && !wantedStaff) { apiError.validationError(res, 'Choose a person from the list'); return; }
  if (!serviceId || Number.isNaN(startsAt.getTime())) { apiError.validationError(res, 'Choose a service and a time'); return; }
  if (!Number.isInteger(party) || party < 1 || party > 100) { apiError.validationError(res, 'Number of people must be 1 to 100'); return; }
  const contact = buyerContact(res, body);
  if (!contact) return;
  let orderId: string | null = null;
  try {
    if (!(await isEnabled('appointment_booking', req.user?.id ?? null))) {
      res.status(503).json({ error: 'Online booking is not available right now', code: 'FEATURE_OFF' }); return;
    }
    const { rows: services } = await pool.query<ServiceRow & { owner_id: string; business_name: string }>(
      `SELECT s.id, s.business_id, s.name, s.duration_minutes, s.buffer_minutes, s.price, s.currency, s.capacity, s.active,
              s.deposit_amount, s.deposit_hold_hours, s.is_free, s.start_times, s.meeting_modes, s.weekly_max_weeks, b.owner_id, b.business_name, b.business_type
         FROM appointment_services s JOIN businesses b ON b.id = s.business_id WHERE s.id=$1`,
      [serviceId],
    );
    const service = services[0] as (ServiceRow & { owner_id: string; business_name: string; business_type: string | null; deposit_amount: string | null; deposit_hold_hours: number; is_free: boolean; weekly_max_weeks: number | null }) | undefined;
    if (!service || !service.active) { apiError.notFound(res, 'This service is not available'); return; }
    if (req.user?.id && service.owner_id === req.user.id) { apiError.validationError(res, 'You cannot book your own business'); return; }
    const access = await getBusinessSubscriptionAccess(service.business_id);
    if (rejectViewGate(res, businessViewGate(access, req), 'This service is not available')) return;
    if (!takesOnlineBookings(access)) { apiError.notFound(res, 'This service is not available'); return; }

    const date = new Date(startsAt.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
    const occupiedEnd = new Date(startsAt.getTime() + (service.duration_minutes + service.buffer_minutes) * 60_000);
    const price = service.price === null ? null : Number(service.price);
    const [staffOn, depositsOn, fixedOn, modesOn] = await Promise.all([isEnabled('appointment_staff', req.user?.id ?? null), isEnabled('appointment_deposits', req.user?.id ?? null), isEnabled('fixed_start_times', req.user?.id ?? null), isEnabled('meeting_modes', req.user?.id ?? null)]);
    if (!fixedOn) service.start_times = null;
    // In person, phone or video (Professional Services audit F-003): asked only when the service offers a choice.
    const modes = modesOn ? (service.meeting_modes ?? []) : [];
    const meetingMode = modes.length ? (modes.find((m) => m === body.meeting_mode) ?? null) : null;
    if (modes.length && !meetingMode) { apiError.validationError(res, 'Choose how you would like to meet'); return; }
    const terms = bookingTerms(price, service.deposit_amount === null ? null : Number(service.deposit_amount) * party, service.deposit_hold_hours ?? 3, startsAt, depositsOn, new Date(), !!service.is_free);
    // Who the lesson is for (Education audit F-005): me, or my child with the parent's consent.
    const [learnerOn, weeklyOn] = await Promise.all([isEnabled('learner_details', req.user?.id ?? null), isEnabled('weekly_lessons', req.user?.id ?? null)]);
    const learner = learnerOn ? learnerInput(res, body) : { learnerName: null, learnerAge: null, consentAt: null };
    if (!learner) return;
    // A ride's route or the customer's vehicle (Transport audit F-002, F-006): asked by business type.
    const mode = (await isEnabled('transport_details', req.user?.id ?? null)) ? bookingMode(service.business_type) : null;
    let transport: Details | null = null;
    if (mode) {
      const got = mode === 'trip' ? tripInput(body) : vehicleInput(body);
      if ('error' in got) { apiError.validationError(res, got.error); return; }
      transport = mode === 'vehicle' && !got.details.vehicle_type && !got.details.plate ? null : got.details;
    }
    // Where to come and what needs doing (Construction audit F-006, F-009): asked at home-service businesses.
    let job: JobDetails | null = null;
    if ((await isEnabled('job_details', req.user?.id ?? null)) && visitMode(service.business_type)) {
      const got = visitInput(body, service.business_type);
      if ('error' in got) { apiError.validationError(res, got.error); return; }
      job = got.details;
    }
    // Which animals and where the farm is; the crop and field (Agriculture audit F-007, F-011).
    const farmVisit = visitKind(service.business_type);
    if (farmVisit && await isEnabled('farm_details', req.user?.id ?? null)) {
      const got = farmVisit === 'vet' ? vetVisitInput(body) : fieldVisitInput(body);
      if ('error' in got) { apiError.validationError(res, got.error); return; }
      job = got.details;
    }
    // The same weekly time for a term (Education, owner decision 9 Dec 2026): every week must be free.
    const weeks = body.weeks === undefined || body.weeks === null || body.weeks === 1 ? 1 : Number(body.weeks);
    if (weeks !== 1) {
      if (!weeklyOn || !service.weekly_max_weeks) { apiError.validationError(res, 'This service is booked one time at a time'); return; }
      if (!Number.isInteger(weeks) || weeks < 2 || weeks > service.weekly_max_weeks) { apiError.validationError(res, `Choose 2 to ${service.weekly_max_weeks} weeks`); return; }
      if (terms.deposit || price === null) { apiError.validationError(res, 'Weekly booking is not available for this service; book one time'); return; }
      // Bookings open up to BOOKING_DAYS_AHEAD days ahead, so the last week must fall inside it (review 2026-12-09).
      const addis = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: BOOKING_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
      const daysAhead = Math.round((Date.parse(`${addis(startsAt)}T00:00:00Z`) - Date.parse(`${todayAddis()}T00:00:00Z`)) / 86_400_000);
      const fit = Math.floor((BOOKING_DAYS_AHEAD - daysAhead) / 7) + 1;
      if (weeks > fit) {
        apiError.validationError(res, fit >= 2 ? `Bookings open up to ${BOOKING_DAYS_AHEAD} days ahead: from this date choose up to ${fit} weeks` : `Bookings open up to ${BOOKING_DAYS_AHEAD} days ahead: choose an earlier date for weekly lessons`);
        return;
      }
    }
    const starts = Array.from({ length: weeks }, (_, k) => new Date(startsAt.getTime() + k * 7 * 86_400_000));
    const seriesId = weeks > 1 ? crypto.randomUUID() : null;
    const confirm = guestConfirmation(req.user?.id ?? null);
    const tokens: string[] = [];
    const orders: Array<Record<string, unknown>> = [];
    const client = await pool.connect();
    let order: Record<string, unknown>;
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM businesses WHERE id=$1 FOR UPDATE', [service.business_id]);
      // A weekly series is one booking for the limit.
      await checkContactHolds(client, service.business_id, contactOf(contact, req.user?.id ?? null), party);
      for (const [week, startsAt] of starts.entries()) {
      const date = new Date(startsAt.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
      const occupiedEnd = new Date(startsAt.getTime() + (service.duration_minutes + service.buffer_minutes) * 60_000);
      const takenMessage = weeks > 1 ? `Week ${week + 1} (${new Date(startsAt.getTime() + 3 * 3600_000).toISOString().slice(0, 10)}) is not free. Choose another time or fewer weeks.` : 'That time was just taken. Please choose another.';
      const weekTerms = week === 0 ? terms : bookingTerms(price, null, service.deposit_hold_hours ?? 3, startsAt, depositsOn, new Date(), !!service.is_free);
      const token = crypto.randomBytes(32).toString('base64url');
      tokens.push(token);
      // With staff (Beauty audit F-003): the chosen person, or the free person with the fewest bookings that day.
      const staff = staffOn ? await staffForService(client as never, service.id) : [];
      let staffId: string | null = null;
      if (staff.length) {
        if (wantedStaff && !staff.some((p) => p.id === wantedStaff)) {
          await client.query('ROLLBACK'); apiError.validationError(res, 'That person does not do this service'); return;
        }
        const slot = (await freeStaffSlots(client as never, service, staff, date, party, wantedStaff))
          .find((s) => new Date(s.starts_at).getTime() === startsAt.getTime());
        if (!slot) {
          await client.query('ROLLBACK');
          res.status(409).json({ error: takenMessage, code: 'SLOT_TAKEN' });
          return;
        }
        if (slot.staff_ids.length === 1) staffId = slot.staff_ids[0];
        else {
          const { rows: load } = await client.query<{ staff_id: string; n: number }>(
            `SELECT o.staff_id, COUNT(*)::int AS n FROM orders o
              WHERE o.staff_id = ANY($1) AND o.starts_at >= $2::date::timestamptz - INTERVAL '3 hours' AND o.starts_at < $2::date::timestamptz + INTERVAL '21 hours'
                AND ${HOLDS_ROOMS_SQL} GROUP BY o.staff_id`,
            [slot.staff_ids, date],
          );
          const count = (id: string) => load.find((l) => l.staff_id === id)?.n ?? 0;
          staffId = [...slot.staff_ids].sort((a, b) => count(a) - count(b) || staff.findIndex((p) => p.id === a) - staff.findIndex((p) => p.id === b))[0];
        }
      } else {
        const free = await freeSlots(client as never, service, date, party);
        if (!free.some((s) => new Date(s.starts_at).getTime() === startsAt.getTime())) {
          await client.query('ROLLBACK');
          res.status(409).json({ error: takenMessage, code: 'SLOT_TAKEN' });
          return;
        }
      }
      const when = startsAt.toLocaleString('en-GB', { timeZone: BOOKING_TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      const { rows } = await client.query(
        `INSERT INTO orders (seller_id, business_id, product_title, product_type, quantity, unit_price, total_price, currency,
                             buyer_id, buyer_name, buyer_phone, buyer_email, notes, status, payment_provider,
                             access_token_hash, payment_expires_at, appointment_service_id, starts_at, ends_at, party_size, staff_id, deposit_amount, meeting_mode,
                             learner_name, learner_age, guardian_consent_at, series_id, transport_details, job_details)
         VALUES ($1,$2,$3,'appointment',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'direct',$14,$15,$16,$17,$18,$4,$19,$20,$21,$22,$23,$24,$25,$26,$27)
         RETURNING ${PUBLIC_ORDER_COLUMNS}`,
        [service.owner_id, service.business_id, `${service.name} · ${when}${weeks > 1 ? ` (week ${week + 1} of ${weeks})` : ''}`, party, price, price === null ? 0 : Math.round(price * party * 100) / 100,
          service.currency ?? 'ETB', req.user?.id ?? null, contact.buyerName, contact.buyerPhone, contact.buyerEmail, contact.notes,
          weekTerms.status, hashToken(token), weekTerms.expiresAt,
          service.id, startsAt, occupiedEnd, staffId, weekTerms.deposit, meetingMode,
          learner.learnerName, learner.learnerAge, learner.consentAt, seriesId, transport, job],
      );
      orders.push(rows[0] as Record<string, unknown>);
      }
      order = await markUnconfirmed(client, orders[0], confirm);
      orderId = String(order.id);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (err instanceof HoldLimitError) { res.status(429).json(holdLimitBody(err)); return; }
      throw err;
    } finally {
      client.release();
    }
    const details = await sellerPaymentDetails(service.business_id);
    const token = tokens[0];
    const link = orderUrl(token);
    res.status(201).json({ order: publicOrder(order), access_token: token, order_url: link, ...details, ...(weeks > 1 ? { series: orders.map((o, i) => ({ order: publicOrder(o), access_token: tokens[i] })) } : {}) });
    const forWhom = order.learner_name ? ` for ${String(order.learner_name)}` : '';
    const series = weeks > 1 ? `<p>Weekly lessons: ${orders.map((o, i) => `<a href="${escapeHtml(orderUrl(tokens[i]))}">${escapeHtml(String(o.product_title))}</a>`).join('<br>')}</p>` : '';
    const withWhom = order.staff_name ? ` with ${String(order.staff_name)}` : '';
    const trip = [describeTransport(transport), farmVisit ? describeFarm(job) : describeJob(job)].filter(Boolean).join(' · ');
    const tellOwner = !order.unconfirmed_until;
    if (tellOwner) void notifyUser(service.owner_id, `New booking: ${String(order.product_title)}`, `${contact.buyerName} booked ${String(order.product_title)}${withWhom}${forWhom}${weeks > 1 ? ` and the same time for ${weeks - 1} more weeks` : ''}${trip ? ` (${trip})` : ''}.`, '/orders');
    if (tellOwner) void emailUser(service.owner_id, `New booking: ${String(order.product_title)}`,
      `<p>${escapeHtml(contact.buyerName)} booked <strong>${escapeHtml(order.product_title)}</strong>${party > 1 ? ` for ${party} people` : ''}.</p>${trip ? `<p>${escapeHtml(trip)}</p>` : ''}<p>See it in your Orders.</p>`);
    void emailGuestBooking(order, confirm.code, `Your booking: ${String(order.product_title)}`,
      `<p>Thank you, ${escapeHtml(contact.buyerName)}. You booked <strong>${escapeHtml(order.product_title)}</strong>${escapeHtml(withWhom)} at ${escapeHtml(service.business_name)}.</p>
       ${terms.deposit ? `<p>Please pay the deposit of ${escapeHtml(terms.deposit.toLocaleString('en-US'))} ${escapeHtml(service.currency ?? 'ETB')} to the business by ${escapeHtml(terms.expiresAt.toLocaleString('en-GB', { timeZone: BOOKING_TIME_ZONE, hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }))}, or the time is released. The rest is paid at the visit.</p>` : terms.status === 'confirmed' ? (mode === 'trip' ? '<p>You pay the driver.</p>' : '<p>You pay at the visit.</p>') : ''}
       ${series}
       <p><a href="${escapeHtml(confirmLink(link, confirm.code))}">View or cancel your booking</a></p>
       <p>Keep this link private: anyone with it can see your booking.</p>`);
  } catch (err) {
    logger.error({ err: (err as Error).message, orderId }, 'Appointment booking failed');
    apiError.serverError(res, 'Could not book that time');
  }
});

// 'confirmed' is a booking paid at the visit (Beauty audit F-004): nothing paid yet, so the guest may cancel.
const CANCELLABLE = ['requested', 'awaiting_payment', 'payment_reported', 'confirmed'];

/** The buyer cancels a booking that has not started (and is not yet paid). */
async function cancelAppointment(res: Response, order: Record<string, unknown>): Promise<void> {
  if (order.product_type === 'enrolment') { await cancelEnrolment(res, order); return; }
  if (order.product_type !== 'appointment') { res.status(409).json({ error: 'Only a booking can be cancelled here' }); return; }
  if (!CANCELLABLE.includes(String(order.status)) || new Date(String(order.starts_at)).getTime() <= Date.now()) {
    res.status(409).json({ error: 'This booking can no longer be cancelled here. Contact the business.' }); return;
  }
  const { rows } = await pool.query(
    `UPDATE orders SET status='cancelled', updated_at=NOW() WHERE id=$1 AND status = ANY($2) RETURNING ${PUBLIC_ORDER_COLUMNS}`,
    [order.id, CANCELLABLE],
  );
  if (!rows.length) { res.status(409).json({ error: 'Booking changed; refresh and try again' }); return; }
  res.json({ order: publicOrder(rows[0] as Record<string, unknown>) });
  void notifyUser(String(order.seller_id), `Booking cancelled: ${String(order.product_title)}`, `${String(order.buyer_name || 'The customer')} cancelled.`, '/orders');
}

/**
 * The learner (or parent) cancels an enrolment, or leaves a waiting list, before the class starts and before
 * anything is paid; the seat is free again (review 2026-12-09).
 */
async function cancelEnrolment(res: Response, order: Record<string, unknown>): Promise<void> {
  const started = typeof order.event_date === 'string' && order.event_date < todayAddis();
  if (!['requested', 'awaiting_payment', 'confirmed'].includes(String(order.status)) || started) {
    res.status(409).json({ error: 'This enrolment can no longer be cancelled here. Contact the school.' }); return;
  }
  const { rows } = await pool.query(
    `UPDATE orders SET status='cancelled', updated_at=NOW() WHERE id=$1 AND status = ANY($2) RETURNING ${PUBLIC_ORDER_COLUMNS}`,
    [order.id, ['requested', 'awaiting_payment', 'confirmed']],
  );
  if (!rows.length) { res.status(409).json({ error: 'Enrolment changed; refresh and try again' }); return; }
  res.json({ order: publicOrder(rows[0] as Record<string, unknown>) });
  const what = order.waitlisted ? 'left the waiting list' : 'cancelled the enrolment';
  void notifyUser(String(order.seller_id), `Enrolment cancelled: ${String(order.product_title)}`, `${String(order.buyer_name || 'The learner')} ${what}.`, '/orders');
}

router.post('/link/:token/cancel', reportLimiter, async (req: Request, res: Response) => {
  try {
    const order = await orderByToken(req.params.token);
    if (!order) { apiError.notFound(res, 'Order not found'); return; }
    await cancelAppointment(res, order);
  } catch { apiError.serverError(res, 'Could not cancel the booking'); }
});

router.post('/:id/cancel-booking', requireAuth, async (req: Request, res: Response) => {
  try {
    const access = await orderForUser(req);
    if (!access || access.role === 'seller') { apiError.notFound(res, 'Order not found'); return; }
    await cancelAppointment(res, access.order);
  } catch { apiError.serverError(res, 'Could not cancel the booking'); }
});

/**
 * POST /:id/attended — the business marks a booking as attended: it becomes
 * completed (payment counted as received at the visit if it was not
 * confirmed before), so the customer can leave a review.
 * POST /:id/no-show — the customer did not come: cancelled with no_show set.
 */
router.post('/:id/attended', requireAuth, async (req: Request, res: Response) => {
  try {
    const access = await orderForUser(req);
    if (!access || access.role === 'buyer') { apiError.notFound(res, 'Order not found'); return; }
    const { rows } = await pool.query(
      `UPDATE orders SET status='completed', payment_confirmed_at=COALESCE(payment_confirmed_at, NOW()), updated_at=NOW()
        WHERE id=$1 AND product_type='appointment' AND starts_at <= NOW() + INTERVAL '1 hour'
          AND status IN ('awaiting_payment','payment_reported','paid','confirmed') RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [req.params.id],
    );
    if (!rows.length) { res.status(409).json({ error: 'Only a booking that has started can be marked attended' }); return; }
    res.json({ order: publicOrder(rows[0] as Record<string, unknown>) });
    void tellWhenFull(access.order);
  } catch { apiError.serverError(res, 'Could not update the booking'); }
});

router.post('/:id/no-show', requireAuth, async (req: Request, res: Response) => {
  try {
    const access = await orderForUser(req);
    if (!access || access.role === 'buyer') { apiError.notFound(res, 'Order not found'); return; }
    const { rows } = await pool.query(
      `UPDATE orders SET status='cancelled', no_show=TRUE, updated_at=NOW()
        WHERE id=$1 AND product_type='appointment' AND starts_at <= NOW()
          AND status IN ('requested','awaiting_payment','payment_reported','paid','confirmed') RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [req.params.id],
    );
    if (!rows.length) { res.status(409).json({ error: 'Only a booking whose time has passed can be marked as a no-show' }); return; }
    res.json({ order: publicOrder(rows[0] as Record<string, unknown>) });
  } catch { apiError.serverError(res, 'Could not update the booking'); }
});

// ── Seller answers a request ─────────────────────────────────────────────────

/** POST /:id/set-price { unit_price } — confirms a request at a price; the buyer can then pay. */
router.post('/:id/set-price', requireAuth, async (req: Request, res: Response) => {
  try {
    const access = await orderForUser(req);
    if (!access || access.role === 'buyer') { apiError.notFound(res, 'Order not found'); return; }
    if (access.order.product_type === 'application') { res.status(409).json({ error: 'A job application has no price. Contact the applicant, or decline.' }); return; }
    if (access.order.product_type === 'admission') { res.status(409).json({ error: 'A school application has no price. Contact the parent, or decline.' }); return; }
    if (access.order.product_type === 'enquiry') { res.status(409).json({ error: 'An enquiry has no price. Call the customer back, or decline.' }); return; }
    if (access.order.waitlisted) { res.status(409).json({ error: 'This learner is on the waiting list. Offer them a place first.', code: 'WAITLISTED' }); return; }
    const unitPrice = Number(req.body?.unit_price);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0 || unitPrice > 10_000_000) { apiError.validationError(res, 'Enter a price greater than 0'); return; }
    // A priced booking keeps the booking rules (review 2026-11-29): with deposits on it is confirmed and paid at
    // the visit, held until a day after it; otherwise it waits for payment until then too, never only 7 days.
    const isBooking = access.order.product_type === 'appointment' && !!access.order.starts_at;
    const payAtVisit = isBooking && await isEnabled('appointment_deposits', req.user?.id ?? null);
    if (isBooking) {
      const { rows } = await pool.query(
        `UPDATE orders SET unit_price=$2::numeric, total_price=ROUND($2::numeric * quantity, 2), status=$3,
                payment_expires_at=starts_at + make_interval(hours => $4), updated_at=NOW()
          WHERE id=$1 AND status='requested' AND (payment_expires_at IS NULL OR payment_expires_at > NOW()) AND (unconfirmed_until IS NULL OR unconfirmed_until > NOW()) RETURNING ${PUBLIC_ORDER_COLUMNS}`,
        [req.params.id, Math.round(unitPrice * 100) / 100, payAtVisit ? 'confirmed' : 'awaiting_payment', APPOINTMENT_GRACE_HOURS],
      );
      if (!rows.length) { res.status(409).json(lapsedHold(access.order) ? HOLD_LAPSED : { error: 'Only a request can be priced' }); return; }
      const order = rows[0] as Record<string, unknown>;
      res.json({ order: publicOrder(order) });
      const total = `${Number(order.total_price).toLocaleString('en-US')} ${String(order.currency)}`;
      const how = payAtVisit ? 'You pay at the visit.' : 'Pay the business with the details on your booking page, or at the visit.';
      void notifyUser(order.buyer_id as string | null, `Price confirmed: ${String(order.product_title)}`, `The business confirmed ${total}. ${how}`, '/orders');
      void emailBuyer(order, `Price confirmed: ${String(order.product_title)}`, `<p>The business confirmed your booking for ${escapeHtml(order.product_title)} at <strong>${escapeHtml(total)}</strong>. ${escapeHtml(how)}</p>`);
      return;
    }
    if (access.order.product_type === 'enrolment' && access.order.class_id) {
      // A lapsed enrolment no longer holds its seat, so someone else may have it (review 2026-12-09).
      const lapsed = access.order.payment_expires_at && new Date(String(access.order.payment_expires_at)).getTime() <= Date.now();
      if (lapsed) { res.status(409).json({ error: 'This enrolment was not confirmed in time and no longer holds a seat. Ask the learner to enrol again.', code: 'HOLD_LAPSED' }); return; }
    }
    const details = await sellerPaymentDetails(access.order.business_id as string | null);
    if (!(details.payment_accounts as unknown[]).length) {
      res.status(409).json({ error: 'Add a payment account to your business first, so the buyer knows how to pay you.', code: 'NO_PAYMENT_ACCOUNTS' });
      return;
    }
    const { rows } = await pool.query(
      `UPDATE orders SET unit_price=$2::numeric, total_price=ROUND($2::numeric * COALESCE(amount, quantity) * COALESCE(nights, 1) * COALESCE(deliveries, 1), 2), status='awaiting_payment',
              payment_expires_at=NOW() + make_interval(days => $3), updated_at=NOW()
        WHERE id=$1 AND status='requested' AND (payment_expires_at IS NULL OR payment_expires_at > NOW()) AND (unconfirmed_until IS NULL OR unconfirmed_until > NOW()) RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [req.params.id, Math.round(unitPrice * 100) / 100, PAYMENT_WINDOW_DAYS],
    );
    if (!rows.length) { res.status(409).json(lapsedHold(access.order) ? HOLD_LAPSED : { error: 'Only a request can be priced' }); return; }
    const order = rows[0] as Record<string, unknown>;
    res.json({ order: publicOrder(order) });
    const total = `${Number(order.total_price).toLocaleString('en-US')} ${String(order.currency)}`;
    void notifyUser(order.buyer_id as string | null, `Price confirmed: ${String(order.product_title)}`, `The seller confirmed ${total}. Pay them directly, then report the payment.`, '/orders');
    void emailBuyer(order, `Price confirmed: ${String(order.product_title)}`,
      `<p>The seller confirmed your request for ${escapeHtml(order.product_title)} at <strong>${escapeHtml(total)}</strong>.</p>
       <p>Open the link we sent when you made the request to see how to pay, then tap "I've paid". Unpaid orders expire after ${PAYMENT_WINDOW_DAYS} days.</p>`);
  } catch (err) {
    // A price × amount × deliveries beyond the total column (about 10 billion ETB) is refused, not a 500 (seventh review).
    if ((err as { code?: string }).code === '22003') { apiError.validationError(res, 'That price makes the total too large. Check the price for one unit.'); return; }
    apiError.serverError(res, 'Could not set the price');
  }
});

/** POST /:id/decline-request — the seller can't take this request. */
router.post('/:id/decline-request', requireAuth, async (req: Request, res: Response) => {
  try {
    const access = await orderForUser(req);
    if (!access || access.role === 'buyer') { apiError.notFound(res, 'Order not found'); return; }
    const { rows } = await pool.query(
      `UPDATE orders SET status='cancelled', updated_at=NOW() WHERE id=$1 AND status='requested' RETURNING ${PUBLIC_ORDER_COLUMNS}`,
      [req.params.id],
    );
    if (!rows.length) { res.status(409).json({ error: 'Only a request can be declined' }); return; }
    const order = rows[0] as Record<string, unknown>;
    res.json({ order: publicOrder(order) });
    if (order.product_type === 'admission') {
      // A school application (Education audit F-004): no price, so no "nothing was charged".
      void notifyUser(order.buyer_id as string | null, `${String(order.product_title)}: no place offered`, 'Thank you for applying. The school cannot offer a place this time.', '/orders');
      void emailBuyer(order, `${String(order.product_title)}: no place offered`, `<p>Thank you for applying. The school cannot offer ${escapeHtml(String(order.learner_name ?? 'your child'))} a place this time.</p>`);
      return;
    }
    if (order.product_type === 'enquiry') {
      // A vehicle enquiry (Transport audit F-005): nothing was ordered or reserved.
      void notifyUser(order.buyer_id as string | null, `${String(order.product_title)}: closed`, 'The seller closed your enquiry. Nothing was ordered or reserved.', '/orders');
      void emailBuyer(order, `${String(order.product_title)}: closed`, `<p>The seller closed your enquiry (${escapeHtml(String(order.product_title))}). Nothing was ordered or reserved.</p>`);
      return;
    }
    if (order.product_type === 'application') {
      // A job application (Professional Services audit F-005): no price, so no "nothing was charged".
      void notifyUser(order.buyer_id as string | null, `${String(order.product_title)}: not taken forward`, 'Thank you for applying. The business will not take your application further.', '/orders');
      void emailBuyer(order, `${String(order.product_title)}: not taken forward`, `<p>Thank you for applying. The business will not take your ${escapeHtml(String(order.product_title).toLowerCase())} further.</p>`);
      return;
    }
    void notifyUser(order.buyer_id as string | null, `Request declined: ${String(order.product_title)}`, 'The seller cannot take this request.', '/orders');
    void emailBuyer(order, `Request declined: ${String(order.product_title)}`, `<p>The seller cannot take your request for ${escapeHtml(order.product_title)}. Nothing was charged.</p>`);
  } catch { apiError.serverError(res, 'Could not decline the request'); }
});

// ── Receipt (buyer and seller only, short-lived link) ────────────────────────

async function sendReceipt(res: Response, order: Record<string, unknown>): Promise<void> {
  if (!order.receipt_key) { apiError.notFound(res, 'No receipt uploaded'); return; }
  res.set('Cache-Control', 'private, no-store');
  res.json({ url: await signedReceiptUrl(String(order.receipt_key)) });
}

router.get('/link/:token/receipt', reportLimiter, async (req: Request, res: Response) => {
  try {
    const order = await orderByToken(req.params.token);
    if (!order) { apiError.notFound(res, 'Order not found'); return; }
    await sendReceipt(res, order);
  } catch { apiError.serverError(res, 'Could not load the receipt'); }
});

router.get('/:id/receipt', requireAuth, async (req: Request, res: Response) => {
  try {
    const access = await orderForUser(req);
    if (!access) { apiError.notFound(res, 'Order not found'); return; }
    await sendReceipt(res, access.order);
  } catch { apiError.serverError(res, 'Could not load the receipt'); }
});

// ── Expiry ───────────────────────────────────────────────────────────────────

/** Expires direct orders not confirmed in time and releases their stock. */
export async function expireStaleDirectOrders(): Promise<number> {
  const { rows } = await pool.query(
    // `prev` keeps the status before the update, so the message can say what was missing.
    `WITH prev AS (
       SELECT id, status FROM orders
        WHERE (payment_provider='cod' AND status='pending' AND payment_expires_at < NOW())
           OR payment_provider='direct' AND ((payment_expires_at < NOW()
          AND (status IN ('requested','awaiting_payment','payment_reported')
               -- A booking paid at the visit that was not marked attended or no-show a day after its time (Beauty audit F-004).
               OR (product_type='appointment' AND status='confirmed' AND deposit_amount IS NULL)))
          -- A guest's booking whose emailed link was not opened within the 30 minutes (lib/bookingHolds.ts).
          OR (unconfirmed_until < NOW() AND status IN ('requested','awaiting_payment','confirmed') AND payment_confirmed_at IS NULL))
        FOR UPDATE),
     upd AS (UPDATE orders SET status='expired', updated_at=NOW() WHERE id IN (SELECT id FROM prev) RETURNING ${PUBLIC_ORDER_COLUMNS})
     SELECT upd.*, prev.status AS prev_status FROM upd JOIN prev USING (id)`,
  );
  if (!rows.length) return 0;
  await releaseOrderInventory(pool as never, rows.map((r) => String(r.id))).catch((err) => logger.error({ err }, 'release stock for expired orders failed'));
  for (const order of rows as Array<Record<string, unknown>>) {
    // A guest's booking never confirmed from the email closes quietly: the business was never told of it.
    if (order.unconfirmed_until) continue;
    const buyerSaidPaid = order.prev_status === 'payment_reported';
    if (buyerSaidPaid) void alertReportedOrderClosed(order);
    if (order.product_type === 'appointment') {
      if (order.deposit_amount && new Date(String(order.starts_at)).getTime() > Date.now()) {
        // An unpaid deposit releases the time before the visit (Beauty audit F-004): tell both sides.
        void notifyUser(String(order.seller_id), `Deposit not paid: ${String(order.product_title)}`, 'No deposit was confirmed in time, so the time is free for others again.', '/orders');
        void notifyUser(order.buyer_id as string | null, `Booking released: ${String(order.product_title)}`, 'The deposit was not confirmed in time, so the time was released.', '/orders');
        void emailBuyer(order, `Booking released: ${String(order.product_title)}`,
          `<p>Your booking for ${escapeHtml(order.product_title)} was released because the business did not confirm a deposit in time. If you paid, contact the business with your payment reference; you can also book another time.</p>`);
        continue;
      }
      // A booking left unconfirmed a day after its time (Health & Medical audit F-003).
      void notifyUser(String(order.seller_id), `Booking closed: ${String(order.product_title)}`, 'It was not marked attended or paid within a day of its time.', '/orders');
      continue;
    }
    if (order.product_type === 'menu') {
      // A menu order not marked paid a few hours after its ready time (Food audit F-002; review 2026-11-29).
      void notifyUser(String(order.seller_id), `Order closed: ${String(order.product_title)}`, 'It was not marked paid within 6 hours of its ready time. If it was collected, you can still find it under closed orders.', '/orders');
      void notifyUser(order.buyer_id as string | null, `Order closed: ${String(order.product_title)}`, 'The business did not confirm this order in time.', '/orders');
      continue;
    }
    if (order.product_type === 'admission') {
      // A school application nobody answered closes quietly after ADMISSION_OPEN_DAYS (Education audit F-004).
      void notifyUser(String(order.seller_id), `Application closed: ${String(order.product_title)}`, `It got no answer within ${ADMISSION_OPEN_DAYS} days.`, '/orders');
      continue;
    }
    if (order.product_type === 'enrolment' && order.prev_status === 'requested') {
      // Education audit F-003: a waiting-list place lapses when the class starts; an unconfirmed enrolment frees its seat.
      if (order.waitlisted) {
        void notifyUser(order.buyer_id as string | null, `Waiting list closed: ${String(order.product_title)}`, 'The class has started and no place came free. Nothing was charged.', '/orders');
        void emailBuyer(order, `Waiting list closed: ${String(order.product_title)}`, `<p>${escapeHtml(String(order.product_title))} has started and no place came free. Nothing was charged.</p>`);
        continue;
      }
      void notifyUser(String(order.seller_id), `Enrolment closed: ${String(order.product_title)}`, order.class_id ? 'It was not confirmed in time, so the seat is free again.' : 'It was not confirmed in time.', '/orders');
      void notifyUser(order.buyer_id as string | null, `Enrolment closed: ${String(order.product_title)}`, 'The school did not confirm it in time. Nothing was charged.', '/orders');
      void emailBuyer(order, `Enrolment closed: ${String(order.product_title)}`, `<p>Your enrolment in ${escapeHtml(String(order.product_title))} was closed because the school did not confirm it in time. Nothing was charged; you can enrol again.</p>`);
      continue;
    }
    if (order.product_type === 'enquiry') {
      // A vehicle enquiry closes quietly after ENQUIRY_OPEN_DAYS (Transport audit F-005).
      void notifyUser(String(order.seller_id), `Enquiry closed: ${String(order.product_title)}`, `It got no answer within ${ENQUIRY_OPEN_DAYS} days.`, '/orders');
      continue;
    }
    if (order.product_type === 'application') {
      // An application nobody answered closes quietly after APPLICATION_OPEN_DAYS (Professional Services audit F-005).
      void notifyUser(String(order.seller_id), `Application closed: ${String(order.product_title)}`, `It got no answer within ${APPLICATION_OPEN_DAYS} days.`, '/orders');
      continue;
    }
    if (order.prev_status === 'requested' && ['room', 'rental', 'tour'].includes(String(order.product_type))) {
      // A room, rental or tour request the business did not answer within its hold (Hospitality review 2026-12-04).
      const what = order.product_type === 'tour' ? 'seats' : order.product_type === 'rental' ? (order.job_details ? 'machine' : 'vehicle') : 'room';
      void notifyUser(String(order.seller_id), `Request closed: ${String(order.product_title)}`, `It was not confirmed within ${ROOM_REQUEST_HOLD_HOURS} hours, so the ${what} ${what === 'seats' ? 'are' : 'is'} free again.`, '/orders');
      void notifyUser(order.buyer_id as string | null, `Request closed: ${String(order.product_title)}`, 'The business did not confirm in time. Nothing was charged.', '/orders');
      void emailBuyer(order, `Request closed: ${String(order.product_title)}`,
        `<p>Your request for ${escapeHtml(order.product_title)} was closed because the business did not confirm it within ${ROOM_REQUEST_HOLD_HOURS} hours. Nothing was charged; you can send a new request.</p>`);
      continue;
    }
    if (order.prev_status === 'pending') {
      // Only cash-on-delivery orders are 'pending' here: the seller did not confirm it within COD_PENDING_DAYS (QA pass 2 D-6).
      void notifyUser(String(order.seller_id), `Order closed: ${String(order.product_title)}`, 'This cash-on-delivery order was not confirmed within 7 days, so its stock is free again.', '/orders');
      void notifyUser(order.buyer_id as string | null, `Order closed: ${String(order.product_title)}`, 'The seller did not confirm this order within 7 days. Nothing was charged; you can order again.', '/orders');
      continue;
    }
    void notifyUser(order.buyer_id as string | null, `Order expired: ${String(order.product_title)}`, 'The payment was not confirmed in time.', '/orders');
    void notifyUser(String(order.seller_id), `Order expired: ${String(order.product_title)}`, order.unit_price === null ? 'The request got no price within 7 days.' : buyerSaidPaid ? 'The buyer said they paid, but the payment was not confirmed in time. Check your account.' : 'No payment was confirmed within 7 days.', '/orders');
    if (order.product_type === 'gift') void emailGiftBuyer(order, (lang) => giftExpiredEmail(lang, { name: String(order.product_title), days: PAYMENT_WINDOW_DAYS, saidPaid: buyerSaidPaid }));
    else void emailBuyer(order, `Order expired: ${String(order.product_title)}`, `<p>Your order for ${escapeHtml(order.product_title)} expired because the payment was not confirmed within ${PAYMENT_WINDOW_DAYS} days.</p>${buyerSaidPaid ? '<p>You told us you paid. Please contact the seller with your payment reference. NodBusiness does not hold the money.</p>' : ''}`);
  }
  return rows.length;
}

module.exports = router;
module.exports.expireStaleDirectOrders = expireStaleDirectOrders;
module.exports.hashToken = hashToken;
module.exports.findWebsiteItem = findWebsiteItem;
module.exports.PAYMENT_WINDOW_DAYS = PAYMENT_WINDOW_DAYS;
