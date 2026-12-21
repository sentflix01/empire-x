/**
 * NB-328: product images go through the optimizer with `sizes`, and an image
 * the optimizer refuses (e.g. the free Vercel plan's monthly transformation
 * quota is used up: 402) loads straight from storage before the fallback.
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { render, screen, fireEvent } from '@testing-library/react';
import SafeImage from '@/components/ui/SafeImage';
import { skipImageOptimizer } from '@/lib/imageHosts';

const STORAGE = 'https://abc.supabase.co/storage/v1/object/public/uploads/p/1.jpg';

describe('skipImageOptimizer', () => {
  it('optimizes our storage hosts and skips everything else', () => {
    expect(skipImageOptimizer(STORAGE)).toBe(false);
    expect(skipImageOptimizer('/brand/logo.png')).toBe(false);
    expect(skipImageOptimizer('https://images.unsplash.com/photo-1?w=800')).toBe(true);
    expect(skipImageOptimizer('https://evil.example/x.jpg')).toBe(true);
    expect(skipImageOptimizer('blob:https://nodbusiness.vercel.app/1')).toBe(true);
    expect(skipImageOptimizer('data:image/png;base64,AAAA')).toBe(true);
  });
});

describe('SafeImage optimizer fallback', () => {
  it('retries an optimized image straight from storage, then shows the fallback', () => {
    render(<SafeImage src={STORAGE} alt="Phone" sizes="64px" fallback={<span>no image</span>} />);
    const img = screen.getByAltText('Phone') as HTMLImageElement;
    expect(img.getAttribute('src')).toContain('/_next/image?url=');
    expect(img.getAttribute('sizes')).toBe('64px');

    fireEvent.error(img);
    const direct = screen.getByAltText('Phone') as HTMLImageElement;
    expect(direct.getAttribute('src')).toBe(STORAGE);

    fireEvent.error(direct);
    expect(screen.queryByAltText('Phone')).toBeNull();
    expect(screen.getByText('no image')).toBeTruthy();
  });

  it('marks the LCP image eager and high priority', () => {
    render(<SafeImage src={STORAGE} alt="Hero" sizes="100vw" priority />);
    const img = screen.getByAltText('Hero');
    expect(img.getAttribute('loading')).toBe('eager');
    expect(img.getAttribute('fetchpriority')).toBe('high');
  });
});

describe('commerce pages', () => {
  it('no longer force unoptimized product images', () => {
    for (const rel of ['views/ProductDetail.tsx', 'views/Cart.tsx', 'views/Orders.tsx', 'components/marketplace/ProductCard.tsx']) {
      const src = fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
      expect(src, rel).not.toMatch(/\bunoptimized\b/);
      expect(src, rel).toContain('<SafeImage');
      expect(src, rel).toMatch(/sizes="/);
    }
  });
});
