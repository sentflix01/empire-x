import { Router } from 'express';
import type { Request, Response } from 'express';
import logger from '../lib/logger';
import { queryStrings } from '../lib/queryStrings';
import pool from '../db/pool';
import { requireAuth, requireAdmin, invalidateUserCache } from '../middleware/auth';
import * as apiError from '../lib/apiError';
import { forceDisconnectUser } from '../socket';
import { personProfileJoin } from '../lib/personProfile';
import { auditLog } from '../lib/auditLogger';
import { approveDeletionRequest, rejectDeletionRequest, businessActivity, DeletionReviewError } from '../lib/businessDeletion';
import { anonymizeAccount, deletionBlocker } from '../lib/accountData';
import { OVERRIDE_REASON_MIN, cancelUnpaidOrdersForOverride, planDeletionOverride } from '../lib/adminDeletionOverride';
import { queueEmail } from '../lib/emailOutbox';
import { deleteStoredFiles } from '../lib/storedFiles';
import { deleteVerificationFolder } from '../lib/verificationRetention';
import { revokeAllSessions } from '../lib/authSecurityStore';
import { ModerationError, banAccountRow, cleanReason, endBannedSessions, removeContent, restoreSiteAsAdmin, takeDownSiteAsAdmin } from '../lib/moderation';
import { EnterpriseError, endEnterprise, listForEnterprise, startEnterprise } from '../lib/enterprise';
import { isUuid, uuidParams } from '../lib/uuidParams';

const router = Router();
router.use(requireAuth, requireAdmin);
// Malformed IDs answer 404 instead of reaching Postgres (audit F-034).
uuidParams(router, ['id', 'userId']);

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Who did it, for audit_logs. */
function actor(req: Request): { actor_id: string; actor_email: string | null; ip_address: string | null; user_agent: string | null } {
  return { actor_id: req.user!.id, actor_email: req.user!.email ?? null, ip_address: req.ip ?? null, user_agent: req.get('user-agent') ?? null };
}

async function getAdminCount(): Promise<number> {
  const { rows } = await pool.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM users WHERE role = 'admin' AND is_banned = FALSE",
  );
  return parseInt(rows[0].count, 10);
}

// ── Stats ─────────────────────────────────────────────────────────────────────
router.get('/stats', async (_req: Request, res: Response) => {
  try {
    const [users, posts, products, orders, revenue, newUsersToday, bannedUsers] =
      await Promise.all([
        pool.query("SELECT COUNT(*) FROM users WHERE is_banned = FALSE OR is_banned IS NULL"),
        pool.query("SELECT COUNT(*) FROM posts WHERE removed_at IS NULL"),
        pool.query("SELECT COUNT(*) FROM products WHERE status = 'active'"),
        pool.query("SELECT COUNT(*), COUNT(*) FILTER (WHERE status='paid') AS paid_count, COUNT(*) FILTER (WHERE status='pending') AS pending_count FROM orders"),
        pool.query("SELECT COALESCE(SUM(total_price),0) AS total, COALESCE(SUM(total_price) FILTER (WHERE created_at > NOW()-INTERVAL '30 days'),0) AS last_30d FROM orders WHERE status IN ('paid','processing','completed')"),
        pool.query("SELECT COUNT(*) FROM users WHERE created_at > NOW()-INTERVAL '24 hours'"),
        pool.query("SELECT COUNT(*) FROM users WHERE is_banned = TRUE"),
      ]);
    res.json({
      users: parseInt(users.rows[0].count),
      posts: parseInt(posts.rows[0].count),
      products: parseInt(products.rows[0].count),
      orders: parseInt(orders.rows[0].count),
      orders_paid: parseInt(orders.rows[0].paid_count),
      orders_pending: parseInt(orders.rows[0].pending_count),
      revenue_total: parseFloat(revenue.rows[0].total),
      revenue_last_30d: parseFloat(revenue.rows[0].last_30d),
      new_users_today: parseInt(newUsersToday.rows[0].count),
      banned_users: parseInt(bannedUsers.rows[0].count),
    });
  } catch { res.status(500).json({ error: 'Failed to fetch stats' }); }
});

// ── Users ─────────────────────────────────────────────────────────────────────
router.get('/users', async (req: Request, res: Response) => {
  try {
    const { search, limit = '50', cursor } = queryStrings(req.query);
    const lim = Math.min(parseInt(limit) || 50, 200);
    const cursorTs = cursor ? new Date(cursor) : new Date();
    if (isNaN(cursorTs.getTime())) { res.status(400).json({ error: 'Invalid cursor value' }); return; }

    const conditions: string[] = ['u.created_at < $1'];
    const values: unknown[] = [cursorTs];

    if (search) {
      // Cap search length to prevent expensive wildcard patterns
      const term = search.slice(0, 100);
      values.push(`%${term}%`);
      conditions.push(`(u.email ILIKE $${values.length} OR u.full_name ILIKE $${values.length})`);
    }

    values.push(lim);
    const { rows } = await pool.query(
      `SELECT u.id, u.email, u.full_name, u.role, u.is_verified, u.is_banned, u.ban_reason, u.provider, u.created_at
       FROM users u
       WHERE ${conditions.join(' AND ')}
       ORDER BY u.created_at DESC
       LIMIT $${values.length}`,
      values,
    );
    res.json({
      users: rows,
      next_cursor: rows.length === lim ? rows[rows.length - 1].created_at : null,
    });
  } catch { res.status(500).json({ error: 'Failed to fetch users' }); }
});

router.put('/users/:id/role', async (req: Request, res: Response) => {
  const { role } = req.body as { role?: string };
  if (!['admin', 'user'].includes(role ?? '')) { res.status(400).json({ error: 'Invalid role' }); return; }
  try {
    // Prevent demoting the last admin
    if (role === 'user') {
      const target = await pool.query<{ role: string }>('SELECT role FROM users WHERE id = $1', [req.params.id]);
      if (target.rows[0]?.role === 'admin') {
        const adminCount = await getAdminCount();
        if (adminCount <= 1) {
          res.status(400).json({ error: 'Cannot demote the last admin account' });
          return;
        }
      }
    }
    const { rows } = await pool.query<{ previous: string }>(
      'UPDATE users u SET role = $1 FROM users old WHERE old.id = u.id AND u.id = $2 RETURNING old.role AS previous', [role, req.params.id],
    );
    if (!rows.length) { res.status(404).json({ error: 'User not found' }); return; }
    await invalidateUserCache(req.params.id);
    await auditLog({ ...actor(req), action: 'user.role_change', entity_type: 'user', entity_id: req.params.id, metadata: { from: rows[0].previous, to: role } });
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to update role' }); }
});

/**
 * Admin "delete user" anonymizes the account exactly like "Delete my account"
 * (DELETE /api/auth/me, lib/accountData.ts): orders, payments and the wallet
 * ledger stay for the other party, personal content and files go (NB-004).
 *
 * Body: { reason?, override? }. Open orders or a wallet balance block it (409
 * OPEN_ORDERS / WALLET_BALANCE). DECISIONS 2026-12-09 App batch, decision 7:
 * when the wallet is empty and every open order is unpaid
 * (lib/adminDeletionOverride.ts), the 409 says `overridable: true` and lists
 * the orders; the admin may resend with `override: true` and a reason of at
 * least OVERRIDE_REASON_MIN characters. The unpaid orders are cancelled (stock
 * released) in the same transaction; audit action `user.delete.override`
 * records the reason and the cancelled order ids.
 */
router.delete('/users/:id', async (req: Request, res: Response) => {
  const userId = req.params.id;
  if (userId === req.user!.id) { res.status(400).json({ error: 'Cannot delete your own account' }); return; }
  const body = (req.body as Record<string, unknown> | undefined) ?? {};
  const reason = cleanReason(body.reason);
  const override = body.override === true;
  if (override && (reason?.length ?? 0) < OVERRIDE_REASON_MIN) {
    res.status(400).json({ error: `Give a reason of at least ${OVERRIDE_REASON_MIN} characters to override the block.`, code: 'OVERRIDE_REASON_REQUIRED' });
    return;
  }
  let fileRefs: string[] = [];
  let overrideUsed = false;
  let cancelledOrderIds: string[] = [];
  let guestEmails: string[] = [];
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query<{ role: string; deleted_at: string | null }>(
      'SELECT role, deleted_at FROM users WHERE id = $1 FOR UPDATE', [userId],
    );
    if (!rows.length || rows[0].deleted_at) { await client.query('ROLLBACK'); res.status(404).json({ error: 'User not found' }); return; }
    if (rows[0].role === 'admin' && (await getAdminCount()) <= 1) {
      await client.query('ROLLBACK'); res.status(400).json({ error: 'Cannot delete the last admin account' }); return;
    }
    const block = await deletionBlocker(userId, client);
    if (block) {
      const plan = await planDeletionOverride(client, userId);
      if (!override || !plan.overridable) {
        await client.query('ROLLBACK');
        res.status(409).json({
          error: block.message,
          code: block.code,
          overridable: plan.overridable,
          open_orders: plan.openOrders.map(({ id, status, role, unpaid }) => ({ id, status, role, unpaid })),
        });
        return;
      }
      overrideUsed = true;
      cancelledOrderIds = await cancelUnpaidOrdersForOverride(client, userId, plan);
      guestEmails = plan.toCancel
        .filter((o) => o.role === 'seller' && !o.buyer_id && o.buyer_email && cancelledOrderIds.includes(o.id))
        .map((o) => o.buyer_email as string);
    }
    fileRefs = await anonymizeAccount(client, userId);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    logger.error({ err: (err as Error).message }, 'Admin delete user error');
    res.status(500).json({ error: 'Failed to delete user' });
    return;
  } finally {
    client.release();
  }
  await invalidateUserCache(userId);
  await revokeAllSessions(userId).catch((err) => logger.error({ err: (err as Error).message }, 'admin: revoke-all failed'));
  forceDisconnectUser(userId);
  // Files go only after the database change committed (same as self-delete).
  // Only files this person uploaded; a URL they merely referenced stays (NB-576).
  const files = await deleteStoredFiles(fileRefs, { ownerId: userId });
  // Also every verification upload, submitted or not (NB-472).
  const idFiles = await deleteVerificationFolder(userId);
  files.deleted += idFiles.deleted; files.failed += idFiles.failed;
  if (files.failed) logger.warn({ userId, ...files }, 'admin account deletion: some stored files could not be deleted');
  for (const email of new Set(guestEmails)) {
    // Stored and retried until sent (lib/emailOutbox.ts, audit NB-086).
    void queueEmail(email, 'Your Nodbusiness order was cancelled',
      '<p>An order you placed was cancelled because the seller\'s account was closed. Nothing was paid on it, so there is nothing to refund.</p>',
      'order_cancelled');
  }
  if (overrideUsed) {
    await auditLog({
      ...actor(req), action: 'user.delete.override', entity_type: 'user', entity_id: userId,
      metadata: { reason, files, cancelled_order_ids: cancelledOrderIds },
    });
  } else {
    await auditLog({ ...actor(req), action: 'user.delete', entity_type: 'user', entity_id: userId, metadata: { reason, files } });
  }
  res.json({ success: true, cancelled_order_ids: cancelledOrderIds });
});

router.post('/users/:id/ban', async (req: Request, res: Response) => {
  if (req.params.id === req.user!.id) { res.status(400).json({ error: 'Cannot ban your own account' }); return; }
  const reason = cleanReason((req.body as Record<string, unknown> | undefined)?.reason);
  try {
    if (!(await banAccountRow(pool, req.params.id, reason))) { res.status(404).json({ error: 'User not found' }); return; }
    // Drop cached auth, revoke tokens and kick sockets — don't wait for the cache TTL.
    await endBannedSessions(req.params.id);
    await auditLog({ ...actor(req), action: 'user.ban', entity_type: 'user', entity_id: req.params.id, metadata: { reason } });
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to ban user' }); }
});

router.post('/users/:id/unban', async (req: Request, res: Response) => {
  try {
    // A deleted (anonymized) account stays banned.
    const { rows } = await pool.query(
      `UPDATE users SET is_banned=FALSE, ban_reason=NULL, banned_at=NULL WHERE id=$1 AND deleted_at IS NULL RETURNING id`,
      [req.params.id],
    );
    if (!rows.length) { res.status(404).json({ error: 'User not found' }); return; }
    await invalidateUserCache(req.params.id);
    await auditLog({ ...actor(req), action: 'user.unban', entity_type: 'user', entity_id: req.params.id });
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to unban user' }); }
});

// ── Verifications ─────────────────────────────────────────────────────────────
router.get('/verifications', async (req: Request, res: Response) => {
  try {
    const { status = 'all', limit = '50', offset = '0' } = req.query as Record<string, string>;
    const where = status === 'verified' ? 'WHERE up.is_verified=TRUE' : status === 'unverified' ? 'WHERE up.is_verified=FALSE' : '';
    const { rows } = await pool.query(
      `SELECT u.id,u.email,u.full_name,u.role,u.created_at,up.display_name,up.avatar_url,up.location,
              up.is_verified,up.verification_type,up.verified_at,up.verification_note,up.follower_count,up.has_business_profile
       FROM users u ${personProfileJoin('u.id', 'up')} ${where}
       ORDER BY up.follower_count DESC NULLS LAST, u.created_at DESC LIMIT $1 OFFSET $2`,
      [parseInt(limit), parseInt(offset)],
    );
    res.json(rows);
  } catch { res.status(500).json({ error: 'Failed to fetch verifications' }); }
});

router.post('/verifications/:userId', async (req: Request, res: Response) => {
  const { verification_type = 'personal', verification_note = '' } = req.body as Record<string, string>;
  const validTypes = ['personal', 'business', 'creator', 'official'];
  if (!validTypes.includes(verification_type)) { res.status(400).json({ error: `Invalid verification_type. Must be: ${validTypes.join(', ')}` }); return; }
  try {
    const { rows } = await pool.query(
      `UPDATE user_profiles SET is_verified=TRUE,verification_type=$1,verified_at=NOW(),verification_note=$2
       WHERE user_id=$3 RETURNING user_id,is_verified,verification_type,verified_at`,
      [verification_type, verification_note || null, req.params.userId],
    );
    if (!rows.length) { res.status(404).json({ error: 'User profile not found' }); return; }
    // The badge is on the profile only; users.is_verified is the email check
    // that sign-in and password reset rely on, so it is not changed here.
    // The admin screen reviews by granting the badge: that is the decision on
    // the person's pending request, which starts its 30-day document
    // retention (NB-472, lib/verificationRetention.ts).
    const { rows: closed } = await pool.query(
      `UPDATE verification_requests
          SET status='approved', resolved_at=NOW(), reviewed_by=$2, reviewed_at=NOW(), updated_at=NOW()
        WHERE user_id=$1 AND status='pending' RETURNING id`,
      [req.params.userId, req.user!.id],
    );
    await auditLog({
      ...actor(req), action: 'verification.grant', entity_type: 'user', entity_id: req.params.userId,
      metadata: { verification_type, note: verification_note || null, request_id: (closed[0] as { id?: string } | undefined)?.id ?? null },
    });
    res.json({ success: true, ...rows[0] });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Grant verification error');
    res.status(500).json({ error: 'Failed to grant verification' });
  }
});

router.delete('/verifications/:userId', async (req: Request, res: Response) => {
  try {
    await pool.query(
      `UPDATE user_profiles SET is_verified=FALSE,verification_type=NULL,verified_at=NULL,verification_note=NULL WHERE user_id=$1`,
      [req.params.userId],
    );
    // Not users.is_verified: that is the email check, and clearing it sent the
    // person back through email verification and blocked password reset.
    await auditLog({ ...actor(req), action: 'verification.revoke', entity_type: 'user', entity_id: req.params.userId });
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to revoke verification' }); }
});

// ── Business deletion requests (decision 2026-12-08) ──────────────────────────

const DELETION_STATUSES = ['pending', 'approved', 'rejected', 'cancelled', 'completed'];

router.get('/business-deletions', async (req: Request, res: Response) => {
  try {
    const status = typeof req.query.status === 'string' && DELETION_STATUSES.includes(req.query.status) ? req.query.status : 'pending';
    const { rows } = await pool.query(
      `SELECT r.id, r.business_id, r.business_name, r.owner_id, u.email AS owner_email, u.full_name AS owner_name,
              r.reason, r.details, r.announcement_title, r.announcement_message, r.activity, r.status,
              r.review_note, r.reviewed_at, r.closes_at, r.customers_notified, r.completed_at, r.created_at
         FROM business_deletion_requests r JOIN users u ON u.id = r.owner_id
        WHERE r.status = $1
        ORDER BY r.created_at ${status === 'pending' ? 'ASC' : 'DESC'} LIMIT 100`,
      [status],
    );
    // Pending requests show today's activity, so the team sees orders placed since the request.
    const withLive = await Promise.all(rows.map(async (row) => (
      row.status === 'pending' && row.business_id ? { ...row, activity_now: await businessActivity(row.business_id) } : row
    )));
    res.set('Cache-Control', 'private, no-store');
    res.json(withLive);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'List deletion requests error');
    res.status(500).json({ error: 'Failed to load deletion requests' });
  }
});

function sendReviewError(res: Response, err: unknown, fallback: string): void {
  if (err instanceof DeletionReviewError) { res.status(err.status).json({ error: err.message, code: err.code, ...err.details }); return; }
  logger.error({ err: (err as Error).message }, fallback);
  res.status(500).json({ error: fallback });
}

const reviewNote = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 1000) : null);

router.post('/business-deletions/:id/approve', async (req: Request, res: Response) => {
  try {
    const result = await approveDeletionRequest(req.params.id, req.user!.id, reviewNote((req.body as Record<string, unknown>)?.note));
    void auditLog({ actor_id: req.user!.id, actor_email: req.user!.email ?? null, action: 'business_deletion.approve', entity_type: 'business_deletion_request', entity_id: req.params.id, metadata: result });
    res.json({ success: true, ...result });
  } catch (err) { sendReviewError(res, err, 'Failed to approve the request'); }
});

router.post('/business-deletions/:id/reject', async (req: Request, res: Response) => {
  const note = reviewNote((req.body as Record<string, unknown>)?.note);
  if (!note) { res.status(422).json({ error: 'Tell the owner why the request is not approved.', code: 'NOTE_REQUIRED' }); return; }
  try {
    await rejectDeletionRequest(req.params.id, req.user!.id, note);
    void auditLog({ actor_id: req.user!.id, actor_email: req.user!.email ?? null, action: 'business_deletion.reject', entity_type: 'business_deletion_request', entity_id: req.params.id });
    res.json({ success: true });
  } catch (err) { sendReviewError(res, err, 'Failed to reject the request'); }
});

// ── Posts ─────────────────────────────────────────────────────────────────────
router.get('/posts', async (req: Request, res: Response) => {
  try {
    const { limit = '50', cursor } = req.query as Record<string, string>;
    const lim = Math.min(parseInt(limit) || 50, 200);
    const cursorTs = cursor ? new Date(cursor) : new Date();
    if (isNaN(cursorTs.getTime())) { res.status(400).json({ error: 'Invalid cursor value' }); return; }
    const { rows } = await pool.query(
      'SELECT * FROM posts WHERE created_at < $1 ORDER BY created_at DESC LIMIT $2',
      [cursorTs, lim],
    );
    res.json({ posts: rows, next_cursor: rows.length === lim ? rows[rows.length - 1].created_at : null });
  } catch { res.status(500).json({ error: 'Failed to fetch posts' }); }
});

/**
 * Removing a post or product hides it everywhere but keeps the row as evidence
 * (NB-005, ABUSE_REPORTING.md §3.3). A reason is required; report_id links
 * the removal to the report it answers, when there is one.
 */
async function removeFromAdmin(req: Request, res: Response, targetType: 'post' | 'product'): Promise<void> {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const reason = cleanReason(body.reason);
  if (!reason) { res.status(422).json({ error: 'Give a reason for the removal.', code: 'REASON_REQUIRED' }); return; }
  const reportId = isUuid(body.report_id) ? body.report_id : null;
  try {
    const removed = await removeContent(pool, targetType, req.params.id, req.user!.id, reason);
    if (!removed) { res.status(404).json({ error: `${targetType === 'post' ? 'Post' : 'Product'} not found` }); return; }
    await auditLog({ ...actor(req), action: `${targetType}.remove`, entity_type: targetType, entity_id: req.params.id, metadata: { reason, report_id: reportId, owner_id: removed.ownerId } });
    res.json({ success: true, removed: true });
  } catch (err) {
    logger.error({ err: (err as Error).message }, `Admin remove ${targetType} error`);
    res.status(500).json({ error: `Failed to remove ${targetType}` });
  }
}

router.delete('/posts/:id', (req: Request, res: Response) => removeFromAdmin(req, res, 'post'));

// ── Products ──────────────────────────────────────────────────────────────────
function normalizeProduct(p: Record<string, unknown>): Record<string, unknown> {
  const out = { ...p };
  if (out.average_rating != null) out.average_rating = Number(out.average_rating) || 0;
  if (out.review_count != null)   out.review_count   = Number(out.review_count)   || 0;
  return out;
}

router.get('/products', async (req: Request, res: Response) => {
  try {
    const { limit = '50', cursor } = req.query as Record<string, string>;
    const lim = Math.min(parseInt(limit) || 50, 200);
    const cursorTs = cursor ? new Date(cursor) : new Date();
    if (isNaN(cursorTs.getTime())) { res.status(400).json({ error: 'Invalid cursor value' }); return; }
    const { rows } = await pool.query(
      'SELECT * FROM products WHERE created_at < $1 ORDER BY created_at DESC LIMIT $2',
      [cursorTs, lim],
    );
    res.json({ products: rows.map(normalizeProduct), next_cursor: rows.length === lim ? rows[rows.length - 1].created_at : null });
  } catch { res.status(500).json({ error: 'Failed to fetch products' }); }
});

router.delete('/products/:id', (req: Request, res: Response) => removeFromAdmin(req, res, 'product'));

// ── Websites (DECISIONS 2026-12-18) ─────────────────────────────────────────

/**
 * Websites for the admin Websites tab: newest first, optionally searched by
 * title, address or owner email, or only the taken-down ones. Each row says
 * how many reports are open on it.
 */
router.get('/showrooms', async (req: Request, res: Response) => {
  try {
    const { q = '', filter = 'all', limit = '50', cursor } = req.query as Record<string, string>;
    const lim = Math.min(parseInt(limit) || 50, 200);
    const cursorTs = cursor ? new Date(cursor) : new Date();
    if (isNaN(cursorTs.getTime())) { res.status(400).json({ error: 'Invalid cursor value' }); return; }
    const search = String(q).trim().slice(0, 100);
    const { rows } = await pool.query(
      `SELECT s.id, s.title, s.slug, s.category, s.status, s.created_at, s.updated_at, s.view_count,
              s.removed_at, s.removal_reason, s.status_before_removal, s.business_id, s.owner_id,
              u.email AS owner_email, p.display_name AS owner_name,
              (SELECT COUNT(*)::int FROM reports r WHERE r.target_type = 'showroom' AND r.target_id = s.id AND r.status IN ('pending','reviewed')) AS open_reports
         FROM showrooms s
         JOIN users u ON u.id = s.owner_id
         LEFT JOIN user_profiles p ON p.user_id = s.owner_id
        WHERE s.created_at < $1
          AND ($2 = '' OR s.title ILIKE '%' || $2 || '%' OR s.slug ILIKE '%' || $2 || '%' OR u.email ILIKE '%' || $2 || '%')
          AND ($3 <> 'taken_down' OR s.removed_at IS NOT NULL)
          AND ($3 <> 'published' OR s.status = 'published')
        ORDER BY s.created_at DESC
        LIMIT $4`,
      [cursorTs, search.replace(/[%_\\]/g, (c) => `\\${c}`), filter, lim],
    );
    res.json({ showrooms: rows, next_cursor: rows.length === lim ? rows[rows.length - 1].created_at : null });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Admin list showrooms error');
    res.status(500).json({ error: 'Failed to fetch websites' });
  }
});

/** Takes a website down: hidden everywhere, kept as evidence, the owner told why and able to appeal. */
router.post('/showrooms/:id/takedown', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const reason = cleanReason(body.reason);
  if (!reason) { res.status(422).json({ error: 'Give a reason for the takedown; the owner is told why.', code: 'REASON_REQUIRED' }); return; }
  const reportId = isUuid(body.report_id) ? body.report_id : null;
  try {
    const result = await takeDownSiteAsAdmin(req.params.id, reason, { id: req.user!.id, email: req.user!.email ?? null }, reportId);
    if (!result) { res.status(404).json({ error: 'Website not found' }); return; }
    res.json({ success: true, taken_down: true, already_down: result.already_down, decision_id: result.decision_id });
  } catch (err) {
    if (err instanceof ModerationError) { res.status(err.status).json({ error: err.message, code: err.code }); return; }
    logger.error({ err: (err as Error).message }, 'Admin take down showroom error');
    res.status(500).json({ error: 'Failed to take the website down' });
  }
});

/** Puts a taken-down website back with the status it had before. */
router.post('/showrooms/:id/restore', async (req: Request, res: Response) => {
  const note = cleanReason(((req.body ?? {}) as Record<string, unknown>).reason);
  if (!note) { res.status(422).json({ error: 'Give a reason for the restore; the owner is told.', code: 'REASON_REQUIRED' }); return; }
  try {
    const result = await restoreSiteAsAdmin(req.params.id, note, { id: req.user!.id, email: req.user!.email ?? null });
    if (!result) { res.status(404).json({ error: 'No taken-down website with that id' }); return; }
    res.json({ success: true, restored: true, status: result.status });
  } catch (err) {
    if (err instanceof ModerationError) { res.status(err.status).json({ error: err.message, code: err.code }); return; }
    logger.error({ err: (err as Error).message }, 'Admin restore showroom error');
    res.status(500).json({ error: 'Failed to restore the website' });
  }
});

// ── Enterprise agreements (lib/enterprise.ts) ─────────────────────────────────
function enterpriseFailed(res: Response, err: unknown): void {
  if (err instanceof EnterpriseError) { res.status(err.status).json({ error: err.message, code: err.code }); return; }
  logger.error({ err: (err as Error).message }, 'Admin Enterprise error');
  apiError.serverError(res, 'Could not change the Enterprise agreement');
}

/** Running agreements, or any business when searching by name or owner email. */
router.get('/enterprise', async (req: Request, res: Response) => {
  try { res.json({ businesses: await listForEnterprise(typeof req.query.q === 'string' ? req.query.q : '') }); }
  catch (err) { enterpriseFailed(res, err); }
});

/** Starts or changes an agreement: `{ last_day: "2027-12-31", note }`. The note says what was agreed and goes to the audit log. */
router.put('/enterprise/:id', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const note = cleanReason(body.note);
  if (!note) { res.status(422).json({ error: 'Write what was agreed (contract or payment reference).', code: 'NOTE_REQUIRED' }); return; }
  try {
    const result = await startEnterprise(req.params.id, body.last_day);
    await auditLog({ ...actor(req), action: 'enterprise.set', entity_type: 'business', entity_id: req.params.id, metadata: { last_day: body.last_day, note } });
    res.json(result);
  } catch (err) { enterpriseFailed(res, err); }
});

/** Ends an agreement now. The business keeps Pro until the day that was agreed. */
router.delete('/enterprise/:id', async (req: Request, res: Response) => {
  try {
    const result = await endEnterprise(req.params.id);
    await auditLog({ ...actor(req), action: 'enterprise.end', entity_type: 'business', entity_id: req.params.id });
    res.json(result);
  } catch (err) { enterpriseFailed(res, err); }
});

// ── Orders ────────────────────────────────────────────────────────────────────
router.get('/orders', async (req: Request, res: Response) => {
  try {
    const { limit = '50', cursor } = req.query as Record<string, string>;
    const lim = Math.min(parseInt(limit) || 50, 200);
    const cursorTs = cursor ? new Date(cursor) : new Date();
    if (isNaN(cursorTs.getTime())) { res.status(400).json({ error: 'Invalid cursor value' }); return; }
    const { rows } = await pool.query(
      'SELECT * FROM orders WHERE created_at < $1 ORDER BY created_at DESC LIMIT $2',
      [cursorTs, lim],
    );
    res.json({ orders: rows, next_cursor: rows.length === lim ? rows[rows.length - 1].created_at : null });
  } catch { res.status(500).json({ error: 'Failed to fetch orders' }); }
});

// ── Reports ───────────────────────────────────────────────────────────────────
// The report queue and its actions live in routes/moderation.ts
// (/api/moderation/reports); the duplicate admin routes were removed (NB-036/NB-060).

router.put('/users/:id/verify', async (req: Request, res: Response) => {
  try {
    await pool.query('UPDATE user_profiles SET is_verified=TRUE WHERE user_id=$1', [req.params.id]);
    await auditLog({ ...actor(req), action: 'verification.grant', entity_type: 'user', entity_id: req.params.id });
    res.json({ success: true });
  } catch { res.status(500).json({ error: 'Failed to verify user' }); }
});

// ── Revenue chart ─────────────────────────────────────────────────────────────
router.get('/stats/revenue', async (_req: Request, res: Response) => {
  try {
    const [daily, topSellers, topProducts] = await Promise.all([
      pool.query(`SELECT DATE(created_at) AS date, COUNT(*)::int AS order_count, COALESCE(SUM(total_price),0)::float AS revenue
                  FROM orders WHERE status IN ('paid','processing','completed') AND created_at > NOW()-INTERVAL '30 days'
                  GROUP BY DATE(created_at) ORDER BY date ASC`),
      pool.query(`SELECT u.id,u.full_name,u.email, COUNT(o.id)::int AS order_count, COALESCE(SUM(o.total_price),0)::float AS revenue
                  FROM orders o JOIN users u ON u.id=o.seller_id
                  WHERE o.status IN ('paid','processing','completed') AND o.created_at > NOW()-INTERVAL '30 days'
                  GROUP BY u.id,u.full_name,u.email ORDER BY revenue DESC LIMIT 10`),
      pool.query(`SELECT p.id,p.title,p.price,p.currency, COUNT(o.id)::int AS order_count, COALESCE(SUM(o.total_price),0)::float AS revenue
                  FROM orders o JOIN products p ON p.id=o.product_id
                  WHERE o.status IN ('paid','processing','completed') AND o.created_at > NOW()-INTERVAL '30 days'
                  GROUP BY p.id,p.title,p.price,p.currency ORDER BY revenue DESC LIMIT 10`),
    ]);
    res.json({ daily: daily.rows, top_sellers: topSellers.rows, top_products: topProducts.rows });
  } catch { res.status(500).json({ error: 'Failed to fetch revenue chart' }); }
});

// ── Audit Logs ──────────────────────────────────────────────────────────────
router.get('/audit-logs', async (req: Request, res: Response) => {
  try {
    const { action, actor_id, entity_type, limit: rawLimit, offset: rawOffset } = req.query as Record<string,string>;
    const limit = Math.min(parseInt(rawLimit || '100', 10) || 100, 500);
    const offset = parseInt(rawOffset || '0', 10) || 0;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let idx = 1;
    if (action) { conditions.push(`action=$${idx++}`); params.push(action); }
    if (actor_id) { conditions.push(`actor_id=$${idx++}`); params.push(actor_id); }
    if (entity_type) { conditions.push(`entity_type=$${idx++}`); params.push(entity_type); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(`SELECT * FROM audit_logs ${where} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx++}`, [...params, limit, offset]);
    const { rows: [{ count }] } = await pool.query(`SELECT COUNT(*)::int AS count FROM audit_logs ${where}`, params);
    res.json({ logs: rows, total: count, limit, offset });
  } catch (err) {
    logger.error({ err }, 'Failed to fetch audit logs');
    apiError.serverError(res, 'Failed to fetch audit logs');
  }
});

module.exports = router;
