/**
 * Largest values the products table can store (db/migrate.js, migrate43.js):
 * price and cost_price are NUMERIC(12,2), stock and min_stock are INTEGER.
 * Larger values used to reach Postgres and answer 500 (QA 2026-11-24); the
 * routes now refuse them with 422 like any other invalid number.
 */
export const MAX_PRICE = 9_999_999_999.99;
export const MAX_STOCK = 2_147_483_647;

/** A price a seller can charge: greater than 0 and storable. */
export function isValidPrice(value: number): boolean {
  return Number.isFinite(value) && value > 0 && value <= MAX_PRICE;
}

/** A cost price: 0 or more and storable. */
export function isValidCostPrice(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= MAX_PRICE;
}

/** A stock or minimum-stock count: a whole number from 0 and storable. */
export function isValidStock(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MAX_STOCK;
}
