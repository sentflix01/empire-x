/**
 * Remote image hosts the Next.js image optimizer may fetch from (audit NB-058).
 *
 * next.config.ts passes these to `images.remotePatterns`; SafeImage uses
 * `isOptimizableImageUrl` to render any other URL `unoptimized` (the browser
 * loads it directly), so an image from an unlisted host still shows but the
 * optimizer is never an open image proxy.
 *
 * Hosts:
 *  - Cloudflare R2 public buckets (`*.r2.dev`) — backend/middleware/upload.ts
 *    with R2_PUBLIC_URL.
 *  - Supabase Storage public objects — backend/middleware/upload.ts
 *    (`<project>.supabase.co/storage/v1/object/public/...`).
 *  - The backend API host (legacy `/uploads/` media, lib/media.ts). A local
 *    http://localhost API stays listed, but `isOptimizableImageUrl` sends
 *    local-network hosts unoptimized: Next 16's optimizer refuses them.
 *  - NEXT_PUBLIC_IMAGE_HOSTS: comma-separated extra https hosts, e.g. an R2
 *    custom domain. Read at build time; changing it needs a rebuild.
 */

export type RemoteImagePattern = {
  protocol: 'http' | 'https';
  hostname: string;
  port?: string;
  pathname?: string;
};

type HostOptions = { apiBase?: string; extraHosts?: string };

const HOST_RE = /^(\*\*\.|\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

export function remoteImagePatterns(options: HostOptions = {}): RemoteImagePattern[] {
  // Literal process.env reads so Next inlines them into client bundles.
  const apiBase = options.apiBase ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001';
  const extraHosts = options.extraHosts ?? process.env.NEXT_PUBLIC_IMAGE_HOSTS ?? '';

  const patterns: RemoteImagePattern[] = [
    { protocol: 'https', hostname: '*.r2.dev' },
    { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
  ];

  try {
    const api = new URL(apiBase);
    if (api.protocol === 'http:' && api.hostname === 'localhost') {
      // A local http API only (development, CI's production build): production
      // images are https (F-071).
      patterns.push({ protocol: 'http', hostname: 'localhost', pathname: '/uploads/**' });
    } else if (api.protocol === 'https:') {
      patterns.push({ protocol: 'https', hostname: api.hostname, pathname: '/uploads/**' });
    }
  } catch {
    // No usable API base: no backend uploads host.
  }

  for (const raw of extraHosts.split(',')) {
    const host = raw.trim().toLowerCase();
    if (host && HOST_RE.test(host)) patterns.push({ protocol: 'https', hostname: host });
  }
  return patterns;
}

/** Glob to RegExp with Next's remotePatterns semantics for the patterns above. */
function globToRegExp(glob: string, separator: '.' | '/'): RegExp {
  const sep = separator === '.' ? '\\.' : '/';
  let out = '';
  for (let i = 0; i < glob.length; i++) {
    if (glob.startsWith('**', i)) {
      out += '.*';
      i++;
    } else if (glob[i] === '*') {
      out += `[^${sep}]+`;
    } else {
      out += glob[i].replace(/[.+?^${}()|[\]\\/]/g, '\\$&');
    }
  }
  return new RegExp(`^${out}$`, 'i');
}

export function matchesImagePattern(pattern: RemoteImagePattern, url: URL): boolean {
  if (url.protocol !== `${pattern.protocol}:`) return false;
  if (pattern.port !== undefined && pattern.port !== url.port) return false;
  if (pattern.hostname.startsWith('**.')) {
    const base = pattern.hostname.slice(3).toLowerCase();
    if (!url.hostname.toLowerCase().endsWith(`.${base}`)) return false;
  } else if (!globToRegExp(pattern.hostname, '.').test(url.hostname)) {
    return false;
  }
  return globToRegExp(pattern.pathname ?? '**', '/').test(url.pathname);
}

/**
 * True when next/image may send `src` through the optimizer: a same-origin
 * path, or an absolute URL matching remoteImagePatterns(). Anything else
 * (data:, blob:, unlisted hosts) must be rendered `unoptimized`.
 */
export function isOptimizableImageUrl(src: string, patterns: RemoteImagePattern[] = remoteImagePatterns()): boolean {
  if (src.startsWith('/') && !src.startsWith('//')) return true;
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return false;
  }
  if (isLocalNetworkHost(url.hostname)) return false;
  return patterns.some((p) => matchesImagePattern(p, url));
}

/**
 * True when next/image should load `src` straight from its host instead of
 * through the optimizer (audit NB-328): data: and blob: URLs (local
 * previews), Unsplash photos (their hotlinking rule; already sized by `w=`)
 * and any host the optimizer may not fetch (NB-058).
 */
export function skipImageOptimizer(src: string, patterns?: RemoteImagePattern[]): boolean {
  if (src.startsWith('data:') || src.startsWith('blob:')) return true;
  if (src.startsWith('https://images.unsplash.com/')) return true;
  return !isOptimizableImageUrl(src, patterns);
}

/**
 * True for a host the Next.js 16 optimizer refuses to fetch: localhost and
 * literal loopback, private, link-local or unspecified IP addresses. The
 * optimizer blocks them on purpose (SSRF; `images.dangerouslyAllowLocalIP`
 * stays off) and answers 400 '"url" parameter is not allowed', so such an
 * image would not draw. The local stack's uploads (http://localhost:3001/
 * uploads/...) are the case this covers: they load straight from the
 * backend instead. Production storage hosts are public https hosts.
 */
export function isLocalNetworkHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (host.includes(':')) {
    return (
      host === '::1' ||
      host === '::' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80:') ||
      host.startsWith('::ffff:')
    );
  }
  return false;
}
