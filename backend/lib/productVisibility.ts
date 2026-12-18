/**
 * lib/productVisibility.ts — which products a signed-in buyer may see in the
 * cart, wishlist and price alerts (audit NB-476): the same rule as
 * GET /api/products/:id — active or sold out, not removed by a moderator —
 * plus the seller's own products.
 */

/** SQL: product `alias` may be shown to the user in parameter `userParam`. */
export function buyerVisibleProductSql(alias: string, userParam: string): string {
  if (!/^[a-z_][a-z0-9_]*$/i.test(alias) || !/^\$\d+$/.test(userParam)) throw new Error('buyerVisibleProductSql: bad arguments');
  return `((${alias}.status IN ('active','sold_out') AND ${alias}.removed_at IS NULL) OR ${alias}.seller_id = ${userParam})`;
}
