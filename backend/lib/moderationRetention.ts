/**
 * lib/moderationRetention.ts — how long removed and reported content is kept
 * (DECISIONS 2026-12-09 "App batch", decision 8).
 *
 *   - Moderator-removed content is purged REMOVED_CONTENT_RETENTION_DAYS (180)
 *     after the decision, or when an appeal on it closes, whichever is later.
 *   - An active evidence hold (child safety: 1 year) overrides that.
 *   - Account deletion keeps removed, reported or held content until then
 *     and erases everything else at once (lib/accountData.ts uses
 *     retainedSql()). Leftovers of a deleted account are erased here once
 *     nothing keeps them.
 *
 * The record a decision lives on is moderation_decisions (migrate100.js).
 * The appeals feature sets `appeal_pending` while an appeal on a decision is
 * open and `appeal_closed_at` when it closes; nothing here is purged while
 * appeal_pending is true or before GREATEST(purge_after, appeal_closed_at).
 * Content removed without a decision row (the admin remove buttons, or
 * before migrate100) counts from removed_at.
 *
 * purgeRemovedContent() runs daily as the `moderation-purge` scheduled job
 * (routes/internalJobs.ts). Purging deletes the rows (a product, which orders
 * point at, is blanked and marked purged_at instead), deletes their stored
 * files after commit, marks the decisions purged_at and writes one
 * `moderation.purge` audit row with counts. Purged data cannot be restored.
 */
import type { PoolClient } from 'pg';
import pool from '../db/pool';
import logger from './logger';
import { auditLog } from './auditLogger';
import { deleteStoredFiles } from './storedFiles';
import { PENDING_REVIEW, REMOVED_CONTENT_RETENTION_DAYS, fileRefsOf } from './moderation';

type Queryable = Pick<PoolClient, 'query'>;
export type RetainedTarget = 'post' | 'comment' | 'message' | 'product' | 'story';

/** Rows purged per table per run; the next daily run takes the rest. */
export const PURGE_BATCH = 500;

/** SQL: an active evidence hold covers target `type` with id `idExpr`. */
export function heldSql(type: string, idExpr: string): string {
  return `EXISTS (SELECT 1 FROM evidence_holds h WHERE h.target_type = '${type}' AND h.target_id = ${idExpr}
                   AND h.released_at IS NULL AND h.hold_until > NOW())`;
}

/** SQL: an open report, an open appeal or an unexpired decision keeps the target. */
function underReviewSql(type: string, idExpr: string): string {
  return `(EXISTS (SELECT 1 FROM reports r WHERE r.target_type = '${type}' AND r.target_id = ${idExpr} AND r.status IN ('pending','reviewed'))
        OR EXISTS (SELECT 1 FROM moderation_decisions d WHERE d.target_type = '${type}' AND d.target_id = ${idExpr}
                    AND (d.appeal_pending OR GREATEST(d.purge_after, d.appeal_closed_at) > NOW())))`;
}

/**
 * SQL: row `alias` of `type` must survive account deletion: removed by a
 * moderator or pending review, under an evidence hold, reported, or under
 * appeal. A post also stays while a comment under it is kept, since deleting
 * the post would cascade to that comment.
 */
export function retainedSql(type: RetainedTarget, alias: string): string {
  const own = ownRetainedSql(type, alias);
  if (type !== 'post') return own;
  return `(${own} OR EXISTS (SELECT 1 FROM comments rc WHERE rc.post_id = ${alias}.id AND ${retainedSql('comment', 'rc')}))`;
}

/** SQL: row `alias` itself is removed, held, reported or under appeal (not counting its comments). */
export function ownRetainedSql(type: RetainedTarget, alias: string): string {
  return `(${alias}.removed_at IS NOT NULL OR ${heldSql(type, `${alias}.id`)} OR ${underReviewSql(type, `${alias}.id`)})`;
}

const RETAINED_TABLES: Record<RetainedTarget, string> = { post: 'posts', comment: 'comments', message: 'messages', product: 'products', story: 'stories' };

/**
 * True when the row is evidence moderators still need (audit NB-506, NB-550):
 * removed or hidden for review, under an evidence hold, reported and not yet
 * decided, or under appeal. Its author may not edit or delete it until then.
 */
export async function isRetained(db: Queryable, type: RetainedTarget, id: string): Promise<boolean> {
  const { rows } = await db.query(
    `SELECT 1 FROM ${RETAINED_TABLES[type]} t WHERE t.id = $1 AND ${ownRetainedSql(type, 't')}`, [id],
  );
  return rows.length > 0;
}

/**
 * SQL: story `alias` must outlive its 24 hours (audit NB-116): evidence as
 * above, or a warning or suspension about it was decided within the appeal
 * window. Without the second part the hourly cleanup would delete a warned
 * story, and its owner could no longer find the decision to appeal it.
 */
export function storyKeptSql(alias: string): string {
  return `(${ownRetainedSql('story', alias)}
        OR EXISTS (SELECT 1 FROM moderation_decisions d WHERE d.target_type = 'story' AND d.target_id = ${alias}.id
                    AND d.action IN ('warn','ban') AND d.decided_at > NOW() - make_interval(days => ${REMOVED_CONTENT_RETENTION_DAYS})))`;
}

/** True when a reply under this comment, or a comment under this post, must be kept. */
export async function hasRetainedChildren(db: Queryable, type: 'post' | 'comment', id: string): Promise<boolean> {
  const where = type === 'post' ? 'c.post_id = $1' : 'c.parent_id = $1';
  const { rows } = await db.query(`SELECT 1 FROM comments c WHERE ${where} AND ${ownRetainedSql('comment', 'c')} LIMIT 1`, [id]);
  return rows.length > 0;
}

/** True when a message in this chat must be kept. */
export async function chatHasRetainedMessages(db: Queryable, conversationId: string): Promise<boolean> {
  const { rows } = await db.query(
    `SELECT 1 FROM messages m WHERE m.conversation_id = $1 AND ${ownRetainedSql('message', 'm')} LIMIT 1`, [conversationId],
  );
  return rows.length > 0;
}

/**
 * True when a website or customer review of this business is held, reported or
 * under appeal. Deleting the business would delete that evidence with it, so
 * the deletion waits (audit NB-309). Its products are archived, not deleted.
 */
export async function businessHasEvidence(db: Queryable, businessId: string): Promise<boolean> {
  const kept = (type: string, id: string) => `(${heldSql(type, id)} OR ${underReviewSql(type, id)})`;
  const { rows } = await db.query(
    `SELECT 1 FROM showrooms s WHERE s.business_id = $1 AND ${kept('showroom', 's.id')}
     UNION ALL
     SELECT 1 FROM business_reviews br WHERE br.business_id = $1 AND ${kept('business_review', 'br.id')} LIMIT 1`,
    [businessId],
  );
  return rows.length > 0;
}

/** removal_reason of a post or comment its author deleted while a reply under it was still evidence. */
export const AUTHOR_DELETED = 'author_deleted';

/** SQL: removed row `alias` of `type` is due for purge. */
function dueSql(type: RetainedTarget, alias: string): string {
  return `${alias}.removed_at IS NOT NULL
      AND ${alias}.removed_at <= NOW() - make_interval(days => ${REMOVED_CONTENT_RETENTION_DAYS})
      AND ${alias}.removal_reason IS DISTINCT FROM '${PENDING_REVIEW}'
      AND NOT ${heldSql(type, `${alias}.id`)}
      AND NOT ${underReviewSql(type, `${alias}.id`)}`;
}

/** SQL: a deleted account's row that nothing keeps any more. */
function leftoverSql(type: RetainedTarget, alias: string, ownerColumn: string): string {
  return `${alias}.removed_at IS NULL
      AND EXISTS (SELECT 1 FROM users du WHERE du.id = ${alias}.${ownerColumn} AND du.deleted_at IS NOT NULL)
      AND NOT ${retainedSql(type, alias)}`;
}

export interface PurgeResult {
  posts: number; comments: number; messages: number; products: number; business_reviews: number; stories: number;
  leftovers: { posts: number; comments: number; messages: number };
  files: { deleted: number; external: number; failed: number };
}

/** A file reference and the account whose content held it (NB-576). */
interface OwnedRef { ref: string; owner: string | null }
const owned = (refs: string[], owner: unknown): OwnedRef[] =>
  refs.map((ref) => ({ ref, owner: typeof owner === 'string' ? owner : owner == null ? null : String(owner) }));

async function idsOf(db: Queryable, sql: string): Promise<string[]> {
  const { rows } = await db.query(sql);
  return rows.map((r) => String(r.id));
}

/**
 * Deletes posts (with their likes and saves, which have no foreign key) and
 * returns their file references. A post with a kept comment is skipped.
 */
async function deletePosts(db: Queryable, ids: string[], refs: OwnedRef[]): Promise<number> {
  if (!ids.length) return 0;
  const { rows } = await db.query(
    `DELETE FROM posts p WHERE p.id = ANY($1::uuid[])
       AND NOT EXISTS (SELECT 1 FROM comments rc WHERE rc.post_id = p.id AND rc.author_id <> p.author_id AND ${retainedSql('comment', 'rc')})
     RETURNING p.id, p.image_url, p.author_id`,
    [ids],
  );
  const gone = rows.map((r) => String(r.id));
  if (gone.length) {
    await db.query("DELETE FROM likes WHERE target_type = 'post' AND target_id = ANY($1::uuid[])", [gone]);
    await db.query("DELETE FROM saves WHERE target_type = 'post' AND target_id = ANY($1::uuid[])", [gone]);
  }
  for (const r of rows) refs.push(...owned(fileRefsOf('post', r), r.author_id));
  return gone.length;
}

async function deleteComments(db: Queryable, ids: string[], countDown: boolean): Promise<number> {
  if (!ids.length) return 0;
  const { rows } = await db.query('DELETE FROM comments WHERE id = ANY($1::uuid[]) RETURNING id, post_id', [ids]);
  if (countDown) {
    for (const r of rows) await db.query('UPDATE posts SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = $1', [r.post_id]);
  }
  return rows.length;
}

async function deleteMessages(db: Queryable, ids: string[], refs: OwnedRef[]): Promise<number> {
  if (!ids.length) return 0;
  const { rows } = await db.query('DELETE FROM messages WHERE id = ANY($1::uuid[]) RETURNING id, type, content, sender_id', [ids]);
  for (const r of rows) refs.push(...owned(fileRefsOf('message', r), r.sender_id));
  return rows.length;
}

/**
 * Purges what decision 8 allows. One transaction for the rows; files are
 * deleted after commit, except files another kept row still uses (a
 * forwarded chat photo shares its link).
 */
export async function purgeRemovedContent(db: import('pg').Pool = pool): Promise<PurgeResult> {
  const client = await db.connect();
  const refs: OwnedRef[] = [];
  const result: PurgeResult = {
    posts: 0, comments: 0, messages: 0, products: 0, business_reviews: 0, stories: 0,
    leftovers: { posts: 0, comments: 0, messages: 0 }, files: { deleted: 0, external: 0, failed: 0 },
  };
  let purgedTargets: Array<[string, string]> = [];
  try {
    await client.query('BEGIN');
    const limit = `LIMIT ${PURGE_BATCH}`;

    // Removed by a moderator, due, nothing keeps them.
    // A comment goes only once no reply under it is still kept (deleting it would cascade to them).
    const comments = await idsOf(client, `SELECT c.id FROM comments c WHERE ${dueSql('comment', 'c')}
      AND NOT EXISTS (SELECT 1 FROM comments rc WHERE rc.parent_id = c.id AND rc.id <> c.id AND ${ownRetainedSql('comment', 'rc')}
                        AND NOT (${dueSql('comment', 'rc')})) ${limit}`);
    result.comments = await deleteComments(client, comments, false);
    const messages = await idsOf(client, `SELECT m.id FROM messages m WHERE ${dueSql('message', 'm')} ${limit}`);
    result.messages = await deleteMessages(client, messages, refs);
    const posts = await idsOf(client, `SELECT p.id FROM posts p WHERE ${dueSql('post', 'p')} ${limit}`);
    result.posts = await deletePosts(client, posts, refs);

    // Orders point at products: blank the listing, keep the row.
    const { rows: products } = await client.query(
      `SELECT p.id, p.images, p.seller_id FROM products p WHERE p.purged_at IS NULL AND ${dueSql('product', 'p')} ${limit}`,
    );
    if (products.length) {
      for (const r of products) refs.push(...owned(fileRefsOf('product', r), r.seller_id));
      await client.query(
        `UPDATE products SET title = '[removed]', description = NULL, images = NULL, tags = NULL, attributes = NULL,
                purged_at = NOW(), updated_at = NOW()
          WHERE id = ANY($1::uuid[])`,
        [products.map((r) => r.id)],
      );
    }
    result.products = products.length;

    // Business reviews have no removed_at: their removal decision is the clock.
    const { rows: reviews } = await client.query(
      `DELETE FROM business_reviews br
        WHERE br.status = 'hidden'
          AND EXISTS (SELECT 1 FROM moderation_decisions d WHERE d.target_type = 'business_review' AND d.target_id = br.id
                       AND d.purge_after IS NOT NULL AND d.purged_at IS NULL)
          AND NOT ${heldSql('business_review', 'br.id')}
          AND NOT ${underReviewSql('business_review', 'br.id')}
        RETURNING br.id`,
    );
    result.business_reviews = reviews.length;

    // Removed stories. Expired ones that were never removed go with the hourly cleanup (db/cleanupStories.ts).
    const { rows: stories } = await client.query(
      `DELETE FROM stories s WHERE s.id IN (SELECT st.id FROM stories st WHERE ${dueSql('story', 'st')} ${limit})
        RETURNING s.id, s.media_url, s.user_id`,
    );
    for (const r of stories) refs.push(...owned(fileRefsOf('story', r), r.user_id));
    result.stories = stories.length;

    // Leftovers of deleted accounts that no report, hold or appeal keeps any more.
    const leftComments = await idsOf(client, `SELECT c.id FROM comments c WHERE ${leftoverSql('comment', 'c', 'author_id')} ${limit}`);
    result.leftovers.comments = await deleteComments(client, leftComments, true);
    const leftMessages = await idsOf(client, `SELECT m.id FROM messages m WHERE ${leftoverSql('message', 'm', 'sender_id')} ${limit}`);
    result.leftovers.messages = await deleteMessages(client, leftMessages, refs);
    const leftPosts = await idsOf(client, `SELECT p.id FROM posts p WHERE ${leftoverSql('post', 'p', 'author_id')} ${limit}`);
    result.leftovers.posts = await deletePosts(client, leftPosts, refs);

    purgedTargets = [
      ...comments.map((id) => ['comment', id] as [string, string]),
      ...messages.map((id) => ['message', id] as [string, string]),
      ...posts.map((id) => ['post', id] as [string, string]),
      ...products.map((r) => ['product', String(r.id)] as [string, string]),
      ...reviews.map((r) => ['business_review', String(r.id)] as [string, string]),
      ...stories.map((r) => ['story', String(r.id)] as [string, string]),
    ];
    for (const [type, id] of purgedTargets) {
      await client.query(
        'UPDATE moderation_decisions SET purged_at = NOW() WHERE target_type = $1 AND target_id = $2 AND purged_at IS NULL',
        [type, id],
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }

  // A file is deleted only when no remaining row still points at it.
  // Each file goes only if the author of the removed content uploaded it: a
  // post can point at anyone's photo (NB-576).
  const owners = new Map<string, string | null>();
  for (const { ref, owner } of refs) if (!owners.has(ref) || owners.get(ref) === owner) owners.set(ref, owner); else owners.set(ref, null);
  const unique = [...owners.keys()];
  const stillUsed = unique.length
    ? new Set((await db.query(
      `SELECT content AS ref FROM messages WHERE content = ANY($1::text[])
        UNION SELECT image_url FROM posts WHERE image_url = ANY($1::text[])
        UNION SELECT media_url FROM stories WHERE media_url = ANY($1::text[])`,
      [unique],
    )).rows.map((r) => String(r.ref)))
    : new Set<string>();
  const toDelete = unique.filter((r) => !stillUsed.has(r));
  if (toDelete.length) result.files = await deleteStoredFiles(toDelete, { owners });

  const total = result.posts + result.comments + result.messages + result.products + result.business_reviews + result.stories
    + result.leftovers.posts + result.leftovers.comments + result.leftovers.messages;
  if (total > 0) {
    logger.info({ ...result }, 'moderation purge: removed content past its retention deleted');
    await auditLog({
      actor_id: null, actor_email: null, action: 'moderation.purge', entity_type: 'moderation', entity_id: null,
      metadata: { ...result, retention_days: REMOVED_CONTENT_RETENTION_DAYS },
    });
  }
  return result;
}
