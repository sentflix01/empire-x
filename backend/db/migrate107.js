/**
 * migrate107.js - Food & Beverage: menu orders, ready times, free bookings,
 * catering requests, and the "Shisha Lounge" type renamed.
 *
 * Food & Beverage audit (note/2026-11-29-food-beverage-audit), builder A.
 * - businesses.business_type 'Shisha Lounge' becomes 'Lounge & Café' (F-003;
 *   owner decision 29 Nov 2026: shisha sales are banned under Proclamation
 *   1112/2019). Re-running changes nothing more.
 * - orders.ready_at: when a menu order is collected or delivered (F-004).
 * - orders.event_date, orders.guest_count: a catering request (F-006).
 * - orders.showroom_id: the website a menu order or catering request came from.
 * - businesses.order_prep_minutes: the earliest a menu order can be ready (F-004).
 * - appointment_services.is_free: a booking with no price, confirmed straight
 *   away (table reservations, F-005).
 *
 * Additive and idempotent. Rollback is dropping the new columns (the rename
 * can be reversed with the opposite UPDATE).
 */
module.exports = async function migrate107(pool) {
  await pool.query(`
    UPDATE businesses SET business_type = 'Lounge & Café' WHERE business_type = 'Shisha Lounge';

    ALTER TABLE orders ADD COLUMN IF NOT EXISTS ready_at TIMESTAMPTZ;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS event_date DATE;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS guest_count INTEGER;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS showroom_id UUID REFERENCES showrooms(id) ON DELETE SET NULL;
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS order_prep_minutes INTEGER NOT NULL DEFAULT 30;
    ALTER TABLE appointment_services ADD COLUMN IF NOT EXISTS is_free BOOLEAN NOT NULL DEFAULT FALSE;
    CREATE INDEX IF NOT EXISTS idx_orders_ready_at ON orders(business_id, ready_at) WHERE ready_at IS NOT NULL;
  `);
  await pool.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_guest_count_check') THEN
        ALTER TABLE orders ADD CONSTRAINT orders_guest_count_check CHECK (guest_count IS NULL OR guest_count BETWEEN 1 AND 100000);
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'businesses_order_prep_minutes_check') THEN
        ALTER TABLE businesses ADD CONSTRAINT businesses_order_prep_minutes_check CHECK (order_prep_minutes BETWEEN 0 AND 1440);
      END IF;
    END $$;
  `);
  console.log('✅ migrate107: menu orders, ready times, free bookings, catering requests; Shisha Lounge renamed');
};
