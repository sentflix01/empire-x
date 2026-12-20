/**
 * services/safeFetch.ts — outbound HTTPS to addresses people typed in
 * (showroom data sources, business webhooks), safe against SSRF.
 *
 * validateUrl() checks the name before the request, but fetch() resolves the
 * name again when it connects, so a name that answers with a public address
 * first and a private one second (DNS rebinding) got through (audit NB-080).
 * Here the check runs inside the connection's own DNS lookup, so the address
 * that is checked is the address that is used. The response body is capped,
 * redirects are not followed, and the whole request has a deadline.
 */
import dns from 'dns';
import https from 'https';
import type { LookupFunction } from 'net';
import { isBlockedIp, validateUrl } from './ssrfValidator';

export const SAFE_FETCH_DEFAULT_MAX_BYTES = 1024 * 1024;
export const SAFE_FETCH_DEFAULT_TIMEOUT_MS = 10_000;

export class SsrfBlockedError extends Error {
  readonly code = 'SSRF_BLOCKED';
  constructor(reason: string) { super(`Blocked by URL safety policy: ${reason}`); this.name = 'SsrfBlockedError'; }
}

export class ResponseTooLargeError extends Error {
  readonly code = 'RESPONSE_TOO_LARGE';
  constructor(maxBytes: number) { super(`Response larger than ${maxBytes} bytes`); this.name = 'ResponseTooLargeError'; }
}

export interface SafeFetchOptions {
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  maxBytes?: number;
  /** false: answer as soon as the status arrives and close the connection without reading the body. */
  readBody?: boolean;
}

export interface SafeFetchResponse {
  ok: boolean;
  status: number;
  statusText: string;
  headers: Record<string, string | string[] | undefined>;
  text(): Promise<string>;
  json(): Promise<unknown>;
}

/** dns.lookup that refuses a private, loopback or otherwise blocked address. */
export const guardedLookup = ((hostname: string, options: dns.LookupOptions, callback: (...args: unknown[]) => void) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) { callback(err); return; }
    const list = (addresses as dns.LookupAddress[]) ?? [];
    if (!list.length) { callback(Object.assign(new Error('dns_resolution_failed'), { code: 'ENOTFOUND' })); return; }
    const blocked = list.find((a) => isBlockedIp(a.address));
    if (blocked) { callback(new SsrfBlockedError('blocked_address')); return; }
    if (options?.all) callback(null, list);
    else callback(null, list[0].address, list[0].family);
  });
}) as unknown as LookupFunction;

export async function safeFetch(url: string, opts: SafeFetchOptions = {}): Promise<SafeFetchResponse> {
  const check = await validateUrl(url);
  if (!check.ok) throw new SsrfBlockedError(check.error ?? 'blocked');
  const maxBytes = opts.maxBytes ?? SAFE_FETCH_DEFAULT_MAX_BYTES;
  const timeoutMs = opts.timeoutMs ?? SAFE_FETCH_DEFAULT_TIMEOUT_MS;
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.body !== undefined) headers['Content-Length'] = String(Buffer.byteLength(opts.body));

  return new Promise<SafeFetchResponse>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => { if (!settled) { settled = true; clearTimeout(timer); fn(); } };
    const req = https.request(url, { method: opts.method ?? 'GET', headers, lookup: guardedLookup }, (res) => {
      if (opts.readBody === false) {
        const status = res.statusCode ?? 0;
        res.destroy();
        finish(() => resolve({
          ok: status >= 200 && status < 300, status, statusText: res.statusMessage ?? '', headers: res.headers,
          text: async () => '', json: async () => null,
        }));
        return;
      }
      const declared = Number(res.headers['content-length']);
      if (Number.isFinite(declared) && declared > maxBytes) {
        res.destroy();
        finish(() => reject(new ResponseTooLargeError(maxBytes)));
        return;
      }
      const chunks: Buffer[] = [];
      let size = 0;
      res.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > maxBytes) {
          res.destroy();
          finish(() => reject(new ResponseTooLargeError(maxBytes)));
          return;
        }
        chunks.push(chunk);
      });
      res.on('error', (err) => finish(() => reject(err)));
      res.on('end', () => finish(() => {
        const raw = Buffer.concat(chunks).toString('utf8');
        const status = res.statusCode ?? 0;
        resolve({
          ok: status >= 200 && status < 300,
          status,
          statusText: res.statusMessage ?? '',
          headers: res.headers,
          text: async () => raw,
          json: async () => JSON.parse(raw) as unknown,
        });
      }));
    });
    const timer = setTimeout(() => {
      const err = Object.assign(new Error(`Request timed out after ${timeoutMs} ms`), { name: 'TimeoutError' });
      req.destroy(err);
      finish(() => reject(err));
    }, timeoutMs);
    req.on('error', (err) => finish(() => reject(err)));
    if (opts.body !== undefined) req.write(opts.body);
    req.end();
  });
}

module.exports = { safeFetch, guardedLookup, SsrfBlockedError, ResponseTooLargeError, SAFE_FETCH_DEFAULT_MAX_BYTES, SAFE_FETCH_DEFAULT_TIMEOUT_MS };
