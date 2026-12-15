/**
 * Axios HTTP client for Next.js.
 *
 * TD-001 / TD-014 (completed): access token is stored IN MEMORY ONLY.
 * A short-lived token (15 min) lives in a module-level variable. On expiry,
 * the 401 interceptor silently calls POST /api/auth/refresh, which uses the
 * HttpOnly refresh_token cookie — JavaScript can never read that cookie.
 *
 * For middleware route gating we set a NON-SENSITIVE hint cookie (`nb_auth=1`)
 * whose only meaning is "this browser may have a session" — stealing it
 * grants nothing. The real session always re-hydrates through /refresh.
 *
 * Nothing about the JWT is ever written to localStorage or a JS-readable cookie.
 */
import axios, { InternalAxiosRequestConfig } from 'axios';

const API_BASE_URL = typeof window !== 'undefined'
  ? ''
  : (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001');

// ── In-memory access token store ─────────────────────────────────────────────
let _accessToken: string | null = null;

const AUTH_HINT_COOKIE = 'nb_auth';
const HINT_MAX_AGE = 7 * 24 * 60 * 60; // 7 days — matches refresh-token lifetime

function setHintCookie() {
  const isSecure = typeof window !== 'undefined' && window.location.protocol === 'https:';
  document.cookie = `${AUTH_HINT_COOKIE}=1; path=/; max-age=${HINT_MAX_AGE}; SameSite=Lax${isSecure ? '; Secure' : ''}`;
}

function clearHintCookie() {
  document.cookie = `${AUTH_HINT_COOKIE}=; path=/; max-age=0`;
}

function clearLegacyTokenArtifacts() {
  // Pre-TD-014 builds persisted the JWT in localStorage / a JS cookie.
  // Remove them so a stale token can never be resurrected.
  // Wrapped in try/catch — localStorage throws in incognito on some browsers.
  try { localStorage.removeItem('access_token'); } catch { /* incognito — ignore */ }
  try { document.cookie = 'access_token=; path=/; max-age=0'; } catch { /* ignore */ }
}

export function storeToken(token: string) {
  _accessToken = token;
  // Hint cookie only — never the token itself (TD-014).
  if (typeof window !== 'undefined') {
    setHintCookie();
    clearLegacyTokenArtifacts();
    try { localStorage.removeItem('nodbusiness_account_mode'); } catch { /* old mode hint is not authoritative */ }
  }
}

export function clearToken() {
  _accessToken = null;
  if (typeof window !== 'undefined') {
    clearHintCookie();
    clearLegacyTokenArtifacts();
    try { localStorage.removeItem('nodbusiness_account_mode'); } catch { /* old mode hint is not authoritative */ }
  }
}

export function getAccessToken() {
  return _accessToken;
}

// ── Demo session ended ───────────────────────────────────────────────────────
// The API refuses every request once a Demo practice session has ended, become
// invalid, or Demo is switched off. Refreshing cannot help, so the app is told
// once (AuthContext leaves Demo and explains why) instead of showing
// connection errors under a Demo banner that no longer works.
export const DEMO_ENDED_EVENT = 'nb:demo-ended';
const DEMO_ENDED_CODES = new Set(['DEMO_SESSION_INVALID', 'DEMO_SESSION_EXPIRED', 'DEMO_DISABLED']);
let _demoEndedSent = false;

export function isDemoEndedResponse(status: number | undefined, data: unknown): boolean {
  const code = data && typeof data === 'object' ? (data as { code?: unknown }).code : undefined;
  return (status === 401 || status === 503) && typeof code === 'string' && DEMO_ENDED_CODES.has(code);
}

function announceDemoEnded() {
  if (_demoEndedSent || typeof window === 'undefined') return;
  _demoEndedSent = true;
  window.dispatchEvent(new Event(DEMO_ENDED_EVENT));
}

// ── Session lost ─────────────────────────────────────────────────────────────
// The refresh cookie was rejected (expired, revoked, or signed out elsewhere).
// AuthContext listens and drops the signed-in user, so badge polls and sockets
// stop instead of sending a 401 to the API every few minutes.
export const SESSION_EXPIRED_EVENT = 'nb:session-expired';

function announceSessionExpired() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

// ── Minimum age (decision 2026-12-09 "App batch", part 1) ───────────────────
// The API answers 403 AGE_CONFIRMATION_REQUIRED until an account made before
// the age check confirms its date of birth, and 403 AGE_RESTRICTED once the
// date showed the person is under 18. AuthContext listens and reloads the
// account, so the age screen (components/auth/AgeGate.tsx) takes over.
export const AGE_GATE_EVENT = 'nb:age-gate';
const AGE_GATE_CODES = new Set(['AGE_CONFIRMATION_REQUIRED', 'AGE_RESTRICTED']);

export function isAgeGateResponse(status: number | undefined, data: unknown): boolean {
  const code = data && typeof data === 'object' ? (data as { code?: unknown }).code : undefined;
  return status === 403 && typeof code === 'string' && AGE_GATE_CODES.has(code);
}

function announceAgeGate() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(AGE_GATE_EVENT));
}

// ── One refresh at a time ────────────────────────────────────────────────────
// The refresh token is single-use: each successful refresh revokes it and sets
// a new cookie. Two refreshes sent with the same cookie therefore always end
// with one 401 — and that 401 used to clear the token the winner just stored.
// This happened on every page load (ensureFreshToken and the 401 interceptor
// each started their own refresh) and whenever two tabs refreshed together.
// Every caller now shares one in-flight refresh, and across tabs the Web Locks
// API makes the second tab wait until the first has received its new cookie.
const REFRESH_LOCK = 'nb-auth-refresh';
let _refreshing: Promise<string | null> | null = null;

function postRefresh(): Promise<string | null> {
  return axios
    .post(`${API_BASE_URL}/api/auth/refresh`, {}, { withCredentials: true })
    .then(r => {
      const newToken: string = r.data.access_token;
      storeToken(newToken); // updates memory + nb_auth hint cookie
      return newToken;
    })
    .catch(error => {
      if (isDemoEndedResponse(error?.response?.status, error?.response?.data)) {
        clearToken();
        announceDemoEnded();
        return null;
      }
      // Only a definite "no session" answer ends the session; a network
      // failure or a server error leaves the user signed in to try again.
      const status = error?.response?.status;
      if (status === 401 || status === 403) {
        clearToken();
        announceSessionExpired();
      }
      return null;
    });
}

export function refreshAccessToken(): Promise<string | null> {
  if (_refreshing) return _refreshing;
  const locks = typeof navigator !== 'undefined'
    ? (navigator as Navigator & { locks?: LockManager }).locks
    : undefined;
  const run = locks?.request
    ? locks.request(REFRESH_LOCK, () => postRefresh())
    : postRefresh();
  _refreshing = Promise.resolve(run).finally(() => { _refreshing = null; });
  return _refreshing;
}

// ── ensureFreshToken — used by authSlice to hydrate token on page load ────────
// Returns true if a valid token is available (from memory or refresh cookie).
// Returns false if the user has no valid session at all.
export async function ensureFreshToken(): Promise<boolean> {
  // Already have a token in memory — nothing to do
  if (_accessToken) return true;
  return (await refreshAccessToken()) !== null;
}

/**
 * Fetch helper for components that use native fetch instead of the Axios
 * client. Keep auth and the Real-only content boundary identical across both
 * request paths.
 */
export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const hasAuthHint = typeof document !== 'undefined' && /(?:^|;\s*)nb_auth=1(?:;|$)/.test(document.cookie);
  if (!_accessToken && hasAuthHint) await ensureFreshToken();

  const headers = new Headers(
    typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined,
  );
  new Headers(init.headers).forEach((value, name) => headers.set(name, value));

  if (_accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${_accessToken}`);
  }
  if (typeof window !== 'undefined') {
    try {
      if (localStorage.getItem('nodbusiness_real_mode') === 'true') {
        headers.set('X-Real-Only', '1');
      } else {
        headers.delete('X-Real-Only');
      }
    } catch { /* storage may be disabled; preserve the caller's request state */ }
  }

  return fetch(input, {
    ...init,
    headers,
    credentials: init.credentials ?? 'include',
  });
}

// ── Axios instance ────────────────────────────────────────────────────────────
const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // 60s — Render free tier cold starts can take 30-50s
  withCredentials: true, // send HttpOnly refresh_token cookie on every request
});

// Seconds left before the in-memory access token expires (null: unknown).
// Reads only the JWT's public `exp` claim; nothing is verified or stored.
function secondsUntilExpiry(token: string): number | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === 'number' ? exp - Date.now() / 1000 : null;
  } catch {
    return null;
  }
}

const NO_PREFLIGHT_REFRESH = ['/api/auth/refresh', '/api/auth/login', '/api/auth/logout', '/api/auth/register'];

// Attach access token from memory on every request. In the browser, a request
// sent before the session has been restored (first render after a page load)
// or with a token about to expire used to go out unauthenticated, get a 401,
// refresh, and retry: every admin page logged red 401s in the console (and the
// DevOps feed's 15-second poll did so every 15 minutes). Refresh first instead.
client.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  if (typeof window !== 'undefined' && !NO_PREFLIGHT_REFRESH.some(p => config.url?.includes(p))) {
    const hasAuthHint = /(?:^|;\s*)nb_auth=1(?:;|$)/.test(document.cookie);
    const left = _accessToken ? secondsUntilExpiry(_accessToken) : null;
    if ((!_accessToken && hasAuthHint) || (left !== null && left < 30)) {
      await refreshAccessToken();
    }
  }
  if (_accessToken) {
    config.headers.Authorization = `Bearer ${_accessToken}`;
  }
  return config;
});

// ── 401 interceptor — silent token refresh ───────────────────────────────────
client.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config;

    if (isDemoEndedResponse(error.response?.status, error.response?.data)) {
      clearToken();
      announceDemoEnded();
    }
    if (isAgeGateResponse(error.response?.status, error.response?.data)) announceAgeGate();

    // Only attempt refresh on 401, and only once per request
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !isDemoEndedResponse(error.response?.status, error.response?.data) &&
      !originalRequest._retried &&
      typeof window !== 'undefined'
    ) {
      // Never attempt refresh on auth pages — there is no session there.
      // Attempting it causes noisy 401s in the console and wastes a round-trip.
      const AUTH_PAGE_PREFIXES = ['/login', '/register', '/forgot-password', '/reset-password', '/verify', '/auth/google/callback'];
      const onAuthPage = AUTH_PAGE_PREFIXES.some(p => window.location.pathname.startsWith(p));

      // Only skip refresh for /refresh and /login endpoints, not all /api/auth/ routes.
      // This allows /api/auth/me to trigger a silent refresh when the access token expires.
      const isAuthEndpoint =
        originalRequest.url?.includes('/api/auth/refresh') ||
        originalRequest.url?.includes('/api/auth/login') ||
        originalRequest.url?.includes('/api/auth/logout');

      if (!isAuthEndpoint && !onAuthPage) {
        originalRequest._retried = true;
        const sentWith = String(originalRequest.headers?.Authorization ?? '');
        // Another request may already have refreshed while this one was in
        // flight: retry with the newer token instead of spending the cookie.
        const newToken = _accessToken && sentWith !== `Bearer ${_accessToken}`
          ? _accessToken
          : await refreshAccessToken();
        if (newToken) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return client(originalRequest);
        }
        // refreshAccessToken() already cleared the token and announced the
        // lost session when the API said there is none.
      }
    }

    // Normalise timeout errors into a consistent shape
    if (error.code === 'ECONNABORTED' || error.code === 'ERR_CANCELED') {
      return Promise.reject({
        error: 'Request timed out. Please try again.',
        isTimeout: true,
      });
    }

    // Reject with the response body, but keep the HTTP status attached so
    // callers can branch on it (e.g. checkout treating 503 "payments not
    // configured" differently from 4xx validation failures).
    const payload = error.response?.data ?? error;
    if (error.response?.status) {
      return Promise.reject(
        Object.assign(
          payload && typeof payload === 'object' ? payload : { error: payload },
          { status: error.response.status },
        ),
      );
    }
    return Promise.reject(payload);
  }
);

export default client;
