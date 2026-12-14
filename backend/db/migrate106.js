/**
 * migrate106.js - Staff for bookings, deposits, gift cards and packages.
 *
 * Beauty & Personal Care audit (note/2026-11-28-beauty-personal-care-audit),
 * builder A (no-code owner). Built on migrate105 (appointments) and the
 * direct-order flow: the platform never holds money.
 *
 * Staff (F-003):
 * - appointment_staff: a display name only (no other personal data), active, order.
 * - appointment_staff_services: which services each person does.
 * - staff_availability_rules: a person's own weekly hours (none = the
 *   business's booking hours).
 * - orders.staff_id: who the booking is with.
 * Deposits (F-004):
 * - appointment_services.deposit_amount (NULL = pay at the visit) and
 *   deposit_hold_hours (how long an unpaid deposit holds the time).
 * - orders.deposit_amount: the deposit asked when booked.
 * Gift cards and packages (F-005):
 * - gift_offers: what the business sells (a value, or N visits of a service).
 * - gift_codes: one per paid order; only the code's SHA-256 hash and last 4
 *   characters are stored; remaining value or visits; expiry.
 * - gift_redemptions: each use at the business.
 * - orders.gift_offer_id, orders.gift_recipient_name.
 *
 * Additive and idempotent. Rollback is dropping the new tables and columns.
 */
module.exports = async function migrate106(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS appointment_staff (
      id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      business_id  UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 60),
      active       BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order   INTEGER NOT NULL DEFAULT 0,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_appointment_staff_business ON appointment_staff(business_id, sort_order, created_at);

    CREATE TABLE IF NOT EXISTS appointment_staff_services (
      staff_id   UUID NOT NULL REFERENCES appointment_staff(id) ON DELETE CASCADE,
      service_id UUID NOT NULL REFERENCES appointment_services(id) ON DELETE CASCADE,
      PRIMARY KEY (staff_id, service_id)
    );
    CREATE INDEX IF NOT EXISTS idx_appointment_staff_services_service ON appointment_staff_services(service_id);

    CREATE TABLE IF NOT EXISTS staff_availability_rules (
      id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      staff_id   UUID NOT NULL REFERENCES appointment_staff(id) ON DELETE CASCADE,
      weekday    SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
      start_time TIME NOT NULL,
      end_time   TIME NOT NULL,
      CHECK (end_time > start_time)
    );
    CREATE INDEX IF NOT EXISTS idx_staff_availability_rules_staff ON staff_availability_rules(staff_id, weekday);

    ALTER TABLE orders ADD COLUMN IF NOT EXISTS staff_id UUID REFERENCES appointment_staff(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS idx_orders_staff_starts ON orders(staff_id, starts_at) WHERE staff_id IS NOT NULL;

    ALTER TABLE appointment_services ADD COLUMN IF NOT EXISTS deposit_amount NUMERIC(12,2);
    ALTER TABLE appointment_services ADD COLUMN IF NOT EXISTS deposit_hold_hours INTEGER NOT NULL DEFAULT 3;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS deposit_amount NUMERIC(12,2);

    CREATE TABLE IF NOT EXISTS gift_offers (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      kind        TEXT NOT NULL CHECK (kind IN ('gift_card','package')),
      name        TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
      description TEXT CHECK (description IS NULL OR char_length(description) <= 500),
      price       NUMERIC(12,2) NOT NULL CHECK (price > 0 AND price <= 1000000),
      currency    TEXT NOT NULL DEFAULT 'ETB',
      value       NUMERIC(12,2) CHECK (value IS NULL OR (value > 0 AND value <= 1000000)),
      visits      INTEGER CHECK (visits IS NULL OR visits BETWEEN 1 AND 100),
      service_id  UUID REFERENCES appointment_services(id) ON DELETE SET NULL,
      valid_days  INTEGER NOT NULL DEFAULT 365 CHECK (valid_days BETWEEN 30 AND 1095),
      active      BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order  INTEGER NOT NULL DEFAULT 0,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK ((kind = 'gift_card' AND value IS NOT NULL AND visits IS NULL)
          OR (kind = 'package' AND visits IS NOT NULL AND value IS NULL))
    );
    CREATE INDEX IF NOT EXISTS idx_gift_offers_business ON gift_offers(business_id, sort_order, created_at);

    ALTER TABLE orders ADD COLUMN IF NOT EXISTS gift_offer_id UUID REFERENCES gift_offers(id) ON DELETE SET NULL;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS gift_recipient_name TEXT;

    CREATE TABLE IF NOT EXISTS gift_codes (
      id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      business_id    UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      offer_id       UUID REFERENCES gift_offers(id) ON DELETE SET NULL,
      order_id       UUID UNIQUE REFERENCES orders(id) ON DELETE SET NULL,
      kind           TEXT NOT NULL CHECK (kind IN ('gift_card','package')),
      name           TEXT NOT NULL,
      code_hash      TEXT NOT NULL UNIQUE,
      code_last4     TEXT NOT NULL,
      initial_value  NUMERIC(12,2),
      balance        NUMERIC(12,2) CHECK (balance IS NULL OR balance >= 0),
      initial_visits INTEGER,
      visits_left    INTEGER CHECK (visits_left IS NULL OR visits_left >= 0),
      currency       TEXT NOT NULL DEFAULT 'ETB',
      expires_at     TIMESTAMPTZ NOT NULL,
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_gift_codes_business ON gift_codes(business_id, created_at);

    CREATE TABLE IF NOT EXISTS gift_redemptions (
      id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      gift_code_id UUID NOT NULL REFERENCES gift_codes(id) ON DELETE CASCADE,
      amount       NUMERIC(12,2) CHECK (amount IS NULL OR amount > 0),
      visits       INTEGER CHECK (visits IS NULL OR visits > 0),
      note         TEXT CHECK (note IS NULL OR char_length(note) <= 200),
      redeemed_by  UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK ((amount IS NOT NULL) <> (visits IS NOT NULL))
    );
    CREATE INDEX IF NOT EXISTS idx_gift_redemptions_code ON gift_redemptions(gift_code_id, created_at);
  `);
  await pool.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointment_services_deposit_check') THEN
        ALTER TABLE appointment_services ADD CONSTRAINT appointment_services_deposit_check
          CHECK ((deposit_amount IS NULL OR (deposit_amount > 0 AND (price IS NULL OR deposit_amount <= price)))
                 AND deposit_hold_hours BETWEEN 1 AND 24);
      END IF;
    END $$;
  `);
  console.log('✅ migrate106: booking staff, deposits, gift cards and packages ready');
};
