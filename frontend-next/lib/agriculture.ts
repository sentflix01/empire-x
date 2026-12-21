/**
 * Agriculture & Farming (note/2026-12-10-agriculture-farming-audit, owner
 * decisions 10 Dec 2026). Builder A. The lists mirror backend/lib/agriculture.ts
 * (parity test in backend/__tests__/agriculture.test.ts); the server applies
 * every rule again from the published item.
 */

export const UNITS = ['kg', 'quintal', 'tonne', 'litre', 'tray', 'dozen', 'piece', 'head', 'bag', 'box', 'bunch', 'crate', 'stem', 'metre'] as const;
export type Unit = typeof UNITS[number];
export const DECIMAL_UNITS: ReadonlySet<string> = new Set(['kg', 'quintal', 'tonne', 'litre', 'metre']);
export const MAX_REPEAT_WEEKS = 12;
export const ORDER_DAY_AHEAD = 60;
export const PREORDER_DAYS_AHEAD = 365;
export const MAX_AMOUNT = 100_000;

/** At most `places` decimals, with the server's tolerance: 1.1 × 100 is 110.00000000000001 in floating point. */
export const maxDecimals = (n: number, places: number) => {
  const f = 10 ** places;
  return Number.isFinite(n) && Math.abs(Math.round(n * f) - n * f) < 1e-6;
};

/** Which farm selling options are switched on (flags farm_units, repeat_orders, export_lots); the server ignores the others. */
export interface FarmFlags { units: boolean; repeats: boolean; lots: boolean }
export const ALL_FARM_FLAGS: FarmFlags = { units: true, repeats: true, lots: true };

export const EXPORT_TYPES: ReadonlySet<string> = new Set(['Coffee Farm', 'Flower Export', 'Spice Farm', 'Oilseed Farming', 'Cooperative']);
export const EXPORT_UNITS = ['kg', 'bag (60 kg)', 'tonne', 'container', 'box', 'stem'] as const;
export const INCOTERMS = ['EXW', 'FCA', 'FOB', 'CFR', 'CIF', 'DAP'] as const;

export const VET_TYPES: ReadonlySet<string> = new Set(['Veterinary Services']);
export const FIELD_VISIT_TYPES: ReadonlySet<string> = new Set(['Soil Testing', 'Extension Services', 'Irrigation']);
export const FIELD_QUOTE_TYPES: ReadonlySet<string> = new Set(['Farm Machinery', 'Irrigation']);
export const ANIMALS = ['Cattle', 'Sheep or goats', 'Poultry', 'Camels', 'Horses or donkeys', 'Bees', 'Fish', 'Dogs or cats', 'Other'] as const;

/** Vet services that answer emergencies say Call (Agriculture F-007), like emergency trades. */
export const EMERGENCY_VET_TYPES: ReadonlySet<string> = VET_TYPES;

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

/** The selling options an owner sets on a website item (items, products, best sellers). */
export interface FarmItem {
  unit?: string;
  minOrder?: string | number;
  availability?: string;
  availableFrom?: string;
  repeatable?: boolean;
  askFirst?: boolean;
  registrationNo?: string;
  exportLot?: boolean;
  origin?: string;
  process?: string;
  grade?: string;
  altitude?: string;
  harvest?: string;
  bags?: string;
  score?: string;
}

export interface ItemRules {
  unit: Unit | null;
  minOrder: number | null;
  availability: 'now' | 'preorder' | 'soldout';
  availableFrom: string | null;
  repeatable: boolean;
  askFirst: boolean;
  exportLot: boolean;
}
export function itemRules(item: FarmItem): ItemRules {
  const unit = (UNITS as readonly unknown[]).includes(item.unit) ? item.unit as Unit : null;
  const min = Number(item.minOrder);
  const raw = item.availability === 'preorder' || item.availability === 'soldout' ? item.availability : 'now';
  const from = typeof item.availableFrom === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.availableFrom) ? item.availableFrom : null;
  return {
    unit,
    minOrder: unit && Number.isFinite(min) && min > 0 ? min : null,
    availability: raw === 'preorder' && !from ? 'now' : raw,
    availableFrom: raw === 'preorder' ? from : null,
    repeatable: item.repeatable === true,
    askFirst: item.askFirst === true,
    exportLot: item.exportLot === true,
  };
}

export const addisDay = (plus = 0) => new Date(Date.now() + 3 * 3_600_000 + plus * 86_400_000).toISOString().slice(0, 10);
const shortDay = (d: string) => new Date(`${d}T12:00:00+03:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** "Available from 20 Jan 2027" or "Sold out", for the card; null when available now. */
export function availabilityText(rules: ItemRules): string | null {
  if (rules.availability === 'soldout') return 'Sold out for now';
  if (rules.availability === 'preorder' && rules.availableFrom && rules.availableFrom > addisDay(0)) return `Pre-order: available from ${shortDay(rules.availableFrom)}`;
  return null;
}

/** The lot facts in one line: "Gedeb, Yirgacheffe · Washed · Grade 1 · 1,950–2,200 m · 2025/26 · 120 bags · 87.5". */
export function lotLine(item: FarmItem): string {
  return lotFacts(item).map((f) => (typeof f === 'string' ? f : f.text)).join(' · ');
}

/**
 * The same lot facts one by one, each with the value the owner typed, so the
 * page can draw each value in its own element (Step 10 part 1, `FactsLine`).
 */
export function lotFacts(item: FarmItem): Array<string | { text: string; value: string }> {
  const s = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
  const out: Array<string | { text: string; value: string }> = [item.origin, item.process, item.grade, item.altitude, item.harvest].map(s).filter(Boolean);
  if (s(item.bags)) out.push({ text: `${s(item.bags)} bags`, value: s(item.bags) });
  if (s(item.score)) out.push({ text: `Score ${s(item.score)}`, value: s(item.score) });
  return out;
}

/** A farm order's details as short lines for Orders and the buyer's order page. */
export function farmLines(d: Record<string, unknown> | null | undefined): string[] {
  if (!d) return [];
  const out: string[] = [];
  const n = (v: unknown) => (typeof v === 'number' ? v : Number(v));
  if (typeof d.amount === 'number' && typeof d.unit === 'string' && !d.destination_country) out.push(`Amount: ${amountText(d.amount, d.unit)}`);
  if (d.repeat_every) out.push(`Repeat: every ${d.repeat_every} for ${d.repeat_weeks} week${n(d.repeat_weeks) === 1 ? '' : 's'} (${d.deliveries} deliveries)`);
  if (typeof d.preorder_from === 'string') out.push(`Pre-order: available from ${shortDay(d.preorder_from)}`);
  if (typeof d.order_day === 'string') out.push(`${d.order_method === 'delivery' ? 'Delivery' : d.order_method === 'pickup' ? 'Pick-up' : 'Day'}: ${shortDay(d.order_day)}`);
  else if (d.order_method) out.push(d.order_method === 'delivery' ? 'Delivery' : 'Pick-up');
  if (d.animal) out.push(`Animals: ${d.animals_count} × ${String(d.animal).toLowerCase()}`, `Problem: ${d.problem}`);
  if (d.crop) out.push(`Crop: ${d.crop}`);
  if (d.hectares !== undefined && d.hectares !== null) out.push(`Field: ${d.hectares} ha`);
  if (d.area) out.push(`Where: ${d.area}${d.landmark ? `, ${d.landmark}` : ''}`);
  if (d.urgent) out.push('Urgent');
  if (d.destination_country) {
    if (d.lot) out.push(`Lot: ${d.lot}`);
    out.push(`Quantity: ${d.amount} ${d.unit}`, `To: ${d.destination_country}${d.port ? `, ${d.port}` : ''}${d.incoterm ? ` (${d.incoterm})` : ''}`);
  }
  if (d.animal_for_sale) out.push(`Animal: ${d.animal_for_sale}`);
  if (d.product) out.push(`Product: ${d.product}`);
  return out;
}

// ── Booking and quote form state (F-007, F-010, F-011) ──────────────────────

/** A vet's farm visit: which animals, how many, what is wrong, where (F-007). */
export interface VetVisit { animal: string; count: string; problem: string; area: string; landmark: string; urgent: boolean }
export const NO_VET_VISIT: VetVisit = { animal: '', count: '', problem: '', area: '', landmark: '', urgent: false };
export const vetVisitReady = (v: VetVisit) => !!v.animal && Number(v.count) >= 1 && Number.isInteger(Number(v.count)) && !!v.problem.trim() && !!v.area.trim();
export const vetVisitBody = (v: VetVisit): Record<string, unknown> => ({
  animal: v.animal, animals_count: Number(v.count), problem: v.problem.trim(), area: v.area.trim(), urgent: v.urgent,
  ...(v.landmark.trim() ? { landmark: v.landmark.trim() } : {}),
});

/**
 * Field facts: the crop, hectares and where. A soil test or adviser's visit
 * needs the crop (F-011); ploughing, harvesting or irrigation work needs the
 * hectares and the area (F-010).
 */
export interface FieldFacts { crop: string; hectares: string; area: string }
export const NO_FIELD: FieldFacts = { crop: '', hectares: '', area: '' };
const hectaresOk = (h: string) => h.trim() === '' || (Number(h) > 0 && Number(h) <= 100_000 && maxDecimals(Number(h), 2));
export const fieldReady = (f: FieldFacts, need: 'visit' | 'work') =>
  hectaresOk(f.hectares) && (need === 'visit' ? !!f.crop.trim() : Number(f.hectares) > 0 && !!f.area.trim());
export const fieldBody = (f: FieldFacts): Record<string, unknown> => ({
  ...(f.crop.trim() ? { crop: f.crop.trim() } : {}),
  ...(f.hectares.trim() ? { hectares: Number(f.hectares) } : {}),
  ...(f.area.trim() ? { area: f.area.trim() } : {}),
});

/** An export quote (F-006): the lot, how much, where it goes, on which terms. */
export interface ExportQuote { lot: string; amount: string; unit: string; country: string; port: string; incoterm: string }
export const NO_EXPORT: ExportQuote = { lot: '', amount: '', unit: 'bag (60 kg)', country: '', port: '', incoterm: '' };
/** An export quantity: 0.01 to 1,000,000 with at most 2 decimals, as the server accepts. */
export const exportAmountOk = (v: string) => { const n = Number(v); return n >= 0.01 && n <= 1_000_000 && maxDecimals(n, 2); };
export const exportReady = (e: ExportQuote) => exportAmountOk(e.amount) && !!e.unit && !!e.country.trim();
export const exportBody = (e: ExportQuote): Record<string, unknown> => ({
  amount: Number(e.amount), unit: e.unit, destination_country: e.country.trim(),
  ...(e.lot.trim() ? { lot: e.lot.trim() } : {}),
  ...(e.port.trim() ? { port: e.port.trim() } : {}),
  ...(e.incoterm ? { incoterm: e.incoterm } : {}),
});

/**
 * Whether stored order details came from a farm form (FarmLines shows them, not JobLines).
 * Not `unit` alone: a property enquiry stores the flat as `unit` (seventh review, 2026-12-10).
 */
const FARM_KEYS = ['animal', 'crop', 'hectares', 'destination_country', 'repeat_every', 'order_day', 'order_method', 'amount', 'animal_for_sale', 'product', 'lot_request', 'preorder_from'];
export const isFarmDetails = (d: unknown): boolean =>
  !!d && typeof d === 'object' && FARM_KEYS.some((k) => (d as Record<string, unknown>)[k] !== undefined && (d as Record<string, unknown>)[k] !== null);

/** "2.5 kg" for an order sold by a unit, else null (the quantity is shown as before). */
export function orderAmount(order: { amount?: unknown; unit?: unknown; deliveries?: unknown }): string | null {
  const a = Number(order.amount);
  if (!(a > 0) || typeof order.unit !== 'string' || !order.unit) return null;
  const n = Number(order.deliveries);
  return `${amountText(a, order.unit)}${n > 1 ? ` × ${n} deliveries` : ''}`;
}
