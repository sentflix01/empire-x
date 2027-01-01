/**
 * lib/appeals.ts — appeals against moderation decisions (audit NB-012;
 * DECISIONS.md 2026-12-09 "App batch", decision 3). Routes: routes/appeals.ts.
 *
 *   - The person a decision was about (whose content was removed, who was
 *     warned or suspended) may appeal it once, within 180 days of the decision.
 *   - A suspended person cannot sign in, so the signed-out /appeal page proves
 *     the email address with a one-time code and gets a short-lived token that
 *     only the appeal endpoints accept (requireAuth refuses it: wrong type).
 *   - An admin other than the one who decided reviews it: upheld (decision
 *     stands) or reversed (content restored, suspension lifted, warning
 *     withdrawn), always with a note that is sent to the person. The decider
 *     may review only when no other admin exists, and never for a child-safety
 *     decision; that exception is stored (appeals.same_reviewer) and logged.
 *
 * The moderation_decisions rows come from lib/moderation.ts (migrate100); this
 * module never creates them. Every state change writes an audit_logs row.
 */
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import type { PoolClient } from 'pg';
import pool from '../db/pool';
import logger from './logger';
import { auditLog } from './auditLogger';
import { clearValue, getValue, incrementCounter } from './authSecurityStore';
import { getPrimaryFrontendUrl } from './frontendUrl';
import { invalidateUserCache } from '../middleware/auth';
import { emitNotification } from '../socket';
import { sendCustomEmail } from '../utils/mailer';
import { restoreSite, siteListChanged } from './moderation';

type Queryable = Pick<PoolClient, 'query'>;

export const APPEAL_WINDOW_DAYS = 180;
/** Actions a person can appeal. A dismissed report changes nothing for them. */
export const APPEALABLE_ACTIONS = ['remove_content', 'warn', 'ban'] as const;
export const APPEAL_OUTCOMES = ['upheld', 'reversed'] as const;
export type AppealOutcome = typeof APPEAL_OUTCOMES[number];
export const APPEAL_STATUSES = ['pending', 'upheld', 'reversed'] as const;
export const STATEMENT_MIN = 10;
export const STATEMENT_MAX = 2000;
/** Report reasons whose decisions are always reviewed by a second admin. */
export const SECOND_ADMIN_ONLY_REASONS: readonly string[] = ['child_safety', 'underage'];

export const APPEAL_TOKEN_AUDIENCE = 'nodbusiness-appeals';
export const APPEAL_TOKEN_TTL_SECONDS = 30 * 60;
const CODE_TTL_SECONDS = 10 * 60;
const CODE_ATTEMPT_MAX = 5;
const CODES_PER_HOUR = 5;
const FAILURES_PER_HOUR = 10;
const HOUR = 60 * 60;

export class AppealError extends Error {
  constructor(public status: number, message: string, public code: string) { super(message); }
}

export interface Appellant { id: string; email: string; is_banned: boolean; via: 'session' | 'code' }
export interface Actor { id: string; email?: string | null }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(value: unknown): string | null {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email && email.length <= 254 && EMAIL_RE.test(email) ? email : null;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

// ── Who a decision is about ──────────────────────────────────────────────────

/**
 * Ids of the decisions about the person in `param`: the owner of the removed
 * or reported content, or the account itself. A union of indexed lookups, so
 * it does not scan every decision.
 */
function ownedDecisionIdsSql(param: string): string {
  return `
    SELECT d.id FROM moderation_decisions d JOIN posts t ON d.target_type = 'post' AND t.id = d.target_id WHERE t.author_id = ${param}
    UNION ALL SELECT d.id FROM moderation_decisions d JOIN products t ON d.target_type = 'product' AND t.id = d.target_id WHERE t.seller_id = ${param}
    UNION ALL SELECT d.id FROM moderation_decisions d JOIN comments t ON d.target_type = 'comment' AND t.id = d.target_id WHERE t.author_id = ${param}
    UNION ALL SELECT d.id FROM moderation_decisions d JOIN messages t ON d.target_type = 'message' AND t.id = d.target_id WHERE t.sender_id = ${param}
    UNION ALL SELECT d.id FROM moderation_decisions d JOIN business_reviews t ON d.target_type = 'business_review' AND t.id = d.target_id WHERE t.reviewer_id = ${param}
    UNION ALL SELECT d.id FROM moderation_decisions d JOIN showrooms t ON d.target_type = 'showroom' AND t.id = d.target_id WHERE t.owner_id = ${param}
    UNION ALL SELECT d.id FROM moderation_decisions d WHERE d.target_type = 'user' AND d.target_id = ${param}`;
}

const TARGET_JOINS = `
  LEFT JOIN posts tp ON d.target_type = 'post' AND tp.id = d.target_id
  LEFT JOIN products tpr ON d.target_type = 'product' AND tpr.id = d.target_id
  LEFT JOIN comments tc ON d.target_type = 'comment' AND tc.id = d.target_id
  LEFT JOIN messages tm ON d.target_type = 'message' AND tm.id = d.target_id
  LEFT JOIN business_reviews tbr ON d.target_type = 'business_review' AND tbr.id = d.target_id
  LEFT JOIN showrooms tsr ON d.target_type = 'showroom' AND tsr.id = d.target_id`;
const OWNER_SQL = `COALESCE(tp.author_id, tpr.seller_id, tc.author_id, tm.sender_id, tbr.reviewer_id, tsr.owner_id,
  CASE WHEN d.target_type = 'user' THEN d.target_id END)`;
const PREVIEW_SQL = `LEFT(COALESCE(tp.content, tpr.title, tc.content,
  CASE WHEN tm.type = 'text' THEN tm.content WHEN tm.id IS NOT NULL THEN '[' || tm.type || ']' END, tbr.comment, tsr.title), 200)`;
const DEADLINE_SQL = `d.decided_at + make_interval(days => ${APPEAL_WINDOW_DAYS})`;

export interface MyDecision {
  id: string;
  target_type: string;
  action: string;
  reason: string | null;
  decided_at: string;
  appeal_deadline: string;
  target_preview: string | null;
  can_appeal: boolean;
  appeal: { id: string; status: string; statement: string; created_at: string; reviewed_at: string | null; review_note: string | null } | null;
}

/** The person's appealable decisions, newest first, with the state of any appeal. */
export async function listMyDecisions(userId: string): Promise<MyDecision[]> {
  const { rows } = await pool.query(
    `SELECT d.id, d.target_type, d.action, d.reason, d.decided_at, ${DEADLINE_SQL} AS appeal_deadline,
            ${DEADLINE_SQL} > NOW() AS within_window, ${PREVIEW_SQL} AS target_preview,
            a.id AS appeal_id, a.status AS appeal_status, a.statement AS appeal_statement,
            a.created_at AS appeal_created_at, a.reviewed_at AS appeal_reviewed_at, a.review_note AS appeal_review_note
       FROM moderation_decisions d
       ${TARGET_JOINS}
       LEFT JOIN appeals a ON a.decision_id = d.id
      WHERE d.id IN (${ownedDecisionIdsSql('$1')}) AND d.action = ANY($2::text[])
      ORDER BY d.decided_at DESC
      LIMIT 100`,
    [userId, APPEALABLE_ACTIONS],
  );
  return rows.map((r) => ({
    id: r.id, target_type: r.target_type, action: r.action, reason: r.reason,
    decided_at: r.decided_at, appeal_deadline: r.appeal_deadline, target_preview: r.target_preview,
    can_appeal: !r.appeal_id && Boolean(r.within_window),
    appeal: r.appeal_id ? {
      id: r.appeal_id, status: r.appeal_status, statement: r.appeal_statement, created_at: r.appeal_created_at,
      reviewed_at: r.appeal_reviewed_at, review_note: r.appeal_review_note,
    } : null,
  }));
}

// ── Notifications ────────────────────────────────────────────────────────────

const ACTION_TEXT: Record<string, string> = {
  remove_content: 'the removal of your content', warn: 'the warning you received', ban: 'the suspension of your account',
};

async function notifyInApp(db: Queryable, userId: string, title: string, body: string): Promise<void> {
  const { rows: [row] } = await db.query(
    `INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, 'moderation', $2, $3, '/account/standing') RETURNING *`,
    [userId, title.slice(0, 200), body.slice(0, 1000)],
  );
  if (row) emitNotification(userId, row as Record<string, unknown>);
}

/** Best-effort email; a failed send never fails the appeal. */
function sendAppealEmail(to: string, subject: string, paragraphs: string[]): void {
  if (!to) return; // an account made with a phone may have no email
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#fff;">
      <h1 style="color:#d97706;font-size:24px;margin:0 0 16px;">Nodbusiness</h1>
      ${paragraphs.map((p) => `<p style="color:#374151;font-size:15px;">${escapeHtml(p)}</p>`).join('')}
      <p style="color:#6b7280;font-size:13px;">See your decisions and appeals at ${escapeHtml(`${getPrimaryFrontendUrl()}/appeal`)}.</p>
    </div>`;
  sendCustomEmail(to, subject, html).catch((err: Error) => logger.warn({ err: err.message }, 'appeals: email failed'));
}

// ── Submitting an appeal ─────────────────────────────────────────────────────

export function cleanStatement(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text.length >= STATEMENT_MIN && text.length <= STATEMENT_MAX ? text : null;
}

/**
 * Files the one appeal for a decision. Only the person the decision was about,
 * only within the window. A decision that is not theirs answers 404, the same
 * as one that does not exist.
 */
export async function submitAppeal(appellant: Appellant, decisionId: string, statementInput: unknown): Promise<Record<string, unknown>> {
  const statement = cleanStatement(statementInput);
  if (!statement) {
    throw new AppealError(422, `Explain why the decision was wrong in ${STATEMENT_MIN} to ${STATEMENT_MAX} characters.`, 'STATEMENT_INVALID');
  }
  const client = await pool.connect();
  let appeal: Record<string, unknown>;
  let action: string;
  try {
    await client.query('BEGIN');
    const { rows: [decision] } = await client.query(
      `SELECT d.id, d.action, ${OWNER_SQL} AS owner_id, ${DEADLINE_SQL} > NOW() AS within_window
         FROM moderation_decisions d ${TARGET_JOINS}
        WHERE d.id = $1
        FOR UPDATE OF d`,
      [decisionId],
    );
    if (!decision || String(decision.owner_id) !== appellant.id) {
      throw new AppealError(404, 'Decision not found', 'NOT_FOUND');
    }
    action = String(decision.action);
    if (!(APPEALABLE_ACTIONS as readonly string[]).includes(action)) {
      throw new AppealError(422, 'This decision cannot be appealed.', 'NOT_APPEALABLE');
    }
    if (!decision.within_window) {
      throw new AppealError(422, `Appeals are possible for ${APPEAL_WINDOW_DAYS} days after a decision; this one has closed.`, 'APPEAL_WINDOW_CLOSED');
    }
    const { rows: [created] } = await client.query(
      `INSERT INTO appeals (decision_id, appellant_user_id, statement) VALUES ($1, $2, $3)
       ON CONFLICT (decision_id) DO NOTHING RETURNING *`,
      [decisionId, appellant.id, statement],
    );
    if (!created) throw new AppealError(409, 'This decision has already been appealed. Each decision can be appealed once.', 'APPEAL_EXISTS');
    appeal = created;
    await client.query('UPDATE moderation_decisions SET appeal_pending = TRUE WHERE id = $1', [decisionId]);
    await notifyInApp(client, appellant.id, 'We received your appeal',
      `Where possible, a person who did not make the first decision will review your appeal against ${ACTION_TEXT[action]}. We aim to reply within 14 days.`);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
  await auditLog({
    actor_id: appellant.id, actor_email: appellant.email, action: 'appeal.submit', entity_type: 'appeal', entity_id: String(appeal.id),
    metadata: { decision_id: decisionId, decision_action: action, via: appellant.via },
  });
  if (appellant.is_banned) {
    sendAppealEmail(appellant.email, 'We received your appeal', [
      `We received your appeal against ${ACTION_TEXT[action]}.`,
      'Where possible, a person who did not make the first decision will review it. We aim to reply within 14 days and will email you the outcome.',
    ]);
  }
  return appeal;
}

// ── Signed-out access: emailed code → appeal-only token ──────────────────────

/** Same scheme as the sign-in codes (routes/auth.ts hashOtp): SHA-256 of code + OTP_SALT. */
function hashCode(code: string): string {
  return crypto.createHash('sha256').update(code + (process.env.OTP_SALT ?? '')).digest('hex');
}

function generateCode(): string {
  return crypto.randomInt(100_000, 1_000_000).toString(); // unbiased, unlike randomBytes % n
}

function codeMatches(submitted: string, storedHash: string): boolean {
  if (!storedHash || storedHash.length !== 64) return false;
  return crypto.timingSafeEqual(Buffer.from(hashCode(submitted), 'hex'), Buffer.from(storedHash, 'hex'));
}

/**
 * Emails a code when the address belongs to an account with at least one
 * appealable decision. The caller always answers the same, whatever happens
 * here; requests are counted per address before the account is looked up, so
 * the limit does not reveal accounts either. At most 5 codes an hour.
 */
export async function startCodeFlow(email: string): Promise<void> {
  const issued = await incrementCounter(`appeal_code_issued:${email}`, HOUR);
  if (issued > CODES_PER_HOUR) return;
  const { rows: [user] } = await pool.query(
    `SELECT u.id FROM users u
      WHERE u.email = $1 AND u.deleted_at IS NULL AND NOT u.is_demo AND NOT u.is_seed
        AND EXISTS (SELECT 1 FROM moderation_decisions d WHERE d.id IN (${ownedDecisionIdsSql('u.id')}) AND d.action = ANY($2::text[]))`,
    [email, APPEALABLE_ACTIONS],
  );
  // Expired codes of anyone are cleared on the way.
  await pool.query("DELETE FROM appeal_codes WHERE expires_at < NOW() - INTERVAL '1 day'");
  if (!user) return;
  const code = generateCode();
  await pool.query(
    `INSERT INTO appeal_codes (user_id, code_hash, expires_at, attempts) VALUES ($1, $2, NOW() + make_interval(secs => $3), 0)
     ON CONFLICT (user_id) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, attempts = 0, created_at = NOW()`,
    [user.id, hashCode(code), CODE_TTL_SECONDS],
  );
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#fff;">
      <h1 style="color:#d97706;font-size:24px;margin:0 0 16px;">Nodbusiness</h1>
      <p style="color:#374151;font-size:15px;">Your code to see and appeal moderation decisions on your account:</p>
      <div style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#d97706;padding:8px 0;">${code}</div>
      <p style="color:#6b7280;font-size:13px;">It expires in 10 minutes. If you did not ask for it, you can ignore this email.</p>
    </div>`;
  sendCustomEmail(email, 'Your Nodbusiness appeal code', html)
    .catch((err: Error) => logger.error({ err: err.message, userId: user.id }, 'appeals: code email failed'));
}

/**
 * Checks an emailed code and returns an appeal-only token. A wrong, expired or
 * unknown code answers the same. 5 wrong tries cancel a code; 10 wrong codes
 * an hour lock the address for the rest of the hour.
 */
export async function verifyCode(email: string, code: string): Promise<{ token: string; expires_in: number }> {
  const failureKey = `appeal_code_failures:${email}`;
  if (((await getValue(failureKey)) ?? 0) >= FAILURES_PER_HOUR) {
    throw new AppealError(429, 'Too many wrong codes. Try again in an hour.', 'TOO_MANY_ATTEMPTS');
  }
  const { rows: [user] } = await pool.query(
    'SELECT u.id FROM users u WHERE u.email = $1 AND u.deleted_at IS NULL AND NOT u.is_demo AND NOT u.is_seed', [email],
  );
  // Each try is counted before the code is compared, in one UPDATE, so tries sent at the same moment cannot
  // all be compared before any is counted (QA pass 2 D-6). A code already at its limit is not compared at all.
  const { rows: [row] } = user ? await pool.query(
    `UPDATE appeal_codes SET attempts = attempts + 1
      WHERE user_id = $1 AND attempts < $2
      RETURNING code_hash, expires_at > NOW() AS live, attempts`,
    [user.id, CODE_ATTEMPT_MAX],
  ) : { rows: [] as Array<{ code_hash: string; live: boolean; attempts: number }> };
  if (!user || !row || !row.live || !codeMatches(code, String(row.code_hash))) {
    if (user && row && Number(row.attempts) >= CODE_ATTEMPT_MAX) await pool.query('DELETE FROM appeal_codes WHERE user_id = $1', [user.id]);
    const failures = await incrementCounter(failureKey, HOUR);
    if (failures > FAILURES_PER_HOUR) throw new AppealError(429, 'Too many wrong codes. Try again in an hour.', 'TOO_MANY_ATTEMPTS');
    throw new AppealError(401, 'That code is wrong or has expired. Request a new one.', 'INVALID_CODE');
  }
  await pool.query('DELETE FROM appeal_codes WHERE user_id = $1', [user.id]);
  await clearValue(failureKey).catch(() => undefined);
  const { appeal_token: token } = issueAppealToken(String(user.id));
  return { token, expires_in: APPEAL_TOKEN_TTL_SECONDS };
}

/** An appeal-only token. Call it only once the person has proved the account is theirs. */
export function issueAppealToken(userId: string): { appeal_token: string } {
  return { appeal_token: jwt.sign(
    { sub: userId, type: 'appeal', scope: 'appeals' },
    process.env.JWT_SECRET as string,
    { expiresIn: APPEAL_TOKEN_TTL_SECONDS, audience: APPEAL_TOKEN_AUDIENCE, jwtid: uuidv4() },
  ) };
}

/** The account id of a valid appeal token, or null for anything else (an access token included). */
export function readAppealToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET as string, { audience: APPEAL_TOKEN_AUDIENCE }) as jwt.JwtPayload;
    return payload.type === 'appeal' && payload.scope === 'appeals' && typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

/** The account behind an appeal token: suspended accounts included, deleted ones not. */
export async function loadAppellant(userId: string): Promise<Appellant | null> {
  const { rows: [user] } = await pool.query(
    'SELECT id, email, is_banned FROM users WHERE id = $1 AND deleted_at IS NULL AND NOT is_demo', [userId],
  );
  return user ? { id: String(user.id), email: String(user.email ?? ''), is_banned: Boolean(user.is_banned), via: 'code' } : null;
}

// ── Admin queue ──────────────────────────────────────────────────────────────

/** Ids of the active admins; decides whether the decider may review. */
async function activeAdminIds(db: Queryable): Promise<string[]> {
  const { rows } = await db.query(
    `SELECT id FROM users WHERE role = 'admin' AND NOT is_banned AND deleted_at IS NULL AND NOT is_demo LIMIT 50`,
  );
  return rows.map((r) => String(r.id));
}

/** True when an active admin exists other than the reviewer and the appellant. */
function hasOtherAdmin(adminIds: string[], reviewerId: string, appellantId: string | null): boolean {
  return adminIds.some((id) => id !== reviewerId && id !== appellantId);
}

/**
 * Whether this admin may review: never their own appeal; not their own
 * decision unless no other admin exists (recorded as same_reviewer), and
 * never their own child-safety decision.
 */
function reviewRule(row: { appellant_user_id: string | null; decided_by: string | null; report_reason: string | null },
  reviewerId: string, otherAdmin: boolean): { allowed: boolean; same_reviewer: boolean; why: string | null } {
  if (row.appellant_user_id === reviewerId) return { allowed: false, same_reviewer: false, why: 'This is your own appeal.' };
  if (row.decided_by !== reviewerId) return { allowed: true, same_reviewer: false, why: null };
  if (row.report_reason && SECOND_ADMIN_ONLY_REASONS.includes(row.report_reason)) {
    return { allowed: false, same_reviewer: true, why: 'You made this child-safety decision; another admin must review the appeal.' };
  }
  if (otherAdmin) return { allowed: false, same_reviewer: true, why: 'You made this decision; another admin must review the appeal.' };
  return { allowed: true, same_reviewer: true, why: null };
}

const QUEUE_SELECT = `
  SELECT a.*, d.target_type, d.target_id, d.action, d.reason AS decision_reason, d.decided_at, d.decided_by, d.report_id,
         ${DEADLINE_SQL} AS appeal_deadline, ${PREVIEW_SQL} AS target_preview,
         (tp.removed_at IS NOT NULL OR tpr.removed_at IS NOT NULL OR tc.removed_at IS NOT NULL OR tbr.status = 'hidden') AS target_removed,
         decider.email AS decided_by_email, reviewer.email AS reviewed_by_email,
         appellant.email AS appellant_email, appellant.is_banned AS appellant_banned, ap.display_name AS appellant_name,
         r.reason AS report_reason
    FROM appeals a
    JOIN moderation_decisions d ON d.id = a.decision_id
    ${TARGET_JOINS}
    LEFT JOIN users decider ON decider.id = d.decided_by
    LEFT JOIN users reviewer ON reviewer.id = a.reviewed_by
    LEFT JOIN users appellant ON appellant.id = a.appellant_user_id
    LEFT JOIN user_profiles ap ON ap.user_id = a.appellant_user_id
    LEFT JOIN reports r ON r.id = d.report_id`;

/** Appeals for the admin queue, oldest pending first, each with whether this admin may decide it. */
export async function listAppeals(status: string, limit: number, offset: number, reviewerId: string): Promise<Record<string, unknown>[]> {
  const values: unknown[] = [];
  let where = '';
  if (status !== 'all') { values.push(status); where = `WHERE a.status = $${values.length}`; }
  values.push(limit, offset);
  const order = status === 'pending' ? 'a.created_at ASC' : 'COALESCE(a.reviewed_at, a.created_at) DESC';
  const { rows } = await pool.query(
    `${QUEUE_SELECT} ${where} ORDER BY ${order} LIMIT $${values.length - 1} OFFSET $${values.length}`, values,
  );
  const adminIds = await activeAdminIds(pool);
  return rows.map((row) => {
    const rule = reviewRule(row, reviewerId, hasOtherAdmin(adminIds, reviewerId, row.appellant_user_id));
    return { ...row, can_review: row.status === 'pending' && rule.allowed, review_blocked_reason: rule.why, would_be_same_reviewer: rule.same_reviewer };
  });
}

// ── Deciding an appeal ───────────────────────────────────────────────────────

/** Undoes a removal. Returns false when there is nothing to restore. */
async function restoreContent(db: Queryable, targetType: string, targetId: string): Promise<boolean> {
  // A website comes back with the status it had before the takedown (DECISIONS 2026-12-18).
  if (targetType === 'showroom') return (await restoreSite(db, targetId)) !== null;
  if (targetType === 'business_review') {
    const { rows: [review] } = await db.query(
      `UPDATE business_reviews SET status = 'visible', updated_at = NOW() WHERE id = $1 AND status = 'hidden' RETURNING business_id`, [targetId],
    );
    if (!review) return false;
    await db.query(
      `UPDATE businesses SET
         average_rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM business_reviews WHERE business_id = $1 AND status = 'visible'), 0),
         review_count = (SELECT COUNT(*) FROM business_reviews WHERE business_id = $1 AND status = 'visible')
       WHERE id = $1`,
      [review.business_id],
    );
    return true;
  }
  if (targetType === 'post') {
    const { rowCount } = await db.query(
      'UPDATE posts SET removed_at = NULL, removed_by = NULL, removal_reason = NULL, updated_at = NOW() WHERE id = $1 AND removed_at IS NOT NULL', [targetId],
    );
    return (rowCount ?? 0) > 0;
  }
  if (targetType === 'product') {
    // Removal archived it; it comes back as a draft so the seller checks stock
    // and price before it is on sale again.
    const { rowCount } = await db.query(
      `UPDATE products SET removed_at = NULL, removed_by = NULL, removal_reason = NULL,
              status = CASE WHEN status = 'archived' THEN 'draft' ELSE status END, updated_at = NOW()
        WHERE id = $1 AND removed_at IS NOT NULL`, [targetId],
    );
    return (rowCount ?? 0) > 0;
  }
  if (targetType === 'message') {
    // Messages are hidden with removed_at since migrate100 (child-safety and moderator removal).
    const { rowCount } = await db.query(
      'UPDATE messages SET removed_at = NULL, removed_by = NULL, removal_reason = NULL WHERE id = $1 AND removed_at IS NOT NULL', [targetId],
    );
    return (rowCount ?? 0) > 0;
  }
  if (targetType === 'comment') {
    const { rows: [comment] } = await db.query(
      'UPDATE comments SET removed_at = NULL, removed_by = NULL, removal_reason = NULL, updated_at = NOW() WHERE id = $1 AND removed_at IS NOT NULL RETURNING post_id', [targetId],
    );
    if (!comment) return false;
    if (comment.post_id) await db.query('UPDATE posts SET comment_count = comment_count + 1 WHERE id = $1', [comment.post_id]);
    return true;
  }
  return false;
}

/**
 * Lifts the suspension only when this decision caused it (users.ban_decision_id, migrate140): an admin's
 * direct ban, the under-age restriction or a ban from another decision stays (QA pass 2 D-5). When another
 * suspension decision about the same person still stands (not reversed), the ban stays and is recorded as
 * coming from that one. Returns whether the account was unbanned.
 */
async function liftBan(db: Queryable, decisionId: string, userId: string): Promise<boolean> {
  const { rows: [user] } = await db.query(
    'SELECT ban_decision_id FROM users WHERE id = $1 AND deleted_at IS NULL AND is_banned FOR UPDATE', [userId],
  );
  if (!user || String(user.ban_decision_id ?? '') !== decisionId) return false;
  const { rows: [other] } = await db.query(
    `SELECT d.id FROM moderation_decisions d LEFT JOIN appeals a ON a.decision_id = d.id
      WHERE d.id <> $1 AND d.action = 'ban' AND (a.status IS NULL OR a.status <> 'reversed')
        AND d.id IN (${ownedDecisionIdsSql('$2')})
      ORDER BY d.decided_at DESC LIMIT 1`,
    [decisionId, userId],
  );
  if (other) {
    await db.query('UPDATE users SET ban_decision_id = $2 WHERE id = $1', [userId, other.id]);
    return false;
  }
  const { rowCount } = await db.query(
    'UPDATE users SET is_banned = FALSE, ban_reason = NULL, banned_at = NULL, ban_decision_id = NULL WHERE id = $1 AND deleted_at IS NULL AND is_banned', [userId],
  );
  return (rowCount ?? 0) > 0;
}

export interface DecideResult { appeal: Record<string, unknown>; restored: boolean; ban_lifted: boolean; same_reviewer: boolean }

export async function decideAppeal(appealId: string, outcomeInput: unknown, noteInput: unknown, actor: Actor): Promise<DecideResult> {
  if (typeof outcomeInput !== 'string' || !(APPEAL_OUTCOMES as readonly string[]).includes(outcomeInput)) {
    throw new AppealError(400, `outcome must be one of: ${APPEAL_OUTCOMES.join(', ')}`, 'INVALID_OUTCOME');
  }
  const outcome = outcomeInput as AppealOutcome;
  const note = typeof noteInput === 'string' && noteInput.trim() ? noteInput.trim().slice(0, 1000) : null;
  if (!note) throw new AppealError(422, 'Write a note; the person is told why.', 'NOTE_REQUIRED');

  const client = await pool.connect();
  let result: DecideResult;
  let appellant: { id: string; email: string; was_banned: boolean } | null = null;
  let action: string;
  let decision: Record<string, unknown>;
  try {
    await client.query('BEGIN');
    const { rows: [row] } = await client.query(
      `SELECT a.id, a.status, a.appellant_user_id, d.id AS decision_id, d.action, d.target_type, d.target_id, d.decided_by, d.purge_after,
              r.reason AS report_reason, u.email AS appellant_email, u.is_banned AS appellant_banned
         FROM appeals a
         JOIN moderation_decisions d ON d.id = a.decision_id
         LEFT JOIN reports r ON r.id = d.report_id
         LEFT JOIN users u ON u.id = a.appellant_user_id
        WHERE a.id = $1
        FOR UPDATE OF a, d`,
      [appealId],
    );
    if (!row) throw new AppealError(404, 'Appeal not found', 'NOT_FOUND');
    if (row.status !== 'pending') throw new AppealError(409, 'This appeal has already been decided.', 'APPEAL_CLOSED');
    decision = row;
    action = String(row.action);
    const otherAdmin = hasOtherAdmin(await activeAdminIds(client), actor.id, row.appellant_user_id);
    const rule = reviewRule(row, actor.id, otherAdmin);
    if (!rule.allowed) throw new AppealError(403, rule.why ?? 'Another admin must review this appeal.', 'DIFFERENT_ADMIN_REQUIRED');

    let restored = false;
    let banLifted = false;
    if (outcome === 'reversed') {
      // A warn or ban that also removed content (it was hidden pending review; purge_after is set only then)
      // gives the content back too (QA pass 2 D-5).
      const removedContent = action === 'remove_content' || ((action === 'warn' || action === 'ban') && row.purge_after !== null);
      if (removedContent) restored = await restoreContent(client, String(row.target_type), String(row.target_id));
      if (action === 'ban' && row.appellant_user_id) banLifted = await liftBan(client, String(row.decision_id), String(row.appellant_user_id));
    }
    const { rows: [updated] } = await client.query(
      `UPDATE appeals SET status = $2, reviewed_by = $3, reviewed_at = NOW(), review_note = $4, same_reviewer = $5
        WHERE id = $1 RETURNING *`,
      [appealId, outcome, actor.id, note, rule.same_reviewer],
    );
    // Removed content is kept 180 days after the decision or until the appeal
    // closes, whichever is later (decision 8); a later hold already on the row
    // stays. A reversed decision has nothing left to purge.
    await client.query(
      `UPDATE moderation_decisions d SET appeal_pending = FALSE, appeal_closed_at = NOW(),
              purge_after = CASE WHEN $2 = 'reversed' THEN NULL
                                 ELSE GREATEST(COALESCE(d.purge_after, ${DEADLINE_SQL}), NOW()) END
        WHERE d.id = $1`,
      [row.decision_id, outcome],
    );
    if (row.appellant_user_id) {
      appellant = { id: String(row.appellant_user_id), email: String(row.appellant_email), was_banned: Boolean(row.appellant_banned) };
      const title = outcome === 'reversed' ? 'Your appeal was successful' : 'Your appeal was reviewed: the decision stands';
      const change = outcome === 'reversed'
        ? (action === 'remove_content' ? (String(row.target_type) === 'product' ? 'Your listing is back as a draft; publish it again when it is ready.'
          : String(row.target_type) === 'showroom' ? 'Your website is back as it was before it was taken down.' : 'Your content is visible again.')
          : action === 'ban' ? (banLifted ? 'Your account is active again; you can sign in.' : 'Another suspension on your account still applies.')
            : 'The warning has been withdrawn.')
        : 'We looked at it again and the decision stays in place.';
      await notifyInApp(client, appellant.id, title, `${change} Reviewer's note: ${note}`);
    }
    await client.query('COMMIT');
    result = { appeal: updated, restored, ban_lifted: banLifted, same_reviewer: rule.same_reviewer };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }

  if (result.restored && String(decision.target_type) === 'showroom') siteListChanged();
  if (result.ban_lifted && appellant) await invalidateUserCache(appellant.id);
  await auditLog({
    actor_id: actor.id, actor_email: actor.email ?? null, action: `appeal.${outcome}`, entity_type: 'appeal', entity_id: appealId,
    metadata: {
      decision_id: decision.decision_id, decision_action: action, target_type: decision.target_type, target_id: decision.target_id,
      decided_by: decision.decided_by, same_reviewer: result.same_reviewer, restored: result.restored, ban_lifted: result.ban_lifted, note,
    },
  });
  // Suspended people cannot read in-app notifications: they get an email too.
  if (appellant && (appellant.was_banned || action === 'ban')) {
    sendAppealEmail(appellant.email, outcome === 'reversed' ? 'Your appeal was successful' : 'Your appeal was reviewed', [
      outcome === 'reversed'
        ? (result.ban_lifted ? 'We reversed the decision and your account is active again. You can sign in.' : 'We reversed the decision.')
        : 'We reviewed your appeal and the decision stays in place.',
      `Reviewer's note: ${note}`,
    ]);
  }
  return result;
}
