/**
 * Product pages render their content on the server (search engines and slow
 * connections see the real title, price and description in the first HTML).
 */
import React from 'react';
import '@/lib/i18n';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { render, screen, waitFor } from '@testing-library/react';

const PRODUCT_ID = '1b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10';
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: PRODUCT_ID }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: any) => <a href={href} {...p}>{children}</a> }));
// eslint-disable-next-line @next/next/no-img-element -- test stand-in for next/image
vi.mock('next/image', () => ({ default: ({ src, alt }: any) => <img src={src} alt={alt} /> }));
const get = vi.fn();
vi.mock('@/lib/api/client', () => ({ default: { get: (...a: unknown[]) => get(...a), post: vi.fn(), delete: vi.fn() } }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: { get: vi.fn().mockResolvedValue(null), update: vi.fn().mockResolvedValue({}) }, UserProfile: { filter: vi.fn().mockResolvedValue([]) } } }));
vi.mock('@/lib/CartContext', () => ({ useCart: () => ({ addItem: vi.fn() }) }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/lib/messaging', () => ({ useStartChat: () => ({ busy: false, start: vi.fn() }) }));
vi.mock('@/components/product/ReviewsSection', () => ({ default: () => null }));
vi.mock('@/components/ui/ShareButton', () => ({ default: () => null }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ProductDetailPage from '@/views/ProductDetail';

const product = {
  id: PRODUCT_ID, title: 'Red onions', description: 'Fresh red onions, sold by the kilogram.',
  price: '95.00', currency: 'ETB', stock: 12, category: 'Fresh produce', seller_id: 'seller-1', images: '["https://cdn.example/onion.jpg"]',
};

describe('ProductDetail server rendering', () => {
  beforeEach(() => { get.mockReset(); });

  it('puts the product in the server HTML when the page passes it in', () => {
    const html = renderToString(<ProductDetailPage initialProduct={product} />);
    expect(html).toContain('<h1');
    expect(html).toContain('Red onions');
    expect(html).toContain('Fresh red onions, sold by the kilogram.');
    expect(html).toContain('95.00');
    expect(html).toContain('https://cdn.example/onion.jpg');
  });

  it('shows the loading state without server data (unchanged behaviour)', () => {
    const html = renderToString(<ProductDetailPage />);
    expect(html).not.toContain('Red onions');
  });

  it('keeps the server product when the browser refresh fails', async () => {
    get.mockRejectedValue(new Error('offline'));
    render(<ProductDetailPage initialProduct={product} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Red onions' })).toBeTruthy();
    await waitFor(() => expect(get).toHaveBeenCalledWith(`/api/products/${PRODUCT_ID}`));
    expect(screen.getByRole('heading', { level: 1, name: 'Red onions' })).toBeTruthy();
  });

  it('replaces it with fresh data from the browser', async () => {
    get.mockImplementation((url: string) => url === `/api/products/${PRODUCT_ID}`
      ? Promise.resolve({ data: { ...product, stock: 3 } })
      : Promise.reject(new Error('n/a')));
    render(<ProductDetailPage initialProduct={product} />);
    expect(await screen.findByText('3 in stock')).toBeTruthy();
  });

  it('ignores server data for a different product', () => {
    const html = renderToString(<ProductDetailPage initialProduct={{ ...product, id: 'other' }} />);
    expect(html).not.toContain('Red onions');
  });

  it('does not call private wishlist or product-update endpoints for guests', async () => {
    get.mockImplementation((url: string) => url === `/api/products/${PRODUCT_ID}`
      ? Promise.resolve({ data: { ...product, stock: 3 } })
      : Promise.reject(new Error('401')));
    render(<ProductDetailPage initialProduct={product} />);
    expect(await screen.findByText('3 in stock')).toBeTruthy();
    expect(get.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/api/wishlists'))).toEqual([]);
    const { entities } = await import('@/lib/api/entities');
    expect(entities.Product.update).not.toHaveBeenCalled();
  });
});
