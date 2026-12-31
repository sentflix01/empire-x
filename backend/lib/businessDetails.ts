/**
 * lib/businessDetails.ts — the optional details of a business: contact links,
 * legal details and the return policy (migrate147; DECISIONS 2026-12-31).
 *
 * Only this file reads business_details for a response. The tax number is for
 * the owner and admins only; the licence and the manager's name also reach
 * others when the owner chose to show them.
 */
import pool from '../db/pool';

const SOCIAL_HOSTS: Record<string, string[]> = {
  facebook: ['facebook.com', 'fb.com'], instagram: ['instagram.com'], tiktok: ['tiktok.com'],
  youtube: ['youtube.com', 'youtu.be'], linkedin: ['linkedin.com'],
};

/** Plain text fields and their longest length. */
const TEXT_FIELDS: Record<string, number> = {
  legal_name: 150, manager_name: 120, registration_number: 60, license_number: 60, license_issuer: 150, return_policy: 2000,
};
const FLAGS = ['show_license', 'show_manager'];

export type DetailsValues = Record<string, unknown>;
export interface FieldError { field: string; message: string }

/** An https address on one of `hosts` (any site when empty), or null. A missing "https://" is added. */
function webAddress(raw: string, hosts: string[] = []): string | null {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    const host = url.hostname.toLowerCase();
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || !/\.[a-z0-9-]{2,}$/.test(host)) return null;
    if (hosts.length && !hosts.some((h) => host === h || host.endsWith(`.${h}`))) return null;
    return url.href;
  } catch { return null; }
}

/** "+251911223344". A number typed as 09…, 9…, 07… or 7… (nine digits after the 0) is Ethiopian, with or without 251. */
function phone(raw: string): string | null {
  const compact = raw.replace(/[\s().-]/g, '').replace(/^00/, '+').replace(/^(?:\+?251)?0?(?=[79]\d{8}$)/, '+251');
  return /^\+?[1-9]\d{8,14}$/.test(compact) ? `+${compact.replace('+', '')}` : null;
}

/** The user name from "@name", "name" or "t.me/name". */
function telegramName(raw: string): string | null {
  const name = raw.replace(/^https?:\/\//i, '').replace(/^(www\.)?(t\.me|telegram\.me)\//i, '').replace(/^@/, '').replace(/\/$/, '');
  return /^[a-z][a-z0-9_]{3,31}$/i.test(name) ? name : null;
}

function realDate(raw: string): boolean {
  const date = /^20\d\d-\d\d-\d\d$/.test(raw) ? new Date(`${raw}T00:00:00Z`) : null;
  return !!date && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === raw;
}

/** Checks the fields an owner sent. Fields left out stay as they are; an empty text clears one. */
export function parseBusinessDetails(body: unknown): { values: DetailsValues; errors: FieldError[] } {
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : {};
  const values: DetailsValues = {};
  const errors: FieldError[] = [];
  const fail = (field: string, message: string) => { errors.push({ field, message }); };
  for (const [field, raw] of Object.entries(input)) {
    if (FLAGS.includes(field)) {
      if (typeof raw === 'boolean') values[field] = raw; else fail(field, 'Must be true or false');
      continue;
    }
    if (field === 'social_links') {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { fail(field, 'Must be a list of links'); continue; }
      const links: Record<string, string> = {};
      for (const [network, link] of Object.entries(raw)) {
        if (!Object.hasOwn(SOCIAL_HOSTS, network) || typeof link !== 'string') { fail(field, 'This social network is not supported'); continue; }
        if (!link.trim()) continue;
        const address = link.length <= 300 ? webAddress(link.trim(), SOCIAL_HOSTS[network]) : null;
        if (address) links[network] = address; else fail(network, `Enter a link to ${SOCIAL_HOSTS[network][0]}`);
      }
      values[field] = JSON.stringify(links);
      continue;
    }
    const known = Object.hasOwn(TEXT_FIELDS, field) || ['whatsapp', 'telegram', 'website', 'seller_kind', 'license_valid_until', 'tin'].includes(field);
    if (!known) { fail(field, 'Unknown or read-only field'); continue; }
    if (raw !== null && typeof raw !== 'string') { fail(field, 'Must be text'); continue; }
    const text = (raw ?? '').trim();
    if (!text) { values[field] = null; continue; }
    if (Object.hasOwn(TEXT_FIELDS, field)) {
      if (text.length > TEXT_FIELDS[field]) fail(field, `Use at most ${TEXT_FIELDS[field]} characters`); else values[field] = text;
      continue;
    }
    let clean: string | null = null;
    let message = '';
    if (field === 'whatsapp') { clean = phone(text); message = 'Enter a phone number, for example +251 91 234 5678'; }
    if (field === 'telegram') { clean = telegramName(text); message = 'Enter a Telegram name, for example @mybusiness'; }
    if (field === 'website') { clean = text.length <= 300 ? webAddress(text) : null; message = 'Enter a website address, for example https://example.com'; }
    if (field === 'seller_kind') { clean = ['registered', 'individual'].includes(text) ? text : null; message = 'Choose registered or individual'; }
    if (field === 'license_valid_until') { clean = realDate(text) ? text : null; message = 'Enter a date'; }
    if (field === 'tin') { clean = /^\d{10}$/.test(text.replace(/[\s-]/g, '')) ? text.replace(/[\s-]/g, '') : null; message = 'A tax number (TIN) has 10 digits'; }
    if (clean === null) fail(field, message); else values[field] = clean;
  }
  return { values, errors };
}

const COLUMNS = `whatsapp, telegram, website, social_links, seller_kind, legal_name, manager_name, show_manager,
  registration_number, license_number, license_issuer, to_char(license_valid_until, 'YYYY-MM-DD') AS license_valid_until,
  COALESCE(license_valid_until < (NOW() AT TIME ZONE 'Africa/Addis_Ababa')::date, FALSE) AS license_expired,
  show_license, tin, return_policy`;

/** What customers may see: never the tax number, and the rest only as the owner chose. */
export function publicBusinessDetails(row: DetailsValues): DetailsValues {
  const { tin: _tin, show_license: showLicense, show_manager: showManager, ...rest } = row;
  if (!showManager) rest.manager_name = null;
  if (!showLicense) Object.assign(rest, { registration_number: null, license_number: null, license_issuer: null, license_valid_until: null, license_expired: false });
  return rest;
}

/** The details of a business ({} when none are saved), whole or as customers see them. */
export async function readBusinessDetails(businessId: string, whole: boolean): Promise<DetailsValues> {
  const { rows: [row] } = await pool.query<DetailsValues>(`SELECT ${COLUMNS} FROM business_details WHERE business_id = $1`, [businessId]);
  if (!row) return {};
  return whole ? row : publicBusinessDetails(row);
}

/** Saves checked values (parseBusinessDetails): the keys are column names from its fixed list. */
export async function saveBusinessDetails(businessId: string, values: DetailsValues): Promise<void> {
  const keys = Object.keys(values);
  if (!keys.length) return;
  await pool.query(
    `INSERT INTO business_details (business_id, ${keys.join(', ')}) VALUES ($1, ${keys.map((_, i) => `$${i + 2}`).join(', ')})
     ON CONFLICT (business_id) DO UPDATE SET ${keys.map((k) => `${k} = EXCLUDED.${k}`).join(', ')}, updated_at = NOW()`,
    [businessId, ...keys.map((k) => values[k])],
  );
}

/** Checks `business_hours`: null, or JSON text with the seven days of lib/openingHours.ts on the website. */
export function businessHoursError(raw: unknown): string | null {
  if (raw === null || raw === '') return null;
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  let week: unknown;
  try { week = typeof raw === 'string' ? JSON.parse(raw) : null; } catch { week = null; }
  const ok = Array.isArray(week) && week.length === 7 && week.every((d) => d && typeof d.day === 'string' && d.day.length <= 12
    && typeof d.open === 'boolean' && time.test(String(d.from)) && time.test(String(d.to)));
  return ok ? null : 'business_hours must hold seven days, each with day, open, from and to';
}
