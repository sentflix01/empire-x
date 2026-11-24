/**
 * Sends the visitor's address to the API with a shared secret, so the API's
 * rate limits and audit logs see the visitor rather than this app's outbound
 * address (QA security re-check). Vercel overwrites x-forwarded-for with the
 * client's public IP, so a visitor can't choose it. Incoming copies of these
 * headers are always removed; nothing is added without API_PROXY_SECRET.
 * The backend side is backend/lib/trustedClientIp.ts.
 */
export const CLIENT_IP_HEADER = 'x-nb-client-ip';
export const PROXY_SECRET_HEADER = 'x-nb-proxy-secret';

export function applyClientIpHeaders(
  pathname: string,
  headers: Headers,
  secret = process.env.API_PROXY_SECRET ?? '',
): void {
  headers.delete(CLIENT_IP_HEADER);
  headers.delete(PROXY_SECRET_HEADER);
  if (!pathname.startsWith('/api/') || secret.length < 32) return;
  const ip = (headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
  if (!ip) return;
  headers.set(CLIENT_IP_HEADER, ip);
  headers.set(PROXY_SECRET_HEADER, secret);
}
