/**
 * lib/accountData.ts — "Download my data" and "Delete my account".
 *
 * Owner decision (2026-10-15): deleting an account anonymizes it instead of
 * removing the users row. Personal content is deleted; orders, payments,
 * commissions and the wallet ledger stay for accounting and disputes with the
 * person's identity removed. See docs/decisions/account-deletion-decisions.md.
 *
 * Changed by DECISIONS 2026-12-09 (decision 8): posts, comments and chat
 * messages that a moderator removed, that are reported, under appeal or
 * under an evidence hold are kept (with the author's name copies cleared)
 * until the moderation purge (lib/moderationRetention.ts) deletes them;
 * everything else is erased at once.
 */
import type { PoolClient } from 'pg';
import pool from '../db/pool';
import { heldSql, retainedSql, type RetainedTarget } from './moderationRetention';
import { DELETE_TABLES, EXPORT_TABLES } from './userDataMap';

type Queryable = Pick<PoolClient, 'query'>;

// What is exported and deleted is listed, with reasons, in lib/userDataMap.ts (audit NB-037).
/** Content that may be evidence: [table, owner column, retention target]. Kept rows are skipped on deletion. */
const RETAINED_TABLES: Record<string, { owner: string; type: RetainedTarget }> = {
  posts: { owner: 'author_id', type: 'post' },
  comments: { owner: 'author_id', type: 'comment' },
  messages: { owner: 'sender_id', type: 'message' },
  stories: { owner: 'user_id', type: 'story' },
};

/** SQL filter for `alias` in `table`: the row is not kept as evidence (true for other tables). */
function notRetained(table: string, alias: string): string {
  const kept = RETAINED_TABLES[table];
  return kept ? `NOT ${retainedSql(kept.type, alias)}` : 'TRUE';
}

/**
 * Orders in these states are finished; anything else blocks deletion. An
 * `expired` direct order (no payment confirmed within 7 days, a final state,
 * routes/directOrders.ts) is finished too, unless the buyer reported a
 * payment (payment_reported_at): the seller never confirmed it, so the money
 * may still need sorting out and it blocks like an open order.
 */
const SETTLED_ORDER_STATUSES = ['completed', 'cancelled', 'refunded', 'payment_failed'];

/**
 * The seller's payment details, keys and connections to other services, and
 * the addresses visitors left on their websites (DECISIONS 2026-12-23, part 2).
 * Nothing needs them once the account is gone, and the rows would otherwise
 * stay, because the business and website rows do: [table, SQL condition].
 */
const BUSINESS_CONNECTIONS: Array<[string, string]> = [
  ...['business_payment_accounts', 'business_api_keys', 'business_webhooks'].map((table): [string, string] =>
    [table, 't.business_id IN (SELECT id FROM businesses WHERE owner_id = $1)']),
  ...['external_health_records', 'external_data_sources', 'showroom_newsletter_signups'].map((table): [string, string] =>
    [table, 't.showroom_id IN (SELECT id FROM showrooms WHERE owner_id = $1)']),
];

const SAFE_IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

async function tableExists(db: Queryable, table: string): Promise<boolean> {
  const { rows } = await db.query('SELECT to_regclass($1) IS NOT NULL AS ok', [`public.${table}`]);
  return Boolean(rows[0]?.ok);
}

function assertIdentifier(name: string): void {
  if (!SAFE_IDENTIFIER.test(name)) throw new Error(`Unsafe identifier: ${name}`);
}

/** Rows per list in an export; a longer list is cut and named in export_notes.truncated. */
export const EXPORT_ROW_LIMIT = 10000;
/** Exported by their own queries below (orders as buyer or seller; the wallet and its ledger). */
const SPECIAL_EXPORT = new Set(['orders', 'wallets']);

export async function exportAccountData(userId: string): Promise<Record<string, unknown>> {
  const { rows: users } = await pool.query(
    `SELECT id, email, full_name, role, provider, is_verified, created_at, updated_at,
            referral_code, referred_by, telegram_notifications, last_seen, onboarding_mode
       FROM users WHERE id = $1`,
    [userId],
  );
  const data: Record<string, unknown> = { exported_at: new Date().toISOString(), account: users[0] ?? null };
  const truncated: string[] = [];
  for (const [table, column, columns] of EXPORT_TABLES) {
    if (SPECIAL_EXPORT.has(table)) continue;
    assertIdentifier(table); assertIdentifier(column);
    columns?.forEach(assertIdentifier);
    if (!(await tableExists(pool, table))) continue;
    // A table listed twice (two owner columns) gets one key per column.
    const key = EXPORT_TABLES.filter(([t]) => t === table).length > 1 ? `${table}_by_${column}` : table;
    const { rows } = await pool.query(
      `SELECT ${columns ? columns.join(', ') : '*'} FROM ${table} WHERE ${column} = $1 LIMIT ${EXPORT_ROW_LIMIT + 1}`,
      [userId],
    );
    if (rows.length > EXPORT_ROW_LIMIT) { truncated.push(key); rows.length = EXPORT_ROW_LIMIT; }
    data[key] = rows;
  }
  const { rows: orders } = await pool.query(
    `SELECT * FROM orders WHERE buyer_id = $1 OR seller_id = $1 ORDER BY created_at DESC LIMIT ${EXPORT_ROW_LIMIT + 1}`,
    [userId],
  );
  if (orders.length > EXPORT_ROW_LIMIT) { truncated.push('orders'); orders.length = EXPORT_ROW_LIMIT; }
  data.orders = orders;
  const { rows: wallet } = await pool.query('SELECT * FROM wallets WHERE user_id = $1', [userId]);
  data.wallet = wallet[0] ?? null;
  data.wallet_transactions = wallet[0]
    ? (await pool.query(`SELECT * FROM wallet_transactions WHERE wallet_id = $1 ORDER BY created_at DESC LIMIT ${EXPORT_ROW_LIMIT}`, [wallet[0].id])).rows
    : [];
  // Lists cut at EXPORT_ROW_LIMIT are named here, so the person knows to ask for the rest (NB-037).
  data.export_notes = {
    row_limit_per_list: EXPORT_ROW_LIMIT,
    truncated,
    more: truncated.length ? 'Some lists were longer than the limit; ask support for a full copy.' : null,
  };
  return data;
}

export type DeletionBlock = { code: 'WALLET_BALANCE' | 'OPEN_ORDERS'; message: string };

/** Returns why the account cannot be deleted yet, or null when it can. */
export async function deletionBlocker(userId: string, db: Queryable = pool): Promise<DeletionBlock | null> {
  const { rows: wallet } = await db.query('SELECT balance FROM wallets WHERE user_id = $1', [userId]);
  if (wallet[0] && parseFloat(wallet[0].balance as string) > 0) {
    return { code: 'WALLET_BALANCE', message: 'Withdraw your wallet balance before deleting your account.' };
  }
  const { rows: open } = await db.query(
    `SELECT COUNT(*)::int AS n FROM orders
      WHERE (buyer_id = $1 OR seller_id = $1) AND status <> ALL($2::text[])
        AND NOT (status = 'expired' AND payment_reported_at IS NULL)`,
    [userId, SETTLED_ORDER_STATUSES],
  );
  if ((open[0]?.n ?? 0) > 0) {
    return { code: 'OPEN_ORDERS', message: 'Finish or cancel your open orders before deleting your account.' };
  }
  return null;
}

/**
 * Columns that hold files the person uploaded: [table, owner column, file column, extra filter].
 * Their files are deleted from storage after the account is anonymized (audit F-014).
 */
const FILE_COLUMNS: Array<[string, string, string, string?]> = [
  ['verification_requests', 'user_id', 'selfie_url'],
  ['verification_requests', 'user_id', 'id_document_url'],
  ['user_profiles', 'user_id', 'avatar_url'],
  ['user_profiles', 'user_id', 'cover_url'],
  ['user_profiles', 'user_id', 'business_logo_url'],
  ['user_profiles', 'user_id', 'business_cover_url'],
  ['posts', 'author_id', 'image_url'],
  ['stories', 'user_id', 'media_url'],
  ['messages', 'sender_id', 'content', "type IN ('image','file')"],
  ['job_applications', 'applicant_id', 'resume_url'],
];

async function columnExists(db: Queryable, table: string, column: string): Promise<boolean> {
  const { rows } = await db.query(
    `SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = $1 AND column_name = $2`,
    [table, column],
  );
  return rows.length > 0;
}

/** References (private refs or public URLs) to every file the person uploaded. */
export async function collectUserFileRefs(db: Queryable, userId: string): Promise<string[]> {
  const refs: string[] = [];
  for (const [table, owner, column, filter] of FILE_COLUMNS) {
    assertIdentifier(table); assertIdentifier(owner); assertIdentifier(column);
    if (!(await columnExists(db, table, column))) continue;
    // Files of content kept as evidence stay until the moderation purge deletes them.
    const { rows } = await db.query(
      `SELECT t.${column} AS ref FROM ${table} t
        WHERE t.${owner} = $1 AND t.${column} IS NOT NULL${filter ? ` AND ${filter}` : ''} AND ${notRetained(table, 't')}`,
      [userId],
    );
    for (const { ref } of rows as Array<{ ref: unknown }>) if (typeof ref === 'string' && ref) refs.push(ref);
  }
  return [...new Set(refs)];
}

/**
 * Anonymizes the account inside the caller's transaction. Keeps the users row
 * (orders, wallets and commissions reference it) but removes every identifier.
 * Returns the person's file references; the caller deletes those files from
 * storage only after the transaction commits (see lib/storedFiles.ts).
 */
export async function anonymizeAccount(db: Queryable, userId: string): Promise<string[]> {
  const fileRefs = await collectUserFileRefs(db, userId);
  // Product ratings are recomputed for anything this user reviewed.
  const { rows: reviewed } = await db.query('SELECT DISTINCT product_id FROM reviews WHERE reviewer_id = $1', [userId]);
  await db.query('DELETE FROM reviews WHERE reviewer_id = $1', [userId]);
  for (const { product_id } of reviewed) {
    await db.query(
      `UPDATE products SET average_rating = COALESCE((SELECT AVG(rating) FROM reviews WHERE product_id = $1), 0),
              review_count = (SELECT COUNT(*) FROM reviews WHERE product_id = $1) WHERE id = $1`,
      [product_id],
    );
  }

  // Kept content loses the copies of the author's name and photo it carries.
  await db.query(
    `UPDATE posts t SET author_name = NULL, author_avatar = NULL WHERE t.author_id = $1 AND ${retainedSql('post', 't')}`, [userId],
  );
  await db.query(
    `UPDATE comments t SET author_name = NULL, author_avatar = NULL WHERE t.author_id = $1 AND ${retainedSql('comment', 't')}`, [userId],
  );
  await db.query(`UPDATE messages t SET sender_name = NULL WHERE t.sender_id = $1 AND ${retainedSql('message', 't')}`, [userId]);

  // Business reviews: deleted unless reported, held or decided on (kept for the moderation purge), then
  // the businesses' ratings are recalculated (NB-037).
  if (await tableExists(db, 'business_reviews')) {
    const { rows: gone } = await db.query(
      `DELETE FROM business_reviews br WHERE br.reviewer_id = $1
          AND NOT ${heldSql('business_review', 'br.id')}
          AND NOT EXISTS (SELECT 1 FROM reports r WHERE r.target_type = 'business_review' AND r.target_id = br.id AND r.status IN ('pending','reviewed'))
          AND NOT EXISTS (SELECT 1 FROM moderation_decisions d WHERE d.target_type = 'business_review' AND d.target_id = br.id)
        RETURNING br.business_id`,
      [userId],
    );
    for (const businessId of new Set((gone as Array<{ business_id: string }>).map((r) => r.business_id))) {
      await db.query(
        `UPDATE businesses SET
           average_rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM business_reviews WHERE business_id = $1 AND status = 'visible'), 0),
           review_count = (SELECT COUNT(*) FROM business_reviews WHERE business_id = $1 AND status = 'visible')
         WHERE id = $1`,
        [businessId],
      );
    }
  }
  // Pending bids go; accepted or rejected ones stay for the task owner, without the bidder's name.
  if (await tableExists(db, 'task_bids')) {
    await db.query(`DELETE FROM task_bids WHERE bidder_id = $1 AND status = 'pending'`, [userId]);
    await db.query('UPDATE task_bids SET bidder_name = NULL WHERE bidder_id = $1', [userId]);
  }
  // Listings the person published stop being offered; enrolments, tickets, applications and payments point at them.
  const unlist: Array<[string, string]> = [
    ['courses', `UPDATE courses SET is_published = FALSE, updated_at = NOW() WHERE creator_id = $1 AND is_published`],
    ['events', `UPDATE events SET status = 'cancelled', updated_at = NOW() WHERE organizer_id = $1 AND status IN ('draft','published')`],
    ['jobs', `UPDATE jobs SET status = 'closed', updated_at = NOW() WHERE poster_id = $1 AND status IN ('open','draft')`],
    ['tasks', `UPDATE tasks SET status = 'cancelled', updated_at = NOW() WHERE requester_id = $1 AND status = 'open'`],
  ];
  for (const [table, sql] of unlist) if (await tableExists(db, table)) await db.query(sql, [userId]);

  for (const [table, column] of DELETE_TABLES) {
    assertIdentifier(table); assertIdentifier(column);
    if (!(await tableExists(db, table))) continue;
    // Removed, reported, appealed or held content stays until the purge (decision 8).
    await db.query(`DELETE FROM ${table} t WHERE t.${column} = $1 AND ${notRetained(table, 't')}`, [userId]);
  }

  // Audit logs stay for their year (security records), but without the person's email address
  // (retention schedule gap, NB-089). The account id and the network data stay until the row expires.
  if (await tableExists(db, 'audit_logs')) {
    await db.query('UPDATE audit_logs SET actor_email = NULL WHERE actor_id = $1 AND actor_email IS NOT NULL', [userId]);
  }

  // Seller presence is unlisted, not deleted: past orders point at these rows.
  // The business page is hidden by users.deleted_at (lib/siteVisibility.ts ownerActiveSql).
  await db.query(`UPDATE products SET status = 'draft' WHERE seller_id = $1`, [userId]);
  await db.query(`UPDATE showrooms SET status = 'archived' WHERE owner_id = $1`, [userId]);
  await db.query('UPDATE coupons SET is_active = FALSE WHERE seller_id = $1', [userId]);
  await db.query(
    `UPDATE businesses SET business_contact_email = NULL, business_contact_phone = NULL, business_address = NULL,
            pickup_address = NULL, latitude = NULL, longitude = NULL
      WHERE owner_id = $1`,
    [userId],
  );
  for (const [table, condition] of BUSINESS_CONNECTIONS) {
    assertIdentifier(table);
    if (await tableExists(db, table)) await db.query(`DELETE FROM ${table} t WHERE ${condition}`, [userId]);
  }
  await db.query(
    `UPDATE profile_partnerships SET status = 'terminated'
      WHERE (profile_owner_id = $1 OR business_owner_id = $1) AND status IN ('pending','active')`,
    [userId],
  );

  // Orders stay for accounting; the buyer's contact details (and trip or parcel places, Transport audit;
  // the area, job, site and property details, Construction audit; a learner's name, age and date of birth,
  // often a child's, and a gift recipient's name, audit batch 28) do not.
  await db.query(
    `UPDATE orders SET buyer_name = NULL, buyer_phone = NULL, buyer_email = NULL, delivery_address = NULL, notes = NULL,
                      transport_details = NULL, job_details = NULL,
                      learner_name = NULL, learner_age = NULL, learner_birth_date = NULL, gift_recipient_name = NULL
      WHERE buyer_id = $1`,
    [userId],
  );

  await db.query(
    `UPDATE users SET
        email = 'deleted-' || id || '@deleted.invalid',
        password_hash = NULL, full_name = NULL, provider_id = NULL,
        otp_code = NULL, otp_expires = NULL, reset_token = NULL, reset_expires = NULL,
        referral_code = NULL, telegram_chat_id = NULL, telegram_notifications = FALSE,
        is_banned = TRUE, ban_reason = 'account_deleted', banned_at = NOW(),
        deleted_at = NOW(), updated_at = NOW()
      WHERE id = $1`,
    [userId],
  );
  return fileRefs;
}
