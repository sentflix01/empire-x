/**
 * lib/shopErasure.ts — erases a deleted account's website, products and
 * business page (DECISIONS 2026-12-23, part 3).
 *
 *   Deleted  websites; products, rooms, tours, classes and services nobody
 *            ordered; staff, opening times, delivery zones, quick replies.
 *   Emptied  the business (its name stays for buyers and our team) and
 *            anything a past order points at. Orders keep their own title and
 *            price.
 *   Kept     orders, reviews customers wrote, gift cards, delivery tracking,
 *            billing records; and a reported, removed or held website or
 *            product until its case ends. Then the job runs this again.
 *
 * Runs inside the caller's transaction, after the account's own posts are
 * deleted. Safe to run again. Photos are deleted by lib/accountErasure.ts.
 */
import type { PoolClient } from 'pg';
import { caseOpenSql } from './moderationRetention';

type Queryable = Pick<PoolClient, 'query'>;

/** Switch for erasing the shop. Off: hidden as before, nothing in it is erased. */
export const ERASE_SHOP_FLAG = 'account_deletion_erase_shop';

const MY_BUSINESSES = '(SELECT id FROM businesses WHERE owner_id = $1)';

/** Bookable listings: [table, order column, SET list that empties one]. */
const LISTINGS: Array<[string, string, string]> = [
  ['room_types', 'room_type_id', "name = 'Deleted listing', description = NULL, photo_url = NULL, active = FALSE"],
  ['tours', 'tour_id', "name = 'Deleted listing', description = NULL, itinerary = NULL, included = NULL, not_included = NULL, photo_url = NULL, active = FALSE"],
  ['classes', 'class_id', "name = 'Deleted listing', description = NULL, schedule_text = NULL, active = FALSE"],
  ['appointment_services', 'appointment_service_id', "name = 'Deleted listing', description = NULL, active = FALSE"],
];

/** What only the running shop needed. */
const SHOP_SETTINGS = [
  'appointment_staff', 'availability_rules', 'availability_blocks', 'business_delivery_zones', 'business_quick_replies',
];

/** SQL: an order points at listing `t`. Tours are ordered through a departure. */
function orderedSql(table: string, column: string): string {
  return table === 'tours'
    ? 'EXISTS (SELECT 1 FROM orders o JOIN tour_departures d ON d.id = o.tour_departure_id WHERE d.tour_id = t.id)'
    : `EXISTS (SELECT 1 FROM orders o WHERE o.${column} = t.id)`;
}

/** Likes and saves have no foreign key; decisions on erased content are closed. */
async function forgetTargets(db: Queryable, type: 'product' | 'showroom', ids: string[]): Promise<void> {
  if (!ids.length) return;
  await db.query('DELETE FROM likes WHERE target_type = $1 AND target_id = ANY($2::uuid[])', [type, ids]);
  await db.query('DELETE FROM saves WHERE target_type = $1 AND target_id = ANY($2::uuid[])', [type, ids]);
  await db.query(
    'UPDATE moderation_decisions SET purged_at = NOW() WHERE target_type = $1 AND target_id = ANY($2::uuid[]) AND purged_at IS NULL',
    [type, ids],
  );
}

const idsOf = (rows: unknown[]): string[] => (rows as Array<{ id: string }>).map((r) => String(r.id));

/** Returns 'pending' when an open case, or a post kept as evidence, still keeps something. */
export async function eraseShop(db: Queryable, userId: string): Promise<'pending' | 'done'> {
  // Products: a customer's order or review keeps the row, emptied.
  const productKept = caseOpenSql('product', 't');
  const productUsed = `(EXISTS (SELECT 1 FROM orders o WHERE o.product_id = t.id)
      OR EXISTS (SELECT 1 FROM order_items i WHERE i.product_id = t.id)
      OR EXISTS (SELECT 1 FROM reviews r WHERE r.product_id = t.id))`;
  // Partnership links would block the delete; commissions keep their own amounts.
  await db.query(
    `DELETE FROM profile_partnership_products pp USING products t
      WHERE t.id = pp.product_id AND t.seller_id = $1 AND NOT ${productKept}`, [userId]);
  await db.query(
    `DELETE FROM product_variants v USING products t WHERE t.id = v.product_id AND t.seller_id = $1 AND NOT ${productKept}`, [userId]);
  const { rows: emptied } = await db.query(
    `UPDATE products t SET title = 'Deleted product', description = NULL, images = NULL, tags = NULL, attributes = NULL,
            sku = NULL, barcode = NULL, manufacturer = NULL, batch_number = NULL, expiry_date = NULL, cost_price = NULL,
            storage_condition = NULL, dimensions_cm = NULL, bundle_components = NULL, latitude = NULL, longitude = NULL,
            status = 'archived', updated_at = NOW()
      WHERE t.seller_id = $1 AND NOT ${productKept} AND ${productUsed} RETURNING t.id`, [userId]);
  const { rows: gone } = await db.query(
    `DELETE FROM products t WHERE t.seller_id = $1 AND NOT ${productKept} AND NOT ${productUsed} RETURNING t.id`, [userId]);
  await forgetTargets(db, 'product', [...idsOf(emptied), ...idsOf(gone)]);

  // Websites. Deleting one also deletes its posts, so a post kept as evidence keeps an empty website.
  const siteKept = caseOpenSql('showroom', 't');
  const sitePosts = 'EXISTS (SELECT 1 FROM posts p WHERE p.showroom_id = t.id)';
  await db.query(
    `UPDATE showrooms t SET title = 'Deleted website', description = NULL, slug = NULL, template = NULL, sections = NULL,
            cover_image = NULL, logo_url = NULL, theme_color = NULL, status = 'archived', updated_at = NOW()
      WHERE t.owner_id = $1 AND NOT ${siteKept} AND ${sitePosts}`, [userId]);
  const { rows: sites } = await db.query(
    `DELETE FROM showrooms t WHERE t.owner_id = $1 AND NOT ${siteKept} AND NOT ${sitePosts} RETURNING t.id`, [userId]);
  await forgetTargets(db, 'showroom', idsOf(sites));

  // Rooms, tours, classes and services: like products.
  for (const [table, column, empty] of LISTINGS) {
    const ordered = orderedSql(table, column);
    await db.query(`UPDATE ${table} t SET ${empty}, updated_at = NOW() WHERE t.business_id IN ${MY_BUSINESSES} AND ${ordered}`, [userId]);
    await db.query(`DELETE FROM ${table} t WHERE t.business_id IN ${MY_BUSINESSES} AND NOT ${ordered}`, [userId]);
  }
  for (const table of SHOP_SETTINGS) {
    await db.query(`DELETE FROM ${table} t WHERE t.business_id IN ${MY_BUSINESSES}`, [userId]);
  }
  // Gift cards already sold stay with their offer, as proof for the customer.
  await db.query(`UPDATE gift_offers SET active = FALSE WHERE business_id IN ${MY_BUSINESSES}`, [userId]);
  await db.query(
    `DELETE FROM gift_offers t WHERE t.business_id IN ${MY_BUSINESSES}
        AND NOT EXISTS (SELECT 1 FROM gift_codes c WHERE c.offer_id = t.id)
        AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.gift_offer_id = t.id)`, [userId]);
  // A request to close the business is overtaken: it would delete the name orders still show.
  await db.query("DELETE FROM business_deletion_requests WHERE owner_id = $1 AND status IN ('pending','approved')", [userId]);

  await db.query(
    `UPDATE businesses SET business_description = NULL, business_logo_url = NULL, business_cover_url = NULL,
            business_sections = NULL, business_theme_color = NULL, business_template = NULL, business_hours = NULL,
            public_contact_fields = '{}', pickup_enabled = FALSE, updated_at = NOW()
      WHERE owner_id = $1`, [userId]);

  const { rows: [left] } = await db.query(
    `SELECT (EXISTS (SELECT 1 FROM products t WHERE t.seller_id = $1 AND ${productKept})
          OR EXISTS (SELECT 1 FROM showrooms WHERE owner_id = $1)) AS pending`, [userId]);
  return left?.pending ? 'pending' : 'done';
}
