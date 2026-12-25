/**
 * A random key for the Idempotency-Key header (A-Z a-z 0-9 . _ : -). Guests send
 * it too, and the API needs at least 32 characters from a guest because the key
 * is their only scope (DECISIONS 2026-12-09 App batch, decision 9): a UUID is 36,
 * the fallback 64 hex characters.
 */
export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
