/**
 * Agriculture & Farming (note/2026-12-10-agriculture-farming-audit, owner
 * decisions 10 Dec 2026). Builder A: the no-code owner.
 *
 * - Selling by weight (F-002 to F-004): a website item may carry a `unit`
 *   (kg, quintal, tray, litre…), a `minOrder`, an `availability` (now,
 *   preorder from `availableFrom`, soldout), `repeatable` (F-005), `askFirst`
 *   (enquiry instead of Buy, F-009) and `exportLot` (sample or offer instead
 *   of Buy, F-006). The server applies these rules from the item as published,
 *   never from the request.
 * - Farm details on bookings and quotes (F-006, F-007, F-010, F-011): a vet's
 *   farm visit, a soil test or adviser's visit, field work by the hectare and
 *   export quotes. Stored in orders.job_details (migrate102), shown in Orders.
 *
 * The frontend copy of the lists is frontend-next/lib/agriculture.ts (parity
 * test in backend/__tests__/agriculture.test.ts).
 */
import type { JobDetails } from './construction';
import { parseDay } from './roomAvailability';

export const UNITS = ['kg', 'quintal', 'tonne', 'litre', 'tray', 'dozen', 'piece', 'head', 'bag', 'box', 'bunch', 'crate', 'stem', 'metre'] as const;
export type Unit = typeof UNITS[number];
/** Weight and volume take part amounts (2.5 kg); the rest are counted. */
export const DECIMAL_UNITS: ReadonlySet<string> = new Set(['kg', 'quintal', 'tonne', 'litre', 'metre']);
export const MAX_AMOUNT = 100_000;
export const AVAILABILITY = ['now', 'preorder', 'soldout'] as const;
export const REPEAT_EVERY = ['day', 'week'] as const;
export const MAX_REPEAT_WEEKS = 12;
/** A pick-up or delivery day, or a repeat's first day: today up to this many days ahead. */
export const ORDER_DAY_AHEAD = 60;
/** A pre-order may be made this many days before the date it is available from. */
export const PREORDER_DAYS_AHEAD = 365;

export const EXPORT_TYPES: ReadonlySet<string> = new Set(['Coffee Farm', 'Flower Export', 'Spice Farm', 'Oilseed Farming', 'Cooperative']);
export const EXPORT_UNITS = ['kg', 'bag (60 kg)', 'tonne', 'container', 'box', 'stem'] as const;
export const INCOTERMS = ['EXW', 'FCA', 'FOB', 'CFR', 'CIF', 'DAP'] as const;
export const LOT_REQUEST_KINDS = ['sample', 'offer'] as const;

export const VET_TYPES: ReadonlySet<string> = new Set(['Veterinary Services']);
export const FIELD_VISIT_TYPES: ReadonlySet<string> = new Set(['Soil Testing', 'Extension Services', 'Irrigation']);
export const FIELD_QUOTE_TYPES: ReadonlySet<string> = new Set(['Farm Machinery', 'Irrigation']);
export const ANIMALS = ['Cattle', 'Sheep or goats', 'Poultry', 'Camels', 'Horses or donkeys', 'Bees', 'Fish', 'Dogs or cats', 'Other'] as const;
export const ANIMAL_ENQUIRY_KINDS = ['question', 'viewing'] as const;

type Body = Record<string, unknown>;
type Result = { details: JobDetails } | { error: string };

const addisDay = (plus = 0) => new Date(Date.now() + 3 * 3_600_000 + plus * 86_400_000).toISOString().slice(0, 10);
function str(v: unknown, max: number): string | null | undefined {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  if (!t) return null;
  return t.length > max ? undefined : t;
}
function num(v: unknown, min: number, max: number, decimals: number): number | null | undefined {
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.trim()) : NaN;
  if (!Number.isFinite(n) || n < min || n > max) return undefined;
  const f = 10 ** decimals;
  return Math.abs(Math.round(n * f) - n * f) < 1e-6 ? Math.round(n * f) / f : undefined;
}
const pick = <T extends string>(v: unknown, list: readonly T[]): T | null | undefined =>
  v === undefined || v === null || v === '' ? null : (list as readonly unknown[]).includes(v) ? v as T : undefined;

export const visitKind = (type?: string | null): 'vet' | 'field' | null =>
  VET_TYPES.has(type ?? '') ? 'vet' : FIELD_VISIT_TYPES.has(type ?? '') ? 'field' : null;
export const farmQuoteMode = (type?: string | null): 'export' | 'field' | null =>
  EXPORT_TYPES.has(type ?? '') ? 'export' : FIELD_QUOTE_TYPES.has(type ?? '') ? 'field' : null;

export function unitName(unit: string, amount: number): string {
  if (amount === 1 || unit === 'kg' || unit === 'head') return unit;
  if (unit === 'box') return 'boxes';
  if (unit === 'bunch') return 'bunches';
  return `${unit}s`;
}
export const amountText = (amount: number, unit: string) => `${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${unitName(unit, amount)}`;

/** The selling rules an owner set on a website item, read from the published sections. */
export interface ItemRules {
  unit: Unit | null;
  minOrder: number | null;
  availability: typeof AVAILABILITY[number];
  availableFrom: string | null;
  repeatable: boolean;
  askFirst: boolean;
  exportLot: boolean;
}
export function itemRules(item: Record<string, unknown>): ItemRules {
  const unit = (UNITS as readonly unknown[]).includes(item.unit) ? item.unit as Unit : null;
  const min = Number(item.minOrder);
  const availability = (AVAILABILITY as readonly unknown[]).includes(item.availability) ? item.availability as ItemRules['availability'] : 'now';
  const from = parseDay(item.availableFrom);
  return {
    unit,
    minOrder: unit && Number.isFinite(min) && min > 0 ? min : null,
    availability: availability === 'preorder' && !from ? 'now' : availability,
    availableFrom: availability === 'preorder' ? from : null,
    repeatable: item.repeatable === true,
    askFirst: item.askFirst === true,
    exportLot: item.exportLot === true,
  };
}

export interface RequestTerms {
  /** Whole-number quantity kept for the existing order columns (2.5 kg → 3). */
  quantity: number;
  amount: number | null;
  unit: Unit | null;
  deliveries: number | null;
  details: JobDetails | null;
}
export type RequestRefusal = { status: 409 | 422; error: string; code?: string };

/**
 * How much, when and how often a request for a website item asks for. Items
 * without a unit keep the old rule: a whole quantity from 1 to 10,000.
 */
export function requestTerms(body: Body, rules: ItemRules, opts: { units: boolean; repeats: boolean; exportLots: boolean }): RequestTerms | RequestRefusal {
  if (opts.units && rules.askFirst) return { status: 409, error: 'Ask the seller about this product first', code: 'ASK_FIRST' };
  if (opts.exportLots && rules.exportLot) return { status: 409, error: 'Request a sample or an offer for this lot', code: 'EXPORT_LOT' };
  if (opts.units && rules.availability === 'soldout') return { status: 409, error: 'This product is sold out for now', code: 'SOLD_OUT' };
  const unit = opts.units ? rules.unit : null;
  const raw = body.amount ?? body.quantity ?? 1;
  let amount: number | null = null;
  let quantity: number;
  if (unit) {
    const a = num(raw, DECIMAL_UNITS.has(unit) ? 0.01 : 1, MAX_AMOUNT, DECIMAL_UNITS.has(unit) ? 2 : 0);
    if (a === undefined || a === null) {
      return { status: 422, error: DECIMAL_UNITS.has(unit) ? `Enter how many ${unitName(unit, 2)} (up to 2 decimals)` : `Enter a whole number of ${unitName(unit, 2)}` };
    }
    if (rules.minOrder && a < rules.minOrder) return { status: 422, error: `The minimum order is ${amountText(rules.minOrder, unit)}`, code: 'BELOW_MINIMUM' };
    amount = a;
    quantity = Math.max(1, Math.ceil(a));
  } else {
    quantity = Number(raw);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10_000) return { status: 422, error: 'A valid quantity is required' };
  }
  const details: JobDetails = {};
  // A pick-up or delivery day; a pre-order is for its date or later.
  const day = body.order_day === undefined || body.order_day === null || body.order_day === '' ? null
    : parseDay(body.order_day) ?? undefined; // a real date: not 2026-12-99 (seventh review)
  const preorder = opts.units && rules.availability === 'preorder' && rules.availableFrom && rules.availableFrom > addisDay(0) ? rules.availableFrom : null;
  if (day === undefined) return { status: 422, error: 'Choose a valid day' };
  if (day) {
    const earliest = preorder ?? addisDay(0);
    const latest = preorder ? addisDay(PREORDER_DAYS_AHEAD) : addisDay(ORDER_DAY_AHEAD);
    if (day < earliest || day > latest) {
      return { status: 422, error: preorder ? `This is a pre-order: choose a day from ${preorder}` : `Choose a day from today up to ${ORDER_DAY_AHEAD} days ahead` };
    }
  }
  if (preorder) details.preorder_from = preorder;
  const how = pick(body.order_method, ['pickup', 'delivery'] as const);
  if (how === undefined) return { status: 422, error: 'Choose pick-up or delivery' };
  if (opts.units && how) details.order_method = how;
  // Every day or every week, for up to 12 weeks (F-005).
  let deliveries: number | null = null;
  if (body.repeat !== undefined && body.repeat !== null && body.repeat !== '') {
    const r = body.repeat as Record<string, unknown>;
    if (!opts.repeats || !rules.repeatable) return { status: 422, error: 'This product is ordered one time at a time' };
    const every = pick(r?.every, REPEAT_EVERY);
    const weeks = num(r?.weeks, 1, MAX_REPEAT_WEEKS, 0);
    if (!every) return { status: 422, error: 'Choose every day or every week' };
    if (!weeks) return { status: 422, error: `Choose 1 to ${MAX_REPEAT_WEEKS} weeks` };
    if (!day) return { status: 422, error: 'Choose the first day' };
    deliveries = every === 'day' ? weeks * 7 : weeks;
    details.repeat_every = every;
    details.repeat_weeks = weeks;
    details.deliveries = deliveries;
  }
  // The day is kept with the selling options, and always as the first day of a repeat.
  if (day && (opts.units || deliveries)) details.order_day = day;
  if (unit) details.unit = unit;
  if (amount !== null) details.amount = amount;
  return { quantity, amount, unit, deliveries, details: Object.keys(details).length ? details : null };
}

/** A vet's farm visit (F-007): which animals, how many, what is wrong, where. */
export function vetVisitInput(body: Body): Result {
  const animal = pick(body.animal, ANIMALS);
  if (!animal) return { error: 'Choose which animals' };
  const count = num(body.animals_count, 1, 100_000, 0);
  if (!count) return { error: 'How many animals: 1 to 100,000' };
  const problem = str(body.problem, 500);
  if (!problem) return { error: "Say what is wrong (up to 500 characters)" };
  const area = str(body.area, 120);
  if (!area) return { error: 'Enter the area, kebele or woreda of the farm (up to 120 characters)' };
  const landmark = str(body.landmark, 200);
  if (landmark === undefined) return { error: 'The landmark can be up to 200 characters' };
  return { details: { animal, animals_count: count, problem, area, landmark, urgent: body.urgent === true } };
}

/** A soil test or an adviser's visit (F-011): the crop, and optionally the field size and where. */
export function fieldVisitInput(body: Body): Result {
  const crop = str(body.crop, 80);
  if (!crop) return { error: 'Enter the crop (up to 80 characters)' };
  const hectares = num(body.hectares, 0.01, 100_000, 2);
  if (hectares === undefined) return { error: 'Field size: up to 100,000 hectares, 2 decimals' };
  const area = str(body.area, 120);
  if (area === undefined) return { error: 'The area can be up to 120 characters' };
  return { details: { crop, hectares, area } };
}

/** Ploughing, harvesting or irrigation work (F-010): hectares, crop and where. */
export function fieldWorkInput(body: Body): Result {
  const hectares = num(body.hectares, 0.01, 100_000, 2);
  if (!hectares) return { error: 'Enter how many hectares (up to 100,000)' };
  const crop = str(body.crop, 80);
  if (crop === undefined) return { error: 'The crop can be up to 80 characters' };
  const area = str(body.area, 120);
  if (!area) return { error: 'Enter where the farm is: area, kebele or woreda (up to 120 characters)' };
  return { details: { hectares, crop, area } };
}

/** An export quote or a lot request (F-006): how much, where it goes, on which terms. */
export function exportInput(body: Body, opts: { lotRequired?: boolean } = {}): Result {
  const lot = str(body.lot, 120);
  if (lot === undefined || (opts.lotRequired && !lot)) return { error: 'Choose the lot (up to 120 characters)' };
  const amount = num(body.amount, 0.01, 1_000_000, 2);
  if (!amount) return { error: 'Enter the quantity' };
  const unit = pick(body.unit, EXPORT_UNITS);
  if (!unit) return { error: 'Choose the unit from the list' };
  const country = str(body.destination_country, 80);
  if (!country) return { error: 'Enter the country it goes to (up to 80 characters)' };
  const port = str(body.port, 80);
  if (port === undefined) return { error: 'The port can be up to 80 characters' };
  const incoterm = pick(body.incoterm, INCOTERMS);
  if (incoterm === undefined) return { error: 'Choose the terms from the list (EXW, FCA, FOB, CFR, CIF, DAP)' };
  return { details: { lot, amount, unit, destination_country: country, port, incoterm } };
}

/** One line for notifications and emails. */
export function describeFarm(d: JobDetails | null | undefined): string {
  if (!d) return '';
  const parts: string[] = [];
  if (typeof d.amount === 'number' && typeof d.unit === 'string' && !d.destination_country) parts.push(amountText(d.amount, d.unit));
  if (d.repeat_every) parts.push(`every ${d.repeat_every} for ${d.repeat_weeks} week${d.repeat_weeks === 1 ? '' : 's'} (${d.deliveries} deliveries)`);
  if (d.preorder_from) parts.push(`pre-order from ${d.preorder_from}`);
  if (d.order_day) parts.push(`${d.order_method === 'delivery' ? 'delivery' : d.order_method === 'pickup' ? 'pick-up' : 'on'} ${d.order_day}`);
  if (d.animal) parts.push(`${d.animals_count} × ${String(d.animal).toLowerCase()}: ${d.problem}`);
  if (d.crop && !d.animal) parts.push(String(d.crop));
  if (typeof d.hectares === 'number') parts.push(`${d.hectares} ha`);
  if (d.area) parts.push(`${d.area}${d.landmark ? `, ${d.landmark}` : ''}`);
  if (d.urgent) parts.push('urgent');
  if (d.destination_country) {
    parts.push(`${d.lot ? `${d.lot}: ` : ''}${d.amount} ${d.unit} to ${d.destination_country}${d.port ? ` (${d.port})` : ''}${d.incoterm ? `, ${d.incoterm}` : ''}`);
  }
  if (d.lot_request) parts.push(d.lot_request === 'sample' ? 'sample' : 'offer');
  return parts.join(', ');
}
