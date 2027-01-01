/**
 * Where the buttons on the profile and the business form lead
 * (note/2026-12-28-profile-my-business-audit: PB-1, 2, 5, 6, 11, 13).
 */
import React from 'react';
import i18n from '@/lib/i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({
  query: '', view: 'business', profile: {} as Record<string, unknown>, businesses: [] as Record<string, unknown>[],
  push: vi.fn(), update: vi.fn(), create: vi.fn(), profileUpdate: vi.fn(),
  me: { id: 'u1', email: 'x@example.test' }, user: null as { id: string; email: string } | null, params: {} as Record<string, string>,
  replace: vi.fn(), back: vi.fn(), sites: [] as Record<string, unknown>[], router: {} as Record<string, unknown>,
}));
Object.assign(h.router, { push: h.push, back: h.back, replace: h.replace });
const list = vi.hoisted(() => (get: () => unknown[]) => ({ filter: vi.fn(async () => get()) }));
vi.mock('next/navigation', () => ({
  useRouter: () => h.router, useParams: () => h.params, usePathname: () => '/profile',
  useSearchParams: () => new URLSearchParams(h.query),
}));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: h.user, authChecked: true, refreshHasBusiness: vi.fn() }) }));
vi.mock('@/lib/ProfileViewContext', async (original) => ({ ...(await original<object>()), useProfileView: () => ({ profileViewMode: h.view, setProfileViewMode: vi.fn(), profileViewTokens: { activeTabClass: '' } }) }));
vi.mock('@/lib/messaging', () => ({ useStartChat: () => ({ start: vi.fn(), busy: false }) }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => false }));
vi.mock('@/lib/api/entities', () => ({
  entities: {
    UserProfile: { ...list(() => [h.profile]), update: h.profileUpdate },
    Business: { ...list(() => h.businesses), get: vi.fn(async (id: string) => h.businesses.find((b) => b.id === id)), update: h.update, create: h.create },
    Showroom: list(() => h.sites), Post: list(() => []), Product: list(() => []), Order: list(() => []),
  },
}));
vi.mock('@/lib/businessDetails', async (original) => ({ ...(await original<object>()), getOwnDetails: vi.fn(async () => ({})), saveDetails: vi.fn(async () => undefined) }));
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

const cafe = { id: 'cafe', owner_id: 'u1', business_name: 'Second Cafe', business_category: 'restaurant' };
const shop = { id: 'shop', owner_id: 'u1', business_name: 'Phone Shop', business_category: 'shop' };

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(h, { user: h.me, params: {}, sites: [], query: '', view: 'business', profile: { id: 'p1', user_id: 'u1', display_name: 'Abebe' }, businesses: [cafe, shop] });
  h.update.mockResolvedValue({});
  h.create.mockResolvedValue({ id: 'new' });
});
afterEach(() => { window.location.hash = ''; });

describe('the Back button on the profile', () => {
  // Its name was English in every language, so saying the word on screen did not press it (WCAG 2.5.3, 3.1.2).
  it.each([['en', 'Back'], ['am', 'ተመለስ']])('is named by the word it shows (%s)', async (lang, word) => {
    await i18n.changeLanguage(lang);
    try {
      render(<Profile />);
      expect(await screen.findByRole('button', { name: word })).toHaveTextContent(word);
    } finally { await i18n.changeLanguage('en'); }
  });
});

describe('the one owner button on the profile', () => {
  it('edits the selected business on the Business view, and the person on Personal', async () => {
    h.query = 'view=business&business=shop';
    const first = render(<Profile />);
    expect(await screen.findByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/business/edit?id=shop&from=profile');
    expect(screen.queryByRole('link', { name: 'Manage business' })).toBeNull();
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

  it('has no empty business view without a business: the person, and how to start one', async () => {
    h.businesses = [];
    h.user = { ...h.me, has_business: false } as typeof h.me;
    render(<Profile />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Abebe' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start a business' })).toHaveAttribute('href', '/business/create');
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/profile/edit');
  });

  it('says when the linked business is hidden or gone, until another is chosen', async () => {
    h.query = 'view=business&business=hidden';
    render(<Profile />);
    expect(await screen.findByText('The business in this link is not available right now.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^PPhone Shop$/ }));
    expect(screen.queryByText('The business in this link is not available right now.')).toBeNull();
  });
});

describe('who sees what on a profile', () => {
  it('the Personal view holds the person only; connections open Friends', async () => {
    h.view = 'personal';
    render(<Profile />);
    expect(await screen.findByRole('link', { name: '0 connections' })).toHaveAttribute('href', '/friends');
    fireEvent.click(screen.getByRole('button', { name: 'About' }));
    for (const gone of ['Activity', 'Second Cafe', 'Add Business', 'Sell Product']) expect(screen.queryByText(gone)).toBeNull();
  });

  it('the business name wins over the name on its website, which fills only what is empty', async () => {
    h.query = 'view=business&business=cafe';
    h.sites = [{ id: 's1', business_id: 'cafe', title: 'Old Website Name', description: 'Fresh coffee', status: 'published', slug: 'x' }];
    render(<Profile />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Second Cafe' })).toBeInTheDocument();
    expect(screen.getByText('Fresh coffee')).toBeInTheDocument();
    expect(screen.queryByText(/Old Website Name/)).toBeNull();
  });

  it('without an account a public business opens, but never the person', async () => {
    Object.assign(h, { user: null, params: { id: 'u1' }, view: 'personal', profile: { ...h.profile, bio: 'Private words' } });
    const page = render(<Profile />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Second Cafe' })).toBeInTheDocument();
    expect(screen.getByText('Businesses')).toBeInTheDocument();
    expect(screen.queryByText('Private words')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Personal' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull();
    page.unmount();
    h.businesses = [];
    render(<Profile />);
    expect(await screen.findByText('Sign in to view profiles')).toBeInTheDocument();
  });
});

describe('Edit Profile', () => {
  it('is about the person when they have a business record, and points to My business', async () => {
    h.profile = { ...h.profile, has_business_profile: true };
    render(<ProfileEdit />);
    expect(await screen.findByRole('link', { name: 'My business' })).toHaveAttribute('href', '/business');
    expect(screen.queryByRole('button', { name: 'Business' })).toBeNull();
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('sends an old link to its Business tab to My business', async () => {
    h.query = 'tab=business';
    render(<ProfileEdit />);
    await waitFor(() => expect(h.replace).toHaveBeenCalledWith('/business'));
  });

  const open = async () => { render(<ProfileEdit />); fireEvent.click(await screen.findByRole('button', { name: 'Business' })); };

  it('keeps the older form for someone who has only the older details', async () => {
    h.businesses = [];
    h.profile = { ...h.profile, has_business_profile: true, business_name: 'Old Shop' };
    await open();
    await waitFor(() => expect(document.getElementById('business-name')).toHaveValue('Old Shop'));
  });

  it('is only about the person without a business, also from an old link to its Business tab', async () => {
    h.businesses = [];
    h.query = 'tab=business';
    render(<ProfileEdit />);
    expect(await screen.findByDisplayValue('Abebe')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Business' })).toBeNull();
    expect(screen.queryByText('website editor')).toBeNull();
  });
});

describe('the business form', () => {
  it('asks before leaving with unsaved changes, and only then', async () => {
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    h.query = 'id=shop';
    render(<><BusinessCreate /><a href="/orders" onClick={(e) => { e.preventDefault(); h.push('/orders'); }}>Orders</a></>);
    const name = await screen.findByDisplayValue('Phone Shop');
    fireEvent.click(screen.getByText('Orders'));
    expect(ask).not.toHaveBeenCalled();
    expect(h.push).toHaveBeenCalledTimes(1);
    fireEvent.change(name, { target: { value: 'Phone Shop 2' } });
    fireEvent.click(screen.getByText('Orders'));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(ask).toHaveBeenCalledTimes(2);
    expect(h.push).toHaveBeenCalledTimes(1);
    expect(h.back).not.toHaveBeenCalled();
    const closing = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(closing);
    expect(closing.defaultPrevented).toBe(true);
    ask.mockReturnValue(true);
    fireEvent.click(screen.getByText('Orders'));
    expect(h.push).toHaveBeenCalledTimes(2);
    ask.mockRestore();
  });

  it("does not open someone else's business", async () => {
    h.businesses = [{ ...shop, owner_id: 'u2' }];
    h.query = 'id=shop';
    render(<BusinessCreate />);
    await waitFor(() => expect(h.replace).toHaveBeenCalledWith('/business'));
    expect(screen.queryByDisplayValue('Phone Shop')).toBeNull();
  });

  it('goes back to the business that was saved, not the first one', async () => {
    h.query = 'id=shop';
    render(<BusinessCreate />);
    await screen.findByDisplayValue('Phone Shop');
    fireEvent.click(screen.getByRole('button', { name: 'Update Business' }));
    await waitFor(() => expect(h.push).toHaveBeenCalledWith('/business?business=shop'));
  });

  it('goes back to the business profile when Edit was opened there', async () => {
    h.query = 'id=shop&from=profile';
    render(<BusinessCreate />);
    await screen.findByDisplayValue('Phone Shop');
    fireEvent.click(screen.getByRole('button', { name: 'Update Business' }));
    await waitFor(() => expect(h.replace).toHaveBeenCalledWith('/profile?view=business&business=shop'));
    expect(h.push).not.toHaveBeenCalled();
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
