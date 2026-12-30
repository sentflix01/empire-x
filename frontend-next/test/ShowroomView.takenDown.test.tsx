/**
 * A website moderation took down (DECISIONS 2026-12-18): its address answers
 * 410 site_unavailable. Visitors see "This website is unavailable" with no
 * business details, even when the server render still had the site; the
 * owner also sees the reason and a link to appeal.
 */
import '@/lib/i18n';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const SLUG = 'fake-shop';
const params = vi.hoisted(() => ({ current: { slug: 'fake-shop' } as Record<string, string> }));
const getById = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({
  useParams: () => params.current,
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => `/showroom/${SLUG}`,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: any) => <a href={href} {...p}>{children}</a> }));
const get = vi.fn();
const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock('@/lib/api/client', () => ({ default: { get: (...a: unknown[]) => get(...a), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('@/lib/api/entities', () => ({
  entities: {
    Showroom: { get: (...a: unknown[]) => getById(...a) },
    Product: { filterPage: vi.fn().mockResolvedValue({ items: [], nextCursor: null }) },
    UserProfile: { filter: vi.fn().mockResolvedValue([]) },
  },
}));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: auth.user }) }));
vi.mock('@/components/business/BusinessReviews', () => ({ default: () => null }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ShowroomViewPage from '@/views/ShowroomView';

// lib/api/client.ts rejects with the response body plus the HTTP status.
const gone = (data: Record<string, unknown>) => ({ ...data, status: 410 });
const cached = { id: 's-1', slug: SLUG, owner_id: 'o-1', status: 'published', title: 'Fake Shop Bole', sections: '[]' };

describe('a taken-down website', () => {
  beforeEach(() => { get.mockReset(); });

  it('shows visitors that it is unavailable, without the reason, replacing the server copy', async () => {
    get.mockRejectedValue(gone({ error: 'site_unavailable', message: 'This website is unavailable.' }));
    render(<ShowroomViewPage initialShowroom={cached} />);
    expect(await screen.findByRole('heading', { name: 'This website is unavailable' })).toBeTruthy();
    expect(screen.queryByText(/Fake Shop Bole/)).toBeNull();
    expect(screen.queryByText(/Reason:/)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Appeal this decision' })).toBeNull();
  });

  it('shows its owner the reason and the way to appeal', async () => {
    get.mockRejectedValue(gone({ error: 'site_unavailable', is_owner: true, removal_reason: 'Sells fake phones' }));
    render(<ShowroomViewPage />);
    expect(await screen.findByRole('heading', { name: 'Your website was taken down' })).toBeTruthy();
    expect(screen.getByText(/Sells fake phones/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Appeal this decision' })).toHaveAttribute('href', '/account/standing');
  });

  it("gives the owner the same answer at the address with the site's number", async () => {
    params.current = { id: 's-1' };
    get.mockRejectedValue(new Error('not needed'));
    getById.mockRejectedValue(gone({ error: 'site_unavailable', is_owner: true, removal_reason: 'Sells fake phones' }));
    try {
      render(<ShowroomViewPage />);
      expect(await screen.findByRole('heading', { name: 'Your website was taken down' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: /Delete/ })).toBeNull();
      expect(screen.getByRole('link', { name: 'Appeal this decision' })).toHaveAttribute('href', '/account/standing');
    } finally { params.current = { slug: SLUG }; getById.mockReset(); }
  });

  it('tells an owner whose plan ended that the kept website is hidden, and how to renew', async () => {
    auth.user = { id: 'o-1' };
    get.mockImplementation(async (url: string) => {
      if (url.includes('/slug/')) return { data: { ...cached, business_id: 'b-1', hidden_from_customers: true } };
      throw new Error('not needed');
    });
    try {
      render(<ShowroomViewPage />);
      expect(await screen.findByText(/customers cannot see your website/)).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Renew plan' })).toHaveAttribute('href', '/business/subscription?businessId=b-1');
    } finally { auth.user = null; }
  });

  it('keeps "not found" for a site that never existed', async () => {
    get.mockRejectedValue({ error: 'Showroom not found', status: 404 });
    render(<ShowroomViewPage />);
    const heading = await screen.findByRole('heading', { level: 1 });
    expect(heading.textContent).not.toBe('This website is unavailable');
    expect(screen.queryByRole('link', { name: 'Appeal this decision' })).toBeNull();
  });
});
