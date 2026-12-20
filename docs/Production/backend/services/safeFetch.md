# services/safeFetch.ts - Outbound HTTPS safe against SSRF

## 1. What is this?

**Backend service.** `safeFetch(url, options)` makes an HTTPS request to an address a person typed in (showroom data sources, business webhooks) and returns a small fetch-like answer (`ok`, `status`, `text()`, `json()`).

## 2. Why does it exist?

`validateUrl()` checked the name, then `fetch()` resolved it again to connect. A name that answers a public address first and a private one second (DNS rebinding) reached internal services, and the body had no size limit (audit NB-080, Dec 2026).

## 3. What does it do?

- Runs `validateUrl()` (HTTPS only, literal addresses checked), then connects with `guardedLookup`, a DNS lookup that refuses the connection when any resolved address is blocked (`isBlockedIp`). The address checked is the address used. A refusal throws `SsrfBlockedError`.
- Never follows a redirect; a 3xx answer is returned as not ok.
- Deadline for the whole request (default 10 s), then `TimeoutError`.
- Body capped (default 1 MiB, checked against `Content-Length` and while reading), else `ResponseTooLargeError`. `readBody: false` answers on the status line and closes the connection (webhooks).

## 4. What does it touch?

**Source:** `backend/services/safeFetch.ts`. Used by `services/proxyGateway.ts` and `lib/queue.ts` (webhook delivery). Tests: `backend/__tests__/safeFetch.test.ts`.
