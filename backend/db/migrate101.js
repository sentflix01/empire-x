/**
 * migrate101.js — Transport & Logistics audit
 * (note/2026-12-09-transport-logistics-audit, owner decisions 10 Dec 2026). Builder A.
 *
 * - orders.transport_details: trip (pick-up, drop-off, passengers, bags,
 *   flight), the customer's vehicle (type, plate), a parcel or move on a quote
 *   (from, to, weight, size, home size, floors, lifts), a rental choice (with
 *   driver, licence confirmed, deposit) and a vehicle enquiry (vehicle, question
 *   or viewing). One JSON object, at most 4,000 characters (F-002 to F-006).
 * - room_types.self_drive, driver_price_per_day, deposit_amount,
 *   licence_required: rental options of a vehicle (F-004).
 * - parcel_trackings: a delivery with a reference number the owner moves
 *   through booked → picked up → on the way → delivered; anyone with the number
 *   sees the status and times only (F-003). The owner's label stays private.
 *
 * Additive and idempotent. Rollback: drop the table and the new columns.
 */
module.exports = async function migrate101(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS transport_details JSONB');
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_transport_details_check') THEN
          ALTER TABLE orders ADD CONSTRAINT orders_transport_details_check
            CHECK (transport_details IS NULL OR (jsonb_typeof(transport_details) = 'object' AND octet_length(transport_details::text) <= 4000));
        END IF;
      END $$`);
    await client.query('ALTER TABLE room_types ADD COLUMN IF NOT EXISTS self_drive BOOLEAN NOT NULL DEFAULT TRUE');
    await client.query('ALTER TABLE room_types ADD COLUMN IF NOT EXISTS driver_price_per_day NUMERIC(12,2)');
    await client.query('ALTER TABLE room_types ADD COLUMN IF NOT EXISTS deposit_amount NUMERIC(12,2)');
    await client.query('ALTER TABLE room_types ADD COLUMN IF NOT EXISTS licence_required BOOLEAN NOT NULL DEFAULT FALSE');
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'room_types_rental_options_check') THEN
          ALTER TABLE room_types ADD CONSTRAINT room_types_rental_options_check CHECK (
            (driver_price_per_day IS NULL OR driver_price_per_day > 0)
            AND (deposit_amount IS NULL OR deposit_amount > 0)
            AND (self_drive OR driver_price_per_day IS NOT NULL));
        END IF;
      END $$`);
    await client.query(`
      CREATE TABLE IF NOT EXISTS parcel_trackings (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
        ref         TEXT NOT NULL UNIQUE CHECK (ref ~ '^[A-HJ-NP-Z2-9]{10}$'),
        order_id    UUID REFERENCES orders(id) ON DELETE SET NULL,
        label       TEXT CHECK (label IS NULL OR char_length(label) <= 120),
        status      TEXT NOT NULL DEFAULT 'booked' CHECK (status IN ('booked','picked_up','on_the_way','delivered')),
        events      JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(events) = 'array'),
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
    await client.query('CREATE INDEX IF NOT EXISTS idx_parcel_trackings_business ON parcel_trackings (business_id, created_at DESC)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_parcel_trackings_order ON parcel_trackings (order_id) WHERE order_id IS NOT NULL');
    await client.query('COMMIT');
    console.log('✅ migrate101: transport details, rental options, parcel tracking');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
