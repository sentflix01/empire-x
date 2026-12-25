/**
 * lib/moderation.ts — the trust & safety loop behind /api/moderation and the
 * admin "remove" buttons (audit NB-005, NB-008, NB-010, NB-036, NB-056).
 *
 *   - flagContent(): an automated (classifier) report, with no reporter.
 *   - listReports(): the queue, most severe reasons first, with the target's
 *     owner, a short preview and a link.
 *   - createReport(): a person's report. A child-safety report (reasons
 *     `child_safety`, `underage`) hides the target at once pending review,
 *     places a 1-year evidence hold and alerts every admin without any of
 *     the content (DECISIONS 2026-12-09, decision 2; audit NB-026).
 *   - removeContent(): hides a post, product, comment, chat message or
 *     business review instead of deleting it, so the evidence stays
 *     (ABUSE_REPORTING.md §3.3). For a website (target 'showroom') it is a
 *     takedown: takeDownSite() (DECISIONS 2026-12-18).
 *   - banAccount(): suspends an account and ends its sessions.
 *   - actOnReport(): remove / warn / ban / dismiss, resolves the report (and
 *     the other open reports on the same target), writes audit_logs and
 *     notifies the reporters and the content owner. Writes one
 *     moderation_decisions row per action (the record appeals and the purge
 *     job read; lib/moderationRetention.ts).
 *
 * Every moderation state change writes an audit_logs row.
 */
import type { PoolClient } from 'pg';
import pool from '../db/pool';
import logger from './logger';
import { auditLog } from './auditLogger';
import { invalidateUserCache } from '../middleware/auth';
import { revokeAllSessions } from './authSecurityStore';
import { emitMessageDeleted, emitNotification, forceDisconnectUser } from '../socket';
import { claimAlert, notifyAllAdmins } from './alerts';
// Keeps the stored last-message preview off hidden messages (older app versions read it).
import { refreshLastMessage } from './messaging';
import { getPrimaryFrontendUrl } from './frontendUrl';
import { invalidateCache } from '../middleware/cache';

type Queryable = Pick<PoolClient, 'query'>;

export const REPORT_TARGET_TYPES = ['user', 'post', 'product', 'comment', 'message', 'business_review', 'showroom'] as const;
export type ReportTargetType = typeof REPORT_TARGET_TYPES[number];
export const REPORT_STATUSES = ['pending', 'reviewed', 'resolved', 'dismissed'] as const;
export const MODERATION_ACTIONS = ['remove_content', 'warn', 'ban', 'dismiss'] as const;
export type ModerationAction = typeof MODERATION_ACTIONS[number];
/** Targets that can be hidden; accounts are handled with warn or ban. */
export const REMOVABLE_TARGETS: ReadonlyArray<ReportTargetType> = ['post', 'product', 'comment', 'message', 'business_review', 'showroom'];

/**
 * Reasons in queue order, most severe first. The values are the ones the
 * report forms send (frontend-next/lib/socialApi.ts REPORT_REASONS, the chat
 * report menu) plus the classifier's 'auto_flagged'. Child-safety reasons
 * come first (DECISIONS 2026-12-09, decision 2). The database checks new
 * reports against this list (reports_reason_check, migrate100.js).
 */
export const REASON_SEVERITY: readonly string[] = [
  'child_safety', 'underage', 'self_harm', 'violence', 'nudity', 'hate', 'harassment', 'scam', 'fake_business',
  'inappropriate', 'auto_flagged', 'spam', 'other',
];
/** Reasons a person may choose (everything but the classifier's). */
export const REPORT_REASONS: readonly string[] = REASON_SEVERITY.filter((r) => r !== 'auto_flagged');
/** Child-safety reasons: hide at once, hold the evidence, alert every admin. */
export const URGENT_REASONS: readonly string[] = ['child_safety', 'underage'];
/** removal_reason of content hidden by a child-safety report until an admin decides (removed_by stays NULL). */
export const PENDING_REVIEW = 'pending_child_safety_review';
/** How long a child-safety evidence hold lasts (decision 2). */
export const EVIDENCE_HOLD_DAYS = 365;
/** Removed content is purged this long after the decision, or when an appeal closes if later (decision 8). */
export const REMOVED_CONTENT_RETENTION_DAYS = 180;
/**
 * A reporter's child-safety reports in 24 hours that still hide content and
 * page admins. Later ones are queued first but change nothing on their own,
 * so the reason cannot be used to knock a rival offline in bulk.
 */
export const URGENT_REPORTS_PER_DAY = 5;
/** How long one target's child-safety alert covers later reports on it. */
const URGENT_ALERT_REPEAT_MINUTES = 24 * 60;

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
export function targetLink(row: { target_type: string; target_id: string; target_post_id?: unknown; target_conversation_id?: unknown; target_owner_id?: unknown; target_slug?: unknown }): string | null {
  switch (row.target_type) {
    case 'post': return `/feed?post=${row.target_id}`;
    case 'comment': return row.target_post_id ? `/feed?post=${String(row.target_post_id)}` : null;
    case 'product': return `/products/${row.target_id}`;
    case 'user': return `/profile/${row.target_id}`;
    case 'message': return row.target_conversation_id ? `/messages/${String(row.target_conversation_id)}` : null;
    case 'business_review': return row.target_owner_id ? `/profile/${String(row.target_owner_id)}` : null;
    // A taken-down site shows "unavailable" at its address; the Websites tab lists it with its status.
    case 'showroom': return row.target_slug ? `/showroom/${encodeURIComponent(String(row.target_slug))}` : null;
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
                COALESCE(tp.author_id, tpr.seller_id, tc.author_id, tm.sender_id, tbr.reviewer_id, tsr.owner_id, tu.id) AS target_owner_id,
                LEFT(COALESCE(tp.content, tpr.title, tc.content,
                       CASE WHEN tm.type = 'text' THEN tm.content WHEN tm.id IS NOT NULL THEN '[' || tm.type || ']' END,
                       tbr.comment, tsr.title || COALESCE(' - ' || tsr.description, ''), tup.display_name), 280) AS target_preview,
                COALESCE(tp.image_url, tpr.images, tsr.cover_image) AS target_media,
                (tp.removed_at IS NOT NULL OR tpr.removed_at IS NOT NULL OR tc.removed_at IS NOT NULL OR tm.removed_at IS NOT NULL OR COALESCE(tbr.status = 'hidden', FALSE)
                  OR tsr.removed_at IS NOT NULL) AS target_removed,
                COALESCE(tp.removal_reason, tpr.removal_reason, tc.removal_reason, tm.removal_reason) = '${PENDING_REVIEW}'
                  OR (tbr.status = 'hidden' AND hold.auto_hidden IS TRUE) AS target_pending_review,
                (hold.id IS NOT NULL) AS target_held, hold.hold_until AS target_held_until,
                (tp.id IS NULL AND tpr.id IS NULL AND tc.id IS NULL AND tm.id IS NULL AND tbr.id IS NULL AND tsr.id IS NULL AND tu.id IS NULL) AS target_missing,
                tc.post_id AS target_post_id, tm.conversation_id AS target_conversation_id, tsr.slug AS target_slug
           FROM reports r
           LEFT JOIN users reporter ON reporter.id = r.reporter_id
           LEFT JOIN users resolver ON resolver.id = r.resolved_by
           LEFT JOIN posts tp ON r.target_type = 'post' AND tp.id = r.target_id
           LEFT JOIN products tpr ON r.target_type = 'product' AND tpr.id = r.target_id
           LEFT JOIN comments tc ON r.target_type = 'comment' AND tc.id = r.target_id
           LEFT JOIN messages tm ON r.target_type = 'message' AND tm.id = r.target_id
           LEFT JOIN business_reviews tbr ON r.target_type = 'business_review' AND tbr.id = r.target_id
           LEFT JOIN showrooms tsr ON r.target_type = 'showroom' AND tsr.id = r.target_id
           LEFT JOIN users tu ON r.target_type = 'user' AND tu.id = r.target_id
           LEFT JOIN user_profiles tup ON tup.user_id = tu.id
           LEFT JOIN evidence_holds hold ON hold.target_type = r.target_type AND hold.target_id = r.target_id
                                       AND hold.released_at IS NULL AND hold.hold_until > NOW()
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

type SoftRemovable = 'post' | 'product' | 'comment' | 'message';
const REMOVE_SQL: Record<SoftRemovable, { sql: string; owner: string }> = {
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
  message: {
    sql: `UPDATE messages SET removed_at = NOW(), removed_by = $2, removal_reason = $3
           WHERE id = $1 RETURNING sender_id AS owner_id, conversation_id`,
    owner: 'sender_id',
  },
};

function isSoftRemovable(targetType: ReportTargetType): targetType is SoftRemovable {
  return targetType === 'post' || targetType === 'product' || targetType === 'comment' || targetType === 'message';
}

async function recountBusinessReviews(db: Queryable, businessId: string): Promise<void> {
  // Keep the business's average in step with visible reviews (routes/businessReviews.ts).
  await db.query(
    `UPDATE businesses SET
       average_rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM business_reviews WHERE business_id = $1 AND status = 'visible'), 0),
       review_count = (SELECT COUNT(*) FROM business_reviews WHERE business_id = $1 AND status = 'visible')
     WHERE id = $1`,
    [businessId],
  );
}

export interface RemovalResult { ownerId: string; conversationId?: string | null }

/**
 * Hides a post, product, comment, chat message or business review.
 * Idempotent: removing removed content keeps the first removal. Content
 * hidden pending a child-safety review becomes a moderator's removal (who and
 * why are recorded; the time it was first hidden stays). Returns the owner,
 * or null when the target does not exist. Writes no audit row; callers do
 * (with the report id).
 */
export async function removeContent(
  db: Queryable, targetType: ReportTargetType, targetId: string, actorId: string, reason: string | null,
): Promise<RemovalResult | null> {
  if (targetType === 'showroom') return takeDownSite(db, targetId, actorId, reason);
  if (targetType === 'business_review') {
    const { rows: [review] } = await db.query('SELECT reviewer_id, business_id, status FROM business_reviews WHERE id = $1', [targetId]);
    if (!review) return null;
    if (review.status !== 'hidden') {
      await db.query(`UPDATE business_reviews SET status = 'hidden', updated_at = NOW() WHERE id = $1`, [targetId]);
      await recountBusinessReviews(db, String(review.business_id));
    }
    return { ownerId: String(review.reviewer_id) };
  }
  if (!isSoftRemovable(targetType)) {
    throw new ModerationError(422, `A ${targetType} cannot be removed; warn or ban its owner instead.`, 'NOT_REMOVABLE');
  }
  const { rows: [existing] } = await db.query(
    `SELECT ${REMOVE_SQL[targetType].owner} AS owner_id, removed_at, removed_by, removal_reason${targetType === 'message' ? ', conversation_id' : ''}
       FROM ${targetType}s WHERE id = $1`,
    [targetId],
  );
  if (!existing) return null;
  const conversationId = targetType === 'message' ? String(existing.conversation_id) : null;
  if (existing.removed_at) {
    if (existing.removed_by === null && existing.removal_reason === PENDING_REVIEW) {
      await db.query(`UPDATE ${targetType}s SET removed_by = $2, removal_reason = $3 WHERE id = $1`, [targetId, actorId, reason]);
    }
    return { ownerId: String(existing.owner_id), conversationId };
  }
  const { rows: [row] } = await db.query(REMOVE_SQL[targetType].sql, [targetId, actorId, reason]);
  if (targetType === 'comment' && row?.post_id) {
    await db.query('UPDATE posts SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = $1', [row.post_id]);
  }
  if (conversationId) await refreshLastMessage(db, conversationId);
  return { ownerId: String(existing.owner_id), conversationId };
}

// ── Websites: takedown and restore (DECISIONS 2026-12-18) ───────────────────

/**
 * Takes a website down: status 'archived' (every public query reads
 * status = 'published', so search, feeds, the business profile, link
 * previews and orders drop it at once), removed_at/by/reason recorded and the
 * old status kept for a restore. The row and its sections stay as evidence;
 * the database refuses to publish it again (showrooms_removed_not_published,
 * migrate116) and the public address answers "unavailable" (410).
 * Idempotent: a site already taken down keeps its first takedown.
 * Returns the owner, or null when there is no such site.
 */
export async function takeDownSite(db: Queryable, siteId: string, actorId: string, reason: string | null): Promise<RemovalResult | null> {
  const { rows: [site] } = await db.query('SELECT owner_id, removed_at FROM showrooms WHERE id = $1', [siteId]);
  if (!site) return null;
  if (!site.removed_at) {
    await db.query(
      `UPDATE showrooms SET status_before_removal = status, status = 'archived',
              removed_at = NOW(), removed_by = $2, removal_reason = $3, updated_at = NOW()
        WHERE id = $1 AND removed_at IS NULL`,
      [siteId, actorId, reason],
    );
  }
  return { ownerId: String(site.owner_id) };
}

/**
 * Undoes a takedown: the status the site had before comes back (a published
 * site is live again at the same address). Returns the owner and the status,
 * or null when the site does not exist or is not taken down.
 */
export async function restoreSite(db: Queryable, siteId: string): Promise<{ ownerId: string; status: string } | null> {
  const { rows: [site] } = await db.query(
    `UPDATE showrooms SET status = COALESCE(status_before_removal, 'draft'), status_before_removal = NULL,
            removed_at = NULL, removed_by = NULL, removal_reason = NULL, updated_at = NOW()
      WHERE id = $1 AND removed_at IS NOT NULL
      RETURNING owner_id, status`,
    [siteId],
  );
  return site ? { ownerId: String(site.owner_id), status: String(site.status) } : null;
}

/** Drops the cached public website lists after a takedown or restore has committed. */
export function siteListChanged(): void {
  invalidateCache('showrooms:list').catch(() => undefined);
}

// ── Child-safety reports: hide pending review, evidence hold, alert ─────────

/** True when the target is hidden by a child-safety report and waits for an admin. */
export async function isPendingReview(db: Queryable, targetType: ReportTargetType, targetId: string): Promise<boolean> {
  if (isSoftRemovable(targetType)) {
    const { rows: [row] } = await db.query(
      `SELECT 1 FROM ${targetType}s WHERE id = $1 AND removed_at IS NOT NULL AND removed_by IS NULL AND removal_reason = $2`,
      [targetId, PENDING_REVIEW],
    );
    return Boolean(row);
  }
  if (targetType === 'business_review') {
    // A review has no removal columns: an active hold that hid it (auto_hidden, cleared on a decision) marks the wait.
    const { rows: [row] } = await db.query(
      `SELECT 1 FROM evidence_holds h JOIN business_reviews br ON br.id = h.target_id
        WHERE h.target_type = 'business_review' AND h.target_id = $1 AND h.released_at IS NULL AND h.auto_hidden
          AND br.status = 'hidden'`,
      [targetId],
    );
    return Boolean(row);
  }
  return false;
}

/**
 * Hides the target until an admin decides (removed_by NULL, removal_reason
 * PENDING_REVIEW). Content a moderator already removed stays as it is.
 * Returns true when this call hid it.
 */
async function hideForReview(db: Queryable, targetType: ReportTargetType, targetId: string): Promise<boolean> {
  if (targetType === 'business_review') {
    const { rows: [review] } = await db.query(
      `UPDATE business_reviews SET status = 'hidden', updated_at = NOW() WHERE id = $1 AND status = 'visible' RETURNING business_id`, [targetId],
    );
    if (review) await recountBusinessReviews(db, String(review.business_id));
    return Boolean(review);
  }
  if (!isSoftRemovable(targetType)) return false;
  const { rows: [row] } = await db.query(
    `UPDATE ${targetType}s SET removed_at = NOW(), removed_by = NULL, removal_reason = $2
      WHERE id = $1 AND removed_at IS NULL
      RETURNING ${targetType === 'comment' ? 'post_id' : targetType === 'message' ? 'conversation_id' : 'id'} AS ref`,
    [targetId, PENDING_REVIEW],
  );
  if (!row) return false;
  // Off sale while it waits; the snapshot in the hold keeps the status to restore.
  if (targetType === 'product') await db.query(`UPDATE products SET status = 'archived', updated_at = NOW() WHERE id = $1`, [targetId]);
  if (targetType === 'comment') await db.query('UPDATE posts SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = $1', [row.ref]);
  if (targetType === 'message') await refreshLastMessage(db, String(row.ref));
  return true;
}

/** Undoes hideForReview after a dismissal. Returns true when the content is visible again. */
async function restoreFromReview(db: Queryable, targetType: ReportTargetType, targetId: string, snapshotRow: Record<string, unknown> | null): Promise<boolean> {
  if (targetType === 'business_review') {
    const { rows: [review] } = await db.query(
      `UPDATE business_reviews SET status = 'visible', updated_at = NOW() WHERE id = $1 AND status = 'hidden' RETURNING business_id`, [targetId],
    );
    if (review) await recountBusinessReviews(db, String(review.business_id));
    return Boolean(review);
  }
  if (!isSoftRemovable(targetType)) return false;
  const { rows: [row] } = await db.query(
    `UPDATE ${targetType}s SET removed_at = NULL, removed_by = NULL, removal_reason = NULL
      WHERE id = $1 AND removed_by IS NULL AND removal_reason = $2
      RETURNING ${targetType === 'comment' ? 'post_id' : targetType === 'message' ? 'conversation_id' : 'id'} AS ref`,
    [targetId, PENDING_REVIEW],
  );
  if (!row) return false;
  if (targetType === 'product') {
    const previous = typeof snapshotRow?.status === 'string' ? snapshotRow.status : 'draft';
    await db.query('UPDATE products SET status = $2, updated_at = NOW() WHERE id = $1', [targetId, previous]);
  }
  if (targetType === 'comment') await db.query('UPDATE posts SET comment_count = comment_count + 1 WHERE id = $1', [row.ref]);
  if (targetType === 'message') await refreshLastMessage(db, String(row.ref));
  return true;
}

const SNAPSHOT_SQL: Record<ReportTargetType, string> = {
  post: `SELECT to_jsonb(t) - 'search_vector' AS row, t.author_id AS owner_id FROM posts t WHERE t.id = $1`,
  product: `SELECT to_jsonb(t) - 'search_vector' AS row, t.seller_id AS owner_id FROM products t WHERE t.id = $1`,
  comment: 'SELECT to_jsonb(t) AS row, t.author_id AS owner_id FROM comments t WHERE t.id = $1',
  message: `SELECT to_jsonb(t) - 'search_vector' AS row, t.sender_id AS owner_id FROM messages t WHERE t.id = $1`,
  business_review: 'SELECT to_jsonb(t) AS row, t.reviewer_id AS owner_id FROM business_reviews t WHERE t.id = $1',
  showroom: 'SELECT to_jsonb(t) AS row, t.owner_id AS owner_id FROM showrooms t WHERE t.id = $1',
  user: `SELECT jsonb_build_object('id', u.id, 'created_at', u.created_at, 'profile', to_jsonb(p)) AS row, u.id AS owner_id
           FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id WHERE u.id = $1`,
};

/** Stored file references in a snapshot row (photos, chat attachments, avatars). */
export function fileRefsOf(targetType: ReportTargetType, row: Record<string, unknown>): string[] {
  const refs: unknown[] = [];
  if (targetType === 'post') refs.push(row.image_url);
  if (targetType === 'showroom') refs.push(row.cover_image, row.logo_url);
  if (targetType === 'message' && (row.type === 'image' || row.type === 'file')) refs.push(row.content);
  if (targetType === 'product' && typeof row.images === 'string') {
    try {
      const list = JSON.parse(row.images) as unknown;
      if (Array.isArray(list)) refs.push(...list);
    } catch { refs.push(row.images); }
  }
  if (targetType === 'user') {
    const profile = (row.profile ?? {}) as Record<string, unknown>;
    refs.push(profile.avatar_url, profile.cover_url);
  }
  return [...new Set(refs.filter((r): r is string => typeof r === 'string' && r.length > 0))];
}

/**
 * Places a 1-year evidence hold on the target with a snapshot of the row and
 * of its owner's identity at that moment (account deletion erases the
 * account later). One active hold per target; an existing one is kept.
 * Returns the target row, or null when it does not exist.
 */
/**
 * Whether deleting this post, comment, review or group chat would delete content under an active evidence hold
 * (its own, or a comment or message inside it). Holds keep evidence of child-safety reports for a year; foreign
 * keys cascade, so a delete by its owner would otherwise destroy it (QA 24 Dec 2026).
 */
export async function deletionHitsHold(db: { query: typeof pool.query }, kind: 'post' | 'comment' | 'business_review' | 'conversation', id: string): Promise<boolean> {
  const inside: Record<typeof kind, string> = {
    post: `(h.target_type = 'post' AND h.target_id = $1) OR (h.target_type = 'comment' AND h.target_id IN (SELECT id FROM comments WHERE post_id = $1))`,
    comment: `h.target_type = 'comment' AND h.target_id IN (SELECT id FROM comments WHERE id = $1 OR parent_id = $1)`,
    business_review: `h.target_type = 'business_review' AND h.target_id = $1`,
    conversation: `h.target_type = 'message' AND h.target_id IN (SELECT id FROM messages WHERE conversation_id = $1)`,
  };
  const { rows } = await db.query(`SELECT 1 FROM evidence_holds h WHERE h.released_at IS NULL AND (${inside[kind]}) LIMIT 1`, [id]);
  return rows.length > 0;
}
export const HELD_FOR_REVIEW = { error: 'This is kept for a safety review and cannot be deleted now.', code: 'EVIDENCE_HOLD' };

export async function placeEvidenceHold(
  db: Queryable, opts: { reportId: string | null; targetType: ReportTargetType; targetId: string; reason: string; autoHidden: boolean },
): Promise<Record<string, unknown> | null> {
  const { rows: [target] } = await db.query(SNAPSHOT_SQL[opts.targetType], [opts.targetId]);
  if (!target) return null;
  const row = target.row as Record<string, unknown>;
  const { rows: [owner] } = await db.query(
    'SELECT u.id, u.email, u.full_name, p.display_name FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id WHERE u.id = $1',
    [target.owner_id],
  );
  await db.query(
    `INSERT INTO evidence_holds (report_id, target_type, target_id, reason, auto_hidden, snapshot, file_refs, hold_until)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW() + make_interval(days => $8))
     ON CONFLICT (target_type, target_id) WHERE released_at IS NULL DO NOTHING`,
    [opts.reportId, opts.targetType, opts.targetId, opts.reason, opts.autoHidden,
      JSON.stringify({ row, owner: owner ?? null }), fileRefsOf(opts.targetType, row), EVIDENCE_HOLD_DAYS],
  );
  return row;
}

interface HoldRow { id: string; auto_hidden: boolean; snapshot: { row?: Record<string, unknown> | null } | null }

/** The active hold on a target, if any. */
async function activeHold(db: Queryable, targetType: string, targetId: string): Promise<HoldRow | null> {
  const { rows: [hold] } = await db.query(
    'SELECT id, auto_hidden, snapshot FROM evidence_holds WHERE target_type = $1 AND target_id = $2 AND released_at IS NULL',
    [targetType, targetId],
  );
  return (hold as HoldRow | undefined) ?? null;
}

/** The text admins get: the report id and where to open it, nothing about the content or the people. */
export function urgentAlertText(reportId: string): string {
  return `Urgent child-safety report\nReport id: ${reportId}\nOpen ${getPrimaryFrontendUrl()}/admin, tab Reports. Do not download or forward the content.`;
}

/**
 * Pages every admin about a child-safety report: once per target per 24
 * hours, so a burst of reports gives one alert. Never throws.
 */
export async function alertUrgentReport(report: { id: string; target_type: string; target_id: string }): Promise<boolean> {
  try {
    const key = `urgent_report:${report.target_type}:${report.target_id}`;
    if (!(await claimAlert(pool, key, URGENT_ALERT_REPEAT_MINUTES, { report_id: report.id, at: new Date().toISOString() }))) return false;
    const delivery = await notifyAllAdmins(pool, { subject: 'Urgent child-safety report - Nodbusiness', text: urgentAlertText(report.id) });
    await pool.query('UPDATE reports SET alerted_at = NOW() WHERE id = $1', [report.id]);
    logger.error({ reportId: report.id, ...delivery }, 'ALERT: urgent child-safety report');
    return true;
  } catch (err) {
    logger.error({ err: (err as Error).message, reportId: report.id }, 'moderation: urgent report alert failed');
    return false;
  }
}

export interface ReportInput { targetId: string; targetType: ReportTargetType; reason: string; details: string | null }
export interface CreatedReport { report: Record<string, unknown> | null; hidden: boolean; held: boolean; alerted: boolean }

/**
 * Stores a person's report. A child-safety report also, in the same
 * transaction, places the evidence hold and hides the target pending review,
 * then alerts every admin after commit, unless the reporter has already made
 * URGENT_REPORTS_PER_DAY child-safety reports in the last 24 hours (then it
 * is only queued, first).
 */
export async function createReport(reporterId: string, input: ReportInput): Promise<CreatedReport> {
  const urgent = URGENT_REASONS.includes(input.reason);
  const client = await pool.connect();
  let out: CreatedReport;
  let hiddenMessageConversation: string | null = null;
  let shouldAlert = false;
  try {
    await client.query('BEGIN');
    // One reporter's reports are counted one at a time, so parallel urgent reports cannot all pass the daily
    // limit that lets them hide content at once (QA 24 Dec 2026).
    if (urgent) await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`urgent-report:${reporterId}`]);
    const { rows: [report] } = await client.query(
      `INSERT INTO reports (reporter_id, target_id, target_type, reason, details) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING *`,
      [reporterId, input.targetId, input.targetType, input.reason, input.details],
    );
    out = { report: report ?? null, hidden: false, held: false, alerted: false };
    if (urgent && report) {
      const { rows: [recent] } = await client.query(
        `SELECT COUNT(*)::int AS n FROM reports WHERE reporter_id = $1 AND reason = ANY($2::text[]) AND created_at > NOW() - INTERVAL '24 hours'`,
        [reporterId, URGENT_REASONS],
      );
      if ((recent?.n ?? 0) <= URGENT_REPORTS_PER_DAY) {
        // Snapshot before hiding, so a restore knows the product's status.
        const row = await placeEvidenceHold(client, {
          reportId: String(report.id), targetType: input.targetType, targetId: input.targetId, reason: input.reason, autoHidden: false,
        });
        out.held = row !== null;
        if (row && await hideForReview(client, input.targetType, input.targetId)) {
          out.hidden = true;
          await client.query(
            'UPDATE evidence_holds SET auto_hidden = TRUE WHERE target_type = $1 AND target_id = $2 AND released_at IS NULL',
            [input.targetType, input.targetId],
          );
          if (input.targetType === 'message') hiddenMessageConversation = String(row.conversation_id);
        }
        shouldAlert = true;
      } else {
        logger.warn({ reporterId }, 'moderation: child-safety report over the daily limit; queued without hiding or alerting');
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
  // Take a hidden chat message off both people's screens now.
  if (hiddenMessageConversation) emitMessageDeleted(hiddenMessageConversation, input.targetId);
  if (shouldAlert && out.report) {
    out.alerted = await alertUrgentReport({ id: String(out.report.id), target_type: input.targetType, target_id: input.targetId });
  }
  return out;
}

// ── Accounts ─────────────────────────────────────────────────────────────────

/**
 * Suspends an account (inside the caller's transaction). Returns false when there is no such user.
 * `decisionId` records which moderation decision caused it; null (an admin's direct ban) means a
 * reversed appeal never lifts it (migrate140, DECISIONS 2026-12-25).
 */
export async function banAccountRow(db: Queryable, userId: string, reason: string | null, decisionId: string | null = null): Promise<boolean> {
  const { rowCount } = await db.query(
    `UPDATE users SET is_banned = TRUE, ban_reason = $1, banned_at = NOW(), ban_decision_id = $3 WHERE id = $2`,
    [reason, userId, decisionId],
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
  showroom: 'SELECT owner_id FROM showrooms WHERE id = $1',
  user: 'SELECT id AS owner_id FROM users WHERE id = $1',
};

const TARGET_LABEL: Record<ReportTargetType, string> = {
  post: 'post', product: 'listing', comment: 'comment', message: 'message', business_review: 'review', showroom: 'website', user: 'account',
};

export interface ActionResult {
  report: Record<string, unknown>;
  action: ModerationAction;
  target_owner_id: string | null;
  resolved_report_ids: string[];
  /** The moderation_decisions row written for this action. */
  decision_id: string;
  /** Content hidden pending a child-safety review was made visible again (dismiss). */
  restored: boolean;
  /** The content is (now or still) hidden by a moderator's decision. */
  content_removed: boolean;
}

/** Owner's notice. The appeal hint is added to every decision an owner can appeal (removal, warning, suspension). */
function ownerNotice(action: ModerationAction, label: string, reason: string | null): { title: string; body: string } {
  const title = action === 'remove_content' ? (label === 'website' ? 'Your website was taken down' : `Your ${label} was removed`)
    : action === 'ban' ? 'Your account has been suspended' : `Warning about your ${label}`;
  const base = action === 'warn'
    ? `Your ${label} was reported and breaks the community guidelines. Reason: ${reason}. Further breaches can lead to removal or suspension.`
    : `Reason: ${reason}`;
  // Keep the notice within the 1000-character notification body.
  return { title, body: APPEAL_HINT ? `${base.slice(0, 999 - APPEAL_HINT.length)} ${APPEAL_HINT}` : base };
}

/**
 * Applies a moderation action to a report's target and closes the report and
 * every other open report on the same target. One transaction; sessions of a
 * banned account end after it commits.
 *
 * Content hidden pending a child-safety review: dismiss restores it and
 * releases the evidence hold; remove_content, warn and ban confirm the
 * removal and keep the hold (a hold is placed now if the report had none,
 * for example over the reporter's daily limit). Every action writes one
 * moderation_decisions row; purge_after is set when the content ends up
 * removed (decision time + REMOVED_CONTENT_RETENTION_DAYS).
 */
export async function actOnReport(reportId: string, action: ModerationAction, reason: string | null, actor: Actor): Promise<ActionResult> {
  if (action !== 'dismiss' && !reason) {
    throw new ModerationError(422, 'Give a reason; the owner of the content is told why.', 'REASON_REQUIRED');
  }
  const client = await pool.connect();
  let bannedUserId: string | null = null;
  let hiddenMessageConversation: string | null = null;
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
    // No admin decides a report about their own content or account, whatever the action: dismissing it would
    // restore their own hidden post and release its evidence hold (QA 24 Dec 2026).
    if (ownerId && ownerId === actor.id) throw new ModerationError(400, 'Another admin must decide a report about your own content.', 'SELF_ACTION');
    const pending = await isPendingReview(client, targetType, targetId);
    const { rows: [urgentRow] } = await client.query(
      `SELECT reason FROM reports
        WHERE (id = $1 OR (target_type = $2 AND target_id = $3 AND status IN ('pending','reviewed'))) AND reason = ANY($4::text[])
        LIMIT 1`,
      [reportId, targetType, targetId, URGENT_REASONS],
    );
    const urgentReason: string | null = urgentRow ? String(urgentRow.reason) : null;
    let restored = false;
    let contentRemoved = false;

    if (action === 'remove_content') {
      if (!REMOVABLE_TARGETS.includes(targetType)) {
        throw new ModerationError(422, `A ${TARGET_LABEL[targetType]} cannot be removed; warn or ban its owner instead.`, 'NOT_REMOVABLE');
      }
      const removed = await removeContent(client, targetType, targetId, actor.id, reason);
      if (!removed) throw new ModerationError(404, 'The reported content no longer exists.', 'TARGET_NOT_FOUND');
      if (removed.conversationId && !pending) hiddenMessageConversation = removed.conversationId;
      contentRemoved = true;
    } else if (action === 'warn' || action === 'ban') {
      if (!ownerId) throw new ModerationError(404, 'The reported content no longer exists.', 'TARGET_NOT_FOUND');
      if (ownerId === actor.id) throw new ModerationError(400, 'You cannot act on your own account.', 'SELF_ACTION');
      if (action === 'ban') {
        const { rows: [target] } = await client.query('SELECT role FROM users WHERE id = $1', [ownerId]);
        if (target?.role === 'admin') throw new ModerationError(400, 'Remove the admin role before banning this account.', 'TARGET_IS_ADMIN');
        await banAccountRow(client, ownerId, reason);
        bannedUserId = ownerId;
      }
      // A breach was found: content hidden pending review stays hidden as a removal.
      if (pending) {
        await removeContent(client, targetType, targetId, actor.id, reason);
        contentRemoved = true;
      }
    } else if (pending) {
      const hold = await activeHold(client, targetType, targetId);
      restored = await restoreFromReview(client, targetType, targetId, hold?.snapshot?.row ?? null);
    }

    if (action === 'dismiss') {
      // No breach: the evidence is not needed any more.
      await client.query(
        `UPDATE evidence_holds SET released_at = NOW(), released_by = $3, release_reason = 'report dismissed', auto_hidden = FALSE
          WHERE target_type = $1 AND target_id = $2 AND released_at IS NULL`,
        [targetType, targetId, actor.id],
      );
    } else if (urgentReason) {
      // Keep (or place) the 1-year hold; the decision ends the wait for review.
      await placeEvidenceHold(client, { reportId, targetType, targetId, reason: urgentReason, autoHidden: false });
      await client.query(
        'UPDATE evidence_holds SET auto_hidden = FALSE WHERE target_type = $1 AND target_id = $2 AND released_at IS NULL',
        [targetType, targetId],
      );
    }

    const { rows: [decision] } = await client.query(
      `INSERT INTO moderation_decisions (report_id, target_type, target_id, action, reason, decided_by, purge_after)
       VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $7 THEN NOW() + make_interval(days => $8) END)
       RETURNING id`,
      [reportId, targetType, targetId, action, reason, actor.id, contentRemoved, REMOVED_CONTENT_RETENTION_DAYS],
    );
    // The ban's source, so reversing this decision's appeal lifts only this ban (QA pass 2 D-5).
    if (bannedUserId) await client.query('UPDATE users SET ban_decision_id = $2 WHERE id = $1', [bannedUserId, decision.id]);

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
      const notice = ownerNotice(action, label, reason);
      await notify(client, ownerId, notice.title, notice.body, APPEAL_LINK);
    }
    // Tell each person who reported it what happened (not the automated flags).
    const reporters = [...new Set(closed.map((r) => r.reporter_id).filter((id): id is string => Boolean(id) && id !== ownerId))];
    const outcomeText = action === 'dismiss' ? 'We reviewed it and found no breach of our guidelines.'
      : action === 'remove_content' ? (label === 'website' ? 'We took the website down.' : `We removed the ${label}.`)
        : action === 'ban' ? 'We suspended the account responsible.' : 'We warned the person responsible.';
    for (const reporterId of reporters) {
      await notify(client, reporterId, 'Update on your report', `Thanks for your report about a ${label}. ${outcomeText}`, null);
    }

    const { rows: [updated] } = await client.query('SELECT * FROM reports WHERE id = $1', [reportId]);
    await client.query('COMMIT');
    result = {
      report: updated, action, target_owner_id: ownerId, resolved_report_ids: closed.map((r) => String(r.id)),
      decision_id: String(decision.id), restored, content_removed: contentRemoved,
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }

  if (hiddenMessageConversation) emitMessageDeleted(hiddenMessageConversation, String(result.report.target_id));
  if (result.report.target_type === 'showroom' && result.content_removed) siteListChanged();
  if (bannedUserId) await endBannedSessions(bannedUserId);
  await auditLog({
    actor_id: actor.id, actor_email: actor.email ?? null,
    action: `moderation.${action}`, entity_type: result.report.target_type as string, entity_id: String(result.report.target_id),
    metadata: {
      report_id: reportId, reason, target_owner_id: result.target_owner_id, resolved_report_ids: result.resolved_report_ids,
      decision_id: result.decision_id, restored: result.restored, content_removed: result.content_removed,
    },
  });
  return result;
}

/** Plain status change of a report (no action on the target). */
export async function setReportStatus(reportId: string, status: string, note: string | null, actor: Actor): Promise<Record<string, unknown> | null> {
  const closing = status === 'resolved' || status === 'dismissed';
  if (closing) {
    const { rows: [current] } = await pool.query('SELECT target_type, target_id FROM reports WHERE id = $1', [reportId]);
    // Closing without a decision would leave the content hidden with nobody to restore or confirm it.
    if (current && await isPendingReview(pool, current.target_type as ReportTargetType, String(current.target_id))) {
      throw new ModerationError(409, 'This content is hidden pending a child-safety review. Confirm the removal or restore it.', 'DECISION_REQUIRED');
    }
  }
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

// ── Admin takedown without a report (Admin → Websites) ──────────────────────

export interface SiteTakedownResult { owner_id: string; decision_id: string; already_down: boolean }

/**
 * An admin takes a website down from the Websites tab (or with a report id
 * from the queue's link). Unlike the post and product remove buttons this
 * writes a moderation_decisions row, so the owner gets a statement of reasons
 * and can appeal it like any other removal (DECISIONS 2026-12-18). The open
 * reports on the site are resolved by the same decision. One transaction.
 */
export async function takeDownSiteAsAdmin(siteId: string, reason: string | null, actor: Actor, reportId: string | null = null): Promise<SiteTakedownResult | null> {
  if (!reason) throw new ModerationError(422, 'Give a reason; the owner is told why.', 'REASON_REQUIRED');
  const client = await pool.connect();
  let result: SiteTakedownResult | null = null;
  try {
    await client.query('BEGIN');
    const { rows: [site] } = await client.query('SELECT owner_id, removed_at FROM showrooms WHERE id = $1 FOR UPDATE', [siteId]);
    if (!site) { await client.query('ROLLBACK'); return null; }
    if (String(site.owner_id) === actor.id) throw new ModerationError(400, 'You cannot act on your own website.', 'SELF_ACTION');
    const alreadyDown = Boolean(site.removed_at);
    await takeDownSite(client, siteId, actor.id, reason);
    const { rows: [decision] } = await client.query(
      `INSERT INTO moderation_decisions (report_id, target_type, target_id, action, reason, decided_by, purge_after)
       VALUES ($1, 'showroom', $2, 'remove_content', $3, $4, NOW() + make_interval(days => $5)) RETURNING id`,
      [reportId, siteId, reason, actor.id, REMOVED_CONTENT_RETENTION_DAYS],
    );
    const { rows: closed } = await client.query(
      `UPDATE reports SET status = 'resolved', resolution_action = 'remove_content', resolution_note = $1, resolved_by = $2, resolved_at = NOW()
        WHERE target_type = 'showroom' AND target_id = $3 AND status IN ('pending','reviewed')
        RETURNING reporter_id`,
      [reason, actor.id, siteId],
    );
    const ownerId = String(site.owner_id);
    if (!alreadyDown) {
      const notice = ownerNotice('remove_content', 'website', reason);
      await notify(client, ownerId, notice.title, notice.body, APPEAL_LINK);
    }
    const reporters = [...new Set(closed.map((r) => r.reporter_id).filter((id): id is string => Boolean(id) && id !== ownerId))];
    for (const reporterId of reporters) {
      await notify(client, reporterId, 'Update on your report', 'Thanks for your report about a website. We took the website down.', null);
    }
    await client.query('COMMIT');
    result = { owner_id: ownerId, decision_id: String(decision.id), already_down: alreadyDown };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
  siteListChanged();
  await auditLog({
    actor_id: actor.id, actor_email: actor.email ?? null, action: 'showroom.takedown', entity_type: 'showroom', entity_id: siteId,
    metadata: { reason, report_id: reportId, owner_id: result.owner_id, decision_id: result.decision_id, already_down: result.already_down },
  });
  return result;
}

/**
 * An admin puts a taken-down website back (a mistake, or the owner fixed the
 * problem). The site returns to the status it had before; the owner is told.
 * Returns null when the site does not exist or is not taken down.
 */
export async function restoreSiteAsAdmin(siteId: string, note: string | null, actor: Actor): Promise<{ owner_id: string; status: string } | null> {
  if (!note) throw new ModerationError(422, 'Give a reason for the restore; it is kept in the audit log and sent to the owner.', 'REASON_REQUIRED');
  const client = await pool.connect();
  let restored: { ownerId: string; status: string } | null = null;
  try {
    await client.query('BEGIN');
    restored = await restoreSite(client, siteId);
    if (restored) {
      const change = restored.status === 'published' ? 'Your website is live again at the same address.' : 'Your website is back in your Studio.';
      await notify(client, restored.ownerId, 'Your website was restored', `${change} Note from our team: ${note}`.slice(0, 1000), null);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
  if (!restored) return null;
  siteListChanged();
  await auditLog({
    actor_id: actor.id, actor_email: actor.email ?? null, action: 'showroom.restore', entity_type: 'showroom', entity_id: siteId,
    metadata: { note, owner_id: restored.ownerId, status: restored.status },
  });
  return { owner_id: restored.ownerId, status: restored.status };
}
