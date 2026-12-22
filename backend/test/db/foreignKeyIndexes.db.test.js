/**
 * NB-308: every foreign key has an index on its own side, or is listed here with
 * a reason. A new unindexed foreign key fails this test: add an index to its
 * migration, or list it.
 */
const { pool } = require('./helpers');
const migrate128 = require('../../db/migrate128');

const NOT_INDEXED = {
  // Which staff member acted: accounts are anonymised, not deleted, so these are never searched.
  staff: ['posts.removed_by', 'showrooms.removed_by', 'products.removed_by', 'messages.removed_by', 'comments.removed_by', 'stories.removed_by',
    'reports.resolved_by', 'verification_requests.reviewed_by', 'business_deletion_requests.reviewed_by', 'evidence_holds.released_by',
    'moderation_decisions.decided_by', 'appeals.reviewed_by', 'devops_items.created_by', 'gift_redemptions.redeemed_by',
    'delivery_updates.created_by', 'profile_owner_payouts.recorded_by', 'conversations.admin_id', 'error_events.devops_item_id'],
  // Features that are off or have a handful of rows.
  small: ['tasks.agent_id', 'event_tickets.user_id', 'event_tickets.order_id', 'job_applications.applicant_id', 'jobs.business_id',
    'courses.creator_id', 'courses.business_id', 'course_enrollments.user_id', 'course_enrollments.order_id', 'external_health_records.source_id',
    'mewacho_groups.created_by', 'mewacho_contributions.user_id', 'mewacho_withdrawals.requested_by', 'mewacho_withdrawals.group_id', 'mewacho_activity.user_id'],
};

it('every foreign key is indexed or listed', async () => {
  const { rows } = await pool.query(`
    SELECT c.conrelid::regclass::text || '.' || a.attname AS fk
      FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
     WHERE c.contype = 'f' AND array_length(c.conkey, 1) = 1 AND c.connamespace = current_schema()::regnamespace
       AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = c.conrelid AND i.indisvalid AND i.indkey[0] = c.conkey[1]
                        AND (i.indpred IS NULL OR pg_get_expr(i.indpred, i.indrelid) = '(' || a.attname || ' IS NOT NULL)'))`);
  expect([...new Set(rows.map((r) => r.fk))].sort()).toEqual(Object.values(NOT_INDEXED).flat().sort());
});

it('can run again without building anything', async () => {
  const log = jest.spyOn(console, 'log').mockImplementation(() => {});
  await migrate128(pool);
  expect(log.mock.calls.at(-1)[0]).toContain(' 0 foreign-key');
  log.mockRestore();
});
