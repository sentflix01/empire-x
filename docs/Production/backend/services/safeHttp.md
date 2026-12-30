# services/safeHttp.ts - SSRF-Safe Outbound HTTPS

## 1. What is this?

**Backend service.** safeHttpsRequest(url, {method, headers, body, timeoutMs, maxBytes}): the only way the backend calls a URL that a business owner typed in (external data sources, business webhooks).

## 2. Why does it exist?

validateUrl() (ssrfValidator.ts) checks a URL before a request, but a plain fetch() resolves the host name again. A hostile DNS server can answer the check with a public address and the connection with a private one (DNS rebinding, TD-030, closed 2026-12-14). safeHttpsRequest puts the check inside the connection's own DNS lookup (pinnedLookup), so the address that is checked is the address that is connected to.

## 3. What does it do?

HTTPS only; IP-literal hosts checked directly; the socket's lookup rejects the request if ANY resolved address is blocked by isBlockedIp(); no pooled agent; redirects are never followed (a 3xx is an error); response body capped (default 2 MiB, webhooks 64 KiB; Content-Length checked first, then the stream is counted); one overall deadline (default 10 s) covers DNS, connect, TLS and body. TLS still verifies the certificate against the original host name. Errors are SafeHttpError with a code: malformed_url, non_https_scheme, blocked_address, dns_resolution_failed, redirect_not_allowed, response_too_large, timeout, network_error. Tests: backend/__tests__/safeHttp.test.ts.

## 4. What does it touch?

Node's built-in https and dns modules; isBlockedIp() from ssrfValidator.ts. Callers: services/proxyGateway.ts (fetchSection), lib/queue.ts (webhook delivery).
