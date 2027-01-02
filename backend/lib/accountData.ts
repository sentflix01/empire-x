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
import { clientOrder } from './clientOrder';
import { retainedSql, type RetainedTarget } from './moderationRetention';
import { isEnabled } from './featureFlags';
import { ERASE_SHOP_FLAG, eraseShop } from './shopErasure';

type Queryable = Pick<PoolClient, 'query'>;

/** Tables whose rows are the user's own content: [table, owner column]. */
const EXPORT_TABLES: Array<[string, string]> = [
  ['user_profiles', 'user_id'],
  ['owner_credentials', 'user_id'],
  ['user_phones', 'user_id'],
  ['posts', 'author_id'],
  ['comments', 'author_id'],
  ['likes', 'user_id'],
  ['stories', 'user_id'],
  ['follows', 'follower_id'],
  ['follow_requests', 'requester_id'],
  ['location_sharing', 'user_id'],
  ['location_sharing_friends', 'user_id'],
  ['saves', 'user_id'],
  ['wishlists', 'user_id'],
  ['price_alerts', 'user_id'],
  ['cart_items', 'user_id'],
  ['reviews', 'reviewer_id'],
  ['messages', 'sender_id'],
  ['notifications', 'user_id'],
  ['poll_votes', 'user_id'],
  ['point_transactions', 'user_id'],
  ['verification_requests', 'user_id'],
  ['businesses', 'owner_id'],
  ['showrooms', 'owner_id'],
  ['showroom_versions', 'owner_id'],
  ['products', 'seller_id'],
  ['coupons', 'seller_id'],
  ['profile_partnerships', 'profile_owner_id'],
  ['return_requests', 'buyer_id'],
  ['waiting_list_entries', 'user_id'],
  ['loyalty_cards', 'user_id'],
  ['memberships', 'user_id'],
  ['uploaded_files', 'owner_id'],
];

/**
 * The rest of a shop, by business: [table, columns left out]. Deleting the
 * account erases it, so the download must hold it first (DECISIONS 2026-12-23,
 * part 4). Keys and gift card code hashes are secrets and stay out.
 */
const EXPORT_SHOP_TABLES: Array<[string, string[]]> = [
  ['room_types', []], ['tours', []], ['classes', []], ['appointment_services', []], ['appointment_staff', []],
  ['availability_rules', []], ['business_delivery_zones', []], ['business_quick_replies', []],
  ['business_payment_accounts', []], ['business_details', []], ['gift_offers', []], ['gift_codes', ['code_hash']],
];

/** Content removed on deletion: [table, owner column]. Order matters only for readability. */
const DELETE_TABLES: Array<[string, string]> = [
  ['posts', 'author_id'],
  ['comments', 'author_id'],
  ['likes', 'user_id'],
  ['stories', 'user_id'],
  ['story_comments', 'author_id'],
  ['story_reactions', 'user_id'],
  ['story_views', 'viewer_id'],
  ['follows', 'follower_id'],
  ['follows', 'followed_id'],
  ['follow_requests', 'requester_id'],
  ['follow_requests', 'owner_id'],
  ['blocks', 'blocker_id'],
  ['blocks', 'blocked_id'],
  ['saves', 'user_id'],
  ['wishlists', 'user_id'],
  ['price_alerts', 'user_id'],
  ['cart_items', 'user_id'],
  ['push_subscriptions', 'user_id'],
  ['notifications', 'user_id'],
  ['poll_votes', 'user_id'],
  ['dismissed_suggestions', 'requester_id'],
  ['dismissed_suggestions', 'target_id'],
  ['verification_requests', 'user_id'],
  ['point_transactions', 'user_id'],
  ['live_locations', 'user_id'],
  ['location_sharing_friends', 'user_id'],
  ['location_sharing_friends', 'friend_id'],
  ['location_sharing', 'user_id'],
  ['messages', 'sender_id'],
  ['conversation_participants', 'user_id'],
  ['showroom_versions', 'owner_id'],
  ['waiting_list_entries', 'user_id'],
  ['loyalty_cards', 'user_id'],
  ['memberships', 'user_id'],
  ['user_phones', 'user_id'],
  ['owner_credentials', 'user_id'],
  ['user_profiles', 'user_id'],
];

/** Content that may be evidence: [table, owner column, retention target]. Kept rows are skipped on deletion. */
const RETAINED_TABLES: Record<string, { owner: string; type: RetainedTarget }> = {
  posts: { owner: 'author_id', type: 'post' },
  comments: { owner: 'author_id', type: 'comment' },
  messages: { owner: 'sender_id', type: 'message' },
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
 * A membership the business confirmed as paid stays a `paid` order until its
 * time ends, up to 12 months. The member owes nothing and cannot cancel it, so
 * it must not keep them from deleting their account ($1 = the person). It
 * still blocks the seller. anonymizeAccount() completes these orders.
 */
export const PAID_MEMBERSHIP_OF_BUYER_SQL =
  "(buyer_id = $1 AND seller_id IS DISTINCT FROM $1 AND product_type = 'membership' AND payment_confirmed_at IS NOT NULL AND status IN ('paid','confirmed'))";

/**
 * The seller's payment details, keys and connections to other services, and
 * the addresses visitors left on their websites (DECISIONS 2026-12-23, part 2).
 * Nothing needs them once the account is gone, and the rows would otherwise
 * stay, because the business and website rows do: [table, SQL condition].
 */
const BUSINESS_CONNECTIONS: Array<[string, string]> = [
  ...['business_payment_accounts', 'business_details', 'business_api_keys', 'business_webhooks', 'loyalty_cards', 'memberships'].map((table): [string, string] =>
    [table, 't.business_id IN (SELECT id FROM businesses WHERE owner_id = $1)']),
  ...['external_health_records', 'external_data_sources', 'showroom_newsletter_signups', 'waiting_list_entries'].map((table): [string, string] =>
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

export async function exportAccountData(userId: string): Promise<Record<string, unknown>> {
  const { rows: users } = await pool.query(
    `SELECT id, email, full_name, role, provider, is_verified, created_at, updated_at,
            referral_code, referred_by, telegram_notifications, last_seen, onboarding_mode, language
       FROM users WHERE id = $1`,
    [userId],
  );
  const data: Record<string, unknown> = { exported_at: new Date().toISOString(), account: users[0] ?? null };
  for (const [table, column] of EXPORT_TABLES) {
    assertIdentifier(table); assertIdentifier(column);
    if (!(await tableExists(pool, table))) continue;
    const { rows } = await pool.query(`SELECT * FROM ${table} WHERE ${column} = $1 LIMIT 10000`, [userId]);
    data[table] = rows;
  }
  for (const [table, secret] of EXPORT_SHOP_TABLES) {
    assertIdentifier(table);
    if (!(await tableExists(pool, table))) continue;
    const { rows } = await pool.query(
      `SELECT to_jsonb(t) - $2::text[] AS row FROM ${table} t
        WHERE t.business_id IN (SELECT id FROM businesses WHERE owner_id = $1) LIMIT 10000`, [userId, secret]);
    data[table] = rows.map((r) => r.row);
  }
  // A guest's order codes would let the seller open the buyer's private order link. The language is the buyer's own data.
  const { rows: orders } = await pool.query<Record<string, unknown>>(
    'SELECT * FROM orders WHERE buyer_id = $1 OR seller_id = $1 ORDER BY created_at DESC LIMIT 10000',
    [userId],
  );
  data.orders = orders.map((order) => (order.buyer_id === userId ? { ...clientOrder(order), buyer_language: order.buyer_language } : clientOrder(order)));
  const { rows: wallet } = await pool.query('SELECT * FROM wallets WHERE user_id = $1', [userId]);
  data.wallet = wallet[0] ?? null;
  data.wallet_transactions = wallet[0]
    ? (await pool.query('SELECT * FROM wallet_transactions WHERE wallet_id = $1 ORDER BY created_at DESC LIMIT 10000', [wallet[0].id])).rows
    : [];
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
        AND NOT (status = 'expired' AND payment_reported_at IS NULL)
        AND NOT ${PAID_MEMBERSHIP_OF_BUYER_SQL}`,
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
 * The person's files are queued in the same transaction; after the commit the
 * caller runs finishErasure() (lib/accountErasure.ts), which deletes them.
 */
export async function anonymizeAccount(db: Queryable, userId: string): Promise<void> {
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

  // The memberships rows go below; without this their orders would stay open for the seller for ever.
  await db.query(`UPDATE orders SET status = 'completed', updated_at = NOW() WHERE ${PAID_MEMBERSHIP_OF_BUYER_SQL}`, [userId]);

  for (const [table, column] of DELETE_TABLES) {
    assertIdentifier(table); assertIdentifier(column);
    if (!(await tableExists(db, table))) continue;
    // Removed, reported, appealed or held content stays until the purge (decision 8).
    await db.query(`DELETE FROM ${table} t WHERE t.${column} = $1 AND ${notRetained(table, 't')}`, [userId]);
  }

  // Seller presence is unlisted first; eraseShop() below then deletes or empties it.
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
  const eraseShopNow = await isEnabled(ERASE_SHOP_FLAG);
  const shopState = eraseShopNow ? await eraseShop(db, userId) : 'kept';
  await db.query(
    `INSERT INTO account_erasures (user_id, shop_state) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET shop_state = EXCLUDED.shop_state, updated_at = NOW()`,
    [userId, shopState],
  );
  await db.query(
    `INSERT INTO account_erasure_files (user_id, ref)
     SELECT $1::uuid, unnest($2::text[])${eraseShopNow ? ' UNION SELECT $1::uuid, url FROM uploaded_files WHERE owner_id = $1' : ''}
     ON CONFLICT DO NOTHING`,
    [userId, fileRefs],
  );
  await db.query(
    `UPDATE profile_partnerships SET status = 'terminated'
      WHERE (profile_owner_id = $1 OR business_owner_id = $1) AND status IN ('pending','active')`,
    [userId],
  );

  // Orders stay for accounting; the buyer's contact details (and trip or parcel places, Transport audit;
  // the area, job, site and property details, Construction audit) do not.
  await db.query(
    `UPDATE orders SET buyer_name = NULL, buyer_phone = NULL, buyer_email = NULL, delivery_address = NULL, notes = NULL,
                      transport_details = NULL, job_details = NULL, buyer_language = NULL
      WHERE buyer_id = $1`,
    [userId],
  );

  await db.query(
    `UPDATE users SET
        email = 'deleted-' || id || '@deleted.invalid',
        password_hash = NULL, full_name = NULL, provider_id = NULL,
        otp_code = NULL, otp_expires = NULL, reset_token = NULL, reset_expires = NULL,
        referral_code = NULL, telegram_chat_id = NULL, telegram_notifications = FALSE, language = NULL,
        is_banned = TRUE, ban_reason = 'account_deleted', banned_at = NOW(),
        deleted_at = NOW(), updated_at = NOW()
      WHERE id = $1`,
    [userId],
  );
}
