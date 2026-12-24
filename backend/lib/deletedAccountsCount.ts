/**
 * lib/deletedAccountsCount.ts — how much data deleted accounts still have
 * (DECISIONS 2026-12-23, choice 6). Read only; totals only, no names or ids.
 *
 * "Old" accounts were deleted before the shop eraser (migrate134.js): they have
 * no account_erasures row, so lib/accountErasure.ts never touches them. The
 * owner reads these totals before deciding on a clean-up. `waiting` is what the
 * job still has to finish for newer deletions.
 */
import pool from '../db/pool';
import { caseOpenSql } from './moderationRetention';

export interface DeletedAccountsCount {
  deleted_accounts: number;
  old: {
    accounts: number; accounts_with_business: number; stripe_plans: number;
    businesses: number; websites: number; websites_in_case: number;
    products: number; products_in_case: number; products_emptied: number; other_listings: number;
    payment_accounts: number; api_keys_webhooks: number; outside_connections: number; newsletter_emails: number;
    files: number;
  };
  waiting: { shops: number; files: number; stripe_plans: number };
}

const inBusiness = (table: string): string => `(SELECT COUNT(*) FROM ${table} WHERE business_id IN (SELECT id FROM biz))`;
const inSite = (table: string): string => `(SELECT COUNT(*) FROM ${table} WHERE showroom_id IN (SELECT id FROM sites))`;
const LIVE_PLAN = "stripe_subscription_id IS NOT NULL AND status <> 'cancelled'";

export async function deletedAccountsCount(): Promise<DeletedAccountsCount> {
  const productKept = caseOpenSql('product', 't');
  const { rows: [r] } = await pool.query<Record<string, number>>(
    `WITH old AS (
       SELECT u.id FROM users u WHERE u.deleted_at IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM account_erasures e WHERE e.user_id = u.id)
     ), biz AS (SELECT id, owner_id FROM businesses WHERE owner_id IN (SELECT id FROM old)),
     sites AS (SELECT * FROM showrooms WHERE owner_id IN (SELECT id FROM old)),
     items AS (SELECT * FROM products WHERE seller_id IN (SELECT id FROM old))
     SELECT (SELECT COUNT(*) FROM users WHERE deleted_at IS NOT NULL)::int AS deleted_accounts,
            (SELECT COUNT(*) FROM old)::int AS accounts,
            (SELECT COUNT(DISTINCT owner_id) FROM biz)::int AS accounts_with_business,
            (SELECT COUNT(*) FROM business_subscriptions WHERE business_id IN (SELECT id FROM biz) AND ${LIVE_PLAN})::int AS stripe_plans,
            (SELECT COUNT(*) FROM biz)::int AS businesses,
            (SELECT COUNT(*) FROM sites)::int AS websites,
            (SELECT COUNT(*) FROM sites t WHERE ${caseOpenSql('showroom', 't')})::int AS websites_in_case,
            (SELECT COUNT(*) FROM items)::int AS products,
            (SELECT COUNT(*) FROM items t WHERE ${productKept})::int AS products_in_case,
            (SELECT COUNT(*) FROM items t WHERE NOT ${productKept}
                AND (EXISTS (SELECT 1 FROM orders o WHERE o.product_id = t.id)
                  OR EXISTS (SELECT 1 FROM order_items i WHERE i.product_id = t.id)
                  OR EXISTS (SELECT 1 FROM reviews v WHERE v.product_id = t.id)))::int AS products_emptied,
            (${['room_types', 'tours', 'classes', 'appointment_services'].map(inBusiness).join(' + ')})::int AS other_listings,
            ${inBusiness('business_payment_accounts')}::int AS payment_accounts,
            (${inBusiness('business_api_keys')} + ${inBusiness('business_webhooks')})::int AS api_keys_webhooks,
            (${inSite('external_data_sources')} + ${inSite('external_health_records')})::int AS outside_connections,
            ${inSite('showroom_newsletter_signups')}::int AS newsletter_emails,
            (SELECT COUNT(*) FROM uploaded_files WHERE owner_id IN (SELECT id FROM old))::int AS files,
            (SELECT COUNT(*) FROM account_erasures WHERE shop_state = 'pending')::int AS waiting_shops,
            (SELECT COUNT(*) FROM account_erasure_files)::int AS waiting_files,
            (SELECT COUNT(*) FROM business_subscriptions s JOIN businesses b ON b.id = s.business_id
               JOIN account_erasures e ON e.user_id = b.owner_id WHERE ${LIVE_PLAN})::int AS waiting_plans`,
  );
  const { deleted_accounts, waiting_shops, waiting_files, waiting_plans, ...old } = r;
  return {
    deleted_accounts,
    old: old as unknown as DeletedAccountsCount['old'],
    waiting: { shops: waiting_shops, files: waiting_files, stripe_plans: waiting_plans },
  };
}
