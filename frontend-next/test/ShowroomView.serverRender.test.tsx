/**
 * QA D-10: public business sites (/showroom/:slug) sent an empty page to
 * search engines and slow connections ("Skip to main content Nodbusiness").
 * The page now passes the public showroom in, so the first HTML has the
 * business name and sections; the browser still refreshes it.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { render, screen, waitFor } from '@testing-library/react';

const SLUG = 'abebe-coffee';
vi.mock('next/navigation', () => ({
  useParams: () => ({ slug: SLUG }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => `/showroom/${SLUG}`,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: any) => <a href={href} {...p}>{children}</a> }));
const get = vi.fn();
vi.mock('@/lib/api/client', () => ({ default: { get: (...a: unknown[]) => get(...a), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('@/lib/api/entities', () => ({
  entities: {
    Showroom: { get: vi.fn().mockResolvedValue(null) },
    Product: { filterPage: vi.fn().mockResolvedValue({ items: [], nextCursor: null }) },
    UserProfile: { filter: vi.fn().mockResolvedValue([]) },
  },
}));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/components/business/BusinessReviews', () => ({ default: () => null }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ShowroomViewPage from '@/views/ShowroomView';

const showroom = {
  id: '5b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10', slug: SLUG, owner_id: 'owner-1', status: 'published',
  title: 'Abebe Coffee', description: 'Fresh roasted coffee in Bole.', category: 'Food & Beverage',
  sections: JSON.stringify([
    { type: 'hero', title: 'Abebe Coffee', subtitle: 'Roasted every morning in Bole' },
    { type: 'about', title: 'About us', content: 'A family roastery since 2010.' },
  ]),
};

describe('ShowroomView server rendering', () => {
  beforeEach(() => { get.mockReset(); });

  it('puts the business name and sections in the server HTML', () => {
    const html = renderToString(<ShowroomViewPage initialShowroom={showroom} />);
    expect(html).toContain('<h1');
    expect(html).toContain('Abebe Coffee');
    expect(html).toContain('Roasted every morning in Bole');
    expect(html).toContain('A family roastery since 2010.');
  });

  it('shows the loading state without server data (unchanged behaviour)', () => {
    const html = renderToString(<ShowroomViewPage />);
    expect(html).not.toContain('Abebe Coffee');
  });

  it('ignores server data for a different slug', () => {
    const html = renderToString(<ShowroomViewPage initialShowroom={{ ...showroom, slug: 'someone-else' }} />);
    expect(html).not.toContain('Abebe Coffee');
  });

  it('keeps the server copy when the browser refresh fails', async () => {
    get.mockRejectedValue(new Error('offline'));
    render(<ShowroomViewPage initialShowroom={showroom} />);
    await waitFor(() => expect(get).toHaveBeenCalledWith(`/api/showrooms/slug/${SLUG}`));
    expect(screen.getByRole('heading', { level: 1, name: /Abebe Coffee/ })).toBeTruthy();
    expect(screen.queryByText('Showroom not found')).toBeNull();
  });

  it('replaces it with fresh data from the browser (which counts the visit)', async () => {
    get.mockResolvedValue({ data: { ...showroom, sections: JSON.stringify([{ type: 'hero', title: 'Abebe Coffee', subtitle: 'Now open on Sundays' }]) } });
    render(<ShowroomViewPage initialShowroom={showroom} />);
    expect(await screen.findByText('Now open on Sundays')).toBeTruthy();
  });
});
