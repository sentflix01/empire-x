/**
 * services/businessOverview.ts — what the owner sees first on My business
 * (/business): each of their businesses, whether customers can see it, its
 * plan, and what waits for them (DECISIONS 2026-12-23).
 *
 * Money figures are not here: the page reads them from the sales summary
 * (services/salesSummary.ts), so there is one place that counts revenue.
 */
import pool from '../db/pool';
import { liveSubscriptionSql } from '../lib/liveBusinessSql';
import { ORDER_BUSINESS_SQL, SELLER_TODOS, SELLER_TODO_SQL, SELLER_URGENT_SQL, type SellerTodo } from '../lib/sellerTodo';

/** An account has a few businesses; this only bounds the answer. */
export const BUSINESS_LIMIT = 50;

export type TodoCounts = Record<SellerTodo, number>;
export interface BusinessOverviewItem {
  id: string;
  name: string;
  logo_url: string | null;
  theme_color: string | null;
  category: string | null;
  main_category: string | null;
  type: string | null;
  visibility: 'public' | 'private';
  website: { id: string; slug: string | null; section_types: string[] } | null;
  /**
   * no_website; draft: made, never published; live: customers see it;
   * members_only: only signed-in people see it; hidden: neither a running plan nor
   * the Free level covers it (the shared rule, lib/liveBusinessSql.ts);
   * taken_down: moderation took it down (DECISIONS 2026-12-18).
   */
  website_state: 'no_website' | 'draft' | 'live' | 'members_only' | 'hidden' | 'taken_down';
  plan: { tier: string; active: boolean; ends_at: string | null };
  /** Customers can see the business at all (lib/liveBusinessSql.ts): without it a business story is refused. */
  live: boolean;
  /** The owner has put the business on the map. Without it no map shows it (lib/nearbyOffers.ts). */
  on_map: boolean;
  /** What the owner has filled in, for their readiness checklist (DECISIONS 2027-01-01). Never the values themselves. */
  readiness: Readiness;
  todo: TodoCounts;
  out_of_stock: number;
}
export interface Readiness {
  seller_kind: 'registered' | 'individual' | null;
  legal_name: boolean;
  tin: boolean;
  /** ends_soon: within 30 days. no_date: a number without its last day. */
  license: 'missing' | 'no_date' | 'valid' | 'ends_soon' | 'expired';
  phone: boolean;
  hours: boolean;
  return_policy: boolean;
}
export interface BusinessOverview {
  generated_at: string;
  businesses: BusinessOverviewItem[];
  /** The seller's orders that belong to no business, for example a product sold by the person. */
  other_orders: TodoCounts;
  /** Everything on the owner's product list (GET /api/products/mine), in a business or not. */
  products: number;
}

interface Row {
  id: string; business_name: string; business_logo_url: string | null; business_theme_color: string | null;
  business_category: string | null; business_main_category: string | null; business_type: string | null; visibility: string | null;
  site_id: string | null; site_slug: string | null; site_status: string | null; site_sections: string | null; site_removed_at: Date | null;
  tier: string | null; current_period_end: Date | null; live: boolean; on_map: boolean; out_of_stock: number; readiness: Readiness;
}

const TODAY = "(NOW() AT TIME ZONE 'Africa/Addis_Ababa')::date";
const READINESS_SQL = `json_build_object(
                'seller_kind', d.seller_kind,
                'legal_name', d.legal_name IS NOT NULL,
                'tin', d.tin IS NOT NULL,
                'license', CASE WHEN d.license_number IS NULL THEN 'missing' WHEN d.license_valid_until IS NULL THEN 'no_date'
                                WHEN d.license_valid_until < ${TODAY} THEN 'expired'
                                WHEN d.license_valid_until <= ${TODAY} + 30 THEN 'ends_soon' ELSE 'valid' END,
                'phone', COALESCE(b.business_contact_phone, '') <> '' OR d.whatsapp IS NOT NULL,
                'hours', COALESCE(b.business_hours, '') <> '',
                'return_policy', d.return_policy IS NOT NULL)`;

export async function businessOverview(ownerId: string): Promise<BusinessOverview> {
  const counts = SELLER_TODOS.map((name) => `COUNT(*) FILTER (WHERE ${SELLER_TODO_SQL[name]})::int AS ${name}`).join(', ');
  const [businesses, todos, products] = await Promise.all([
    pool.query<Row>(
      `SELECT b.id, b.business_name, b.business_logo_url, b.business_theme_color, b.business_category,
              b.business_main_category, b.business_type, b.visibility,
              (b.latitude IS NOT NULL AND b.longitude IS NOT NULL) AS on_map,
              site.id AS site_id, site.slug AS site_slug, site.status AS site_status, site.sections AS site_sections, site.removed_at AS site_removed_at,
              sub.tier, sub.current_period_end, COALESCE(${liveSubscriptionSql('sub')}, FALSE) AS live,
              (SELECT COUNT(*)::int FROM products p WHERE p.business_id = b.id AND p.status = 'active' AND p.stock = 0) AS out_of_stock,
              ${READINESS_SQL} AS readiness
         FROM businesses b
         LEFT JOIN business_subscriptions sub ON sub.business_id = b.id
         LEFT JOIN business_details d ON d.business_id = b.id
         LEFT JOIN LATERAL (
           SELECT s.id, s.slug, s.status, s.sections, s.removed_at FROM showrooms s
            WHERE s.owner_id = b.owner_id AND (s.status IN ('published','draft') OR s.removed_at IS NOT NULL)
              -- A site without a link matches by name, as on the profile (views/Profile.tsx).
              AND (s.business_id = b.id OR (s.business_id IS NULL AND LOWER(TRIM(s.title)) = LOWER(TRIM(b.business_name))))
            ORDER BY (s.business_id IS NOT NULL) DESC, (s.status = 'published') DESC, (s.removed_at IS NOT NULL) DESC, s.updated_at DESC LIMIT 1) site ON TRUE
        WHERE b.owner_id = $1 ORDER BY b.created_at DESC, b.id LIMIT $2`, [ownerId, BUSINESS_LIMIT]),
    pool.query<{ business_id: string | null } & TodoCounts>(
      `SELECT ${ORDER_BUSINESS_SQL} AS business_id, ${counts}
         FROM orders o LEFT JOIN products p ON p.id = o.product_id
        WHERE o.seller_id = $1 AND o.status IN ('requested','awaiting_payment','payment_reported','paid','confirmed','processing')
        GROUP BY 1`, [ownerId]),
    pool.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM products WHERE seller_id = $1', [ownerId]),
  ]);

  const known = new Set(businesses.rows.map((b) => b.id));
  const none = (): TodoCounts => Object.fromEntries(SELLER_TODOS.map((name) => [name, 0])) as TodoCounts;
  const byBusiness = new Map<string, TodoCounts>();
  const other = none();
  for (const { business_id: id, ...count } of todos.rows) {
    if (id && known.has(id)) byBusiness.set(id, count);
    else for (const name of SELLER_TODOS) other[name] += count[name];
  }

  return {
    generated_at: new Date().toISOString(),
    businesses: businesses.rows.map((b) => {
      const end = b.current_period_end ? new Date(b.current_period_end) : null;
      const active = Boolean(end && end.getTime() > Date.now() && b.tier !== 'freemium');
      const visibility = b.visibility === 'private' ? 'private' as const : 'public' as const;
      return {
        id: b.id,
        name: b.business_name,
        logo_url: b.business_logo_url,
        theme_color: b.business_theme_color,
        category: b.business_category,
        main_category: b.business_main_category,
        type: b.business_type,
        visibility,
        website: b.site_id ? { id: b.site_id, slug: b.site_slug, section_types: sectionTypes(b.site_sections) } : null,
        website_state: !b.site_id ? 'no_website' : b.site_removed_at ? 'taken_down' : b.site_status !== 'published' ? 'draft'
          : !b.live ? 'hidden' : visibility === 'private' ? 'members_only' : 'live',
        plan: { tier: active ? String(b.tier) : 'freemium', active, ends_at: end?.toISOString() ?? null },
        live: b.live,
        on_map: b.on_map,
        readiness: b.readiness,
        todo: byBusiness.get(b.id) ?? none(),
        out_of_stock: b.out_of_stock,
      };
    }),
    other_orders: other,
    products: products.rows[0]?.count ?? 0,
  };
}

/** Only the number for the My business button: every page asks for it, so it reads nothing but the seller's orders (idx_orders_seller_id). */
export async function businessWaitingCount(ownerId: string): Promise<number> {
  const { rows } = await pool.query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM orders o WHERE o.seller_id = $1 AND ${SELLER_URGENT_SQL}`, [ownerId]);
  return rows[0]?.count ?? 0;
}

/** The kinds of section on the website (rooms, tours, classes …): they decide which tools the page offers. */
function sectionTypes(sections: string | null): string[] {
  try {
    const list: unknown = JSON.parse(sections ?? '[]');
    if (!Array.isArray(list)) return [];
    return [...new Set(list.map((s) => (s as { type?: unknown } | null)?.type).filter((t): t is string => typeof t === 'string'))];
  } catch { return []; }
}
