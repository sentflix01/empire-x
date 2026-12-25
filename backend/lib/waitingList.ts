/**
 * The Waiting list website section (Pro, DECISIONS 2026-12-24; table
 * waiting_list_entries, migrate135). A visitor asks to be told once when
 * something is back or a place is free. Only the website's owner sees the list.
 */
import pool from '../db/pool';
import logger from './logger';
import { getPrimaryFrontendUrl } from './frontendUrl';
import { queueNotification } from './queue';
import { sendCustomEmail } from '../utils/mailer';

/** Open waits a website can hold; a limit against abuse, not a plan limit. */
export const MAX_WAITING = 2000;
/** People told by one press of the button. */
export const TELL_BATCH = 200;
/**
 * Waiting-list emails the whole platform sends in 24 hours. The free email
 * service has a small daily allowance that sign-in codes need too; people over
 * the limit stay on the list, and the owner can write to them.
 */
export const EMAILS_PER_DAY = 30;
/** Of those, what one website may use in 24 hours, so that one owner cannot take them all (owner, 24 Dec 2026). */
export const SITE_EMAILS_PER_DAY = 10;
/** New people one website takes in 24 hours, so that made-up numbers cannot fill a list (owner, 24 Dec 2026). */
export const SITE_JOINS_PER_DAY = 200;
export const KEEP_TOLD_DAYS = 30;
export const KEEP_WAITING_MONTHS = 12;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[0-9\s-]{7,20}$/;
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export interface WaitingEntry { id: string; choice: string; name: string; email: string | null; phone: string | null; has_account: boolean; told_at: string | null; told_by: string | null; created_at: string }

/** The Waiting list section among the sections visitors see, or null. */
export function waitingListSection(sections: unknown): Record<string, unknown> | null {
  let list = sections;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { return null; } }
  if (!Array.isArray(list)) return null;
  return (list.find((s) => s && typeof s === 'object' && (s as { type?: unknown }).type === 'waiting_list') as Record<string, unknown> | undefined) ?? null;
}

/** The items a visitor can wait for, as the owner wrote them. */
export function choicesOf(section: Record<string, unknown>): string[] {
  const items = Array.isArray(section.waitItems) ? section.waitItems : [];
  return [...new Set(items.map((i) => clean((i as Record<string, unknown> | null)?.name, 200)).filter(Boolean))];
}

export type JoinInput = { choice: string; name: string; email: string | null; phone: string | null; contactKey: string };

/** Checks what a visitor sent; a signed-in person needs no phone or email. */
export function checkJoin(body: Record<string, unknown>, choices: string[], userId: string | null): JoinInput | { error: string; message: string } {
  const choice = clean(body.choice, 200);
  if (choices.length ? !choices.includes(choice) : choice) return { error: 'invalid_choice', message: 'Choose what you are waiting for.' };
  const name = clean(body.name, 80);
  if (!name) return { error: 'name_required', message: 'Write your name.' };
  const email = clean(body.email, 255).toLowerCase();
  const phone = clean(body.phone, 21);
  if (email && (email.length > 254 || !EMAIL.test(email))) return { error: 'invalid_email', message: 'Enter a valid email address.' };
  if (phone && (phone.length > 20 || !PHONE.test(phone))) return { error: 'invalid_phone', message: 'Enter a valid phone number.' };
  if (!userId && !email && !phone) return { error: 'contact_required', message: 'Write your phone number or email.' };
  // 0911…, 251911… and +251 911… are the same phone.
  const digits = phone.replace(/\D/g, '').replace(/^(00)?251/, '').replace(/^0/, '');
  return { choice, name, email: email || null, phone: phone || null, contactKey: userId ? `u:${userId}` : email ? `e:${email}` : `p:${digits}` };
}

/**
 * Adds a person once per item. Returns the entry's id, which lets the same
 * browser leave the list; null when they were already waiting, so that typing
 * someone else's address never gives a way to remove them. 'full' at the limit
 * of people waiting, 'busy' when the website took its new people for the day.
 */
export async function join(showroomId: string, userId: string | null, input: JoinInput): Promise<string | null | 'full' | 'busy'> {
  const { rows } = await pool.query<{ id: string | null; waiting: number; today: number }>(
    `WITH n AS (SELECT COUNT(*) FILTER (WHERE told_at IS NULL)::int AS waiting,
                       COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours')::int AS today
                  FROM waiting_list_entries WHERE showroom_id = $1),
     added AS (
       INSERT INTO waiting_list_entries (showroom_id, user_id, choice, name, email, phone, contact_key)
       SELECT $1, $2, $3, $4, $5, $6, $7 FROM n WHERE n.waiting < $8 AND n.today < $9
       ON CONFLICT (showroom_id, choice, contact_key) WHERE told_at IS NULL DO NOTHING RETURNING id)
     SELECT (SELECT id FROM added) AS id, n.waiting, n.today FROM n`,
    [showroomId, userId, input.choice, input.name, input.email, input.phone, input.contactKey, MAX_WAITING, SITE_JOINS_PER_DAY],
  );
  const { id, waiting, today } = rows[0];
  if (id) return id;
  if (waiting >= MAX_WAITING) return 'full';
  return today >= SITE_JOINS_PER_DAY ? 'busy' : null;
}

/**
 * Removes one entry that still waits; its random id is the key. Someone who was
 * already told stays until the cleanup job, because those rows count toward the
 * daily email limit: deleting them would let the limit be reset (QA 24 Dec 2026).
 */
export async function leave(showroomId: string, entryId: string): Promise<boolean> {
  const { rowCount } = await pool.query('DELETE FROM waiting_list_entries WHERE id = $1 AND showroom_id = $2 AND told_at IS NULL', [entryId, showroomId]);
  return Boolean(rowCount);
}

/** Which of these entries still wait: someone who was told or removed is not on the list any more. */
export async function stillWaiting(showroomId: string, entryIds: string[]): Promise<string[]> {
  const { rows } = await pool.query<{ id: string }>(
    'SELECT id FROM waiting_list_entries WHERE showroom_id = $1 AND id = ANY($2::uuid[]) AND told_at IS NULL', [showroomId, entryIds]);
  return rows.map((r) => r.id);
}

/** The owner's list: people still waiting first, longest wait on top. */
export async function listWaiting(showroomId: string): Promise<{ waiting: number; entries: WaitingEntry[] }> {
  const [{ rows }, { rows: [n] }] = await Promise.all([
    pool.query<WaitingEntry>(
      `SELECT id, choice, name, email, phone, user_id IS NOT NULL AS has_account, told_at, told_by, created_at
         FROM waiting_list_entries WHERE showroom_id = $1 ORDER BY told_at IS NOT NULL, created_at LIMIT 500`, [showroomId]),
    pool.query<{ waiting: number }>('SELECT COUNT(*)::int AS waiting FROM waiting_list_entries WHERE showroom_id = $1 AND told_at IS NULL', [showroomId]),
  ]);
  return { waiting: n.waiting, entries: rows };
}

/** The owner told this person themselves (by phone, WhatsApp or email). */
export async function markTold(showroomId: string, entryId: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE waiting_list_entries SET told_at = NOW(), told_by = 'owner' WHERE id = $1 AND showroom_id = $2 AND told_at IS NULL`, [entryId, showroomId]);
  return Boolean(rowCount);
}

const escapeHtml = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Tells the people waiting for one item: a message in the app for those with an
 * account, else an email while the daily limit lasts. Each person is claimed
 * first, so pressing twice never sends twice. `left` still need the owner.
 */
export async function tellWaiting(site: { id: string; title: string }, choice: string): Promise<{ told: number; left: number }> {
  const db = await pool.connect();
  let claimed: Array<{ id: string; user_id: string | null; email: string | null; told_by: string }> = [];
  try {
    await db.query('BEGIN');
    // One at a time across the platform, so that the daily email limit holds.
    await db.query(`SELECT pg_advisory_xact_lock(hashtext('waiting_list_tell'))`);
    ({ rows: claimed } = await db.query(
      `WITH budget AS (SELECT GREATEST(0, LEAST($4 - COUNT(*), $5 - COUNT(*) FILTER (WHERE showroom_id = $1)))::int AS n
                        FROM waiting_list_entries WHERE told_by = 'email' AND told_at > NOW() - INTERVAL '24 hours'),
       in_app AS (SELECT id FROM waiting_list_entries WHERE showroom_id = $1 AND choice = $2 AND told_at IS NULL AND user_id IS NOT NULL ORDER BY created_at LIMIT $3),
       by_email AS (SELECT id FROM waiting_list_entries WHERE showroom_id = $1 AND choice = $2 AND told_at IS NULL AND user_id IS NULL AND email IS NOT NULL
                     ORDER BY created_at LIMIT (SELECT n FROM budget))
       UPDATE waiting_list_entries w SET told_at = NOW(), told_by = CASE WHEN w.user_id IS NULL THEN 'email' ELSE 'app' END
        WHERE w.id IN (SELECT id FROM in_app UNION ALL SELECT id FROM by_email)
       RETURNING w.id, w.user_id, w.email, w.told_by`, [site.id, choice, TELL_BATCH, EMAILS_PER_DAY, SITE_EMAILS_PER_DAY]));
    await db.query('COMMIT');
  } catch (err) {
    await db.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    db.release();
  }

  const business = clean(site.title, 120) || 'A business';
  const title = choice ? `${choice} is available now` : `Good news from ${business}`;
  const body = choice ? `${business}: you asked us to tell you.` : 'You asked to be told. Open the website to see.';
  const link = `/showrooms/${site.id}`;
  const failed: string[] = [];
  const send = async (p: (typeof claimed)[number]) => {
    try {
      if (p.user_id) { await queueNotification({ userId: p.user_id, title, body, link, type: 'business' }); return; }
      await sendCustomEmail(p.email!, title,
        `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px"><h1 style="font-size:20px">${escapeHtml(title)}</h1>
         <p>${escapeHtml(business)} asked us to tell you, because this email address is on their waiting list.</p>
         <p><a href="${escapeHtml(getPrimaryFrontendUrl() + link)}">Open the website</a></p>
         <p style="color:#6b7280;font-size:12px">This is the only message for this request. Your details are deleted from the list within ${KEEP_TOLD_DAYS} days.</p></div>`);
    } catch (err) {
      logger.warn({ err: (err as Error).message, entry: p.id }, 'waiting list message failed');
      failed.push(p.id);
    }
  };
  for (let i = 0; i < claimed.length; i += 10) await Promise.all(claimed.slice(i, i + 10).map(send));
  if (failed.length) await pool.query('UPDATE waiting_list_entries SET told_at = NULL, told_by = NULL WHERE id = ANY($1::uuid[])', [failed]);
  const { rows: [rest] } = await pool.query<{ n: number }>(
    'SELECT COUNT(*)::int AS n FROM waiting_list_entries WHERE showroom_id = $1 AND choice = $2 AND told_at IS NULL', [site.id, choice]);
  return { told: claimed.length - failed.length, left: rest.n };
}

/** Daily job `waiting-list-cleanup`: contact details are kept only as long as they are needed. */
export async function purgeWaitingList(): Promise<{ deleted: number }> {
  const { rowCount } = await pool.query(
    `DELETE FROM waiting_list_entries WHERE told_at < NOW() - make_interval(days => $1) OR created_at < NOW() - make_interval(months => $2)`,
    [KEEP_TOLD_DAYS, KEEP_WAITING_MONTHS]);
  return { deleted: rowCount ?? 0 };
}
