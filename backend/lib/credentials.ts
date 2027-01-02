/**
 * lib/credentials.ts — certificates and awards a person adds to their profile
 * (migrate152; DECISIONS 2027-01-01). They are the person's own word: nothing
 * here says that Nodbusiness checked them.
 */
import pool from '../db/pool';
import { realDate, webAddress, type FieldError } from './businessDetails';

/** Certificates and awards together, per person. */
export const MAX_CREDENTIALS = 30;

export interface Credential {
  kind: 'certificate' | 'award';
  name: string;
  issuer: string;
  issued_year: number | null;
  valid_until: string | null;
  credential_number: string | null;
  link: string | null;
}

const TEXT_MAX = { name: 150, issuer: 150, credential_number: 80 } as const;

/** Checks a whole certificate or award. A field left out is empty; unknown fields are refused. */
export function parseCredential(body: unknown): { value: Credential; errors: FieldError[] } {
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : {};
  const value: Credential = { kind: 'certificate', name: '', issuer: '', issued_year: null, valid_until: null, credential_number: null, link: null };
  const errors: FieldError[] = [];
  const fail = (field: string, message: string) => { errors.push({ field, message }); };
  for (const field of Object.keys(input)) if (!Object.hasOwn(value, field)) fail(field, 'Unknown or read-only field');

  const text = (field: keyof Credential): string => {
    const raw = input[field];
    if (raw === undefined || raw === null) return '';
    if (typeof raw === 'string' || (field === 'issued_year' && typeof raw === 'number')) return String(raw).trim();
    fail(field, 'Must be text');
    return '';
  };
  if (input.kind === 'certificate' || input.kind === 'award') value.kind = input.kind; else fail('kind', 'Choose certificate or award');
  for (const field of ['name', 'issuer', 'credential_number'] as const) {
    const typed = text(field);
    if (typed.length > TEXT_MAX[field]) fail(field, `Use at most ${TEXT_MAX[field]} characters`);
    if (field === 'credential_number') value[field] = typed || null; else value[field] = typed;
  }
  if (!value.name) fail('name', 'Enter the name');
  if (!value.issuer) fail('issuer', 'Enter who gave it');

  const year = text('issued_year');
  if (year) {
    // Tomorrow's year is not a year someone has earned something in; the Ethiopian year is 7 or 8 behind, so it passes.
    if (/^\d{4}$/.test(year) && Number(year) >= 1900 && Number(year) <= new Date().getUTCFullYear()) value.issued_year = Number(year);
    else fail('issued_year', 'Enter a year that is not in the future, for example 2024');
  }
  const until = text('valid_until');
  if (until) { if (realDate(until)) value.valid_until = until; else fail('valid_until', 'Enter a date'); }
  const link = text('link');
  if (link) {
    const address = link.length <= 300 ? webAddress(link) : null;
    if (address) value.link = address; else fail('link', 'Enter a web address, for example https://example.com');
  }
  // An award has no number and does not run out (the table refuses them too).
  if (value.kind === 'award') { value.valid_until = null; value.credential_number = null; }
  return { value, errors };
}

const COLUMNS = `id, kind, name, issuer, issued_year, to_char(valid_until, 'YYYY-MM-DD') AS valid_until,
  COALESCE(valid_until < (NOW() AT TIME ZONE 'Africa/Addis_Ababa')::date, FALSE) AS expired, credential_number, link`;
const values = (c: Credential) => [c.kind, c.name, c.issuer, c.issued_year, c.valid_until, c.credential_number, c.link];

export async function listCredentials(userId: string): Promise<unknown[]> {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM owner_credentials WHERE user_id = $1
      ORDER BY kind DESC, issued_year DESC NULLS LAST, created_at, id LIMIT ${MAX_CREDENTIALS}`, [userId]);
  return rows;
}

/** The new row, or null when the person already has MAX_CREDENTIALS. */
export async function addCredential(userId: string, c: Credential): Promise<unknown | null> {
  const { rows } = await pool.query(
    `INSERT INTO owner_credentials (user_id, kind, name, issuer, issued_year, valid_until, credential_number, link)
     SELECT $1::uuid, $2::text, $3::text, $4::text, $5::smallint, $6::date, $7::text, $8::text
      WHERE (SELECT COUNT(*) FROM owner_credentials WHERE user_id = $1::uuid) < ${MAX_CREDENTIALS}
     RETURNING ${COLUMNS}`, [userId, ...values(c)]);
  return rows[0] ?? null;
}

/** The changed row, or null when this person has no such row. */
export async function changeCredential(userId: string, id: string, c: Credential): Promise<unknown | null> {
  const { rows } = await pool.query(
    `UPDATE owner_credentials SET kind = $3, name = $4, issuer = $5, issued_year = $6, valid_until = $7,
            credential_number = $8, link = $9, updated_at = NOW()
      WHERE user_id = $1 AND id = $2 RETURNING ${COLUMNS}`, [userId, id, ...values(c)]);
  return rows[0] ?? null;
}
