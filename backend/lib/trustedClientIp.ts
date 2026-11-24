import crypto from 'crypto';
import net from 'net';
import type { Request, Response, NextFunction } from 'express';

/**
 * Real client address behind the web app's proxy (QA security re-check).
 *
 * Browser API calls reach this server through the web app (Vercel rewrite)
 * and then Render's load balancer, so with `trust proxy` 1 `req.ip` is the
 * web app's outbound address, shared by many visitors. The web app's proxy
 * (frontend-next/proxy.ts) sends the visitor's address in CLIENT_IP_HEADER
 * together with a shared secret. Only when the secret matches does that
 * address become `req.ip` (for rate limits and audit logs); a direct request
 * to this server can't set it. Without API_PROXY_SECRET this does nothing.
 */
export const CLIENT_IP_HEADER = 'x-nb-client-ip';
export const PROXY_SECRET_HEADER = 'x-nb-proxy-secret';

function sameSecret(given: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function trustedClientIp(secret = process.env.API_PROXY_SECRET ?? '') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const given = req.get(PROXY_SECRET_HEADER);
    const claimed = (req.get(CLIENT_IP_HEADER) ?? '').trim();
    delete req.headers[PROXY_SECRET_HEADER];
    delete req.headers[CLIENT_IP_HEADER];
    if (secret.length >= 32 && given && sameSecret(given, secret) && net.isIP(claimed)) {
      Object.defineProperty(req, 'ip', { value: claimed, configurable: true, enumerable: true });
    }
    next();
  };
}
