/**
 * lib/moderation.ts — the trust & safety loop behind /api/moderation and the
 * admin "remove" buttons (audit NB-005, NB-008, NB-010, NB-036, NB-056).
 *
 *   - flagContent(): an automated (classifier) report, with no reporter.
 *   - listReports(): the queue, most severe reasons first, with the target's
 *     owner, a short preview and a link.
 *   - removeContent(): hides a post, product, comment or business review
 *     instead of deleting it, so the evidence stays (ABUSE_REPORTING.md §3.3).
 *   - banAccount(): suspends an account and ends its sessions.
 *   - actOnReport(): remove / warn / ban / dismiss, resolves the report (and
 *     the other open reports on the same target), writes audit_logs and
 *     notifies the reporters and the content owner.
 *
 * Every moderation state change writes an audit_logs row.
 */
import type { PoolClient } from 'pg';
import pool from '../db/pool';
import logger from './logger';
import { auditLog } from './auditLogger';
import { invalidateUserCache } from '../middleware/auth';
import { revokeAllSessions } from './authSecurityStore';
import { emitNotification, forceDisconnectUser } from '../socket';

type Queryable = Pick<PoolClient, 'query'>;

export const REPORT_TARGET_TYPES = ['user', 'post', 'product', 'comment', 'message', 'business_review'] as const;
export type ReportTargetType = typeof REPORT_TARGET_TYPES[number];
export const REPORT_STATUSES = ['pending', 'reviewed', 'resolved', 'dismissed'] as const;
export const MODERATION_ACTIONS = ['remove_content', 'warn', 'ban', 'dismiss'] as const;
export type ModerationAction = typeof MODERATION_ACTIONS[number];
/** Targets that can be hidden; messages and accounts are handled with warn or ban. */
export const REMOVABLE_TARGETS: ReadonlyArray<ReportTargetType> = ['post', 'product', 'comment', 'business_review'];

/**
 * Reasons in queue order, most severe first. The values are the ones the
 * report forms send (frontend-next/lib/socialApi.ts REPORT_REASONS, the chat
 * report menu) plus the classifier's 'auto_flagged'. Unknown reasons go last.
 */
export const REASON_SEVERITY: readonly string[] = [
  'violence', 'nudity', 'hate', 'harassment', 'scam', 'fake_business', 'inappropriate', 'auto_flagged', 'spam', 'other',
];

export interface Actor { id: string; email?: string | null }

export class ModerationError extends Error {
  constructor(public status: number, message: string, public code: string) { super(message); }
}

/** Short reason text: trimmed, max 1000 characters, or null. */
export function cleanReason(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, 1000) : null;
}

/**
 * How to appeal, added to every statement of reasons sent to the owner
 * (DECISIONS.md 2026-12-09 decision 3; routes/appeals.ts). APPEAL_LINK is the
 * signed-in list; suspended people use the signed-out /appeal page.
 */
export const APPEAL_LINK = '/account/standing';
export const APPEAL_HINT = 'If you think we got this wrong, you can appeal once within 180 days: open this notice or Privacy & Security → Account standing, '
  + 'or, if your account is suspended, go to /appeal and confirm your email with a code. Where possible, a different person reviews it.';

async function notify(db: Queryable, userId: string, title: string, body: string, link: string | null): Promise<void> {
  const { rows: [row] } = await db.query(
    `INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, 'moderation', $2, $3, $4) RETURNING *`,
    [userId, title.slice(0, 200), body.slice(0, 1000), link],
  );
  if (row) emitNotification(userId, row as Record<string, unknown>);
}

// ── Automated flags ──────────────────────────────────────────────────────────

/**
 * Queues an automated report for a post or message the classifier flagged.
 * No reporter (the system flags it, not the author); one open flag per target.
 * Never throws: a failed flag must not fail the post or message.
 */
export async function flagContent(targetType: 'post' | 'message', targetId: string, details: Record<string, unknown>): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO reports (reporter_id, is_automated, target_id, target_type, reason, details)
       VALUES (NULL, TRUE, $1, $2, 'auto_flagged', $3)
       ON CONFLICT DO NOTHING`,
      [targetId, targetType, JSON.stringify(details)],
    );
  } catch (err) {
    logger.warn({ err: (err as Error).message, targetType, targetId }, 'Clef flag: failed to insert report');
  }
}

// ── Queue ────────────────────────────────────────────────────────────────────

const SEVERITY_SQL = `CASE r.reason ${REASON_SEVERITY.map((reason, i) => `WHEN '${reason}' THEN ${i + 1}`).join(' ')} ELSE ${REASON_SEVERITY.length + 1} END`;

export interface ReportRow extends Record<string, unknown> {
  id: string;
  target_type: ReportTargetType;
  target_id: string;
  target_owner_id: string | null;
  target_link: string | null;
}

/** Where an admin opens the reported thing in the app. */
export function targetLink(row: { target_type: string; target_id: string; target_post_id?: unknown; target_conversation_id?: unknown; target_owner_id?: unknown }): string | null {
  switch (row.target_type) {
    case 'post': return `/feed?post=${row.target_id}`;
    case 'comment': return row.target_post_id ? `/feed?post=${String(row.target_post_id)}` : null;
    case 'product': return `/products/${row.target_id}`;
    case 'user': return `/profile/${row.target_id}`;
    case 'message': return row.target_conversation_id ? `/messages/${String(row.target_conversation_id)}` : null;
    case 'business_review': return row.target_owner_id ? `/profile/${String(row.target_owner_id)}` : null;
    default: return null;
  }
}

/** Reports with their target: owner, a short preview, whether it is already removed, and a link. */
export async function listReports(status: string, limit: number, offset: number): Promise<ReportRow[]> {
  const values: unknown[] = [];
  let where = '';
  if (status !== 'all') { values.push(status); where = `WHERE r.status = $${values.length}`; }
  values.push(limit, offset);
  const order = status === 'pending' ? `${SEVERITY_SQL}, r.created_at ASC` : 'r.created_at DESC';
  const { rows } = await pool.query(
    `SELECT t.*, owner.email AS target_owner_email, owner.is_banned AS target_owner_banned,
            owner_profile.display_name AS target_owner_name
       FROM (
         SELECT r.*, ${SEVERITY_SQL} AS severity,
                reporter.email AS reporter_email, resolver.email AS resolved_by_email,
                COALESCE(tp.author_id, tpr.seller_id, tc.author_id, tm.sender_id, tbr.reviewer_id, tu.id) AS target_owner_id,
                LEFT(COALESCE(tp.content, tpr.title, tc.content,
                       CASE WHEN tm.type = 'text' THEN tm.content WHEN tm.id IS NOT NULL THEN '[' || tm.type || ']' END,
                       tbr.comment, tup.display_name), 280) AS target_preview,
                COALESCE(tp.image_url, tpr.images) AS target_media,
                (tp.removed_at IS NOT NULL OR tpr.removed_at IS NOT NULL OR tc.removed_at IS NOT NULL OR tbr.status = 'hidden') AS target_removed,
                (tp.id IS NULL AND tpr.id IS NULL AND tc.id IS NULL AND tm.id IS NULL AND tbr.id IS NULL AND tu.id IS NULL) AS target_missing,
                tc.post_id AS target_post_id, tm.conversation_id AS target_conversation_id
           FROM reports r
           LEFT JOIN users reporter ON reporter.id = r.reporter_id
           LEFT JOIN users resolver ON resolver.id = r.resolved_by
           LEFT JOIN posts tp ON r.target_type = 'post' AND tp.id = r.target_id
           LEFT JOIN products tpr ON r.target_type = 'product' AND tpr.id = r.target_id
           LEFT JOIN comments tc ON r.target_type = 'comment' AND tc.id = r.target_id
           LEFT JOIN messages tm ON r.target_type = 'message' AND tm.id = r.target_id
           LEFT JOIN business_reviews tbr ON r.target_type = 'business_review' AND tbr.id = r.target_id
           LEFT JOIN users tu ON r.target_type = 'user' AND tu.id = r.target_id
           LEFT JOIN user_profiles tup ON tup.user_id = tu.id
           ${where}
          ORDER BY ${order}
          LIMIT $${values.length - 1} OFFSET $${values.length}
       ) t
       LEFT JOIN users owner ON owner.id = t.target_owner_id
       LEFT JOIN user_profiles owner_profile ON owner_profile.user_id = t.target_owner_id
      ORDER BY ${status === 'pending' ? 't.severity, t.created_at ASC' : 't.created_at DESC'}`,
    values,
  );
  return rows.map((row) => ({ ...row, target_link: targetLink(row) })) as ReportRow[];
}

// ── Content removal ──────────────────────────────────────────────────────────

const REMOVE_SQL: Record<'post' | 'product' | 'comment', { sql: string; owner: string }> = {
  post: {
    sql: `UPDATE posts SET removed_at = NOW(), removed_by = $2, removal_reason = $3, updated_at = NOW()
           WHERE id = $1 RETURNING author_id AS owner_id`,
    owner: 'author_id',
  },
  product: {
    // Archived also takes it off sale; the seller cannot list it again (routes/products.ts).
    sql: `UPDATE products SET removed_at = NOW(), removed_by = $2, removal_reason = $3, status = 'archived', updated_at = NOW()
           WHERE id = $1 RETURNING seller_id AS owner_id`,
    owner: 'seller_id',
  },
  comment: {
    sql: `UPDATE comments SET removed_at = NOW(), removed_by = $2, removal_reason = $3, updated_at = NOW()
           WHERE id = $1 RETURNING author_id AS owner_id, post_id`,
    owner: 'author_id',
  },
};

/**
 * Hides a post, product, comment or business review. Idempotent: removing
 * removed content keeps the first removal. Returns the owner, or null when the
 * target does not exist. Writes no audit row; callers do (with the report id).
 */
export async function removeContent(
  db: Queryable, targetType: ReportTargetType, targetId: string, actorId: string, reason: string | null,
): Promise<{ ownerId: string } | null> {
  if (targetType === 'business_review') {
    const { rows: [review] } = await db.query(
      `UPDATE business_reviews SET status = 'hidden', updated_at = NOW() WHERE id = $1 RETURNING reviewer_id, business_id`,
      [targetId],
    );
    if (!review) return null;
    // Keep the business's average in step with visible reviews (routes/businessReviews.ts).
    await db.query(
      `UPDATE businesses SET
         average_rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM business_reviews WHERE business_id = $1 AND status = 'visible'), 0),
         review_count = (SELECT COUNT(*) FROM business_reviews WHERE business_id = $1 AND status = 'visible')
       WHERE id = $1`,
      [review.business_id],
    );
    return { ownerId: String(review.reviewer_id) };
  }
  if (targetType !== 'post' && targetType !== 'product' && targetType !== 'comment') {
    throw new ModerationError(422, `A ${targetType} cannot be removed; warn or ban its owner instead.`, 'NOT_REMOVABLE');
  }
  const { rows: [existing] } = await db.query(
    `SELECT ${REMOVE_SQL[targetType].owner} AS owner_id, removed_at FROM ${targetType}s WHERE id = $1`, [targetId],
  );
  if (!existing) return null;
  if (existing.removed_at) return { ownerId: String(existing.owner_id) };
  const { rows: [row] } = await db.query(REMOVE_SQL[targetType].sql, [targetId, actorId, reason]);
  if (targetType === 'comment' && row?.post_id) {
    await db.query('UPDATE posts SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = $1', [row.post_id]);
  }
  return { ownerId: String(existing.owner_id) };
}

// ── Accounts ─────────────────────────────────────────────────────────────────

/** Suspends an account (inside the caller's transaction). Returns false when there is no such user. */
export async function banAccountRow(db: Queryable, userId: string, reason: string | null): Promise<boolean> {
  const { rowCount } = await db.query(
    `UPDATE users SET is_banned = TRUE, ban_reason = $1, banned_at = NOW() WHERE id = $2`,
    [reason, userId],
  );
  return (rowCount ?? 0) > 0;
}

/** After a ban committed: drop cached auth, revoke tokens and kick sockets right away. */
export async function endBannedSessions(userId: string): Promise<void> {
  await invalidateUserCache(userId);
  await revokeAllSessions(userId).catch((err) => logger.error({ err: (err as Error).message }, 'moderation: revoke-all failed'));
  forceDisconnectUser(userId);
}

// ── Acting on a report ───────────────────────────────────────────────────────

const ACTION_TO_RESOLUTION: Record<ModerationAction, { status: 'resolved' | 'dismissed'; action: string }> = {
  remove_content: { status: 'resolved', action: 'remove_content' },
  warn: { status: 'resolved', action: 'warn' },
  ban: { status: 'resolved', action: 'ban' },
  dismiss: { status: 'dismissed', action: 'none' },
};

const OWNER_SQL: Record<ReportTargetType, string> = {
  post: 'SELECT author_id AS owner_id FROM posts WHERE id = $1',
  product: 'SELECT seller_id AS owner_id FROM products WHERE id = $1',
  comment: 'SELECT author_id AS owner_id FROM comments WHERE id = $1',
  message: 'SELECT sender_id AS owner_id FROM messages WHERE id = $1',
  business_review: 'SELECT reviewer_id AS owner_id FROM business_reviews WHERE id = $1',
  user: 'SELECT id AS owner_id FROM users WHERE id = $1',
};

const TARGET_LABEL: Record<ReportTargetType, string> = {
  post: 'post', product: 'listing', comment: 'comment', message: 'message', business_review: 'review', user: 'account',
};

export interface ActionResult {
  report: Record<string, unknown>;
  action: ModerationAction;
  target_owner_id: string | null;
  resolved_report_ids: string[];
}

/**
 * Applies a moderation action to a report's target and closes the report and
 * every other open report on the same target. One transaction; sessions of a
 * banned account end after it commits.
 */
export async function actOnReport(reportId: string, action: ModerationAction, reason: string | null, actor: Actor): Promise<ActionResult> {
  if (action !== 'dismiss' && !reason) {
    throw new ModerationError(422, 'Give a reason; the owner of the content is told why.', 'REASON_REQUIRED');
  }
  const client = await pool.connect();
  let bannedUserId: string | null = null;
  let result: ActionResult;
  try {
    await client.query('BEGIN');
    const { rows: [report] } = await client.query('SELECT * FROM reports WHERE id = $1 FOR UPDATE', [reportId]);
    if (!report) throw new ModerationError(404, 'Report not found', 'NOT_FOUND');
    if (report.status === 'resolved' || report.status === 'dismissed') {
      throw new ModerationError(409, 'This report is already closed.', 'REPORT_CLOSED');
    }
    const targetType = report.target_type as ReportTargetType;
    const targetId = String(report.target_id);
    const { rows: [owner] } = await client.query(OWNER_SQL[targetType], [targetId]);
    const ownerId: string | null = owner ? String(owner.owner_id) : null;

    if (action === 'remove_content') {
      if (!REMOVABLE_TARGETS.includes(targetType)) {
        throw new ModerationError(422, `A ${TARGET_LABEL[targetType]} cannot be removed; warn or ban its owner instead.`, 'NOT_REMOVABLE');
      }
      if (!(await removeContent(client, targetType, targetId, actor.id, reason))) {
        throw new ModerationError(404, 'The reported content no longer exists.', 'TARGET_NOT_FOUND');
      }
    } else if (action === 'warn' || action === 'ban') {
      if (!ownerId) throw new ModerationError(404, 'The reported content no longer exists.', 'TARGET_NOT_FOUND');
      if (ownerId === actor.id) throw new ModerationError(400, 'You cannot act on your own account.', 'SELF_ACTION');
      if (action === 'ban') {
        const { rows: [target] } = await client.query('SELECT role FROM users WHERE id = $1', [ownerId]);
        if (target?.role === 'admin') throw new ModerationError(400, 'Remove the admin role before banning this account.', 'TARGET_IS_ADMIN');
        await banAccountRow(client, ownerId, reason);
        bannedUserId = ownerId;
      }
    }

    const outcome = ACTION_TO_RESOLUTION[action];
    // Close this report and every other open report on the same target.
    const { rows: closed } = await client.query(
      `UPDATE reports SET status = $1, resolution_action = $2, resolution_note = $3, resolved_by = $4, resolved_at = NOW()
        WHERE (id = $5 OR (target_type = $6 AND target_id = $7 AND status IN ('pending','reviewed')))
        RETURNING id, reporter_id`,
      [outcome.status, outcome.action, reason, actor.id, reportId, targetType, targetId],
    );

    const label = TARGET_LABEL[targetType];
    // Statement of reasons to the owner of the content (DSA Art. 17).
    if (ownerId && action !== 'dismiss') {
      const title = action === 'remove_content' ? `Your ${label} was removed`
        : action === 'ban' ? 'Your account has been suspended' : `Warning about your ${label}`;
      const body = action === 'warn'
        ? `Your ${label} was reported and breaks the community guidelines. Reason: ${reason}. Further breaches can lead to removal or suspension.`
        : `Reason: ${reason}`;
      await notify(client, ownerId, title, `${body.slice(0, 999 - APPEAL_HINT.length)} ${APPEAL_HINT}`, APPEAL_LINK);
    }
    // Tell each person who reported it what happened (not the automated flags).
    const reporters = [...new Set(closed.map((r) => r.reporter_id).filter((id): id is string => Boolean(id) && id !== ownerId))];
    const outcomeText = action === 'dismiss' ? 'We reviewed it and found no breach of our guidelines.'
      : action === 'remove_content' ? `We removed the ${label}.`
        : action === 'ban' ? 'We suspended the account responsible.' : 'We warned the person responsible.';
    for (const reporterId of reporters) {
      await notify(client, reporterId, 'Update on your report', `Thanks for your report about a ${label}. ${outcomeText}`, null);
    }

    const { rows: [updated] } = await client.query('SELECT * FROM reports WHERE id = $1', [reportId]);
    await client.query('COMMIT');
    result = { report: updated, action, target_owner_id: ownerId, resolved_report_ids: closed.map((r) => String(r.id)) };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }

  if (bannedUserId) await endBannedSessions(bannedUserId);
  await auditLog({
    actor_id: actor.id, actor_email: actor.email ?? null,
    action: `moderation.${action}`, entity_type: result.report.target_type as string, entity_id: String(result.report.target_id),
    metadata: { report_id: reportId, reason, target_owner_id: result.target_owner_id, resolved_report_ids: result.resolved_report_ids },
  });
  return result;
}

/** Plain status change of a report (no action on the target). */
export async function setReportStatus(reportId: string, status: string, note: string | null, actor: Actor): Promise<Record<string, unknown> | null> {
  const closing = status === 'resolved' || status === 'dismissed';
  const { rows: [report] } = await pool.query(
    `UPDATE reports SET status = $1, resolution_note = $2,
            resolved_by = CASE WHEN $4 THEN $3::uuid ELSE NULL END,
            resolved_at = CASE WHEN $4 THEN NOW() ELSE NULL END,
            resolution_action = CASE WHEN $4 THEN COALESCE(resolution_action, 'none') ELSE NULL END
      WHERE id = $5 RETURNING *`,
    [status, note, actor.id, closing, reportId],
  );
  if (!report) return null;
  if (closing && report.reporter_id) {
    await notify(pool, String(report.reporter_id), 'Update on your report',
      status === 'dismissed' ? 'We reviewed your report and found no breach of our guidelines.' : 'We reviewed your report and closed it.', null)
      .catch((err) => logger.warn({ err: (err as Error).message }, 'moderation: reporter notification failed'));
  }
  await auditLog({
    actor_id: actor.id, actor_email: actor.email ?? null, action: `report.${status}`, entity_type: 'report', entity_id: reportId,
    metadata: { target_type: report.target_type, target_id: report.target_id, note },
  });
  return report;
}
