import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requiresSignIn } from '@/lib/publicPaths';
import { safeReturnPath } from '@/lib/safeReturnPath';
import { buildCsp, createNonce } from '@/lib/csp';
import { applyClientIpHeaders } from '@/lib/clientIpForwarding';
import { checkPublicResource, E2E_API_MOCKS_COOKIE, isFullPageLoad, publicResourceLookup } from '@/lib/publicResourceStatus';

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001').replace(/\/$/, '');

/**
 * proxy.ts — Auth routing for Next.js 16+
 *
 * NOTE: In Next.js 16, this file MUST be named proxy.ts (not middleware.ts).
 * The convention was reversed — middleware.ts is deprecated, proxy.ts is the
 * active name that Next.js auto-invokes as edge middleware on every request.
 */

const AUTH_PAGES = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
]);

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip Next.js internals and static files
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.')
  ) {
    if (!pathname.startsWith('/api/')) return NextResponse.next();
    // API calls go on to the backend (next.config rewrite) with the
    // visitor's address, signed, for its rate limits and audit logs.
    const apiHeaders = new Headers(request.headers);
    applyClientIpHeaders(pathname, apiHeaders);
    return NextResponse.next({ request: { headers: apiHeaders } });
  }

  // Non-sensitive hint cookie ("this browser may have a session") — the JWT
  // itself is never stored client-side (TD-014). Real verification happens
  // via the HttpOnly refresh cookie against the API.
  const isLoggedIn = request.cookies.get('nb_auth')?.value === '1';
  // A Demo cookie and the hint cookie look the same to this edge guard. Let a
  // Demo visitor open sign-in so they can authenticate their canonical Real
  // identity; the auth request explicitly clears Demo selectors server-side.
  const hasDemoSelector = request.cookies.has('demo_session') || request.cookies.has('demo_track1');
  const explicitlySwitchingToReal = request.nextUrl.searchParams.get('intent') === 'real';

  // Preserve old bookmarked chooser links while removing account selection from
  // the current one-identity registration and sign-in journey.
  if (pathname === '/choose-mode') {
    const target = new URL(request.nextUrl.searchParams.get('intent') === 'signup' ? '/register' : '/login', request.url);
    const returnTo = request.nextUrl.searchParams.get('return');
    const safeReturn = safeReturnPath(returnTo, '');
    if (safeReturn) target.searchParams.set('return', safeReturn);
    return NextResponse.redirect(target);
  }

  // Authenticated users on auth pages return to their workspace.
  if (isLoggedIn && AUTH_PAGES.has(pathname) && !hasDemoSelector && !explicitlySwitchingToReal) {
    return NextResponse.redirect(new URL('/feed', request.url));
  }

  // Guests on known protected pages → sign-in with a return URL. Unknown
  // paths fall through to the not-found page (audit F-036).
  if (!isLoggedIn && requiresSignIn(pathname)) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('return', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // A product or business site that doesn't exist answers a real 404, not a
  // 200 page that says "not found" (QA D-06). Guests and crawlers only: a
  // signed-in visitor may own a private page the public API hides, so their
  // request goes on to the page as before. Only a confirmed API 404 counts.
  // E2E specs that fake the API in the browser (page.route) name pages the real
  // API doesn't have; they set this cookie. It counts only on a server started
  // with E2E_ALLOW_API_MOCKS=1 (CI and local E2E), and can only skip this check.
  const fakingApi = process.env.E2E_ALLOW_API_MOCKS === '1' && request.cookies.get(E2E_API_MOCKS_COOKIE)?.value === '1';
  if (!isLoggedIn && !fakingApi && isFullPageLoad(request.headers)) {
    const lookup = publicResourceLookup(pathname);
    if (lookup && ('missing' in lookup || await checkPublicResource(API_BASE, lookup.apiPath) === 'missing')) {
      return withCsp(request, new URL('/_nb-not-found', request.url));
    }
  }

  return withCsp(request);
}

/**
 * Page responses carry a nonce-based CSP (audit F-016). Next.js reads the
 * policy from the request headers and adds the nonce to its scripts; the
 * root layout reads x-nonce for the theme script.
 */
function withCsp(request: NextRequest, notFoundRewrite?: URL) {
  const nonce = createNonce();
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV !== 'production',
    apiHost: process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001',
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  applyClientIpHeaders(request.nextUrl.pathname, requestHeaders); // drops spoofed copies on pages
  requestHeaders.set('Content-Security-Policy', csp);
  // A rewrite to a path no route matches renders app/not-found.tsx with status 404.
  const response = notFoundRewrite
    ? NextResponse.rewrite(notFoundRewrite, { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
