/**
 * migrate122.js — indexes for showroom and business search (audit NB-084).
 *
 * GET /api/search computed to_tsvector() over every published showroom's title
 * and description on each request, and matched showrooms, owner names and
 * businesses with ILIKE '%term%', which no B-tree index can serve. Every
 * search therefore read whole tables, and got slower as they grew.
 *
 * 1. An expression GIN index on exactly the showroom text vector the query
 *    uses, so the full-text match is an index lookup.
 * 2. Trigram GIN indexes (pg_trgm, enabled by migrate71) on the columns the
 *    search matches with ILIKE: showroom title and description, profile
 *    display name, and the five business columns. With every branch of an OR
 *    indexed, Postgres combines them (BitmapOr) instead of scanning.
 *
 * Built CONCURRENTLY, so tables stay writable on a live database; that cannot
 * run in a transaction, so each index is its own statement. An index left
 * INVALID by an interrupted earlier run is dropped and built again.
 * Idempotent. Rollback: DROP INDEX CONCURRENTLY IF EXISTS <each name below>;
 * search keeps working without them, only slower.
 */
const INDEXES = [
  ['idx_showrooms_search_fts', 'showrooms', `USING GIN (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, '')))`],
  ['idx_showrooms_title_trgm', 'showrooms', 'USING GIN (title gin_trgm_ops)'],
  ['idx_showrooms_description_trgm', 'showrooms', 'USING GIN (description gin_trgm_ops)'],
  ['idx_user_profiles_display_name_trgm', 'user_profiles', 'USING GIN (display_name gin_trgm_ops)'],
  ['idx_businesses_name_trgm', 'businesses', 'USING GIN (business_name gin_trgm_ops)'],
  ['idx_businesses_category_trgm', 'businesses', 'USING GIN (business_category gin_trgm_ops)'],
  ['idx_businesses_main_category_trgm', 'businesses', 'USING GIN (business_main_category gin_trgm_ops)'],
  ['idx_businesses_type_trgm', 'businesses', 'USING GIN (business_type gin_trgm_ops)'],
  ['idx_businesses_description_trgm', 'businesses', 'USING GIN (business_description gin_trgm_ops)'],
];

module.exports = async function migrate122(pool) {
  await pool.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');
  for (const [name, table, definition] of INDEXES) {
    const { rows: [existing] } = await pool.query(
      `SELECT i.indisvalid AS valid FROM pg_class c JOIN pg_index i ON i.indexrelid = c.oid
        WHERE c.relname = $1 AND c.relkind = 'i'`,
      [name],
    );
    if (existing && existing.valid) continue;
    if (existing) await pool.query(`DROP INDEX CONCURRENTLY IF EXISTS ${name}`);
    await pool.query(`CREATE INDEX CONCURRENTLY IF NOT EXISTS ${name} ON ${table} ${definition}`);
  }
  console.log('✅ migrate122: search indexes for showrooms, owner names and businesses');
};

module.exports.INDEXES = INDEXES;
