/**
 * Posts and About on the Business view of a profile (owner, 1 Jan 2027):
 * Posts shows each business as its Business feed card, a linked business opens
 * its full page, and About separates the person from each business.
 */
import React from 'react';
import '@/lib/i18n';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const h = vi.hoisted(() => ({
  query: 'view=business', user: null as { id: string } | null, businesses: [] as Record<string, unknown>[], sites: [] as Record<string, unknown>[],
  profile: {} as Record<string, unknown>, overview: vi.fn(), router: { push: vi.fn(), back: vi.fn(), replace: vi.fn() }, params: {} as Record<string, string>,
}));
const list = vi.hoisted(() => (get: () => unknown[]) => ({ filter: vi.fn(async () => get()) }));
vi.mock('next/navigation', () => ({
  useRouter: () => h.router, useParams: () => h.params, usePathname: () => '/profile', useSearchParams: () => new URLSearchParams(h.query),
}));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: h.user, authChecked: true }) }));
vi.mock('@/lib/ProfileViewContext', async (original) => ({ ...(await original<object>()), useProfileView: () => ({ profileViewMode: 'business', setProfileViewMode: vi.fn(), profileViewTokens: { activeTabClass: '' } }) }));
vi.mock('@/lib/messaging', () => ({ useStartChat: () => ({ start: vi.fn(), busy: false }) }));
vi.mock('@/lib/api/businessOverview', () => ({ fetchBusinessOverview: h.overview }));
vi.mock('@/lib/api/credentials', () => ({ fetchCredentials: vi.fn(async () => []) }));
vi.mock('@/lib/api/entities', () => ({
  entities: { UserProfile: list(() => [h.profile]), Business: list(() => h.businesses), Showroom: list(() => h.sites), Post: list(() => []), Product: list(() => []) },
}));
vi.mock('@/components/profile/BusinessProfile', () => ({ default: ({ business }: { business: { business_name?: string } | null }) => <p>full page of {business?.business_name ?? 'older details'}</p> }));
vi.mock('@/components/feed/BusinessSpotlight', () => ({ default: () => null }));
vi.mock('@/components/business/ClosingNotice', () => ({ default: () => null }));
vi.mock('@/components/profile/BusinessDetailsCard', () => ({ default: ({ businessId }: { businessId: string }) => <p>details of {businessId}</p> }));
vi.mock('@/components/business/BusinessReviews', () => ({ default: ({ businessId }: { businessId: string }) => <p>reviews of {businessId}</p> }));

import Profile from '@/views/Profile';

const salon = { id: 'salon', owner_id: 'u1', business_name: 'Hair Salon', business_category: 'service', business_contact_phone: '+251911' };
const toys = { id: 'toys', owner_id: 'u1', business_name: 'Toy Shop', business_category: 'shop', average_rating: '4.5', review_count: 2 };
const visits = async () => (await screen.findAllByRole('link', { name: /^Visit/ })).map((a) => a.getAttribute('href'));

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(h, {
    query: 'view=business', user: { id: 'u1' }, params: {}, businesses: [salon, toys], sites: [],
    profile: { id: 'p1', user_id: 'u1', display_name: 'Abebe', skills: '["Haircuts"]' },
  });
  h.overview.mockResolvedValue({ businesses: [{ id: 'salon', live: true, visibility: 'public' }, { id: 'toys', live: true, visibility: 'public' }] });
});

describe('Posts on the Business view', () => {
  it('lists every business as its feed card; a card opens the website, or the full page without one', async () => {
    h.sites = [{ id: 's1', owner_id: 'u1', business_id: 'toys', title: 'Toy Shop', slug: 'toy-shop', status: 'published', sections: '[]' }];
    render(<Profile />);
    expect(await visits()).toEqual(['/profile/u1?view=business&business=salon', '/showroom/toy-shop']);
    expect(screen.getByRole('link', { name: 'Toy Shop' })).toHaveAttribute('href', '/showroom/toy-shop');
    expect(screen.queryByText(/full page of/)).toBeNull();
  });

  it('shows one card for one business', async () => {
    h.businesses = [salon];
    render(<Profile />);
    expect(await visits()).toHaveLength(1);
  });

  it('opens the linked business in full, with the way back to all of them', async () => {
    h.query = 'view=business&business=toys';
    render(<Profile />);
    expect(await screen.findByText('full page of Toy Shop')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Visit/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'All Businesses' }));
    expect(h.router.push).toHaveBeenCalledWith('/profile?view=business', { scroll: false });
    fireEvent.click(screen.getByRole('button', { name: /Hair Salon/ }));
    expect(h.router.push).toHaveBeenLastCalledWith('/profile?view=business&business=salon', { scroll: false });
    fireEvent.click(screen.getByRole('button', { name: 'Posts' }));
    expect(h.router.push).toHaveBeenLastCalledWith('/profile?view=business', { scroll: false });
  });

  it('follows the address when it changes on the same page', async () => {
    const page = render(<Profile />);
    await visits();
    h.query = 'view=business&business=toys';
    page.rerender(<Profile />);
    expect(await screen.findByText('full page of Toy Shop')).toBeInTheDocument();
  });

  it('keeps the page of someone with only the older business details', async () => {
    h.businesses = [];
    h.profile = { ...h.profile, has_business_profile: true, business_name: 'Old Shop' };
    render(<Profile />);
    expect(await screen.findByText('full page of older details')).toBeInTheDocument();
  });

  it('tells the owner which businesses others cannot see, and never asks for a visitor', async () => {
    h.overview.mockResolvedValue({ businesses: [{ id: 'salon', live: false, visibility: 'public' }, { id: 'toys', live: true, visibility: 'private' }] });
    const own = render(<Profile />);
    expect(await screen.findByText('Only you can see this business right now.')).toBeInTheDocument();
    expect(screen.getByText('Only signed-in people can see this business.')).toBeInTheDocument();
    own.unmount();
    h.overview.mockClear();
    Object.assign(h, { user: { id: 'u2' }, params: { id: 'u1' } });
    render(<Profile />);
    await visits();
    expect(h.overview).not.toHaveBeenCalled();
    expect(screen.queryByText(/Only you can see/)).toBeNull();
  });
});

describe('About on the Business view', () => {
  const openAbout = async () => { render(<Profile />); fireEvent.click(await screen.findByRole('button', { name: 'About' })); };

  it('shows the person first, then each business with only its own details', async () => {
    await openAbout();
    expect(screen.getByText('Haircuts')).toBeInTheDocument();
    expect(screen.queryByText(/details of/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'My Businesses' }));
    expect(screen.queryByText('Haircuts')).toBeNull();
    expect(screen.getByText('details of salon')).toBeInTheDocument();
    expect(screen.queryByText('details of toys')).toBeNull();
    fireEvent.click(within(screen.getByRole('heading', { level: 2, name: /Toy Shop/ })).getByRole('button'));
    expect(screen.getByText('reviews of toys')).toBeInTheDocument();
    expect(screen.queryByText('details of salon')).toBeNull();
  });

  it('opens the full page from About, not About again', async () => {
    const page = render(<Profile />);
    fireEvent.click(await screen.findByRole('button', { name: 'About' }));
    fireEvent.click(screen.getByRole('button', { name: 'My Businesses' }));
    const link = screen.getByRole('link', { name: 'See full page' });
    expect(link).toHaveAttribute('href', '/profile/u1?view=business&business=salon');
    fireEvent.click(link);
    h.query = 'view=business&business=salon';
    page.rerender(<Profile />);
    expect(await screen.findByText('full page of Hair Salon')).toBeInTheDocument();
    expect(screen.queryByText('details of salon')).toBeNull();
  });

  it('shows the readiness checklist to the owner only', async () => {
    const readiness = { seller_kind: null, legal_name: false, tin: false, license: 'missing', phone: true, hours: false, return_policy: false };
    h.overview.mockResolvedValue({ businesses: [{ id: 'salon', name: 'Hair Salon', live: true, visibility: 'public', readiness }] });
    await openAbout();
    expect(await screen.findByText('Only you can see this list.')).toBeInTheDocument();
  });

  it('says what the identity check means, and what is missing', async () => {
    h.profile = { id: 'p1', user_id: 'u1', display_name: 'Abebe', is_verified: true, verification_type: 'personal' };
    await openAbout();
    expect(screen.getByText(/It did not check their businesses/)).toBeInTheDocument();
    expect(screen.getByText(/On Personal, tap Edit/)).toBeInTheDocument();
  });

  it('never shows the person to someone without an account', async () => {
    Object.assign(h, { user: null, params: { id: 'u1' } });
    await openAbout();
    await waitFor(() => expect(screen.getByText('details of salon')).toBeInTheDocument());
    expect(screen.queryByText('Haircuts')).toBeNull();
    expect(screen.queryByRole('button', { name: 'About the owner' })).toBeNull();
  });
});
