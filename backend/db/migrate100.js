/**
 * migrate100.js — Education audit (note/2026-12-09-education-audit,
 * owner decisions 9 Dec 2026). Builder A.
 *
 * - classes: a course intake or class with a start date, days and times, a
 *   class size and a price (or free). Seats are counted on the server from
 *   enrolments; a full class takes a waiting list (F-002, F-003).
 * - orders.class_id, orders.waitlisted: an enrolment ('enrolment' product
 *   type) in a class; waitlisted ones hold no seat until the owner offers one.
 * - orders.learner_name, learner_age, learner_birth_date, start_term,
 *   guardian_consent_at: who a lesson, enrolment or school application is
 *   for; for a child, the parent or guardian confirms they may share the
 *   child's details (Proclamation 1321/2024: under 16) (F-004, F-005).
 * - orders.series_id: weekly lessons booked together for a term.
 * - appointment_services.weekly_max_weeks: the owner lets visitors book the
 *   same weekly time for up to this many weeks (2 to 16); empty = one time only.
 *
 * Additive and idempotent. Rollback: drop the table and the new columns.
 */
module.exports = async function migrate100(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      CREATE TABLE IF NOT EXISTS classes (
        id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
        name          TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
        description   TEXT CHECK (description IS NULL OR char_length(description) <= 1000),
        starts_on     DATE NOT NULL,
        schedule_text TEXT CHECK (schedule_text IS NULL OR char_length(schedule_text) <= 200),
        weeks         INT CHECK (weeks IS NULL OR weeks BETWEEN 1 AND 104),
        price         NUMERIC(12,2) CHECK (price IS NULL OR price > 0),
        is_free       BOOLEAN NOT NULL DEFAULT FALSE,
        currency      TEXT NOT NULL DEFAULT 'ETB',
        capacity      INT NOT NULL CHECK (capacity BETWEEN 1 AND 500),
        for_children  BOOLEAN NOT NULL DEFAULT FALSE,
        active        BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order    INT NOT NULL DEFAULT 0,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT classes_price_or_free CHECK (is_free OR price IS NOT NULL)
      )`);
    await client.query('CREATE INDEX IF NOT EXISTS idx_classes_business ON classes (business_id, starts_on)');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS class_id UUID REFERENCES classes(id) ON DELETE SET NULL');
    await client.query('CREATE INDEX IF NOT EXISTS idx_orders_class ON orders (class_id) WHERE class_id IS NOT NULL');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS waitlisted BOOLEAN NOT NULL DEFAULT FALSE');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS learner_name TEXT');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS learner_age TEXT');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS learner_birth_date DATE');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS start_term TEXT');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS guardian_consent_at TIMESTAMPTZ');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS series_id UUID');
    await client.query('CREATE INDEX IF NOT EXISTS idx_orders_series ON orders (series_id) WHERE series_id IS NOT NULL');
    await client.query('ALTER TABLE appointment_services ADD COLUMN IF NOT EXISTS weekly_max_weeks INT');
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointment_services_weekly_max_weeks_check') THEN
          ALTER TABLE appointment_services ADD CONSTRAINT appointment_services_weekly_max_weeks_check
            CHECK (weekly_max_weeks IS NULL OR weekly_max_weeks BETWEEN 2 AND 16);
        END IF;
      END $$`);
    await client.query('COMMIT');
    console.log('✅ migrate100: classes, enrolments and waiting lists, learners, weekly lessons');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
