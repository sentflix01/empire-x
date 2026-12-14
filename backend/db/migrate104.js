/**
 * migrate104.js - Business & Commerce checkout: line items, delivery, coupons and options.
 *
 * Audit note/2026-11-27-business-commerce-audit (F-003 to F-006):
 * - order_items: one order can hold several products from one shop.
 * - business_delivery_zones + businesses.pickup_enabled: the owner's pickup
 *   and delivery choices, with a fee per zone and an optional free-over amount.
 * - orders: subtotal, discount (coupon), delivery method, zone and fee, the
 *   chosen product option (variant) for one-item orders, and whether the
 *   coupon use was counted (it is counted once, when the seller confirms payment).
 * - order_variant_reservations: stock held per option while an order is open,
 *   like order_inventory_reservations (migrate42) does per product.
 *
 * Additive and idempotent: only new tables and nullable or defaulted columns,
 * so existing orders and screens keep working. Rollback is dropping the new
 * tables and columns; nothing older reads them.
 */
module.exports = async function migrate104(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_delivery_zones (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      name        TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
      fee         NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (fee >= 0 AND fee <= 1000000),
      free_over   NUMERIC(12,2) CHECK (free_over IS NULL OR (free_over > 0 AND free_over <= 10000000)),
      eta_text    TEXT CHECK (eta_text IS NULL OR char_length(eta_text) <= 60),
      is_active   BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order  INTEGER NOT NULL DEFAULT 0,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_business_delivery_zones_business ON business_delivery_zones(business_id, sort_order);
    ALTER TABLE businesses ADD COLUMN IF NOT EXISTS pickup_enabled BOOLEAN NOT NULL DEFAULT TRUE;

    CREATE TABLE IF NOT EXISTS order_items (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      order_id      UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id    UUID REFERENCES products(id) ON DELETE SET NULL,
      variant_id    UUID REFERENCES product_variants(id) ON DELETE SET NULL,
      title         TEXT NOT NULL,
      variant_label TEXT,
      quantity      INTEGER NOT NULL CHECK (quantity > 0),
      unit_price    NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
      line_total    NUMERIC(12,2) NOT NULL CHECK (line_total >= 0),
      created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

    ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal NUMERIC(12,2);
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_id UUID REFERENCES coupons(id) ON DELETE SET NULL;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_counted BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_method TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_zone_id UUID REFERENCES business_delivery_zones(id) ON DELETE SET NULL;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_zone_name TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC(12,2) NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS variant_label TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS item_count INTEGER NOT NULL DEFAULT 1;

    CREATE TABLE IF NOT EXISTS order_variant_reservations (
      order_id   UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
      quantity   INTEGER NOT NULL CHECK (quantity > 0),
      status     TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved','committed','released')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (order_id, variant_id)
    );
  `);
  // Named CHECK constraints added once (ADD CONSTRAINT has no IF NOT EXISTS).
  await pool.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_delivery_method_check') THEN
        ALTER TABLE orders ADD CONSTRAINT orders_delivery_method_check CHECK (delivery_method IS NULL OR delivery_method IN ('pickup','delivery'));
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_money_parts_check') THEN
        ALTER TABLE orders ADD CONSTRAINT orders_money_parts_check CHECK (discount_amount >= 0 AND delivery_fee >= 0 AND item_count >= 1);
      END IF;
    END $$;
  `);
  console.log('✅ migrate104: order items, delivery zones, coupons and options on orders ready');
};
