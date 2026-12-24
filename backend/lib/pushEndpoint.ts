/**
 * lib/pushEndpoint.ts — which push subscription a browser may register
 * (audit NB-529).
 *
 * The server POSTs every notification to the subscription's endpoint, so an
 * unchecked endpoint let any member make the server send requests to a host
 * of their choosing (blind SSRF), as often as notifications fire. A browser's
 * endpoint is always an https URL on its vendor's push service, so only those
 * hosts are accepted:
 *
 * - Chrome, Edge (Chromium), Opera, Samsung Internet, Brave: fcm.googleapis.com
 * - Firefox: updates.push.services.mozilla.com
 * - Safari 16+ (macOS, iOS/iPadOS home-screen apps): web.push.apple.com
 *   (subdomains of push.apple.com)
 * - Legacy Edge / Windows: *.notify.windows.com
 *
 * PUSH_EXTRA_HOSTS (comma-separated exact hosts) adds a host for a push
 * service not listed here, without a code change.
 */
const EXACT_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'];
const SUFFIX_HOSTS = ['.push.apple.com', '.notify.windows.com'];

export const MAX_ENDPOINT_LENGTH = 2048;
/** Browsers one account may receive push on; the oldest is dropped beyond this. */
export const MAX_SUBSCRIPTIONS_PER_USER = 10;
/** Longest wait for a push service before the next subscription is tried. */
export const PUSH_SEND_TIMEOUT_MS = 10_000;

// p256dh is a 65-byte P-256 public key (87 base64url characters); auth is 16 bytes (22).
const BASE64URL = /^[A-Za-z0-9_-]+={0,2}$/;

function extraHosts(): string[] {
  return (process.env.PUSH_EXTRA_HOSTS ?? '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
}

/** True when the endpoint is an https URL on a known browser push service. */
export function isAllowedPushEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || !endpoint || endpoint.length > MAX_ENDPOINT_LENGTH) return false;
  let url: URL;
  try { url = new URL(endpoint); } catch { return false; }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  if (url.port && url.port !== '443') return false;
  const host = url.hostname.toLowerCase();
  if (EXACT_HOSTS.includes(host) || extraHosts().includes(host)) return true;
  return SUFFIX_HOSTS.some((suffix) => host.endsWith(suffix) && host.length > suffix.length);
}

/** True when the keys look like a browser's subscription keys. */
export function arePushKeysValid(keys: unknown): keys is { p256dh: string; auth: string } {
  const k = keys as { p256dh?: unknown; auth?: unknown } | null | undefined;
  return typeof k?.p256dh === 'string' && typeof k?.auth === 'string'
    && k.p256dh.length >= 80 && k.p256dh.length <= 100 && BASE64URL.test(k.p256dh)
    && k.auth.length >= 16 && k.auth.length <= 32 && BASE64URL.test(k.auth);
}
