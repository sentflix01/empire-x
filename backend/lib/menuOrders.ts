/**
 * lib/menuOrders.ts — ordering several dishes from a website menu (Food &
 * Beverage audit F-002, F-004; migrate107). Builder A.
 *
 * The browser names dishes; the price always comes from the published site's
 * menu section (a dish linked to a catalogue product uses that product's
 * price). Only plain prices ("180 ETB", "1,200") can be ordered at that price;
 * "From …" or "Get Quote" stays a request the business prices. Coupon and
 * delivery are priced exactly as for product checkout (priceExtras).
 *
 * Ready times come from the site's "hours" section (Addis Ababa local time,
 * UTC+3): every 15 minutes inside the open ranges, today and tomorrow,
 * starting after the business's preparation time. With no hours section the
 * order is "as soon as possible".
 */
import pool from '../db/pool';
import { CheckoutError, MAX_ORDER_TOTAL, priceExtras, type CheckoutFeatures, type CheckoutInput, type PriceExtras } from './checkoutPricing';

type Queryable = { query: typeof pool.query };

export const MAX_MENU_LINES = 40;
const STEP_MINUTES = 15;
const DAY_MS = 86_400_000;
const OFFSET_MS = 3 * 3_600_000;
const money = (n: number) => Math.round(n * 100) / 100;
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export interface MenuDish { name: string; category: string; price: string; productId: string | null; tags: string[] }
export interface DayHours { day: string; open: boolean; from: string; to: string }
export interface SiteMenu {
  showroomId: string; businessId: string | null; ownerId: string; title: string;
  dishes: MenuDish[]; hours: DayHours[] | null; prepMinutes: number;
}

/** "180 ETB", "ETB 1,200", "45" → the number; "From 1,200 ETB", "Get Quote", "Free" → null. */
export function plainPrice(text: unknown): number | null {
  const m = /^\s*(?:ETB|Br\.?|birr)?\s*(\d{1,3}(?:,\d{3})*|\d+)(\.\d{1,2})?\s*(?:ETB|Br\.?|birr)?\s*$/i.exec(String(text ?? ''));
  if (!m) return null;
  const n = Number(`${m[1].replace(/,/g, '')}${m[2] ?? ''}`);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function parseSections(raw: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(raw)) return raw as Array<Record<string, unknown>>;
  if (typeof raw === 'string') { try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; } }
  return [];
}

/** The published site's menu, hours and preparation time; null when the site is not published. */
export async function loadSiteMenu(db: Queryable, showroomId: string): Promise<SiteMenu | null> {
  const { rows } = await db.query<{ id: string; owner_id: string; business_id: string | null; title: string; sections: unknown; prep: number | null }>(
    `SELECT s.id, s.owner_id, s.business_id, s.title, s.sections, b.order_prep_minutes AS prep
       FROM showrooms s LEFT JOIN businesses b ON b.id = s.business_id
      WHERE s.id=$1 AND s.status='published'`,
    [showroomId],
  );
  const site = rows[0];
  if (!site) return null;
  const sections = parseSections(site.sections);
  const dishes: MenuDish[] = [];
  let hours: DayHours[] | null = null;
  for (const sec of sections) {
    if (sec?.type === 'menu' && Array.isArray(sec.dishes)) {
      for (const d of sec.dishes as Array<Record<string, unknown>>) {
        if (typeof d?.name !== 'string' || !d.name.trim()) continue;
        dishes.push({
          name: d.name.trim(), category: typeof d.category === 'string' ? d.category.trim() : '',
          price: typeof d.price === 'string' || typeof d.price === 'number' ? String(d.price) : '',
          productId: typeof d.product_id === 'string' && /^[0-9a-f-]{36}$/i.test(d.product_id) ? d.product_id : null,
          tags: Array.isArray(d.tags) ? (d.tags as unknown[]).map(String) : [],
        });
      }
    }
    if (sec?.type === 'hours' && Array.isArray(sec.openingHours)) hours = sec.openingHours as DayHours[];
  }
  return { showroomId: site.id, businessId: site.business_id, ownerId: site.owner_id, title: site.title, dishes, hours, prepMinutes: Number(site.prep ?? 30) };
}

const toMinutes = (hhmm: string) => { const m = /^(\d{1,2}):(\d{2})/.exec(hhmm ?? ''); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };

/**
 * Ready times (ISO, UTC) for today and tomorrow in Addis Ababa, every 15
 * minutes inside the open ranges, from now + preparation time. Null when the
 * site has no hours (then "as soon as possible").
 */
export function readyTimes(hours: DayHours[] | null, prepMinutes: number, now = new Date()): string[] | null {
  if (!hours || !hours.length) return null;
  const earliest = now.getTime() + Math.max(0, prepMinutes) * 60_000;
  const out: string[] = [];
  const localToday = new Date(now.getTime() + OFFSET_MS);
  const midnightUtc = Date.UTC(localToday.getUTCFullYear(), localToday.getUTCMonth(), localToday.getUTCDate()) - OFFSET_MS;
  for (let d = 0; d < 2; d++) {
    const dayStart = midnightUtc + d * DAY_MS;
    const weekday = WEEK[new Date(dayStart + OFFSET_MS).getUTCDay()];
    const h = hours.find((x) => x.day === weekday);
    if (!h || !h.open) continue;
    const from = toMinutes(h.from);
    let to = toMinutes(h.to);
    if (!Number.isFinite(from) || !Number.isFinite(to)) continue;
    if (to <= from) to += 24 * 60; // open past midnight
    for (let m = Math.ceil(from / STEP_MINUTES) * STEP_MINUTES; m <= to - STEP_MINUTES; m += STEP_MINUTES) {
      const t = dayStart + m * 60_000;
      if (t >= earliest) out.push(new Date(t).toISOString());
    }
  }
  return out;
}

export interface MenuLineInput { dish: unknown; group?: unknown; quantity?: unknown }
export interface PricedMenuLine { title: string; productId: string | null; quantity: number; unitPrice: number; lineTotal: number }
export interface PricedMenuOrder extends PriceExtras {
  site: SiteMenu; lines: PricedMenuLine[]; subtotal: number; total: number; currency: string; readyAt: Date | null;
}

/** Prices a basket of dishes from the published menu. Throws CheckoutError with a buyer-readable message. */
export async function priceMenuOrder(
  db: Queryable,
  input: { showroom_id: unknown; items: unknown; ready_at?: unknown } & Pick<CheckoutInput, 'coupon_code' | 'delivery_method' | 'delivery_zone_id'>,
  features: CheckoutFeatures & { orderTimes: boolean }, buyerUserId: string | null, now = new Date(),
): Promise<PricedMenuOrder> {
  const showroomId = typeof input.showroom_id === 'string' && /^[0-9a-f-]{36}$/i.test(input.showroom_id) ? input.showroom_id : '';
  if (!showroomId) throw new CheckoutError(422, 'VALIDATION_ERROR', 'Choose dishes from a menu');
  const site = await loadSiteMenu(db, showroomId);
  if (!site) throw new CheckoutError(404, 'NOT_FOUND', 'This menu is not available');
  if (buyerUserId && buyerUserId === site.ownerId) throw new CheckoutError(422, 'VALIDATION_ERROR', 'You cannot order from your own menu');
  const raw = Array.isArray(input.items) ? (input.items as MenuLineInput[]) : [];
  if (!raw.length) throw new CheckoutError(422, 'VALIDATION_ERROR', 'Add at least one dish');
  if (raw.length > MAX_MENU_LINES) throw new CheckoutError(422, 'VALIDATION_ERROR', `At most ${MAX_MENU_LINES} different dishes per order`);

  const merged = new Map<string, { dish: MenuDish; quantity: number }>();
  for (const item of raw) {
    const name = typeof item?.dish === 'string' ? item.dish.trim().toLowerCase() : '';
    const group = typeof item?.group === 'string' ? item.group.trim().toLowerCase() : null;
    const quantity = item?.quantity === undefined ? 1 : Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) throw new CheckoutError(422, 'VALIDATION_ERROR', 'Each dish needs a quantity from 1 to 100');
    const dish = site.dishes.find((d) => d.name.toLowerCase() === name && (group === null || d.category.toLowerCase() === group));
    if (!dish) throw new CheckoutError(422, 'NOT_ON_MENU', 'One of these dishes is no longer on the menu');
    const key = `${dish.category}\u0000${dish.name}`;
    merged.set(key, { dish, quantity: (merged.get(key)?.quantity ?? 0) + quantity });
  }

  const productIds = [...merged.values()].map((m) => m.dish.productId).filter((id): id is string => !!id);
  const { rows: products } = productIds.length
    ? await db.query<{ id: string; price: string; status: string; seller_id: string }>('SELECT id, price, status, seller_id FROM products WHERE id = ANY($1::uuid[])', [productIds])
    : { rows: [] as Array<{ id: string; price: string; status: string; seller_id: string }> };
  const lines: PricedMenuLine[] = [];
  for (const { dish, quantity } of merged.values()) {
    const product = dish.productId ? products.find((p) => p.id === dish.productId && p.seller_id === site.ownerId) : null;
    // A dish sold as a product follows that product: sold out or removed means it cannot be ordered,
    // never at the price typed on the menu (review 2026-11-29).
    if (dish.productId && (!product || product.status !== 'active')) throw new CheckoutError(422, 'OUT_OF_STOCK', `${dish.name} is sold out`);
    const unitPrice = product ? Number(product.price) : plainPrice(dish.price);
    if (!unitPrice || !(unitPrice > 0)) throw new CheckoutError(422, 'PRICE_ON_REQUEST', `${dish.name} has no fixed price; ask the business for it`);
    lines.push({ title: dish.name, productId: product ? product.id : null, quantity, unitPrice, lineTotal: money(unitPrice * quantity) });
  }
  const subtotal = money(lines.reduce((n, l) => n + l.lineTotal, 0));
  const extras = await priceExtras({ sellerId: site.ownerId, businessId: site.businessId, currency: 'ETB', subtotal }, input, features, db);
  const total = money(subtotal - extras.discount + extras.deliveryFee);
  if (!(total > 0)) throw new CheckoutError(422, 'VALIDATION_ERROR', 'The order total must be more than 0');
  if (total > MAX_ORDER_TOTAL) throw new CheckoutError(422, 'TOTAL_TOO_HIGH', 'This order is too large to place online; contact the business');

  // When it should be ready (F-004): one of the offered times, never while closed.
  let readyAt: Date | null = null;
  if (features.orderTimes) {
    const times = readyTimes(site.hours, site.prepMinutes, now);
    if (times) {
      if (!times.length) throw new CheckoutError(422, 'CLOSED', 'Ordering is closed for today and tomorrow; see the opening hours');
      const wanted = typeof input.ready_at === 'string' ? new Date(input.ready_at) : null;
      if (!wanted || Number.isNaN(wanted.getTime())) throw new CheckoutError(422, 'READY_TIME_REQUIRED', 'Choose when your order should be ready');
      if (!times.includes(wanted.toISOString())) throw new CheckoutError(422, 'READY_TIME_INVALID', 'That time is not available; choose another');
      readyAt = wanted;
    }
  }
  return { ...extras, site, lines, subtotal, total, currency: 'ETB', readyAt };
}
