/**
 * lib/checkoutPricing.ts — The one place a direct order's price is worked out.
 *
 * Business & Commerce audit 2026-11-27 (F-003 to F-006): buyers can order
 * several products from one shop, choose an option (size, colour…), use the
 * seller's coupon code and choose pickup or a delivery zone. Everything here
 * comes from the database; the browser only names what it wants, never a price.
 *
 * Totals: subtotal = Σ unit price × quantity; discount = coupon on the
 * subtotal (never more than it); delivery fee = the zone's fee, or 0 above the
 * zone's free-over amount (checked after the discount); total = subtotal −
 * discount + delivery fee.
 *
 * The platform still never holds money (docs/decisions/platform-model-decisions.md):
 * the buyer pays the seller this total directly.
 */
import pool from '../db/pool';
import { resolveProductBusiness } from './productBusiness';

type Queryable = { query: typeof pool.query };

export const MAX_CART_LINES = 50;
export const MAX_ORDER_TOTAL = 10_000_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const money = (n: number) => Math.round(n * 100) / 100;

export class CheckoutError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); this.name = 'CheckoutError'; }
}

export interface CheckoutFeatures { coupons: boolean; variants: boolean; delivery: boolean }

export interface LineInput { product_id: unknown; variant_id?: unknown; quantity?: unknown }
export interface CheckoutInput {
  lines: LineInput[];
  coupon_code?: unknown;
  delivery_method?: unknown;
  delivery_zone_id?: unknown;
}

export interface PricedLine {
  productId: string; variantId: string | null; title: string; variantLabel: string | null;
  quantity: number; unitPrice: number; lineTotal: number;
}

export interface PricedCheckout {
  sellerId: string; businessId: string | null; currency: string;
  lines: PricedLine[];
  itemCount: number; unitCount: number;
  subtotal: number;
  coupon: { id: string; code: string } | null; discount: number;
  deliveryMethod: 'pickup' | 'delivery' | null;
  deliveryZone: { id: string; name: string } | null; deliveryFee: number;
  total: number;
}

/** Normalises the requested lines (merging repeats) and rejects malformed input. */
export function parseLines(raw: unknown): Array<{ productId: string; variantId: string | null; quantity: number }> {
  if (!Array.isArray(raw) || raw.length === 0) throw new CheckoutError(422, 'VALIDATION_ERROR', 'Add at least one item');
  if (raw.length > MAX_CART_LINES) throw new CheckoutError(422, 'VALIDATION_ERROR', `At most ${MAX_CART_LINES} different items per order`);
  const merged = new Map<string, { productId: string; variantId: string | null; quantity: number }>();
  for (const item of raw as LineInput[]) {
    const productId = typeof item?.product_id === 'string' ? item.product_id : '';
    const variantId = item?.variant_id === undefined || item?.variant_id === null || item?.variant_id === '' ? null : String(item.variant_id);
    const quantity = item?.quantity === undefined ? 1 : Number(item.quantity);
    if (!UUID_RE.test(productId) || (variantId !== null && !UUID_RE.test(variantId))) throw new CheckoutError(422, 'VALIDATION_ERROR', 'Each item needs a valid product');
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10_000) throw new CheckoutError(422, 'VALIDATION_ERROR', 'Each item needs a quantity from 1 to 10,000');
    const key = `${productId}:${variantId ?? ''}`;
    const prev = merged.get(key);
    merged.set(key, { productId, variantId, quantity: (prev?.quantity ?? 0) + quantity });
  }
  return [...merged.values()];
}

/**
 * Prices an order. Throws CheckoutError with a buyer-readable message for
 * anything the buyer can fix (sold out, wrong code, another shop's item…).
 */
export async function priceCheckout(input: CheckoutInput, features: CheckoutFeatures, buyerUserId: string | null, db: Queryable = pool): Promise<PricedCheckout> {
  const wanted = parseLines(input.lines);
  if (!features.variants && wanted.some((l) => l.variantId)) throw new CheckoutError(503, 'FEATURE_OFF', 'Product options are not available right now');

  const productIds = [...new Set(wanted.map((l) => l.productId))];
  const { rows: products } = await db.query<Record<string, unknown>>(
    `SELECT id, seller_id, business_id, showroom_id, title, price, stock, status, currency FROM products WHERE id = ANY($1::uuid[])`,
    [productIds],
  );
  const byId = new Map(products.map((p) => [String(p.id), p]));
  const { rows: variants } = await db.query<Record<string, unknown>>(
    `SELECT id, product_id, name, value, price, stock FROM product_variants WHERE product_id = ANY($1::uuid[])`,
    [productIds],
  );
  const variantsOf = new Map<string, Array<Record<string, unknown>>>();
  for (const v of variants) variantsOf.set(String(v.product_id), [...(variantsOf.get(String(v.product_id)) ?? []), v]);

  let sellerId: string | null = null;
  let businessId: string | null | undefined;
  let currency: string | null = null;
  const lines: PricedLine[] = [];
  for (const line of wanted) {
    const product = byId.get(line.productId);
    if (!product || product.status !== 'active') throw new CheckoutError(404, 'NOT_FOUND', 'One of these products is no longer available');
    if (buyerUserId && product.seller_id === buyerUserId) throw new CheckoutError(422, 'VALIDATION_ERROR', 'You cannot buy your own product');
    const lineBusiness = await resolveProductBusiness(product, db);
    if (sellerId === null) { sellerId = String(product.seller_id); businessId = lineBusiness; currency = String(product.currency ?? 'ETB'); }
    else if (product.seller_id !== sellerId || lineBusiness !== businessId) throw new CheckoutError(422, 'MIXED_SHOPS', 'Order items from one shop at a time');
    else if (String(product.currency ?? 'ETB') !== currency) throw new CheckoutError(422, 'VALIDATION_ERROR', 'Items must use the same currency');

    const options = variantsOf.get(line.productId) ?? [];
    let unitPrice = Number(product.price);
    let variantLabel: string | null = null;
    if (line.variantId) {
      const v = options.find((o) => o.id === line.variantId);
      if (!v) throw new CheckoutError(422, 'VALIDATION_ERROR', `That option is not available for ${String(product.title)}`);
      if (Number(v.stock) < line.quantity) throw new CheckoutError(422, 'OUT_OF_STOCK', `Only ${Number(v.stock)} left of ${String(product.title)} (${String(v.name)}: ${String(v.value)})`);
      if (v.price !== null && v.price !== undefined) unitPrice = Number(v.price);
      variantLabel = `${String(v.name)}: ${String(v.value)}`;
    } else if (features.variants && options.length) {
      throw new CheckoutError(422, 'OPTION_REQUIRED', `Choose an option for ${String(product.title)}`);
    }
    if (product.stock !== null && product.stock !== undefined && Number(product.stock) < line.quantity) {
      throw new CheckoutError(422, 'OUT_OF_STOCK', `Only ${Number(product.stock)} of ${String(product.title)} in stock`);
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) throw new CheckoutError(422, 'VALIDATION_ERROR', `${String(product.title)} has no price yet`);
    lines.push({ productId: line.productId, variantId: line.variantId, title: String(product.title), variantLabel, quantity: line.quantity, unitPrice, lineTotal: money(unitPrice * line.quantity) });
  }
  // The same product twice (two options) must not exceed its own stock together.
  for (const id of productIds) {
    const product = byId.get(id)!;
    const units = lines.filter((l) => l.productId === id).reduce((n, l) => n + l.quantity, 0);
    if (product.stock !== null && product.stock !== undefined && Number(product.stock) < units) {
      throw new CheckoutError(422, 'OUT_OF_STOCK', `Only ${Number(product.stock)} of ${String(product.title)} in stock`);
    }
  }

  const subtotal = money(lines.reduce((n, l) => n + l.lineTotal, 0));

  const { coupon, discount, deliveryMethod, deliveryZone, deliveryFee } = await priceExtras(
    { sellerId: sellerId!, businessId: businessId ?? null, currency: currency ?? 'ETB', subtotal }, input, features, db);

  const total = money(subtotal - discount + deliveryFee);
  if (!(total > 0)) throw new CheckoutError(422, 'VALIDATION_ERROR', 'The order total must be more than 0');
  if (total > MAX_ORDER_TOTAL) throw new CheckoutError(422, 'TOTAL_TOO_HIGH', `Orders above ${MAX_ORDER_TOTAL.toLocaleString('en-US')} ${currency} are arranged with the seller directly`);

  return {
    sellerId: sellerId!, businessId: businessId ?? null, currency: currency ?? 'ETB',
    lines, itemCount: lines.length, unitCount: lines.reduce((n, l) => n + l.quantity, 0),
    subtotal, coupon, discount, deliveryMethod, deliveryZone, deliveryFee, total,
  };
}


export interface PriceExtras {
  coupon: { id: string; code: string } | null; discount: number;
  deliveryMethod: 'pickup' | 'delivery' | null; deliveryZone: { id: string; name: string } | null; deliveryFee: number;
}

/**
 * The seller's coupon and the delivery choice on a subtotal. Shared by product
 * checkout and menu orders (Food & Beverage audit F-002), so both price the same way.
 */
export async function priceExtras(
  base: { sellerId: string; businessId: string | null; currency: string; subtotal: number },
  input: Pick<CheckoutInput, 'coupon_code' | 'delivery_method' | 'delivery_zone_id'>, features: CheckoutFeatures, db: Queryable = pool,
): Promise<PriceExtras> {
  const { sellerId, businessId, currency, subtotal } = base;
  // Coupon: the seller's own code, active, in date, under its limit and minimum.
  let coupon: PriceExtras['coupon'] = null;
  let discount = 0;
  const rawCode = typeof input.coupon_code === 'string' ? input.coupon_code.trim() : '';
  if (rawCode) {
    if (!features.coupons) throw new CheckoutError(503, 'FEATURE_OFF', 'Coupon codes are not available right now');
    if (!/^[A-Za-z0-9_-]{2,40}$/.test(rawCode)) throw new CheckoutError(422, 'COUPON_INVALID', 'That code is not valid');
    const { rows } = await db.query<Record<string, unknown>>(
      `SELECT id, code, discount_type, discount_value, min_order FROM coupons
        WHERE seller_id=$1 AND code=$2 AND is_active=TRUE AND (expires_at IS NULL OR expires_at > NOW())
          AND (usage_limit IS NULL OR usage_count < usage_limit)`,
      [sellerId, rawCode.toUpperCase()],
    );
    const c = rows[0];
    if (!c) throw new CheckoutError(422, 'COUPON_INVALID', 'That code is not valid or has expired');
    if (c.min_order && subtotal < Number(c.min_order)) {
      throw new CheckoutError(422, 'COUPON_MINIMUM', `This code needs an order of at least ${Number(c.min_order).toLocaleString('en-US')} ${currency}`);
    }
    const raw = c.discount_type === 'percentage' ? subtotal * (Number(c.discount_value) / 100) : Number(c.discount_value);
    discount = money(Math.min(Math.max(raw, 0), subtotal));
    coupon = { id: String(c.id), code: String(c.code) };
  }

  // Delivery: pickup or one of the business's active zones.
  let deliveryMethod: PriceExtras['deliveryMethod'] = null;
  let deliveryZone: PriceExtras['deliveryZone'] = null;
  let deliveryFee = 0;
  const method = input.delivery_method === 'pickup' || input.delivery_method === 'delivery' ? input.delivery_method : null;
  if (input.delivery_method !== undefined && input.delivery_method !== null && input.delivery_method !== '' && !method) {
    throw new CheckoutError(422, 'VALIDATION_ERROR', 'Choose pickup or delivery');
  }
  if (features.delivery && method && businessId) {
    if (method === 'pickup') {
      const { rows } = await db.query<{ pickup_enabled: boolean }>('SELECT pickup_enabled FROM businesses WHERE id=$1', [businessId]);
      if (rows[0]?.pickup_enabled === false) throw new CheckoutError(422, 'VALIDATION_ERROR', 'This shop does not offer pickup');
      deliveryMethod = 'pickup';
    } else {
      const zoneId = typeof input.delivery_zone_id === 'string' && UUID_RE.test(input.delivery_zone_id) ? input.delivery_zone_id : null;
      if (!zoneId) throw new CheckoutError(422, 'VALIDATION_ERROR', 'Choose your delivery area');
      const { rows } = await db.query<Record<string, unknown>>(
        'SELECT id, name, fee, free_over FROM business_delivery_zones WHERE id=$1 AND business_id=$2 AND is_active=TRUE',
        [zoneId, businessId],
      );
      const zone = rows[0];
      if (!zone) throw new CheckoutError(422, 'VALIDATION_ERROR', 'This shop does not deliver to that area');
      deliveryMethod = 'delivery';
      deliveryZone = { id: String(zone.id), name: String(zone.name) };
      const free = zone.free_over !== null && zone.free_over !== undefined && subtotal - discount >= Number(zone.free_over);
      deliveryFee = free ? 0 : money(Number(zone.fee));
    }
  }

  return { coupon, discount, deliveryMethod, deliveryZone, deliveryFee };
}

/**
 * Placing an order at a shop with delivery areas needs pickup or an area, as
 * the checkout asks; otherwise an order could carry an address without the
 * fee (review 2026-11-29). A quote may come before the choice.
 */
export async function assertDeliveryChosen(p: PricedCheckout, features: CheckoutFeatures, db: Queryable = pool): Promise<void> {
  if (!features.delivery || p.deliveryMethod || !p.businessId) return;
  const { rows } = await db.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM business_delivery_zones WHERE business_id=$1 AND is_active=TRUE', [p.businessId]);
  if (Number(rows[0]?.n ?? 0) > 0) throw new CheckoutError(422, 'DELIVERY_REQUIRED', 'Choose pickup or a delivery area');
}

/** Short order title: "Teff flour 5 kg" or "Teff flour 5 kg + 2 more". */
export function orderTitle(lines: PricedLine[]): string {
  const first = lines[0].variantLabel ? `${lines[0].title} (${lines[0].variantLabel})` : lines[0].title;
  return lines.length === 1 ? first : `${first} + ${lines.length - 1} more`;
}

/** What the buyer sees before ordering (POST /quote) and on the order. */
export function publicPricing(p: PricedCheckout) {
  return {
    currency: p.currency,
    items: p.lines.map((l) => ({ product_id: l.productId, variant_id: l.variantId, title: l.title, variant_label: l.variantLabel, quantity: l.quantity, unit_price: l.unitPrice, line_total: l.lineTotal })),
    subtotal: p.subtotal,
    coupon_code: p.coupon?.code ?? null,
    discount: p.discount,
    delivery_method: p.deliveryMethod,
    delivery_zone: p.deliveryZone?.name ?? null,
    delivery_fee: p.deliveryFee,
    total: p.total,
  };
}

/**
 * Reserves one use of the order's coupon when the order is placed (owner decision 2026-12-25, QA pass 2 D-2).
 * The use is still counted in `usage_count` when the seller confirms the payment; until then an open order holds
 * it, so a single-use code cannot be spent by many unpaid orders. A cancelled or expired order gives it back by
 * no longer being open. Call inside the order's transaction, before its INSERT: the row lock makes two orders
 * with the last use wait for each other.
 */
export async function reserveCouponUse(db: Queryable, couponId: string | null | undefined): Promise<void> {
  if (!couponId) return;
  const { rows: [c] } = await db.query<{ usage_limit: number | null; usage_count: number }>(
    'SELECT usage_limit, usage_count FROM coupons WHERE id = $1 FOR UPDATE', [couponId]);
  if (!c || c.usage_limit === null) return;
  const { rows: [open] } = await db.query<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM orders o
      WHERE o.coupon_id = $1 AND o.coupon_counted = FALSE
        AND o.status NOT IN ('cancelled','expired','refunded','payment_failed')
        AND NOT (o.status IN ('requested','awaiting_payment','payment_reported','pending') AND o.payment_expires_at IS NOT NULL AND o.payment_expires_at < NOW())`,
    [couponId]);
  if (Number(c.usage_count) + Number(open?.n ?? 0) >= Number(c.usage_limit)) {
    throw new CheckoutError(422, 'COUPON_USED_UP', 'This code has been used up by other orders. Try without it, or ask the seller for another code.');
  }
}
