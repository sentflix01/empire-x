/**
 * migrate109.js — Hospitality & Tourism audit (note/2026-12-04-hospitality-tourism-audit,
 * owner decisions 4 Dec 2026). Builder A.
 *
 * - room_types.kind: 'room' (a night) or 'vehicle' (a rental day). Car rental
 *   reuses the rooms calendar: units = cars of that kind, price per day,
 *   pick-up and return dates, no double-booking (F-005).
 * - tours + tour_departures: a tour of 1 to 60 days with a price per person;
 *   the owner adds fixed departure dates with seats. A booking is an order
 *   with tour_departure_id, event_date = the departure date and guest_count =
 *   seats; it holds the seats for 48 hours like a room request (F-002).
 * - appointment_services.start_times: fixed start times for a day tour or
 *   activity ('09:00', '14:00'); empty = every step as before (F-003).
 *
 * Additive and idempotent. Rollback: drop the two tables and the three columns.
 */
module.exports = async function migrate109(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`ALTER TABLE room_types ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'room'`);
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'room_types_kind_check') THEN
          ALTER TABLE room_types ADD CONSTRAINT room_types_kind_check CHECK (kind IN ('room', 'vehicle'));
        END IF;
      END $$`);

    await client.query(`
      CREATE TABLE IF NOT EXISTS tours (
        id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id      UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
        name             TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
        description      TEXT CHECK (description IS NULL OR char_length(description) <= 1000),
        itinerary        TEXT CHECK (itinerary IS NULL OR char_length(itinerary) <= 4000),
        included         TEXT CHECK (included IS NULL OR char_length(included) <= 1000),
        not_included     TEXT CHECK (not_included IS NULL OR char_length(not_included) <= 1000),
        photo_url        TEXT CHECK (photo_url IS NULL OR char_length(photo_url) <= 2000),
        days             INT NOT NULL DEFAULT 1 CHECK (days BETWEEN 1 AND 60),
        price_per_person NUMERIC(12,2) NOT NULL CHECK (price_per_person > 0),
        currency         TEXT NOT NULL DEFAULT 'ETB',
        active           BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order       INT NOT NULL DEFAULT 0,
        created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
    await client.query('CREATE INDEX IF NOT EXISTS idx_tours_business ON tours (business_id, sort_order, created_at)');
    await client.query(`
      CREATE TABLE IF NOT EXISTS tour_departures (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tour_id    UUID NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
        start_date DATE NOT NULL,
        seats      INT NOT NULL CHECK (seats BETWEEN 1 AND 500),
        active     BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (tour_id, start_date)
      )`);
    await client.query('CREATE INDEX IF NOT EXISTS idx_tour_departures_date ON tour_departures (tour_id, start_date)');
    await client.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS tour_departure_id UUID REFERENCES tour_departures(id) ON DELETE SET NULL');
    await client.query('CREATE INDEX IF NOT EXISTS idx_orders_tour_departure ON orders (tour_departure_id) WHERE tour_departure_id IS NOT NULL');

    await client.query('ALTER TABLE appointment_services ADD COLUMN IF NOT EXISTS start_times TEXT[]');
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointment_services_start_times_check') THEN
          ALTER TABLE appointment_services ADD CONSTRAINT appointment_services_start_times_check
            CHECK (start_times IS NULL OR cardinality(start_times) <= 12);
        END IF;
      END $$`);
    await client.query('COMMIT');
    console.log('✅ migrate109: room kinds, tours and departures, fixed start times');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
