/** The first marketplace page renders on the server, then refreshes quietly. */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { render, screen, waitFor } from '@testing-library/react';

const get = vi.fn();
vi.mock('@/lib/api/client', () => ({ default: { get: (...a: unknown[]) => get(...a) } }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: vi.fn() }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/components/marketplace/ProductCard', () => ({ default: ({ product }: { product: { title: string } }) => <article>{product.title}</article> }));

import Marketplace from '@/views/Marketplace';

const page = { products: [{ id: 'p1', title: 'Red onions' }, { id: 'p2', title: 'Coffee beans' }], next_cursor: 'c1' };

describe('Marketplace server rendering', () => {
  beforeEach(() => {
    get.mockReset();
    // jsdom has no IntersectionObserver (used by infinite scroll).
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} });
  });

  it('puts the first listings in the server HTML', () => {
    const html = renderToString(<Marketplace initialPage={page as never} />);
    expect(html).toContain('Red onions');
    expect(html).toContain('Coffee beans');
  });

  it('keeps the listings when the browser refresh fails, without an error toast', async () => {
    const { toast } = await import('sonner');
    get.mockRejectedValue(new Error('offline'));
    render(<Marketplace initialPage={page as never} />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.getByText('Red onions')).toBeTruthy();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('replaces them with the fresh list', async () => {
    get.mockResolvedValue({ data: { products: [{ id: 'p3', title: 'Honey' }], next_cursor: null } });
    render(<Marketplace initialPage={page as never} />);
    expect(await screen.findByText('Honey')).toBeTruthy();
    expect(screen.queryByText('Red onions')).toBeNull();
  });
});

describe('Marketplace categories (Amharic labels)', () => {
  it('shows every product at first even when labels are translated, and filters by stored value', async () => {
    get.mockResolvedValue({ data: { products: [{ id: 'a', title: 'Onions', category: 'Food' }, { id: 'b', title: 'Phone', category: 'Electronics' }], next_cursor: null } });
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} });
    const { fireEvent } = await import('@testing-library/react');
    render(<Marketplace />);
    expect(await screen.findByText('Onions')).toBeTruthy();
    expect(screen.getByText('Phone')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'marketplace.categories.food' }));
    expect(screen.getByText('Onions')).toBeTruthy();
    expect(screen.queryByText('Phone')).toBeNull();
  });
});
