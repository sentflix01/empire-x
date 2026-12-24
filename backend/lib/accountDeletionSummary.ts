/**
 * lib/accountDeletionSummary.ts — what the person should know before deleting
 * their account (DECISIONS 2026-12-23, part 4). Read only.
 *
 * The window shows what stops the deletion, what goes with the account, and
 * customers' gift cards that are still unused: the seller is warned, and
 * decides. Counts and totals only, never a customer's details.
 */
import pool from '../db/pool';
import { deletionBlocker, type DeletionBlock } from './accountData';
import { isEnabled } from './featureFlags';
import { ERASE_SHOP_FLAG } from './shopErasure';

export interface AccountDeletionSummary {
  /** Must be fixed first; the delete request checks it again. */
  block: DeletionBlock | null;
  /** False for accounts that only sign in with Google. */
  has_password: boolean;
  businesses: number;
  websites: number;
  /** Products, rooms, tours, classes and services. */
  listings: number;
  /** False while the switch is off: the shop is hidden instead. */
  shop_erased: boolean;
  /** Sold gift cards and packages customers can still use. */
  unused_gift_cards: { cards: number; visits: number; amounts: Array<{ currency: string; total: number }> };
  /** A paid plan still running: it ends without an automatic refund. */
  plan_running: boolean;
  /** The person's own memberships at businesses that are paid and still run, and their loyalty cards: both go. */
  memberships: number;
  loyalty_cards: number;
}

const MINE = '(SELECT id FROM businesses WHERE owner_id = $1)';

export async function accountDeletionSummary(userId: string): Promise<AccountDeletionSummary> {
  const [block, shopErased, { rows: [facts] }, { rows: cards }] = await Promise.all([
    deletionBlocker(userId),
    isEnabled(ERASE_SHOP_FLAG),
    pool.query<{ has_password: boolean; businesses: number; websites: number; listings: number; plan_running: boolean; memberships: number; loyalty_cards: number }>(
      `SELECT EXISTS (SELECT 1 FROM users WHERE id = $1 AND password_hash IS NOT NULL) AS has_password,
              (SELECT COUNT(*) FROM businesses WHERE owner_id = $1)::int AS businesses,
              (SELECT COUNT(*) FROM showrooms WHERE owner_id = $1)::int AS websites,
              ((SELECT COUNT(*) FROM products WHERE seller_id = $1)
                + (SELECT COUNT(*) FROM room_types WHERE business_id IN ${MINE})
                + (SELECT COUNT(*) FROM tours WHERE business_id IN ${MINE})
                + (SELECT COUNT(*) FROM classes WHERE business_id IN ${MINE})
                + (SELECT COUNT(*) FROM appointment_services WHERE business_id IN ${MINE}))::int AS listings,
              EXISTS (SELECT 1 FROM business_subscriptions WHERE business_id IN ${MINE}
                         AND tier <> 'freemium' AND status <> 'trialing' AND current_period_end > NOW()) AS plan_running,
              (SELECT COUNT(DISTINCT (m.business_id, m.plan_name)) FROM memberships m JOIN orders o ON o.id = m.order_id
                WHERE m.user_id = $1 AND m.ends_at > NOW() AND o.status IN ('paid','confirmed'))::int AS memberships,
              (SELECT COUNT(*) FROM loyalty_cards WHERE user_id = $1)::int AS loyalty_cards`,
      [userId],
    ),
    pool.query<{ currency: string; cards: number; visits: number; total: number }>(
      `SELECT currency, COUNT(*)::int AS cards, COALESCE(SUM(visits_left), 0)::int AS visits,
              COALESCE(SUM(balance), 0)::float8 AS total
         FROM gift_codes
        WHERE business_id IN ${MINE} AND expires_at > NOW() AND (balance > 0 OR visits_left > 0)
        GROUP BY currency ORDER BY currency`,
      [userId],
    ),
  ]);
  return {
    block,
    ...facts,
    shop_erased: shopErased,
    unused_gift_cards: {
      cards: cards.reduce((n, c) => n + c.cards, 0),
      visits: cards.reduce((n, c) => n + c.visits, 0),
      amounts: cards.filter((c) => c.total > 0).map(({ currency, total }) => ({ currency, total })),
    },
  };
}
