/**
 * lib/retiredRoutes.ts — Routes that are retired or on their way out (audit
 * NB-087), in one list used by middleware/deprecation.ts (response headers),
 * scripts/generate-api-docs.js (`deprecated` in openapi.json) and the tests.
 *
 * To retire a route: add it here with `sunset` in the future, keep it working
 * until then, and change it to answer 410 on that date. The rules are in
 * docs/architecture/API_VERSIONING.md.
 */
export interface RetiredRoute {
  method: string;
  path: string;
  /** Day the route was announced as deprecated (YYYY-MM-DD, UTC). */
  since: string;
  /** Day it stopped, or will stop, working (YYYY-MM-DD, UTC). */
  sunset: string;
  /** What to use instead. */
  instead: string;
}

const MONEY = 'Buyers pay the seller directly: POST /api/direct-orders/.';

export const RETIRED_ROUTES: readonly RetiredRoute[] = [
  { method: 'POST', path: '/api/coupons/use', since: '2026-10-02', sunset: '2026-10-02', instead: 'Nothing: usage is counted when the seller confirms payment.' },
  { method: 'POST', path: '/api/auth/workspace', since: '2026-10-15', sunset: '2026-10-15', instead: 'POST /api/auth/demo after signing out.' },
  { method: 'POST', path: '/api/auth/onboarding-mode', since: '2026-10-15', sunset: '2026-10-15', instead: 'POST /api/auth/demo after signing out.' },
  { method: 'POST', path: '/api/orders/checkout/session', since: '2026-10-16', sunset: '2026-10-16', instead: MONEY },
  { method: 'POST', path: '/api/orders/checkout/chapa', since: '2026-10-16', sunset: '2026-10-16', instead: MONEY },
  { method: 'POST', path: '/api/wallet/topup', since: '2026-10-16', sunset: '2026-10-16', instead: MONEY },
  { method: 'POST', path: '/api/wallet/debit', since: '2026-10-16', sunset: '2026-10-16', instead: MONEY },
  { method: 'POST', path: '/api/wallet/refund', since: '2026-10-16', sunset: '2026-10-16', instead: MONEY },
  { method: 'POST', path: '/api/wallet/topup/chapa', since: '2026-10-16', sunset: '2026-10-16', instead: MONEY },
  { method: 'POST', path: '/api/wallet/topup/stripe', since: '2026-10-16', sunset: '2026-10-16', instead: MONEY },
  { method: 'POST', path: '/api/telegram/connect', since: '2026-12-19', sunset: '2026-12-19', instead: 'POST /api/telegram/link.' },
];

module.exports = { RETIRED_ROUTES };
