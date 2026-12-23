/**
 * lib/userDataMap.ts — where a person's data lives, and what "Download my data"
 * and "Delete my account" do with it (audit NB-037).
 *
 * Deleting an account anonymizes the users row instead of removing it (owner
 * decision 2026-10-15), so ON DELETE CASCADE never runs: every table that
 * points at a user must be handled here on purpose. This map lists every
 * column with a foreign key to users(id), and a few without one. The database
 * test `test/db/auditMediumBatch14.db.test.js` fails when a column that
 * references users is missing from it, so a new table cannot be forgotten.
 *
 *   export   true: SELECT * of the person's rows; a list: only those columns
 *            (never secrets such as TOTP keys or code hashes); absent: not
 *            exported (the reason says why).
 *   erase    'delete': the person's rows are deleted (content kept as evidence
 *            stays until the moderation purge, see accountData.notRetained);
 *            'custom': handled by its own step in anonymizeAccount;
 *            'keep': kept, with the reason (accounting, the other party's
 *            record, moderation and security records).
 */
export type EraseRule = 'delete' | 'custom' | 'keep';

export interface UserDataEntry {
  table: string;
  column: string;
  export?: true | string[];
  erase: EraseRule;
  why: string;
}

const OWN = 'the person\'s own content or settings';
const LEDGER = 'accounting and disputes: kept with the person\'s identity removed (decision 2026-10-15)';
const OTHER = 'another person\'s record that names this account; the account itself is anonymized';
const MOD = 'moderation and safety record, kept for its retention period (PRIVACY_POLICY.md §9)';
const STAFF = 'records an admin or staff action; not this person\'s data as a member';

export const USER_DATA_MAP: UserDataEntry[] = [
  // ── Deleted (in this order; the order only aids reading) ──────────────────
  { table: 'posts', column: 'author_id', export: true, erase: 'delete', why: OWN },
  { table: 'comments', column: 'author_id', export: true, erase: 'delete', why: OWN },
  { table: 'likes', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'stories', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'story_comments', column: 'author_id', export: true, erase: 'delete', why: OWN },
  { table: 'story_reactions', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'story_views', column: 'viewer_id', erase: 'delete', why: 'views of others\' stories; not exported (activity log of no use to the person)' },
  { table: 'follows', column: 'follower_id', export: true, erase: 'delete', why: OWN },
  { table: 'follows', column: 'followed_id', erase: 'delete', why: 'who follows the person: the followers\' data, not exported' },
  { table: 'blocks', column: 'blocker_id', export: true, erase: 'delete', why: OWN },
  { table: 'blocks', column: 'blocked_id', erase: 'delete', why: 'who blocked the person: never shown to them' },
  { table: 'user_mutes', column: 'muter_id', export: true, erase: 'delete', why: OWN },
  { table: 'user_mutes', column: 'muted_id', erase: 'delete', why: 'who muted the person: never shown to them' },
  { table: 'user_restricts', column: 'owner_id', export: true, erase: 'delete', why: OWN },
  { table: 'user_restricts', column: 'restricted_id', erase: 'delete', why: 'who restricted the person: never shown to them' },
  { table: 'showroom_versions', column: 'owner_id', export: true, erase: 'delete', why: 'earlier versions of the person\'s websites (lib/showroomHistory.ts)' },
  { table: 'saves', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'wishlists', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'price_alerts', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'cart_items', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'push_subscriptions', column: 'user_id', erase: 'delete', why: 'device push addresses; not exported (keys for a push service)' },
  { table: 'notifications', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'poll_votes', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'comment_reactions', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'post_hidden', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'message_hidden', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'message_reactions', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'saved_messages', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'pinned_messages', column: 'pinned_by', erase: 'delete', why: 'pins in chats; the pinned message itself is exported with messages' },
  { table: 'dismissed_suggestions', column: 'requester_id', erase: 'delete', why: 'hidden suggestions; not exported (app state)' },
  { table: 'dismissed_suggestions', column: 'target_id', erase: 'delete', why: 'others\' hidden suggestions' },
  { table: 'verification_requests', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'point_transactions', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'live_locations', column: 'user_id', export: true, erase: 'delete', why: OWN },
  { table: 'job_applications', column: 'applicant_id', export: true, erase: 'delete', why: 'the person\'s applications (cover letter, CV link)' },
  { table: 'user_mfa', column: 'user_id', export: ['enabled_at', 'created_at'], erase: 'delete', why: 'two-step sign-in; only whether it was on is exported, never the key or recovery codes' },
  { table: 'appeal_codes', column: 'user_id', erase: 'delete', why: 'short-lived sign-in codes for an appeal; secrets, not exported' },
  { table: 'telegram_link_tokens', column: 'user_id', erase: 'delete', why: 'short-lived Telegram link tokens; secrets, not exported' },
  { table: 'messages', column: 'sender_id', export: true, erase: 'delete', why: 'messages the person sent; others\' copies of chats keep the other side' },
  { table: 'conversation_participants', column: 'user_id', erase: 'delete', why: 'chat membership; the messages are exported' },
  { table: 'user_profiles', column: 'user_id', export: true, erase: 'delete', why: OWN },

  // ── Own steps in anonymizeAccount ─────────────────────────────────────────
  { table: 'reviews', column: 'reviewer_id', export: true, erase: 'custom', why: 'product reviews: deleted and the product rating recalculated' },
  { table: 'business_reviews', column: 'reviewer_id', export: true, erase: 'custom', why: 'business reviews: deleted unless reported, held or decided on, and the rating recalculated' },
  { table: 'task_bids', column: 'bidder_id', export: true, erase: 'custom', why: 'pending bids deleted; accepted or rejected bids kept for the task owner, without the bidder\'s name' },
  { table: 'products', column: 'seller_id', export: true, erase: 'custom', why: 'listings set to draft: past orders point at them' },
  { table: 'showrooms', column: 'owner_id', export: true, erase: 'custom', why: 'websites archived' },
  { table: 'coupons', column: 'seller_id', export: true, erase: 'custom', why: 'coupons turned off' },
  { table: 'businesses', column: 'owner_id', export: true, erase: 'custom', why: 'business contact details removed; the business row stays for orders' },
  { table: 'courses', column: 'creator_id', export: true, erase: 'custom', why: 'courses unpublished; enrolments point at them' },
  { table: 'events', column: 'organizer_id', export: true, erase: 'custom', why: 'draft and published events cancelled; tickets point at them' },
  { table: 'jobs', column: 'poster_id', export: true, erase: 'custom', why: 'open and draft jobs closed; applications point at them' },
  { table: 'tasks', column: 'requester_id', export: true, erase: 'custom', why: 'open tasks cancelled; bids and payments point at them' },
  { table: 'profile_partnerships', column: 'profile_owner_id', export: true, erase: 'custom', why: 'pending and active partnerships terminated; kept for commissions' },
  { table: 'profile_partnerships', column: 'business_owner_id', erase: 'custom', why: 'pending and active partnerships terminated; the profile owner\'s record' },
  { table: 'orders', column: 'buyer_id', export: true, erase: 'custom', why: `buyer contact details removed; ${LEDGER}` },
  { table: 'orders', column: 'seller_id', export: true, erase: 'keep', why: LEDGER },

  // ── Kept: accounting and the other party's records ────────────────────────
  { table: 'orders', column: 'profile_owner_id', erase: 'keep', why: LEDGER },
  { table: 'wallets', column: 'user_id', export: true, erase: 'keep', why: `${LEDGER}; deletion needs a zero balance` },
  { table: 'commissions', column: 'seller_id', export: true, erase: 'keep', why: LEDGER },
  { table: 'profile_owner_commissions', column: 'profile_owner_id', export: true, erase: 'keep', why: LEDGER },
  { table: 'profile_owner_commissions', column: 'business_owner_id', erase: 'keep', why: LEDGER },
  { table: 'profile_owner_payouts', column: 'profile_owner_id', export: true, erase: 'keep', why: LEDGER },
  { table: 'profile_owner_payouts', column: 'business_owner_id', erase: 'keep', why: LEDGER },
  { table: 'profile_owner_payouts', column: 'recorded_by', erase: 'keep', why: LEDGER },
  { table: 'subscription_payments', column: 'user_id', export: true, erase: 'keep', why: `plan payments, 10 years; ${LEDGER}` },
  { table: 'event_tickets', column: 'user_id', export: true, erase: 'keep', why: `tickets are purchases; ${LEDGER}` },
  { table: 'course_enrollments', column: 'user_id', export: true, erase: 'keep', why: `enrolments are purchases; ${LEDGER}` },
  { table: 'mewacho_members', column: 'user_id', export: true, erase: 'keep', why: 'savings group membership: the group\'s ledger needs it' },
  { table: 'mewacho_contributions', column: 'user_id', export: true, erase: 'keep', why: `savings group money; ${LEDGER}` },
  { table: 'mewacho_withdrawals', column: 'requested_by', export: true, erase: 'keep', why: `savings group money; ${LEDGER}` },
  { table: 'mewacho_groups', column: 'created_by', export: true, erase: 'keep', why: 'the group belongs to its members too' },
  { table: 'mewacho_activity', column: 'user_id', erase: 'keep', why: 'the group\'s activity log, shared by its members' },
  { table: 'return_requests', column: 'buyer_id', export: true, erase: 'keep', why: LEDGER },
  { table: 'return_requests', column: 'seller_id', erase: 'keep', why: LEDGER },
  { table: 'delivery_updates', column: 'created_by', erase: 'keep', why: 'the order\'s delivery history, shown to the buyer' },
  { table: 'gift_redemptions', column: 'redeemed_by', erase: 'keep', why: LEDGER },
  { table: 'tasks', column: 'agent_id', erase: 'keep', why: `the requester's record of who did the task; ${LEDGER}` },
  { table: 'users', column: 'referred_by', erase: 'keep', why: OTHER },
  { table: 'conversations', column: 'admin_id', erase: 'keep', why: 'the group chat\'s admin field; the others still use the group' },
  { table: 'publish_acknowledgements', column: 'user_id', erase: 'keep', why: 'proof that terms were accepted when a website was published' },

  // ── Kept: moderation, security and staff records ──────────────────────────
  { table: 'reports', column: 'reporter_id', export: ['id', 'target_type', 'target_id', 'reason', 'details', 'status', 'created_at', 'resolved_at'], erase: 'keep', why: `${MOD}; the person's reports are exported without staff notes` },
  { table: 'appeals', column: 'appellant_user_id', export: ['id', 'decision_id', 'statement', 'status', 'reviewed_at', 'created_at'], erase: 'keep', why: MOD },
  { table: 'business_creation_blocks', column: 'owner_id', erase: 'keep', why: MOD },
  { table: 'business_deletion_requests', column: 'owner_id', export: ['id', 'business_name', 'reason', 'details', 'status', 'closes_at', 'completed_at', 'created_at'], erase: 'keep', why: 'the business\'s closing record, shown to its customers' },
  { table: 'appeals', column: 'reviewed_by', erase: 'keep', why: STAFF },
  { table: 'business_deletion_requests', column: 'reviewed_by', erase: 'keep', why: STAFF },
  { table: 'comments', column: 'removed_by', erase: 'keep', why: STAFF },
  { table: 'messages', column: 'removed_by', erase: 'keep', why: STAFF },
  { table: 'posts', column: 'removed_by', erase: 'keep', why: STAFF },
  { table: 'products', column: 'removed_by', erase: 'keep', why: STAFF },
  { table: 'showrooms', column: 'removed_by', erase: 'keep', why: STAFF },
  { table: 'stories', column: 'removed_by', erase: 'keep', why: STAFF },
  { table: 'reports', column: 'resolved_by', erase: 'keep', why: STAFF },
  { table: 'moderation_decisions', column: 'decided_by', erase: 'keep', why: STAFF },
  { table: 'evidence_holds', column: 'released_by', erase: 'keep', why: STAFF },
  { table: 'verification_requests', column: 'reviewed_by', erase: 'keep', why: STAFF },
  { table: 'devops_items', column: 'created_by', erase: 'keep', why: STAFF },
];

/** [table, column] pairs whose rows are deleted on account deletion, in map order. */
export const DELETE_TABLES: Array<[string, string]> = USER_DATA_MAP
  .filter((e) => e.erase === 'delete').map((e) => [e.table, e.column]);

/** Exported tables: [table, column, columns or null for all]. One entry per table and column. */
export const EXPORT_TABLES: Array<[string, string, string[] | null]> = USER_DATA_MAP
  .filter((e) => e.export).map((e) => [e.table, e.column, e.export === true ? null : (e.export as string[])]);
