/**
 * migrate128.js — indexes for foreign keys on tables that grow (audit NB-308).
 *
 * Postgres indexes the parent side of a foreign key, not the child side. Without
 * one, deleting a parent row (or a query such as "messages by this sender" in
 * the account export and deletion) reads the whole child table.
 *
 * Nullable columns get a partial index (WHERE col IS NOT NULL): most orders have
 * no gift offer, so those indexes stay almost empty and cost little to keep.
 * Not indexed, on purpose: columns that only name the staff member who acted,
 * and features that are off. test/db/foreignKeyIndexes.db.test.js holds that
 * list and fails when a new foreign key is neither indexed nor listed.
 *
 * Built CONCURRENTLY, one statement each, so tables stay writable. An index left
 * INVALID by an interrupted run is dropped and built again. Idempotent.
 * Rollback: DROP INDEX CONCURRENTLY IF EXISTS idx_fk_<table>_<column>; nothing
 * depends on them.
 */
const REQUIRED = {
  messages: ['sender_id'],
  story_views: ['viewer_id'], story_reactions: ['user_id'], story_comments: ['author_id'],
  comment_reactions: ['user_id'], poll_votes: ['user_id'], post_hidden: ['post_id'],
  reports: ['reporter_id'],
  dismissed_suggestions: ['target_id'], user_mutes: ['muted_id'], user_restricts: ['restricted_id'],
  message_hidden: ['message_id'], saved_messages: ['message_id'], pinned_messages: ['message_id', 'pinned_by'],
  cart_items: ['product_id', 'variant_id'], wishlists: ['product_id'],
  order_inventory_reservations: ['product_id'], order_variant_reservations: ['variant_id'],
  order_items: ['product_id', 'variant_id'],
  orders: ['business_id', 'showroom_id', 'product_id', 'variant_id', 'coupon_id', 'profile_owner_id', 'profile_partnership_id',
    'delivery_zone_id', 'appointment_service_id', 'gift_offer_id'],
  products: ['showroom_id', 'variant_of'],
  reviews: ['order_id'], business_reviews: ['order_id'],
  profile_partnerships: ['business_id'], profile_owner_commissions: ['business_owner_id', 'partnership_id'], profile_owner_payouts: ['partnership_id'],
  subscription_payments: ['user_id', 'draft_id'],
  business_deletion_requests: ['business_id', 'owner_id'],
  publish_acknowledgements: ['user_id'],
  gift_offers: ['service_id'], gift_codes: ['offer_id'],
  evidence_holds: ['report_id'], live_locations: ['user_id'], users: ['referred_by'],
};

module.exports = async function migrate128(pool) {
  let built = 0;
  for (const [table, columns] of Object.entries(REQUIRED)) {
    for (const column of columns) {
      const name = `idx_fk_${table}_${column}`;
      const { rows: [state] } = await pool.query(
        `SELECT a.attnotnull AS required,
                (SELECT i.indisvalid FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
                  WHERE c.relname = $3 AND c.relnamespace = t.relnamespace) AS valid
           FROM pg_class t JOIN pg_attribute a ON a.attrelid = t.oid AND a.attname = $2 AND NOT a.attisdropped
          WHERE t.relname = $1 AND t.relkind = 'r' AND t.relnamespace = current_schema()::regnamespace`,
        [table, column, name],
      );
      if (!state) throw new Error(`migrate128: ${table}.${column} does not exist`);
      if (state.valid === true) continue;
      if (state.valid === false) await pool.query(`DROP INDEX CONCURRENTLY IF EXISTS ${name}`);
      await pool.query(`CREATE INDEX CONCURRENTLY IF NOT EXISTS ${name} ON ${table} (${column})${state.required ? '' : ` WHERE ${column} IS NOT NULL`}`);
      built += 1;
    }
  }
  console.log(`✅ migrate128: ${built} foreign-key index(es) built`);
};
