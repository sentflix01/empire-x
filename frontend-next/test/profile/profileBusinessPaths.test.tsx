/**
 * Where the buttons on the profile and the business form lead
 * (note/2026-12-28-profile-my-business-audit: PB-1, 2, 5, 6, 11, 13).
 */
import React from 'react';
import '@/lib/i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({
  query: '', view: 'business', profile: {} as Record<string, unknown>, businesses: [] as Record<string, unknown>[],
  push: vi.fn(), update: vi.fn(), create: vi.fn(), profileUpdate: vi.fn(),
  user: { id: 'u1', email: 'x@example.test' },
}));
const list = vi.hoisted(() => (get: () => unknown[]) => ({ filter: vi.fn(async () => get()) }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: h.push, back: vi.fn(), replace: vi.fn() }), useParams: () => ({}), usePathname: () => '/profile',
  useSearchParams: () => new URLSearchParams(h.query),
}));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: h.user, authChecked: true, refreshHasBusiness: vi.fn() }) }));
vi.mock('@/lib/ProfileViewContext', () => ({ useProfileView: () => ({ profileViewMode: h.view, setProfileViewMode: vi.fn(), profileViewTokens: { activeTabClass: '' } }) }));
vi.mock('@/lib/messaging', () => ({ useStartChat: () => ({ start: vi.fn(), busy: false }) }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => false }));
vi.mock('@/lib/api/entities', () => ({
  entities: {
    UserProfile: { ...list(() => [h.profile]), update: h.profileUpdate },
    Business: { ...list(() => h.businesses), get: vi.fn(async (id: string) => h.businesses.find((b) => b.id === id)), update: h.update, create: h.create },
    Showroom: list(() => []), Post: list(() => []), Product: list(() => []), Order: list(() => []),
  },
}));
vi.mock('@/components/profile/BusinessProfile', () => ({ default: () => null }));
vi.mock('@/components/profile/WebsiteSectionsPanel', () => ({ default: () => <p>website editor</p> }));
vi.mock('@/components/business/ClosingNotice', () => ({ default: () => null }));
vi.mock('@/components/map/DynamicMap', () => ({ withNoSSR: () => () => null }));
vi.mock('@/components/business/PaymentAccountsManager', () => ({ default: () => <section id="payment-accounts" /> }));
vi.mock('@/components/business/DeliveryOptionsManager', () => ({ default: () => null }));
vi.mock('@/components/appointments/AppointmentSetupManager', () => ({ default: () => null }));
vi.mock('@/components/gifts/GiftManager', () => ({ default: () => null }));
vi.mock('@/components/business/DeleteBusinessSection', () => ({ default: () => null }));

import Profile from '@/views/Profile';
import ProfileEdit from '@/views/ProfileEdit';
import BusinessCreate from '@/views/BusinessCreate';
import PersonalProfile from '@/components/profile/PersonalProfile';

const cafe = { id: 'cafe', owner_id: 'u1', business_name: 'Second Cafe', business_category: 'restaurant' };
const shop = { id: 'shop', owner_id: 'u1', business_name: 'Phone Shop', business_category: 'shop' };

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(h, { query: '', view: 'business', profile: { id: 'p1', user_id: 'u1', display_name: 'Abebe' }, businesses: [cafe, shop] });
  h.update.mockResolvedValue({});
  h.create.mockResolvedValue({ id: 'new' });
});
afterEach(() => { window.location.hash = ''; });

describe('Edit on the profile', () => {
  it('opens the selected business on the Business view, and the person on Personal', async () => {
    h.query = 'view=business&business=shop';
    const first = render(<Profile />);
    expect(await screen.findByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/business/edit?id=shop');
    expect(screen.queryByText('The business in this link is not available right now.')).toBeNull();
    first.unmount();
    h.view = 'personal';
    render(<Profile />);
    expect((await screen.findAllByRole('link', { name: 'Edit' }))[0]).toHaveAttribute('href', '/profile/edit');
  });

  it('opens the older form for someone with only the older details', async () => {
    h.businesses = [];
    h.profile = { ...h.profile, has_business_profile: true, business_name: 'Old Shop' };
    const page = render(<Profile />);
    expect(await screen.findByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/profile/edit?tab=business');
    page.unmount();
    h.query = 'tab=business';
    render(<ProfileEdit />);
    await waitFor(() => expect(document.getElementById('business-name')).toHaveValue('Old Shop'));
    expect(screen.getByRole('button', { name: 'Personal' })).toBeInTheDocument(); // the way back stays
  });

  it('says when the linked business is hidden or gone, until another is chosen', async () => {
    h.query = 'view=business&business=hidden';
    render(<Profile />);
    expect(await screen.findByText('The business in this link is not available right now.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Phone Shop/ }));
    expect(screen.queryByText('The business in this link is not available right now.')).toBeNull();
  });
});

it('Network opens Friends', async () => {
  render(<PersonalProfile profile={h.profile as never} user={h.user as never} isOwner businesses={[]} />);
  expect(await screen.findByRole('link', { name: 'Network' })).toHaveAttribute('href', '/friends');
});

describe('the Business tab in Edit Profile', () => {
  const open = async () => { render(<ProfileEdit />); fireEvent.click(await screen.findByRole('button', { name: 'Business' })); };

  it("links to each business's own form instead of editing the older copy", async () => {
    h.profile = { ...h.profile, has_business_profile: true };
    await open();
    expect(await screen.findByRole('link', { name: 'Edit: Second Cafe' })).toHaveAttribute('href', '/business/edit?id=cafe');
    expect(screen.getByRole('link', { name: 'Edit: Phone Shop' })).toHaveAttribute('href', '/business/edit?id=shop');
    expect(document.getElementById('business-name')).toBeNull();
  });

  it('keeps the older form for someone who has only the older details', async () => {
    h.businesses = [];
    h.profile = { ...h.profile, has_business_profile: true, business_name: 'Old Shop' };
    await open();
    await waitFor(() => expect(document.getElementById('business-name')).toHaveValue('Old Shop'));
  });

  it('invites someone without a business to start one', async () => {
    h.businesses = [];
    await open();
    expect(await screen.findByRole('link', { name: 'Start a business' })).toHaveAttribute('href', '/business/create');
    expect(screen.getByText('website editor')).toBeInTheDocument(); // a website can exist without a business
  });
});

describe('the business form', () => {
  it('goes back to the business that was saved, not the first one', async () => {
    h.query = 'id=shop';
    render(<BusinessCreate />);
    await screen.findByDisplayValue('Phone Shop');
    fireEvent.click(screen.getByRole('button', { name: 'Update Business' }));
    await waitFor(() => expect(h.push).toHaveBeenCalledWith('/business?business=shop'));
  });

  it('cannot save over a business whose details did not load', async () => {
    h.query = 'id=missing';
    render(<BusinessCreate />);
    fireEvent.change(document.getElementById('business-name')!, { target: { value: 'Typed again' } });
    const save = screen.getByRole('button', { name: 'Update Business' });
    expect(save).toBeDisabled();
    fireEvent.click(save);
    expect(h.update).not.toHaveBeenCalled();
  });

  it('scrolls to the section in the address once the form has loaded', async () => {
    const scrolled: string[] = [];
    Element.prototype.scrollIntoView = function scroll() { scrolled.push(this.id); };
    window.location.hash = '#payment-accounts';
    h.query = 'id=shop';
    await act(async () => { render(<BusinessCreate />); });
    await waitFor(() => expect(scrolled).toContain('payment-accounts'));
  });
});
