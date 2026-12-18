# next.config.ts - Next.js Configuration

## 1. What is this?

**Documentation page.** TypeScript build errors NOT ignored (hard gate).

## 2. Why does it exist?

TypeScript build errors NOT ignored (hard gate). React strict mode. Leaflet/react- leaflet transpiled. Turbopack resolve extensions tweak. images.remotePatterns allowlist from lib/imageHosts.ts (R2 *.r2.dev, Supabase Storage public objects, the API host's /uploads, NEXT_PUBLIC_IMAGE_HOSTS; no wildcard-all host, audit NB-058). Security headers for ALL routes: CSP built from NEXT_PUBLIC_API_BASE_URL (ws/wss

## 3. What does it do?

TypeScript build errors NOT ignored (hard gate). React strict mode. Leaflet/react-
leaflet transpiled. Turbopack resolve extensions tweak. images.remotePatterns allowlist from lib/imageHosts.ts (R2 *.r2.dev, Supabase Storage public objects, the API host's /uploads, NEXT_PUBLIC_IMAGE_HOSTS; no wildcard-all host, audit NB-058). images.dangerouslyAllowLocalIP stays off (Next 16's SSRF guard): images on localhost or a private/loopback address are rendered unoptimized by SafeImage (`isLocalNetworkHost`, decision 2026-12-18), so local-stack uploads load straight from the backend.
Security headers for ALL routes: CSP built from NEXT_PUBLIC_API_BASE_URL (ws/wss
derived), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy,
upgrade-insecure-requests.

## 4. What does it touch?

Inline references only — nothing external.
