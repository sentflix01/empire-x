/**
 * lib/publicPaths.ts — Route visibility policy
 *
 * GUEST ACCESS POLICY:
 *   Guests can browse read-only discovery pages.
 *   Write actions (post, like, comment, follow) prompt sign-up.
 *   Builder pages remain auth-gated at all times.
 */

const PUBLIC_PATHS = new Set([
  '/',
  '/landing',
  '/login',
  '/auth/google/callback',
  '/auth/telegram/callback',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/choose-account',
  '/choose-mode',   // always accessible — handles own auth check via AuthContext
  '/service-agreement',
  '/guide',         // Rules for your website: readable before sign-up (publish acknowledgements, 29 Nov 2026)
  '/track',         // Parcel tracking by reference number (Transport & Logistics audit F-003)
  '/community-guidelines',
  '/appeal',        // signed-out appeal against a moderation decision (NB-012); noindex
  '/not-found',
  '/offline',       // served by the service worker when the network is down
  '/sitemap',
  '/robots',
  '/onboarding',
  // Guest-browsable discovery pages (read-only)
  '/feed',
  '/marketplace',
  '/businesses',
  '/showrooms',
  '/explore',
  '/nearby',
]);

// Builder pages — auth-gated at all times
const SHOWROOM_BUILDER_PAGES = new Set([
  '/showroom/create',
  '/showroom/templates',
  '/showroom/samples',
  '/showroom/studio',
]);

// Pages that require login even if prefixes would otherwise match
const AUTH_ONLY_PREFIXES = [
  '/messages', '/notifications', '/settings', '/profile/edit',
  '/account', '/wallet', '/orders', '/cart', '/bookmarks',
  '/analytics', '/referral', '/coupons', '/friends',
  '/scorecard',
  // Product builder pages share the public /products/ prefix (audit F-012).
  '/products/create', '/products/edit', '/products/scan',
];

export function isPublicPath(pathname: string): boolean {
  // Auth-only overrides everything
  if (AUTH_ONLY_PREFIXES.some(p => pathname === p || pathname.startsWith(p + '/'))) return false;
  // Builder pages always gated
  if (SHOWROOM_BUILDER_PAGES.has(pathname)) return false;
  // Exact match
  if (PUBLIC_PATHS.has(pathname)) return true;
  // Public prefixes
  if (pathname.startsWith('/p/')) return true;
  if (pathname.startsWith('/products/')) return true;
  if (pathname.startsWith('/profile/')) return true;
  if (pathname.startsWith('/showroom/')) return true;
  if (pathname.startsWith('/showrooms/')) return true;
  if (pathname.startsWith('/businesses/')) return true;
  if (pathname.startsWith('/hashtag/')) return true;
  if (pathname.startsWith('/guide/')) return true;
  // Parcel tracking: the reference number is the only key; only the status is shown.
  if (pathname.startsWith('/track/')) return true;
  // Private order links for guest checkout; access is the token itself.
  if (pathname.startsWith('/order/')) return true;
  return false;
}

/**
 * Top-level segments of real app pages that need sign-in. The edge proxy
 * sends guests to sign-in only under these; any other unknown path reaches
 * the not-found page with a 404 instead (audit F-036). A test checks that
 * every page in app/ is either public or listed here.
 */
export const SIGN_IN_ROOTS: ReadonlySet<string> = new Set([
  'account', 'admin', 'analytics', 'bookmarks', 'business', 'cart', 'coupons',
  'friends', 'messages', 'notifications', 'orders', 'privacy', 'products',
  'profile', 'referral', 'scorecard', 'search', 'settings', 'showroom', 'wallet',
]);

/** True when a guest asking for this path should be sent to sign-in. */
export function requiresSignIn(pathname: string): boolean {
  if (isPublicPath(pathname)) return false;
  return SIGN_IN_ROOTS.has(pathname.split('/')[1] ?? '');
}

/** True when path is guest-browsable but write actions require sign-up */
export function isGuestBrowsablePath(pathname: string): boolean {
  return [
    '/feed', '/marketplace', '/businesses', '/showrooms',
    '/explore', '/nearby',
  ].some(p => pathname === p) ||
    pathname.startsWith('/products/') ||
    pathname.startsWith('/showroom/') ||
    pathname.startsWith('/showrooms/') ||
    pathname.startsWith('/profile/') ||
    pathname.startsWith('/businesses/');
}
