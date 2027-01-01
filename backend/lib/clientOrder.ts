/**
 * lib/clientOrder.ts: an `orders` row as the buyer or the seller may see it, on the orders pages (routes/orders.ts)
 * and in "Download my data" (lib/accountData.ts). One list, so the two cannot drift apart.
 *
 * - `access_token_hash`, `contact_code_hash`: hashes of the private order link and of the emailed code.
 * - `idempotency_key`: replays a guest's order and returns its private link, so the seller must not see it (QA 24 Dec 2026).
 * - `receipt_key`: where the private receipt is stored; only whether there is one is told.
 * - `buyer_language`: for the buyer's emails only (DECISIONS 2027-01-01).
 */
export function clientOrder<T extends Record<string, unknown> | null | undefined>(row: T): T {
  if (!row) return row;
  const { access_token_hash: _hash, receipt_key: receiptKey, idempotency_key: _key, contact_code_hash: _code, buyer_language: _language, ...rest } = row as Record<string, unknown>;
  return { ...rest, has_receipt: !!receiptKey } as unknown as T;
}
