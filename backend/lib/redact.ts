/**
 * lib/redact.ts — removes secrets from URLs before they are logged, stored in
 * error_events, or sent to Sentry (audit F-015).
 *
 * Some URLs carry a credential: guest order links (/link/<token>), private
 * file links (signature in the query), Demo asset tokens. Anyone who can read
 * logs or error tracking must not be able to use them.
 */
export const REDACTED = '[REDACTED]';

/** Path segments that are themselves credentials or private storage keys. */
const SECRET_PATH_PATTERNS: RegExp[] = [
  /(\/api\/direct-orders\/link\/)[^/?#]+/gi,   // guest order token
  /(\/order\/)[^/?#]+/gi,                        // frontend guest order page
  /(\/api\/private-files\/)[^?#]+/gi,            // private file key
];

/** Query parameters whose values must never be recorded. */
const SECRET_QUERY_KEYS = new Set([
  'token', 'access_token', 'refresh_token', 'id_token', 'signature', 'sig',
  'demo_asset', 'code', 'otp', 'password', 'secret', 'key', 'apikey', 'api_key',
]);

/** Returns the URL (absolute or relative) with secret path segments and query values replaced. */
export function redactUrl(url: string | null | undefined): string {
  if (typeof url !== 'string' || !url) return url ?? '';
  const hashIndex = url.indexOf('#');
  const withoutHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const queryIndex = withoutHash.indexOf('?');
  let path = queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);
  const query = queryIndex === -1 ? '' : withoutHash.slice(queryIndex + 1);

  for (const pattern of SECRET_PATH_PATTERNS) path = path.replace(pattern, `$1${REDACTED}`);

  if (!query) return path;
  const redactedQuery = query.split('&').map((pair) => {
    const eq = pair.indexOf('=');
    const rawKey = eq === -1 ? pair : pair.slice(0, eq);
    let key = rawKey;
    try { key = decodeURIComponent(rawKey); } catch { /* keep raw */ }
    return SECRET_QUERY_KEYS.has(key.toLowerCase()) ? `${rawKey}=${REDACTED}` : pair;
  }).join('&');
  return `${path}?${redactedQuery}`;
}

/** Path only (no query), redacted — for grouping and storing request paths. */
export function redactPath(url: string | null | undefined): string | null {
  if (typeof url !== 'string' || !url) return null;
  return redactUrl(url).split('?')[0];
}

/** Headers that must not reach logs or error tracking. */
export const SECRET_HEADERS = ['authorization', 'cookie', 'set-cookie', 'x-api-key', 'x-jobs-secret'];

// ── Sentry ────────────────────────────────────────────────────────────────────

type Loose = Record<string, unknown>;

/** Scrubs a Sentry error event in place and returns it (beforeSend). */
export function scrubSentryEvent<T extends Loose>(event: T): T {
  const request = event.request as Loose | undefined;
  if (request) {
    if (typeof request.url === 'string') request.url = redactUrl(request.url);
    if (typeof request.query_string === 'string') request.query_string = redactUrl(`?${request.query_string}`).slice(1);
    else if (request.query_string && typeof request.query_string === 'object') request.query_string = REDACTED;
    delete request.cookies;
    delete request.data;
    const headers = request.headers as Loose | undefined;
    if (headers) for (const h of Object.keys(headers)) if (SECRET_HEADERS.includes(h.toLowerCase())) headers[h] = REDACTED;
  }
  const e: Loose = event;
  if (typeof e.transaction === 'string') e.transaction = redactUrl(e.transaction);
  // Transactions carry spans (outgoing HTTP calls, DB queries) whose
  // description and data hold full URLs, query strings included (audit NB-043).
  const spans = event.spans as Loose[] | undefined;
  if (Array.isArray(spans)) spans.forEach(scrubSentrySpan);
  const trace = (event.contexts as Loose | undefined)?.trace as Loose | undefined;
  if (trace) scrubSentrySpan(trace);
  const breadcrumbs = event.breadcrumbs as Loose[] | undefined;
  if (Array.isArray(breadcrumbs)) breadcrumbs.forEach(scrubSentryBreadcrumb);
  const user = event.user as Loose | undefined;
  if (user) { delete user.email; delete user.ip_address; delete user.username; }
  return event;
}

/** Span data keys that hold a URL, a target or a query string. */
const SPAN_URL_KEY = /(^|\.)(url|full|target|query|path)$/i;

function redactQueryValue(value: string): string {
  return value.startsWith('?') ? redactUrl(value) : redactUrl(`?${value}`).slice(1);
}

/** True for strings that are or contain a URL, path or query string. */
const looksLikeUrl = (s: string): boolean => s.includes('/') || s.startsWith('?');

/**
 * Scrubs one span (or the trace context) in place: the description, which for
 * HTTP spans is "METHOD url", and every URL-like or query-like data value.
 */
export function scrubSentrySpan<T extends Loose>(span: T): T {
  const s: Loose = span;
  if (typeof s.description === 'string') s.description = redactUrl(s.description);
  if (typeof s.name === 'string') s.name = redactUrl(s.name);
  const data = s.data as Loose | undefined;
  if (data && typeof data === 'object') {
    for (const [key, value] of Object.entries(data)) {
      if (typeof value !== 'string' || !SPAN_URL_KEY.test(key)) continue;
      data[key] = /query$/i.test(key) ? redactQueryValue(value) : redactUrl(value);
    }
  }
  // Streamed spans (Sentry 11, beforeSendSpan) carry `attributes` instead of
  // `data`; values are plain or `{ value, unit }` (url.full, http.target, http.query…).
  const attributes = s.attributes as Loose | undefined;
  if (attributes && typeof attributes === 'object') {
    for (const [k, v] of Object.entries(attributes)) {
      if (typeof v === 'string') {
        if (looksLikeUrl(v)) attributes[k] = redactUrl(v);
      } else if (v && typeof v === 'object' && typeof (v as Loose).value === 'string' && looksLikeUrl((v as Loose).value as string)) {
        (v as Loose).value = redactUrl((v as Loose).value as string);
      }
    }
  }
  return span;
}

/** Scrubs URLs in a breadcrumb in place and returns it (beforeBreadcrumb). */
export function scrubSentryBreadcrumb<T extends Loose>(crumb: T): T {
  const data = crumb.data as Loose | undefined;
  if (data) for (const k of ['url', 'from', 'to']) if (typeof data[k] === 'string') data[k] = redactUrl(data[k] as string);
  const c: Loose = crumb;
  if (typeof c.message === 'string') c.message = redactUrl(c.message);
  return crumb;
}



// ── Free text (audit NB-340) ─────────────────────────────────────────────────
// Error messages and stacks can carry what a person typed or was shown: an
// email address, a phone number, a token. They are replaced before an error
// report leaves the browser and again when the API stores it.
const EMAIL_IN_TEXT = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const JWT_IN_TEXT = /\beyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]{5,}/g;
const BEARER_IN_TEXT = /\b(Bearer|Basic)\s+[\w.~+/=-]{8,}/gi;
/** 9 or more digits, spaces or dashes allowed between: phone, account or card numbers. */
const LONG_NUMBER_IN_TEXT = /(?<![\w.])\+?\d(?:[\s-]?\d){8,}(?![\w.])/g;
const URL_IN_TEXT = /https?:\/\/[^\s"'<>()]+/gi;

/** Returns `text` with emails, tokens, long numbers and URL secrets replaced. */
export function scrubText(text: string | null | undefined): string {
  if (typeof text !== 'string' || !text) return text ?? '';
  return text
    .replace(URL_IN_TEXT, (url) => redactUrl(url))
    .replace(JWT_IN_TEXT, REDACTED)
    .replace(BEARER_IN_TEXT, `$1 ${REDACTED}`)
    .replace(EMAIL_IN_TEXT, '[email]')
    .replace(LONG_NUMBER_IN_TEXT, '[number]');
}
