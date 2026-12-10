/**
 * construction.ts — Construction & Trade helpers for the screens
 * (note/2026-12-10-construction-trade-audit, owner decisions 10 Dec 2026). Builder A.
 *
 * The type groups and lists match backend/lib/construction.ts (parity test);
 * the server decides what is required, the page only shows the fields.
 */

export const HOME_VISIT_TYPES = new Set([
  'Plumbing & Electrical', 'Cleaning Services', 'Glass & Aluminum', 'Flooring Install', 'Insulation', 'Waterproofing',
  'Landscaping', 'Elevator Services', 'Fire Safety', 'Water & Sanitation', 'Waste Management', 'Roofing Contractor',
  'Generator Supply', 'Solar Energy', 'Building Inspection', 'Surveying',
]);
export const CLEANING_TYPES = new Set(['Cleaning Services']);
export const PROJECT_TYPES = new Set([
  'Construction Company', 'Real Estate Developer', 'Roofing Contractor', 'Prefab Buildings', 'Pool Construction', 'Demolition',
  'Scaffolding', 'Concrete Cutting', 'Architect & Interior', 'Surveying', 'Building Inspection', 'Glass & Aluminum',
  'Metal Fabrication', 'Insulation', 'Waterproofing', 'Landscaping', 'Flooring Install', 'Elevator Services', 'Fire Safety',
]);
export const SOLAR_TYPES = new Set(['Solar Energy']);
export const GUARD_TYPES = new Set(['Security Services']);
export const EMERGENCY_TYPES = new Set(['Plumbing & Electrical', 'Elevator Services', 'Fire Safety', 'Water & Sanitation', 'Generator Supply', 'Glass & Aluminum']);
export const PROJECT_BUDGETS = ['Under 200,000 ETB', '200,000 – 1,000,000 ETB', '1,000,000 – 5,000,000 ETB', '5,000,000 – 10,000,000 ETB', 'Over 10,000,000 ETB', 'Not sure yet'] as const;
export const PLAN_STATUSES = ['No drawings yet', 'Drawings ready', 'Drawings and building permit'] as const;
export const PLACE_KINDS = ['Home', 'Office', 'Shop', 'Other'] as const;
export const SOLAR_LOADS = ['Lights and phones', 'TV', 'Fridge', 'Water pump', 'Office equipment', 'Whole house'] as const;
export const ROOF_KINDS = ['Tin roof', 'Concrete roof', 'On the ground', 'Not sure'] as const;
export const GUARD_SITES = ['Home', 'Office or shop', 'Construction site', 'Event', 'Other'] as const;
export const GUARD_SHIFTS = ['Day', 'Night', 'Day and night (24 h)'] as const;
export const UNIT_ENQUIRY_KINDS = ['question', 'visit'] as const;

export const visitMode = (type?: string | null): 'visit' | null => (HOME_VISIT_TYPES.has(type ?? '') ? 'visit' : null);
export const jobQuoteMode = (type?: string | null): 'project' | 'solar' | 'guards' | null =>
  SOLAR_TYPES.has(type ?? '') ? 'solar' : GUARD_TYPES.has(type ?? '') ? 'guards' : PROJECT_TYPES.has(type ?? '') ? 'project' : null;
/** An emergency trade's service named "emergency" or "urgent" says Call, not Request (F-006). */
export const isEmergencyService = (type: string | null | undefined, name: string) =>
  EMERGENCY_TYPES.has(type ?? '') && /\b(emergency|urgent|24\s*\/\s*7|24 ?h(ours)?)\b/i.test(name);

/** Rough solar size from what is powered and the backup hours; shown as "estimate only" (F-007). */
export function solarEstimate(loads: readonly string[], backupHours: number | null): { kw: [number, number]; kwh: [number, number] } {
  const WATTS: Record<string, number> = { 'Lights and phones': 150, TV: 120, Fridge: 200, 'Water pump': 750, 'Office equipment': 600, 'Whole house': 2500 };
  const watts = loads.reduce((n, l) => n + (WATTS[l] ?? 0), 0);
  const kw = Math.max(0.5, Math.round((watts / 1000) * 1.5 * 2) / 2);
  const kwh = Math.max(1, Math.round((watts / 1000) * (backupHours ?? 4) * 0.6 * 2) / 2);
  return { kw: [kw, Math.round(kw * 1.5 * 2) / 2], kwh: [kwh, Math.round(kwh * 1.5 * 2) / 2] };
}

// ── Home visits (F-006, F-009) ────────────────────────────────────────────────

export interface Visit { area: string; landmark: string; job: string; urgent: boolean; placeKind: string; rooms: string }
export const NO_VISIT: Visit = { area: '', landmark: '', job: '', urgent: false, placeKind: '', rooms: '' };
export const visitReady = (v: Visit) => !!v.area.trim() && !!v.job.trim();
export function visitBody(v: Visit, type?: string | null): Record<string, unknown> {
  return {
    area: v.area.trim(), job: v.job.trim(), urgent: v.urgent,
    ...(v.landmark.trim() ? { landmark: v.landmark.trim() } : {}),
    ...(CLEANING_TYPES.has(type ?? '') ? { ...(v.placeKind ? { place_kind: v.placeKind } : {}), ...(v.rooms ? { rooms: Number(v.rooms) } : {}) } : {}),
  };
}

// ── Job quotes (F-002, F-007, F-009) ──────────────────────────────────────────

export interface Job {
  siteArea: string; size: string; floors: string; plans: string; siteVisit: boolean; siteVisitDate: string;
  loads: string[]; bill: string; hours: string; roof: string;
  siteKind: string; guards: string; shifts: string;
}
export const NO_JOB: Job = { siteArea: '', size: '', floors: '', plans: '', siteVisit: false, siteVisitDate: '', loads: [], bill: '', hours: '', roof: '', siteKind: '', guards: '', shifts: '' };
export type JobMode = 'project' | 'solar' | 'guards';
export function jobReady(j: Job, mode: JobMode): boolean {
  if (!j.siteArea.trim()) return false;
  // Optional numbers must be whole and in the server's range, or the request is refused after the contact step.
  const whole = (v: string, min: number, max: number) => v.trim() === '' || (Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max);
  if (mode === 'project') return whole(j.size, 1, 1_000_000) && whole(j.floors, 0, 100) && (!j.siteVisit || !!j.siteVisitDate);
  if (mode === 'solar') return j.loads.length > 0 && whole(j.bill, 0, 10_000_000) && whole(j.hours, 1, 24);
  return !!j.siteKind && Number(j.guards) >= 1 && !!j.shifts;
}
export function jobBody(j: Job, mode: JobMode): Record<string, unknown> {
  const base = { site_area: j.siteArea.trim() };
  const num = (k: string, v: string) => (v.trim() !== '' ? { [k]: Number(v) } : {});
  if (mode === 'project') {
    return { ...base, ...num('size_m2', j.size), ...num('floors', j.floors), ...(j.plans ? { plans: j.plans } : {}), ...(j.siteVisit && j.siteVisitDate ? { site_visit_date: j.siteVisitDate } : {}) };
  }
  if (mode === 'solar') return { ...base, loads: j.loads, ...num('monthly_bill', j.bill), ...num('backup_hours', j.hours), ...(j.roof ? { roof: j.roof } : {}) };
  return { ...base, site_kind: j.siteKind, guards: Number(j.guards), shifts: j.shifts };
}

// ── Tiles and boxes (F-010) ───────────────────────────────────────────────────

/** Boxes needed for an area, with a waste allowance (10 % by default), rounded up. */
export function boxesFor(m2: number, m2PerBox: number, waste = 0.1): number {
  if (!(m2 > 0) || !(m2PerBox > 0)) return 0;
  return Math.ceil((m2 * (1 + waste)) / m2PerBox - 1e-9);
}

// ── Licence "valid until" (F-004) ─────────────────────────────────────────────

/** 'expired', 'soon' (within 60 days) or null, from a YYYY-MM-DD date. */
export function licenceLapse(validUntil: string | undefined | null, today = new Date()): 'expired' | 'soon' | null {
  if (!validUntil || !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) return null;
  const end = new Date(`${validUntil}T23:59:59+03:00`).getTime();
  if (end < today.getTime()) return 'expired';
  return end - today.getTime() < 60 * 86_400_000 ? 'soon' : null;
}

// ── Readable lines for Orders and the order page ──────────────────────────────

export type JobDetails = Record<string, string | number | boolean | string[] | null>;
export function jobLines(d: JobDetails | null | undefined): string[] {
  if (!d || typeof d !== 'object') return [];
  const lines: string[] = [];
  if (d.area) lines.push(`Where: ${[d.area, d.landmark].filter(Boolean).join(', ')}`);
  if (d.job) lines.push(`Job: ${String(d.job)}`);
  if (d.urgent) lines.push('Urgent');
  if (d.place_kind || typeof d.rooms === 'number') lines.push(`Place: ${[d.place_kind, typeof d.rooms === 'number' ? `${d.rooms} room${d.rooms === 1 ? '' : 's'}` : null].filter(Boolean).join(', ')}`);
  if (d.site_area) lines.push(`Site: ${String(d.site_area)}`);
  const size = [typeof d.size_m2 === 'number' ? `${d.size_m2.toLocaleString('en-US')} m²` : null, typeof d.floors === 'number' ? (d.floors === 0 ? 'ground only' : `${d.floors} floor${d.floors === 1 ? '' : 's'}`) : null].filter(Boolean);
  if (size.length) lines.push(`Size: ${size.join(', ')}`);
  if (d.plans) lines.push(`Drawings: ${String(d.plans)}`);
  if (d.site_visit_date) lines.push(`Site visit wanted: ${String(d.site_visit_date)}`);
  if (Array.isArray(d.loads) && d.loads.length) lines.push(`To power: ${d.loads.join(', ')}`);
  if (typeof d.monthly_bill === 'number') lines.push(`Electricity bill: ${d.monthly_bill.toLocaleString('en-US')} ETB a month`);
  if (typeof d.backup_hours === 'number') lines.push(`Backup: ${d.backup_hours} h`);
  if (d.roof) lines.push(`Roof: ${String(d.roof)}`);
  if (d.site_kind) lines.push(`Site type: ${String(d.site_kind)}`);
  if (typeof d.guards === 'number') lines.push(`Guards: ${d.guards}${d.shifts ? `, ${String(d.shifts).toLowerCase()}` : ''}`);
  if (typeof d.with_operator === 'boolean') lines.push(d.with_operator ? 'With an operator' : `Without an operator${d.licence_confirmed ? ' (operator licence confirmed; check it on site)' : ''}`);
  if (typeof d.deposit === 'number') lines.push(`Deposit: ${d.deposit.toLocaleString('en-US')} ETB`);
  if (d.deliver_to_site) lines.push(`Deliver to: ${String(d.site_location)}`);
  else if (d.deliver_to_site === false) lines.push('Collect from the yard');
  if (d.enquiry === 'visit') lines.push(`Wants a site visit to ${String(d.unit)}`);
  else if (d.enquiry === 'question' && d.unit) lines.push(`Question about ${String(d.unit)}`);
  return lines;
}
