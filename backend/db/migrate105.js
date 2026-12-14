/**
 * migrate105.js - Appointment booking: bookable services, weekly hours, closed times.
 *
 * Health & Medical audit (note/2026-11-28-health-medical-audit, F-003): a
 * clinic, therapist, gym, lab or vet lists services with a duration and sets
 * the hours it takes bookings; visitors book a free time as guests. Built on
 * the direct-order flow (a booking is an orders row, like room stays in
 * migrate90), so payment, the private link, expiry and reviews work unchanged.
 *
 * - appointment_services: name, duration, buffer after, price (NULL = price on
 *   request), capacity (people per booking slot, >1 for classes).
 * - availability_rules: weekly hours per weekday (several ranges allowed).
 * - availability_blocks: closed times (holidays, leave).
 * - businesses.appointment_parallel: bookings that can run at the same time.
 * - orders: the service, start and end, party size, reminder sent, no-show.
 * No health details are stored (owner decision 2026-11-28).
 *
 * Additive and idempotent. Rollback is dropping the new tables and columns.
 */
module.exports = async function migrate105(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS appointment_services (
      id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      business_id      UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      name             TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
      description      TEXT CHECK (description IS NULL OR char_length(description) <= 500),
      duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 5 AND 480),
      buffer_minutes   INTEGER NOT NULL DEFAULT 0 CHECK (buffer_minutes BETWEEN 0 AND 120),
      price            NUMERIC(12,2) CHECK (price IS NULL OR (price > 0 AND price <= 10000000)),
      currency         TEXT NOT NULL DEFAULT 'ETB',
      capacity         INTEGER NOT NULL DEFAULT 1 CHECK (capacity BETWEEN 1 AND 100),
      active           BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order       INTEGER NOT NULL DEFAULT 0,
      created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_appointment_services_business ON appointment_services(business_id, sort_order, created_at);

    CREATE TABLE IF NOT EXISTS availability_rules (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      weekday     SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
      start_time  TIME NOT NULL,
      end_time    TIME NOT NULL,
      CHECK (end_time > start_time)
    );
    CREATE INDEX IF NOT EXISTS idx_availability_rules_business ON availability_rules(business_id, weekday);

    CREATE TABLE IF NOT EXISTS availability_blocks (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      starts_at   TIMESTAMPTZ NOT NULL,
      ends_at     TIMESTAMPTZ NOT NULL,
      note        TEXT CHECK (note IS NULL OR char_length(note) <= 120),
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK (ends_at > starts_at)
    );
    CREATE INDEX IF NOT EXISTS idx_availability_blocks_business ON availability_blocks(business_id, starts_at);

    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS appointment_parallel INTEGER NOT NULL DEFAULT 1;

    ALTER TABLE orders ADD COLUMN IF NOT EXISTS appointment_service_id UUID REFERENCES appointment_services(id) ON DELETE SET NULL;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS ends_at TIMESTAMPTZ;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS party_size INTEGER;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS no_show BOOLEAN NOT NULL DEFAULT FALSE;
    CREATE INDEX IF NOT EXISTS idx_orders_appointments ON orders(business_id, starts_at) WHERE starts_at IS NOT NULL;
  `);
  await pool.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_appointment_check') THEN
        ALTER TABLE orders ADD CONSTRAINT orders_appointment_check
          CHECK (starts_at IS NULL OR (ends_at > starts_at AND party_size BETWEEN 1 AND 100));
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'businesses_appointment_parallel_check') THEN
        ALTER TABLE businesses ADD CONSTRAINT businesses_appointment_parallel_check CHECK (appointment_parallel BETWEEN 1 AND 50);
      END IF;
    END $$;
  `);
  console.log('✅ migrate105: appointment services, hours, closed times and booking columns ready');
};
