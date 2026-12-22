/**
 * lib/businessDeletion.ts — who may delete a business, and how.
 *
 * Decision 2026-12-08 (project-brain/DECISIONS.md):
 *   - A "fresh" business (no customer activity at all) is deleted by its owner.
 *   - A business with customer activity is closed through a deletion request:
 *     the owner gives a reason and writes an announcement for customers; the
 *     Nodbusiness team approves or rejects it. On approval the announcement is
 *     sent, products and rooms come off sale, the website shows a closing
 *     notice, and the business is deleted CLOSING_DAYS later by a scheduled job.
 *   - Approval waits until no order is unfinished.
 *
 * Deleting always keeps orders (migrate94) and billing receipts (migrate95).
 */
import type { PoolClient } from 'pg';
import pool from '../db/pool';
import logger from './logger';
import { runExclusive } from './jobLease';
import { businessHasEvidence } from './moderationRetention';

export const CLOSING_DAYS = 30;
export const DELETION_REASONS = ['closing', 'duplicate', 'rebranding', 'moving', 'other'] as const;
export type DeletionReason = typeof DELETION_REASONS[number];
const OPEN_ORDER_STATUSES = `('pending','paid','processing')`;

type Db = Pick<PoolClient, 'query'>;

/** Customer activity on a business. Any count above zero makes it "active". */
export interface BusinessActivity {
  orders: number;
  open_orders: number;
  reviews: number;
  listings: number;
  paid_plan: number;
  customer_messages: number;
  newsletter_signups: number;
  wishlist_saves: number;
  partnerships: number;
  integrations: number;
}

/** Counts that make a business active (open_orders is part of orders). */
export const ACTIVITY_KEYS: Array<Exclude<keyof BusinessActivity, 'open_orders'>> = [
  'orders', 'reviews', 'listings', 'paid_plan', 'customer_messages',
  'newsletter_signups', 'wishlist_saves', 'partnerships', 'integrations',
];

export function isFresh(activity: BusinessActivity): boolean {
  return ACTIVITY_KEYS.every((key) => activity[key] === 0);
}

/**
 * One round trip. Orders are matched by business or by one of its products
 * (older orders have no business_id). Products count in any status, so
 * archiving them does not make a business fresh again.
 */
export async function businessActivity(businessId: string, db: Db = pool): Promise<BusinessActivity> {
  const { rows: [row] } = await db.query<Record<keyof BusinessActivity, number>>(
    `WITH biz AS (SELECT id, owner_id FROM businesses WHERE id = $1),
          prod AS (SELECT p.id FROM products p WHERE p.business_id = $1),
          ord AS (
            SELECT o.status FROM orders o
             WHERE o.business_id = $1 OR o.product_id IN (SELECT id FROM prod)
          )
     SELECT
       (SELECT COUNT(*) FROM ord)::int AS orders,
       (SELECT COUNT(*) FROM ord WHERE status IN ${OPEN_ORDER_STATUSES})::int AS open_orders,
       ((SELECT COUNT(*) FROM business_reviews WHERE business_id = $1)
        + (SELECT COUNT(*) FROM reviews WHERE product_id IN (SELECT id FROM prod)))::int AS reviews,
       ((SELECT COUNT(*) FROM prod)
        + (SELECT COUNT(*) FROM room_types WHERE business_id = $1)
        + (SELECT COUNT(*) FROM jobs WHERE business_id = $1)
        + (SELECT COUNT(*) FROM courses WHERE business_id = $1))::int AS listings,
       ((SELECT COUNT(*) FROM subscription_payments WHERE business_id = $1 AND status = 'paid')
        + (SELECT COUNT(*) FROM business_subscriptions
            WHERE business_id = $1 AND (stripe_subscription_id IS NOT NULL OR billing_provider IS NOT NULL)))::int AS paid_plan,
       (SELECT COUNT(*) FROM messages m
          JOIN conversations c ON c.id = m.conversation_id
         WHERE c.business_id = $1 AND m.sender_id IS DISTINCT FROM (SELECT owner_id FROM biz))::int AS customer_messages,
       (SELECT COUNT(*) FROM showroom_newsletter_signups n
          JOIN showrooms s ON s.id = n.showroom_id WHERE s.business_id = $1)::int AS newsletter_signups,
       (SELECT COUNT(*) FROM wishlists WHERE product_id IN (SELECT id FROM prod))::int AS wishlist_saves,
       (SELECT COUNT(*) FROM profile_partnerships WHERE business_id = $1)::int AS partnerships,
       ((SELECT COUNT(*) FROM business_api_keys WHERE business_id = $1)
        + (SELECT COUNT(*) FROM business_webhooks WHERE business_id = $1))::int AS integrations`,
    [businessId],
  );
  return row as BusinessActivity;
}

/**
 * Delete the business inside the caller's transaction: products come off
 * sale, receipts keep the business name and unfinished checkouts close, the
 * business and its website (showrooms cascade) go.
 */
export async function deleteBusinessRecord(client: Db, businessId: string, ownerId: string): Promise<void> {
  await client.query(
    "UPDATE products SET status = 'archived', updated_at = NOW() WHERE business_id = $1 AND status <> 'archived'",
    [businessId],
  );
  await client.query(
    `UPDATE subscription_payments sp
        SET business_name = COALESCE(sp.business_name, b.business_name),
            status = CASE WHEN sp.status = 'pending' THEN 'expired' ELSE sp.status END,
            failure_reason = CASE WHEN sp.status = 'pending' THEN 'business_deleted' ELSE sp.failure_reason END,
            updated_at = NOW()
       FROM businesses b
      WHERE b.id = sp.business_id AND sp.business_id = $1`,
    [businessId],
  );
  await client.query('DELETE FROM businesses WHERE id = $1', [businessId]);
  await client.query(
    `UPDATE user_profiles SET has_business_profile = FALSE
      WHERE user_id = $1 AND NOT EXISTS (SELECT 1 FROM businesses WHERE owner_id = $1)`,
    [ownerId],
  );
}

/** Customers with an account: buyers, reviewers, people who messaged it or saved its products. */
export async function businessCustomerIds(businessId: string, ownerId: string, db: Db = pool): Promise<string[]> {
  const { rows } = await db.query<{ id: string }>(
    `WITH prod AS (SELECT id FROM products WHERE business_id = $1)
     SELECT DISTINCT id FROM (
       SELECT buyer_id AS id FROM orders WHERE business_id = $1 OR product_id IN (SELECT id FROM prod)
       UNION SELECT reviewer_id FROM business_reviews WHERE business_id = $1
       UNION SELECT reviewer_id FROM reviews WHERE product_id IN (SELECT id FROM prod)
       UNION SELECT user_id FROM wishlists WHERE product_id IN (SELECT id FROM prod)
       UNION SELECT m.sender_id FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE c.business_id = $1
     ) people
     WHERE id IS NOT NULL AND id <> $2
     LIMIT 10000`,
    [businessId, ownerId],
  );
  return rows.map((r) => r.id);
}

/** The public closing notice of a business that is closing, or null. */
export async function closingNotice(businessId: string, db: Db = pool): Promise<{
  closes_at: string; title: string; message: string;
} | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(businessId)) return null;
  const { rows: [row] } = await db.query<{ closes_at: string; title: string; message: string }>(
    `SELECT closes_at, announcement_title AS title, announcement_message AS message
       FROM business_deletion_requests
      WHERE business_id = $1 AND status = 'approved'
      LIMIT 1`,
    [businessId],
  );
  return row ?? null;
}

/**
 * Scheduled job: delete businesses whose closing period has ended. A business
 * that still has an unfinished order, or a reported or held website or review
 * (NB-309), waits for the next run (and is logged).
 */
export async function runBusinessDeletions(): Promise<{ deleted: number; waiting: number }> {
  const { rows: due } = await pool.query<{ id: string; business_id: string | null; owner_id: string; business_name: string }>(
    `SELECT id, business_id, owner_id, business_name FROM business_deletion_requests
      WHERE status = 'approved' AND closes_at <= NOW()
      ORDER BY closes_at LIMIT 50`,
  );
  let deleted = 0; let waiting = 0;
  for (const request of due) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: [locked] } = await client.query(
        "SELECT 1 FROM business_deletion_requests WHERE id = $1 AND status = 'approved' FOR UPDATE SKIP LOCKED", [request.id],
      );
      if (!locked) { await client.query('ROLLBACK'); continue; }
      if (request.business_id) {
        const activity = await businessActivity(request.business_id, client);
        if (activity.open_orders > 0) {
          await client.query('ROLLBACK');
          waiting += 1;
          logger.warn({ requestId: request.id, openOrders: activity.open_orders }, 'Business closing waits for unfinished orders');
          continue;
        }
        if (await businessHasEvidence(client, request.business_id)) {
          await client.query('ROLLBACK');
          waiting += 1;
          logger.warn({ requestId: request.id }, 'Business closing waits for a moderation decision');
          continue;
        }
        await deleteBusinessRecord(client, request.business_id, request.owner_id);
      }
      await client.query(
        "UPDATE business_deletion_requests SET status = 'completed', completed_at = NOW(), updated_at = NOW() WHERE id = $1",
        [request.id],
      );
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, 'business', $2, $3, $4)`,
        [request.owner_id, 'Business closed', `${request.business_name} has been deleted as you requested. Orders and payment receipts stay in your history.`, '/orders'],
      );
      await client.query('COMMIT');
      deleted += 1;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      logger.error({ err: (err as Error).message, requestId: request.id }, 'Scheduled business deletion failed');
    } finally {
      client.release();
    }
  }
  if (deleted || waiting) logger.info({ deleted, waiting }, 'Business deletions run');
  return { deleted, waiting };
}

const INTERVAL_MS = 15 * 60 * 1000;

/** In-process fallback; the scheduled-jobs workflow calls the same job. */
export function startBusinessDeletions(): void {
  const enabled = process.env.NODE_ENV === 'production' || process.env.BUSINESS_DELETION_JOB_ENABLED === 'true';
  if (!enabled) return;
  // One instance at a time, shared with POST /internal/jobs (audit NB-081).
  setInterval(() => { void runExclusive('business-deletions', 30 * 60, runBusinessDeletions); }, INTERVAL_MS).unref();
}

export class DeletionReviewError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: Record<string, unknown>) {
    super(message);
  }
}

interface ReviewedRequest {
  id: string; business_id: string | null; business_name: string; owner_id: string;
  announcement_title: string; announcement_message: string; status: string;
}

async function lockPending(client: Db, requestId: string): Promise<ReviewedRequest> {
  const { rows: [request] } = await client.query<ReviewedRequest>(
    `SELECT id, business_id, business_name, owner_id, announcement_title, announcement_message, status
       FROM business_deletion_requests WHERE id = $1 FOR UPDATE`,
    [requestId],
  );
  if (!request) throw new DeletionReviewError(404, 'REQUEST_NOT_FOUND', 'Deletion request not found');
  if (request.status !== 'pending') throw new DeletionReviewError(409, 'REQUEST_NOT_PENDING', `This request is already ${request.status}.`);
  return request;
}

/**
 * Approve: refused while any order is unfinished. Otherwise the business
 * starts its closing period: products and rooms come off sale, every customer
 * with an account receives the owner's announcement, and the business is
 * deleted by runBusinessDeletions() when closes_at passes.
 */
export async function approveDeletionRequest(requestId: string, reviewerId: string, note: string | null): Promise<{ closes_at: string; customers_notified: number }> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const request = await lockPending(client, requestId);
    let customers: string[] = [];
    let link: string | null = null;
    if (request.business_id) {
      const activity = await businessActivity(request.business_id, client);
      if (activity.open_orders > 0) {
        throw new DeletionReviewError(409, 'OPEN_ORDERS',
          `This business has ${activity.open_orders} unfinished order(s). Approve once they are completed or cancelled.`,
          { open_orders: activity.open_orders });
      }
      await client.query(
        "UPDATE products SET status = 'archived', updated_at = NOW() WHERE business_id = $1 AND status <> 'archived'",
        [request.business_id],
      );
      await client.query('UPDATE room_types SET active = FALSE, updated_at = NOW() WHERE business_id = $1 AND active', [request.business_id]);
      customers = await businessCustomerIds(request.business_id, request.owner_id, client);
      const { rows: [site] } = await client.query<{ slug: string }>(
        "SELECT slug FROM showrooms WHERE business_id = $1 AND status = 'published' AND slug IS NOT NULL ORDER BY updated_at DESC LIMIT 1",
        [request.business_id],
      );
      link = site ? `/showroom/${site.slug}` : `/profile/${request.owner_id}?view=business`;
    }
    const { rows: [updated] } = await client.query<{ closes_at: string }>(
      `UPDATE business_deletion_requests
          SET status = 'approved', reviewed_by = $2, reviewed_at = NOW(), review_note = $3,
              closes_at = NOW() + make_interval(days => $4), customers_notified = $5, updated_at = NOW()
        WHERE id = $1 RETURNING closes_at`,
      [requestId, reviewerId, note, CLOSING_DAYS, customers.length],
    );
    if (customers.length) {
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, link)
         SELECT id, 'business', $2, $3, $4 FROM unnest($1::uuid[]) AS id`,
        [customers, `${request.business_name}: ${request.announcement_title}`.slice(0, 200), request.announcement_message, link],
      );
    }
    const closes = new Date(updated.closes_at).toISOString().slice(0, 10);
    await client.query(
      `INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, 'business', $2, $3, $4)`,
      [request.owner_id, 'Deletion request approved',
        `${request.business_name} closes on ${closes}. Your announcement was sent to ${customers.length} customer(s) and is shown on your website until then.${note ? ` Note from Nodbusiness: ${note}` : ''}`,
        request.business_id ? `/business/edit?id=${request.business_id}` : null],
    );
    await client.query('COMMIT');
    return { closes_at: updated.closes_at, customers_notified: customers.length };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Reject with a reason the owner can read. Nothing changes for customers. */
export async function rejectDeletionRequest(requestId: string, reviewerId: string, note: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const request = await lockPending(client, requestId);
    await client.query(
      `UPDATE business_deletion_requests
          SET status = 'rejected', reviewed_by = $2, reviewed_at = NOW(), review_note = $3, updated_at = NOW()
        WHERE id = $1`,
      [requestId, reviewerId, note],
    );
    await client.query(
      `INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, 'business', $2, $3, $4)`,
      [request.owner_id, 'Deletion request not approved', `${request.business_name} stays open. Nodbusiness: ${note}`,
        request.business_id ? `/business/edit?id=${request.business_id}` : null],
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
