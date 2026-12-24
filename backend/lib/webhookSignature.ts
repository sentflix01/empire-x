/**
 * lib/webhookSignature.ts — HMAC signing of business webhook payloads (moved
 * from routes/businessWebhooks.ts, audit NB-052, so lib/queue.ts no longer
 * requires a route file).
 */
import crypto from 'crypto';

// ── HMAC Helpers ────────────────────────────────────────────────────────────────

/**
 * Sign a webhook payload with HMAC-SHA256 using the webhook secret.
 */
export function signWebhookPayload(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

/**
 * Verify a webhook signature against the payload and secret.
 */
export function verifyWebhookSignature(signature: string, payload: string, secret: string): boolean {
  const expected = signWebhookPayload(payload, secret);
  // Use timing-safe comparison
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}
