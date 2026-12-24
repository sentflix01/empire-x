/**
 * lib/redact.ts — removes credentials from URLs before they reach error
 * tracking (audit F-015). Mirrors backend/lib/redact.ts.
 *
 * Guest order links (/order/<token>) and signed private-file links are
 * credentials: anyone who can read error reports must not be able to use them.
 */
export const REDACTED = '[REDACTED]';

const SECRET_PATH_PATTERNS: RegExp[] = [
  /(\/api\/direct-orders\/link\/)[^/?#]+/gi,
  /(\/order\/)[^/?#]+/gi,
  /(\/api\/private-files\/)[^?#]+/gi,
];

const SECRET_QUERY_KEYS = new Set([
  'token', 'access_token', 'refresh_token', 'id_token', 'signature', 'sig',
  'demo_asset', 'code', 'otp', 'password', 'secret', 'key', 'apikey', 'api_key',
]);

const SECRET_HEADERS = ['authorization', 'cookie', 'set-cookie', 'x-api-key'];

/** Returns the URL with secret path segments and query values replaced; drops the fragment. */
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

type Loose = Record<string, unknown>;

/** Scrubs URLs in a Sentry breadcrumb in place (beforeBreadcrumb). */
export function scrubSentryBreadcrumb<T extends Loose>(crumb: T): T {
  const data = crumb.data as Loose | undefined;
  if (data) for (const k of ['url', 'from', 'to']) if (typeof data[k] === 'string') data[k] = redactUrl(data[k] as string);
  const c: Loose = crumb;
  if (typeof c.message === 'string') c.message = redactUrl(c.message);
  return crumb;
}

/** Scrubs a Sentry error event in place (beforeSend). */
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
  const breadcrumbs = event.breadcrumbs as Loose[] | undefined;
  if (Array.isArray(breadcrumbs)) breadcrumbs.forEach(scrubSentryBreadcrumb);
  const user = event.user as Loose | undefined;
  if (user) { delete user.email; delete user.ip_address; delete user.username; }
  return event;
}

/** True for strings that are or contain a URL, path or query string. */
const looksLikeUrl = (s: string) => s.includes('/') || s.startsWith('?');

/**
 * Scrubs a streamed Sentry span in place (beforeSendSpan). Sentry 11 streams
 * spans by default and then ignores beforeSendTransaction, so span names
 * ("GET /order/<token>") and URL attributes (url.full, http.url, http.query…)
 * are cleaned here. Attribute values are plain or `{ value, unit }`.
 */
export function scrubSentrySpan<T extends Loose>(span: T): T {
  const s: Loose = span;
  if (typeof s.name === 'string') s.name = redactUrl(s.name);
  const attributes = s.attributes as Loose | undefined;
  if (attributes) {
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
