/**
 * One cookie's value from a raw Cookie header.
 *
 * Only /api/auth parses all cookies (cookie-parser in index.ts). Everything
 * else that needs a cookie, the Demo session, reads that one by name here.
 * A value that is not valid percent-encoding comes back as sent, so a broken
 * Demo cookie is still seen, and refused, instead of being taken for no cookie.
 */
export function cookieValue(header: string | undefined, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key !== name) continue;
    const raw = rest.join('=');
    try { return decodeURIComponent(raw); } catch { return raw; }
  }
  return undefined;
}
