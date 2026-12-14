/**
 * services/safeHttp.ts — outbound HTTPS to tenant-supplied URLs, safe against SSRF.
 *
 * `validateUrl` (ssrfValidator.ts) checks a URL before a request, but a plain
 * `fetch` then resolves the host name again. A hostile DNS server can answer the
 * check with a public address and the connection with a private one
 * ("DNS rebinding", a time-of-check/time-of-use gap). This helper closes that gap:
 *
 *   1. HTTPS only; an IP-literal host is checked directly.
 *   2. The connection's own DNS lookup is replaced by one that rejects the
 *      request if ANY resolved address is blocked, so the address that is
 *      checked is the address that is connected to.
 *   3. Redirects are never followed (a 3xx is an error), as `redirect: 'error'`.
 *   4. The response body is capped (Content-Length checked up front, then the
 *      stream is counted), so a hostile endpoint cannot exhaust memory.
 *   5. One overall deadline covers DNS, connect, TLS and the body.
 *
 * TLS still verifies the certificate against the original host name (SNI is the
 * host name, not the pinned address).
 */
import dns from 'dns';
import https from 'https';
import net from 'net';
import type { LookupFunction } from 'net';
import { isBlockedIp } from './ssrfValidator';

export const DEFAULT_MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MiB
export const DEFAULT_TIMEOUT_MS = 10_000;

export type SafeHttpErrorCode =
  | 'malformed_url'
  | 'non_https_scheme'
  | 'blocked_address'
  | 'dns_resolution_failed'
  | 'redirect_not_allowed'
  | 'response_too_large'
  | 'timeout'
  | 'network_error';

export class SafeHttpError extends Error {
  code: SafeHttpErrorCode;
  status: number | null;
  constructor(code: SafeHttpErrorCode, message?: string, status: number | null = null) {
    super(message ?? code);
    this.name = code === 'timeout' ? 'TimeoutError' : 'SafeHttpError';
    this.code = code;
    this.status = status;
  }
}

export interface SafeHttpOptions {
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  maxBytes?: number;
}

export interface SafeHttpResponse {
  status: number;
  ok: boolean;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

/**
 * A `lookup` for http(s).request that refuses blocked addresses. It is called by
 * the socket itself, so no second, unchecked resolution can happen.
 */
export const pinnedLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { all: true }, (err, addresses) => {
    if (err) return callback(err, '', 0);
    const list = Array.isArray(addresses) ? addresses : [];
    if (!list.length) {
      return callback(Object.assign(new Error('dns_resolution_failed'), { code: 'ENOTFOUND' }), '', 0);
    }
    if (list.some(a => isBlockedIp(a.address))) {
      return callback(Object.assign(new Error('blocked_address'), { code: 'ESSRFBLOCKED' }), '', 0);
    }
    if ((options as { all?: boolean } | undefined)?.all) {
      return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
    }
    return callback(null, list[0].address, list[0].family);
  });
};

export function safeHttpsRequest(urlString: string, opts: SafeHttpOptions = {}): Promise<SafeHttpResponse> {
  const maxBytes = opts.maxBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let parsed: URL;
  try { parsed = new URL(urlString); } catch { return Promise.reject(new SafeHttpError('malformed_url')); }
  if (parsed.protocol !== 'https:') return Promise.reject(new SafeHttpError('non_https_scheme'));
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (host.toLowerCase() === 'localhost') return Promise.reject(new SafeHttpError('blocked_address'));
  // An IP literal never goes through `lookup`, so check it here.
  if (net.isIP(host) && isBlockedIp(host)) return Promise.reject(new SafeHttpError('blocked_address'));

  return new Promise<SafeHttpResponse>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => { if (!settled) { settled = true; clearTimeout(timer); fn(); } };

    const req = https.request(parsed, {
      method: opts.method ?? 'GET',
      headers: opts.headers,
      lookup: pinnedLookup,
      agent: false, // no pooled socket that could outlive the check
    }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400) {
        res.resume();
        req.destroy();
        return finish(() => reject(new SafeHttpError('redirect_not_allowed', `HTTP ${status} redirect`, status)));
      }
      const declared = Number(res.headers['content-length']);
      if (Number.isFinite(declared) && declared > maxBytes) {
        req.destroy();
        return finish(() => reject(new SafeHttpError('response_too_large', undefined, status)));
      }
      const chunks: Buffer[] = [];
      let size = 0;
      res.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > maxBytes) {
          req.destroy();
          finish(() => reject(new SafeHttpError('response_too_large', undefined, status)));
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', () => finish(() => resolve({
        status,
        ok: status >= 200 && status < 300,
        headers: res.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      })));
      res.on('error', (e) => finish(() => reject(new SafeHttpError('network_error', e.message, status))));
    });

    const timer = setTimeout(() => {
      req.destroy();
      finish(() => reject(new SafeHttpError('timeout', `timed out after ${timeoutMs} ms`)));
    }, timeoutMs);

    req.on('error', (e: Error & { code?: string }) => {
      const code: SafeHttpErrorCode = e.code === 'ESSRFBLOCKED' ? 'blocked_address'
        : (e.code === 'ENOTFOUND' || e.code === 'EAI_AGAIN') ? 'dns_resolution_failed'
        : 'network_error';
      finish(() => reject(new SafeHttpError(code, e.message)));
    });

    if (opts.body !== undefined) req.write(opts.body);
    req.end();
  });
}

module.exports = { safeHttpsRequest, pinnedLookup, SafeHttpError, DEFAULT_MAX_RESPONSE_BYTES, DEFAULT_TIMEOUT_MS };
