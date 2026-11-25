/**
 * migrate92.js - Business type picker: main category, subcategory and type.
 *
 * Owner request 2026-11-25 (project-brain/DECISIONS.md): Business Create uses
 * the 10 Showroom Studio categories, split into subcategories holding their
 * 30 business types each (frontend-next/lib/businessTaxonomy.ts).
 *
 * Adds businesses.business_main_category, business_subcategory and
 * business_type. business_category keeps its older 9-value meaning (shop,
 * course…) so existing screens keep working; this only fills the new main
 * category for businesses that have none, from that older value (or from a
 * Studio category name already stored there). Subcategory and type stay empty:
 * owners choose them the next time they edit.
 *
 * Additive and idempotent: a second run finds nothing to fill. Rollback is
 * dropping the three columns; nothing else reads them yet.
 */
const FROM_LEGACY = {
  shop: 'Business & Commerce',
  course: 'Education',
  service: 'Professional Services',
  restaurant: 'Food & Beverage',
  portfolio: 'Professional Services',
  event: 'Hospitality & Tourism',
  realestate: 'Business & Commerce',
  health: 'Health & Medical',
  other: 'Business & Commerce',
};
const MAIN_CATEGORIES = [
  'Business & Commerce', 'Health & Medical', 'Food & Beverage', 'Construction & Trade',
  'Transport & Logistics', 'Education', 'Professional Services', 'Agriculture & Farming',
  'Hospitality & Tourism', 'Beauty & Personal Care',
];

module.exports = async function migrate92(pool) {
  await pool.query(`
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS business_main_category TEXT;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS business_subcategory TEXT;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS business_type TEXT;
    CREATE INDEX IF NOT EXISTS idx_businesses_main_category ON businesses(business_main_category);
  `);
  const pairs = [...Object.entries(FROM_LEGACY), ...MAIN_CATEGORIES.map((c) => [c, c])];
  const { rowCount } = await pool.query(
    `UPDATE businesses b
        SET business_main_category = m.main
       FROM unnest($1::text[], $2::text[]) AS m(legacy, main)
      WHERE b.business_main_category IS NULL AND b.business_category = m.legacy`,
    [pairs.map((p) => p[0]), pairs.map((p) => p[1])],
  );
  console.log(`✅ migrate92: business type columns ready; main category filled on ${rowCount} business(es)`);
};
module.exports.FROM_LEGACY = FROM_LEGACY;
