import { describe, expect, it } from 'vitest';
// Next's own matcher, used here only to prove ours agrees with it.
const { matchRemotePattern } = require('next/dist/shared/lib/match-remote-pattern');
import nextConfig from '../../next.config';
import { isOptimizableImageUrl, matchesImagePattern, remoteImagePatterns } from '../imageHosts';

const patterns = remoteImagePatterns({ apiBase: 'https://api.example-backend.com', extraHosts: 'media.example.org, bad host, ' });

const urls = [
  'https://pub-abc123.r2.dev/products/a.webp',
  'https://abc.r2.dev/x.png',
  'https://r2.dev/x.png',
  'https://evil.com/x.png',
  'https://evil.com/pub-x.r2.dev/a.png',
  'https://proj.supabase.co/storage/v1/object/public/uploads/a.jpg',
  'https://proj.supabase.co/storage/v1/object/sign/private/a.jpg?token=t',
  'https://proj.supabase.co/rest/v1/users',
  'https://api.example-backend.com/uploads/avatar.png',
  'https://api.example-backend.com/api/users',
  'https://media.example.org/a.png',
  'http://media.example.org/a.png',
  'https://picsum.photos/seed/x/200/200',
  'https://lh3.googleusercontent.com/a/photo',
];

describe('remote image hosts (audit NB-058)', () => {
  it('never allows every host', () => {
    expect(patterns.some((p) => p.hostname === '**' || p.hostname === '*')).toBe(false);
    const configured = nextConfig.images?.remotePatterns ?? [];
    expect(configured.length).toBeGreaterThan(0);
    for (const p of configured) {
      expect(p instanceof URL ? p.hostname : p.hostname).not.toMatch(/^\*\*?$/);
    }
  });

  it('ignores malformed extra hosts', () => {
    expect(patterns.map((p) => p.hostname)).toContain('media.example.org');
    expect(patterns.map((p) => p.hostname)).not.toContain('bad host');
  });

  it.each(urls)('agrees with Next.js remotePatterns matching for %s', (u) => {
    const url = new URL(u);
    const ours = patterns.some((p) => matchesImagePattern(p, url));
    const nexts = patterns.some((p) => matchRemotePattern(p, url));
    expect(ours).toBe(nexts);
  });

  it('optimizes only our storage hosts and same-origin paths', () => {
    expect(isOptimizableImageUrl('https://pub-abc123.r2.dev/a.webp', patterns)).toBe(true);
    expect(isOptimizableImageUrl('https://proj.supabase.co/storage/v1/object/public/u/a.jpg', patterns)).toBe(true);
    expect(isOptimizableImageUrl('/logo.png', patterns)).toBe(true);
    expect(isOptimizableImageUrl('https://evil.com/x.png', patterns)).toBe(false);
    expect(isOptimizableImageUrl('//evil.com/x.png', patterns)).toBe(false);
    expect(isOptimizableImageUrl('data:image/png;base64,AAAA', patterns)).toBe(false);
    expect(isOptimizableImageUrl('blob:https://app/x', patterns)).toBe(false);
    expect(isOptimizableImageUrl('not a url', patterns)).toBe(false);
  });

  it('allows the local http API only for a localhost API base', () => {
    const local = remoteImagePatterns({ apiBase: 'http://localhost:3001', extraHosts: '' });
    expect(isOptimizableImageUrl('http://localhost:3001/uploads/a.png', local)).toBe(true);
    const prod = remoteImagePatterns({ apiBase: 'https://api.example-backend.com', extraHosts: '' });
    expect(prod.some((p) => p.protocol === 'http')).toBe(false);
  });
});
