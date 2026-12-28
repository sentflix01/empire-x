/**
 * Which browser origins may call the API with credentials.
 *
 * Only origins the operator configured in FRONTEND_URL are trusted, plus the
 * local dev frontend outside production. There is deliberately no hard-coded
 * production fallback: the old fallback trusted https://nodbusiness.app, a
 * domain the project doesn't own, so whoever registered it could have read
 * users' refreshed access tokens (audit SEC-08).
 */
import type { NextFunction, Request, Response } from 'express';
import { cookieValue } from './cookies';
import { parseFrontendUrls } from './frontendUrl';

const LOCAL_DEV_FRONTEND = 'http://localhost:3002';

export function allowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const list = parseFrontendUrls(env);
  if (env.NODE_ENV !== 'production') list.push(LOCAL_DEV_FRONTEND);
  return [...new Set(list)];
}

/** Builds a matcher for a list that may contain wildcard entries such as https://*.vercel.app. */
export function originMatcher(origins: string[]): (origin: string) => boolean {
  const exact = new Set(origins.filter((o) => !o.includes('*')));
  const wildcards = origins
    .filter((o) => o.includes('*'))
    // Escape everything except "*", then let "*" match inside one host label
    // only (no dots, slashes or ports), so a pattern can't reach another domain.
    .map((p) => new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]*')}$`, 'i'));
  return (origin) => exact.has(origin) || wildcards.some((rx) => rx.test(origin));
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Refuses a write that carries `cookieName` from another site, on every route.
 * The Demo cookie is SameSite=None and is read before all routes, so without
 * this a foreign page could write as the visitor's Demo account. Real accounts
 * send a bearer token, which a foreign page doesn't have; their refresh cookie
 * is guarded by requireTrustedOrigin below. The API's own pages (the dev
 * payment sandbox) count as trusted.
 */
export function refuseCrossSiteCookieWrites(cookieName: string, isTrusted: (origin: string) => boolean) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.get('origin');
    const hasCookie = Boolean(cookieValue(req.get('cookie'), cookieName));
    if (SAFE_METHODS.has(req.method) || !hasCookie || !origin || isTrusted(origin) || origin === `${req.protocol}://${req.get('host')}`) { next(); return; }
    res.status(403).json({ error: 'Origin not allowed', code: 'ORIGIN_NOT_ALLOWED' });
  };
}

/**
 * Refuses a browser write whose Origin isn't trusted. Reads, and requests
 * without an Origin header (server-to-server, mobile apps), pass. Used on all of
 * /api/auth: a foreign page can't rotate or end a user's session, and can't
 * post a sign-in form that leaves the visitor in someone else's account
 * (login CSRF), even though it can't read the response.
 */
export function requireTrustedOrigin(isTrusted: (origin: string) => boolean) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.get('origin');
    if (SAFE_METHODS.has(req.method) || !origin || isTrusted(origin)) { next(); return; }
    res.status(403).json({ error: 'Origin not allowed', code: 'ORIGIN_NOT_ALLOWED' });
  };
}
