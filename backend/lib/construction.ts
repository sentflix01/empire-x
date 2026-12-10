/**
 * lib/construction.ts — Construction & Trade details on bookings, quotes,
 * equipment hire and property enquiries (note/2026-12-10-construction-trade-audit,
 * owner decisions 10 Dec 2026). Builder A.
 *
 * Which details are asked depends on the business type, decided here on the
 * server (the page only shows the fields). They are stored together in
 * orders.job_details (migrate102) and shown to the owner in Orders and to the
 * customer through their private order link. The groups match
 * frontend-next/lib/construction.ts (parity test).
 *
 * Personal data kept to what the job needs (Proclamation 1321/2024): the area
 * and a landmark, not a full street address; no photos of the customer's home
 * are uploaded here.
 */
import { parseDay } from './roomAvailability';

/** Jobs at the customer's place: the area, a landmark and what needs doing on a booking (F-006). */
export const HOME_VISIT_TYPES = new Set([
  'Plumbing & Electrical', 'Cleaning Services', 'Glass & Aluminum', 'Flooring Install', 'Insulation', 'Waterproofing',
  'Landscaping', 'Elevator Services', 'Fire Safety', 'Water & Sanitation', 'Waste Management', 'Roofing Contractor',
  'Generator Supply', 'Solar Energy', 'Building Inspection', 'Surveying',
]);
/** Cleaning: the kind of place and the number of rooms on a booking (F-009). */
export const CLEANING_TYPES = new Set(['Cleaning Services']);
/** Building and site projects: location, size, floors, drawings and permit on a quote; a site visit (F-002). */
export const PROJECT_TYPES = new Set([
  'Construction Company', 'Real Estate Developer', 'Roofing Contractor', 'Prefab Buildings', 'Pool Construction', 'Demolition',
  'Scaffolding', 'Concrete Cutting', 'Architect & Interior', 'Surveying', 'Building Inspection', 'Glass & Aluminum',
  'Metal Fabrication', 'Insulation', 'Waterproofing', 'Landscaping', 'Flooring Install', 'Elevator Services', 'Fire Safety',
]);
/** Solar: what to power, the monthly bill, backup hours and the roof on a quote (F-007). */
export const SOLAR_TYPES = new Set(['Solar Energy']);
/** Guards: the kind of site, how many guards and which shifts on a quote (F-009). */
export const GUARD_TYPES = new Set(['Security Services']);
/** Emergency trades: services named "emergency" or "urgent" say Call (F-006). */
export const EMERGENCY_TYPES = new Set(['Plumbing & Electrical', 'Elevator Services', 'Fire Safety', 'Water & Sanitation', 'Generator Supply', 'Glass & Aluminum']);

/** Budget bands for projects that cost millions (F-002); other quotes keep the shorter list. */
export const PROJECT_BUDGETS = ['Under 200,000 ETB', '200,000 – 1,000,000 ETB', '1,000,000 – 5,000,000 ETB', '5,000,000 – 10,000,000 ETB', 'Over 10,000,000 ETB', 'Not sure yet'] as const;
export const PLAN_STATUSES = ['No drawings yet', 'Drawings ready', 'Drawings and building permit'] as const;
export const PLACE_KINDS = ['Home', 'Office', 'Shop', 'Other'] as const;
export const SOLAR_LOADS = ['Lights and phones', 'TV', 'Fridge', 'Water pump', 'Office equipment', 'Whole house'] as const;
export const ROOF_KINDS = ['Tin roof', 'Concrete roof', 'On the ground', 'Not sure'] as const;
export const GUARD_SITES = ['Home', 'Office or shop', 'Construction site', 'Event', 'Other'] as const;
export const GUARD_SHIFTS = ['Day', 'Night', 'Day and night (24 h)'] as const;
export const UNIT_ENQUIRY_KINDS = ['question', 'visit'] as const;
/** Property enquiries that get no answer close after this many days. */
export const UNIT_ENQUIRY_OPEN_DAYS = 14;

export const visitMode = (type?: string | null): 'visit' | null => (HOME_VISIT_TYPES.has(type ?? '') ? 'visit' : null);
export const jobQuoteMode = (type?: string | null): 'project' | 'solar' | 'guards' | null =>
  SOLAR_TYPES.has(type ?? '') ? 'solar' : GUARD_TYPES.has(type ?? '') ? 'guards' : PROJECT_TYPES.has(type ?? '') ? 'project' : null;

type Body = Record<string, unknown>;
export type JobDetails = Record<string, string | number | boolean | string[] | null>;
type Result = { details: JobDetails } | { error: string };

function str(v: unknown, max: number): string | null | undefined {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string') return undefined;
  const t = v.replace(/\s+/g, ' ').trim();
  if (!t) return null;
  return t.length > max ? undefined : t;
}
function int(v: unknown, min: number, max: number): number | null | undefined {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
}
function pick<T extends string>(v: unknown, list: readonly T[]): T | null | undefined {
  if (v === undefined || v === null || v === '') return null;
  return list.find((x) => x === v) ?? undefined;
}
const addisDay = (days: number) => new Date(Date.now() + 3 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

/** Where to come (area required, landmark optional), what needs doing, urgent; rooms for cleaning. */
export function visitInput(body: Body, type?: string | null): Result {
  const area = str(body.area, 120);
  if (area === undefined || !area) return { error: 'Enter the area or sub-city where we should come (up to 120 characters)' };
  const landmark = str(body.landmark, 200);
  if (landmark === undefined) return { error: 'The landmark can be up to 200 characters' };
  const job = str(body.job, 500);
  if (job === undefined || !job) return { error: 'Say what needs doing (up to 500 characters)' };
  const details: JobDetails = { area, landmark, job, urgent: body.urgent === true };
  if (CLEANING_TYPES.has(type ?? '')) {
    const place = pick(body.place_kind, PLACE_KINDS);
    if (place === undefined) return { error: 'Choose home, office, shop or other' };
    const rooms = int(body.rooms, 1, 50);
    if (rooms === undefined) return { error: 'Rooms must be 1 to 50' };
    details.place_kind = place;
    details.rooms = rooms;
  }
  return { details };
}

/** A building or site project: location, size, floors, drawings and permit; an optional site visit. */
export function projectInput(body: Body): Result {
  const site = str(body.site_area, 120);
  if (site === undefined || !site) return { error: 'Enter where the site is: area or sub-city (up to 120 characters)' };
  const size = int(body.size_m2, 1, 1_000_000);
  if (size === undefined) return { error: 'Size must be a whole number of m² (1 to 1,000,000)' };
  const floors = int(body.floors, 0, 100);
  if (floors === undefined) return { error: 'Floors must be 0 (ground only) to 100' };
  const plans = pick(body.plans, PLAN_STATUSES);
  if (plans === undefined) return { error: 'Choose whether you have drawings or a permit from the list' };
  const visit = body.site_visit_date === undefined || body.site_visit_date === null || body.site_visit_date === '' ? null
    : parseDay(body.site_visit_date) ?? undefined; // a real date: not 2026-12-45 (seventh review)
  if (visit === undefined || (visit && (visit < addisDay(0) || visit > addisDay(60)))) return { error: 'Choose a site visit day from today up to 60 days ahead' };
  return { details: { site_area: site, size_m2: size, floors, plans, site_visit_date: visit } };
}

/** A solar system: where, what to power, monthly bill, backup hours, roof. */
export function solarInput(body: Body): Result {
  const site = str(body.site_area, 120);
  if (site === undefined || !site) return { error: 'Enter where the system goes: area or sub-city (up to 120 characters)' };
  const raw = body.loads === undefined || body.loads === null ? [] : body.loads;
  if (!Array.isArray(raw) || raw.some((x) => !(SOLAR_LOADS as readonly unknown[]).includes(x))) return { error: 'Choose what to power from the list' };
  const loads = [...new Set(raw as string[])];
  if (!loads.length) return { error: 'Choose at least one thing to power' };
  const bill = int(body.monthly_bill, 0, 10_000_000);
  if (bill === undefined) return { error: 'The monthly bill must be a whole number of ETB' };
  const hours = int(body.backup_hours, 1, 24);
  if (hours === undefined) return { error: 'Backup hours must be 1 to 24' };
  const roof = pick(body.roof, ROOF_KINDS);
  if (roof === undefined) return { error: 'Choose the roof from the list' };
  return { details: { site_area: site, loads, monthly_bill: bill, backup_hours: hours, roof } };
}

/** Guards: where, the kind of site, how many, which shifts. */
export function guardsInput(body: Body): Result {
  const site = str(body.site_area, 120);
  if (site === undefined || !site) return { error: 'Enter where the guards are needed: area or sub-city (up to 120 characters)' };
  const kind = pick(body.site_kind, GUARD_SITES);
  if (!kind) return { error: 'Choose the kind of site from the list' };
  const guards = int(body.guards, 1, 200);
  if (guards === undefined || guards === null) return { error: 'Guards must be 1 to 200' };
  const shifts = pick(body.shifts, GUARD_SHIFTS);
  if (!shifts) return { error: 'Choose day, night or day and night' };
  return { details: { site_area: site, site_kind: kind, guards, shifts } };
}

/** Rough solar size from what is powered and the backup hours; shown as "estimate only" (F-007). */
export function solarEstimate(loads: readonly string[], backupHours: number | null): { kw: [number, number]; kwh: [number, number] } {
  const WATTS: Record<string, number> = { 'Lights and phones': 150, TV: 120, Fridge: 200, 'Water pump': 750, 'Office equipment': 600, 'Whole house': 2500 };
  const watts = loads.reduce((n, l) => n + (WATTS[l] ?? 0), 0);
  const kw = Math.max(0.5, Math.round((watts / 1000) * 1.5 * 2) / 2);
  const kwh = Math.max(1, Math.round((watts / 1000) * (backupHours ?? 4) * 0.6 * 2) / 2);
  return { kw: [kw, Math.round(kw * 1.5 * 2) / 2], kwh: [kwh, Math.round(kwh * 1.5 * 2) / 2] };
}

/** Equipment hire on a booking: delivery to the site and where it is. */
export function equipmentDelivery(body: Body, offered: boolean): { details: JobDetails } | { error: string } {
  const wanted = body.deliver_to_site === true;
  if (!wanted) return { details: { deliver_to_site: false, site_location: null } };
  if (!offered) return { error: 'This machine is collected from the yard' };
  const site = str(body.site_location, 200);
  if (site === undefined || !site) return { error: 'Enter where the site is (up to 200 characters)' };
  return { details: { deliver_to_site: true, site_location: site } };
}

/** One line for the owner's notification and email, e.g. "Ayat · 200 m², 2 floors · Drawings ready · site visit 2026-12-20". */
export function describeJob(d: JobDetails | null | undefined): string {
  if (!d) return '';
  const parts: string[] = [];
  if (d.area) parts.push([d.area, d.landmark].filter(Boolean).join(', '));
  if (d.site_area) parts.push(String(d.site_area));
  if (d.urgent) parts.push('urgent');
  if (d.place_kind || typeof d.rooms === 'number') parts.push([d.place_kind, typeof d.rooms === 'number' ? `${d.rooms} room${d.rooms === 1 ? '' : 's'}` : null].filter(Boolean).join(', '));
  if (typeof d.size_m2 === 'number' || typeof d.floors === 'number') parts.push([typeof d.size_m2 === 'number' ? `${d.size_m2.toLocaleString('en-US')} m²` : null, typeof d.floors === 'number' ? `${d.floors} floor${d.floors === 1 ? '' : 's'}` : null].filter(Boolean).join(', '));
  if (d.plans) parts.push(String(d.plans));
  if (d.site_visit_date) parts.push(`site visit ${String(d.site_visit_date)}`);
  if (Array.isArray(d.loads) && d.loads.length) parts.push(`powers ${d.loads.join(', ').toLowerCase()}`);
  if (typeof d.monthly_bill === 'number') parts.push(`bill ${d.monthly_bill.toLocaleString('en-US')} ETB / month`);
  if (typeof d.backup_hours === 'number') parts.push(`${d.backup_hours} h backup`);
  if (d.roof) parts.push(String(d.roof));
  if (d.site_kind) parts.push(String(d.site_kind));
  if (typeof d.guards === 'number') parts.push(`${d.guards} guard${d.guards === 1 ? '' : 's'}${d.shifts ? `, ${String(d.shifts).toLowerCase()}` : ''}`);
  if (typeof d.with_operator === 'boolean') parts.push(d.with_operator ? 'with operator' : 'without operator');
  if (d.deliver_to_site) parts.push(`deliver to ${String(d.site_location)}`);
  if (d.unit) parts.push(d.enquiry === 'visit' ? `site visit for ${String(d.unit)}` : `question about ${String(d.unit)}`);
  if (d.job) parts.push(`"${String(d.job)}"`);
  return parts.filter(Boolean).join(' · ');
}

/** A machine's minimum hire and delivery from an owner's create or update body; only keys present are returned. */
export function equipmentFields(body: Body, isEquipment: boolean): Record<string, unknown> | { error: string } {
  const out: Record<string, unknown> = {};
  if (body.min_days === undefined && body.delivery_offered === undefined) return out;
  if (!isEquipment) return { error: 'A minimum hire and delivery to the site are for machines' };
  if (body.min_days !== undefined) {
    const n = int(body.min_days, 1, 90);
    if (n === undefined) return { error: 'The minimum hire must be 1 to 90 days' };
    out.min_days = n;
  }
  if (body.delivery_offered !== undefined) {
    if (typeof body.delivery_offered !== 'boolean') return { error: 'delivery_offered must be true or false' };
    out.delivery_offered = body.delivery_offered;
  }
  return out;
}
