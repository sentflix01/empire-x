/**
 * Navigation redesign (navigation_v2, DECISIONS 2026-11-26):
 * - sidebar top section Home, Profile, Messages; Friends, Businesses and
 *   Marketplace under Discover; Explore and the Personal | Business pills gone;
 * - phone bottom bar More (with the unread-messages count), Businesses,
 *   Marketplace, My business (Showrooms without it, 25 Dec 2026); Settings beside Log out in the More menu;
 * - no Messages icon in the phone top bar;
 * - one Settings on phones: the bottom bar's Settings opens the settings
 *   menu, and the More drawer's footer keeps only Log out (27 Nov 2026);
 * - language: no top-bar button; Settings → Language opens the language
 *   picker, on phones and in the desktop sidebar (28 Nov 2026).
 * Off: the earlier layout.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';
import '@/lib/i18n';

const flagState = vi.hoisted(() => ({ navV2: true, myBusiness: true, hasBusiness: true as boolean | undefined, waiting: 0 }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: (route: string) => (route === 'navigation-v2' ? flagState.navV2 : route === 'my-business' ? flagState.myBusiness : true) }));
vi.mock('next/navigation', () => ({ usePathname: () => '/feed', useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }) }));
vi.mock('next-themes', () => ({ useTheme: () => ({ theme: 'light', setTheme: vi.fn() }) }));
vi.mock('@/lib/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1', full_name: 'Abebe', email: 'a@example.test', has_business: flagState.hasBusiness }, isAuthenticated: true, authChecked: true, isLoadingAuth: false, logout: vi.fn() }),
}));
vi.mock('@/lib/CartContext', () => ({ useCart: () => ({ cart: { count: 0 } }) }));
vi.mock('@/lib/useMessagesBadge', () => ({ useMessagesBadge: () => ({ chats: 3 }) }));
const waitingFor = vi.hoisted(() => vi.fn());
vi.mock('@/lib/useBusinessWaiting', () => ({ useBusinessWaiting: (id: string | null) => { waitingFor(id); return id ? flagState.waiting : 0; } }));
vi.mock('@/lib/socket', () => ({ connectSocket: vi.fn(), disconnectSocket: vi.fn(), resetSocket: vi.fn(), getSocket: () => ({ on: vi.fn(), off: vi.fn() }) }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ data: [] }) } }));
vi.mock('@/lib/api/entities', () => ({ entities: { UserProfile: { filter: vi.fn().mockResolvedValue([{ id: 'p1' }]) } } }));
vi.mock('@/components/i18n/LanguagePicker', () => ({
  default: ({ open }: { open: boolean }) => (open ? <div role="dialog" aria-label="Choose your language" /> : null),
  useLanguageShort: () => 'አማ',
}));
vi.mock('@/components/PushPermissionBanner', () => ({ default: () => null }));
vi.mock('@/components/layout/WorkspaceSwitcher', () => ({ default: () => null }));
vi.mock('@/lib/ProfileViewContext', () => ({
  useProfileView: () => ({ homeFeedMode: 'personal', setHomeFeedMode: vi.fn(), profileViewMode: 'personal', setProfileViewMode: vi.fn() }),
}));

import AppLayout from '@/components/layout/AppLayout';

const names = (el: HTMLElement) => within(el).getAllByRole('link').map((a) => a.getAttribute('href'));

beforeEach(() => { Object.assign(flagState, { navV2: true, myBusiness: true, hasBusiness: true, waiting: 0 }); waitingFor.mockClear(); });

describe('My business entry (DECISIONS 2026-12-23)', () => {
  const sidebar = () => within(screen.getByRole('navigation', { name: 'Main navigation' }));
  const openSettings = () => fireEvent.click(sidebar().getByRole('button', { name: 'Settings' }));

  it('is My business for an owner, right after Messages, in the sidebar and on the phone bottom bar', () => {
    render(<AppLayout><p>page</p></AppLayout>);
    const hrefs = names(screen.getByRole('navigation', { name: 'Main navigation' }));
    expect(hrefs[hrefs.indexOf('/messages') + 1]).toBe('/business');
    openSettings();
    expect(sidebar().getByRole('link', { name: 'Analytics' })).toBeInTheDocument();
    const bar = screen.getByRole('navigation', { name: 'Mobile navigation' });
    expect(within(bar).getByRole('link', { name: 'My business' })).toHaveAttribute('href', '/business');
    // The More menu does not repeat it, and still leads to Friends.
    fireEvent.click(within(bar).getByRole('button', { name: /^More/ }));
    expect(screen.getAllByRole('link', { name: 'My business' })).toHaveLength(2);
    expect(within(bar).queryByRole('link', { name: 'Friends' })).toBeNull();
    expect(screen.getAllByRole('link', { name: 'Friends' })).toHaveLength(2);
  });

  it('shows how many things wait for the owner, on the bottom bar and in the sidebar (28 Dec 2026)', () => {
    flagState.waiting = 3;
    const { unmount } = render(<AppLayout><p>page</p></AppLayout>);
    const bar = () => within(screen.getByRole('navigation', { name: 'Mobile navigation' }));
    expect(bar().getByRole('link', { name: 'My business, 3 things waiting for you' })).toHaveTextContent('3My business');
    expect(sidebar().getByRole('link', { name: 'My business, 3 things waiting for you' })).toHaveTextContent('My business3');
    unmount();
    flagState.waiting = 12;
    render(<AppLayout><p>page</p></AppLayout>);
    expect(bar().getByRole('link', { name: 'My business, 9+ things waiting for you' })).toHaveTextContent('9+');
  });

  it('has Orders in the top bar between the cart and the bell, with the number waiting (31 Dec 2026)', () => {
    const top = () => names(screen.getByRole('banner'));
    const { unmount } = render(<AppLayout><p>page</p></AppLayout>);
    const start = top().indexOf('/cart');
    expect(top().slice(start, start + 3)).toEqual(['/cart', '/orders', '/notifications']);
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Orders' })).toBeInTheDocument();
    unmount();
    flagState.waiting = 12;
    render(<AppLayout><p>page</p></AppLayout>);
    const orders = within(screen.getByRole('banner')).getByRole('link', { name: 'Orders, 9+ things waiting for you' });
    expect(orders).toHaveAttribute('href', '/orders?tab=selling&todo=waiting');
    expect(orders).toHaveTextContent('9+');
  });

  it('keeps selling tools for owners: without a business there are purchases, and Start a business (1 Jan 2027)', () => {
    const OWNER_ONLY = ['/orders', '/coupons', '/analytics'];
    const EVERYONE = ['/showroom/create?step=3', '/showroom/templates']; // publishing a first website makes the business
    const everywhere = () => {
      fireEvent.click(screen.getByRole('button', { name: /^More/ }));
      for (const b of screen.queryAllByRole('button', { name: 'My Account', expanded: undefined })) fireEvent.click(b);
      return Array.from(document.querySelectorAll('a')).map((a) => a.getAttribute('href') ?? '');
    };
    const { unmount } = render(<AppLayout><p>page</p></AppLayout>);
    const owner = new Set([...names(screen.getByRole('banner')), ...everywhere()]);
    expect(OWNER_ONLY.filter((href) => !owner.has(href))).toEqual([]);
    unmount();
    flagState.hasBusiness = false;
    render(<AppLayout><p>page</p></AppLayout>);
    expect(names(screen.getByRole('banner'))).toEqual(expect.arrayContaining(['/cart', '/notifications', '/bookmarks']));
    const social = new Set(everywhere());
    expect(OWNER_ONLY.filter((href) => social.has(href))).toEqual([]);
    expect(EVERYONE.filter((href) => !social.has(href) || !owner.has(href))).toEqual([]);
    expect(social.has('/orders?tab=buying')).toBe(true);
    expect(social.has('/business')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'My Purchases' }).length).toBeGreaterThan(0);
  });

  it('counts nothing without a business, or with the flag off', () => {
    flagState.waiting = 3;
    flagState.hasBusiness = false;
    const { unmount } = render(<AppLayout><p>page</p></AppLayout>);
    unmount();
    Object.assign(flagState, { hasBusiness: true, myBusiness: false });
    render(<AppLayout><p>page</p></AppLayout>);
    expect(waitingFor.mock.calls.every(([id]) => id === null)).toBe(true);
  });

  it('is Start a business without one, and Settings has no Analytics', () => {
    flagState.hasBusiness = false;
    render(<AppLayout><p>page</p></AppLayout>);
    expect(sidebar().getByRole('link', { name: 'Start a business' })).toHaveAttribute('href', '/business');
    const bar = within(screen.getByRole('navigation', { name: 'Mobile navigation' }));
    expect(bar.getByRole('link', { name: 'Start business' })).toHaveAttribute('href', '/business');
    openSettings();
    expect(sidebar().queryByRole('link', { name: 'Analytics' })).toBeNull();
  });

  it('flag off: no entry, and Analytics for everyone as before', () => {
    Object.assign(flagState, { myBusiness: false, hasBusiness: false });
    render(<AppLayout><p>page</p></AppLayout>);
    expect(names(screen.getByRole('navigation', { name: 'Main navigation' }))).not.toContain('/business');
    // Showrooms took the Friends tab (owner, 25 Dec 2026); Friends stays in More.
    const bar = screen.getByRole('navigation', { name: 'Mobile navigation' });
    expect(names(bar)).toEqual(['/businesses', '/marketplace', '/showrooms']);
    expect(within(bar).getByRole('link', { name: 'Showrooms' })).toBeInTheDocument();
    fireEvent.click(within(bar).getByRole('button', { name: /^More/ }));
    expect(screen.getAllByRole('link', { name: 'Friends' }).length).toBeGreaterThan(0);
    openSettings();
    expect(sidebar().getByRole('link', { name: 'Analytics' })).toBeInTheDocument();
  });
});

describe('navigation_v2 on', () => {
  it('keeps Home, Profile and Messages at the top of the sidebar, the rest under Discover', async () => {
    render(<AppLayout><p>page</p></AppLayout>);
    const sidebar = screen.getByRole('navigation', { name: 'Main navigation' });
    const hrefs = names(sidebar);
    const labels = within(sidebar).getAllByRole('link').map((a) => a.textContent?.replace(/\d+/g, '').trim());
    expect(labels.slice(labels.indexOf('Home'), labels.indexOf('Home') + 3)).toEqual(['Home', 'Profile', 'Messages']);
    expect(hrefs).not.toContain('/explore');
    // Discover follows the Create Showroom / Studio links.
    for (const label of ['Friends', 'Businesses', 'Marketplace']) {
      expect(labels.indexOf(label)).toBeGreaterThan(labels.indexOf('Showroom Studio'));
    }
    expect(within(sidebar).queryByRole('button', { name: /Personal/ })).toBeNull();
    await waitFor(() => expect(screen.getByText('page')).toBeInTheDocument());
  });

  it('gives phones More, Businesses, Marketplace, My business, with the unread count on More', () => {
    render(<AppLayout><p>page</p></AppLayout>);
    const bar = screen.getByRole('navigation', { name: 'Mobile navigation' });
    const items = Array.from(bar.querySelectorAll('a, button')).map((el) => el.textContent?.replace(/\d+/g, '').trim());
    expect(items).toEqual(['More', 'Businesses', 'Marketplace', 'My business']);
    expect(within(bar).getByRole('button', { name: 'More, 3 unread messages' })).toBeInTheDocument();
    expect(within(bar).queryByRole('button', { name: /Social Feed|Business Feed/ })).toBeNull();
  });

  it('closes the More menu when the page guide starts, so the guide is not behind it', () => {
    render(<AppLayout><p>page</p></AppLayout>);
    const more = within(screen.getByRole('navigation', { name: 'Mobile navigation' })).getByRole('button', { name: /^More/ });
    fireEvent.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    act(() => { window.dispatchEvent(new Event('nodbusiness:page-guide-open')); });
    expect(more).toHaveAttribute('aria-expanded', 'false');
  });

  it("opens the settings menu from the More menu's Settings", async () => {
    render(<AppLayout><p>page</p></AppLayout>);
    const bar = screen.getByRole('navigation', { name: 'Mobile navigation' });
    fireEvent.click(within(bar).getByRole('button', { name: /^More/ }));
    const footer = screen.getAllByRole('button', { name: /Log out/ }).at(-1)!.parentElement!;
    fireEvent.click(within(footer).getByRole('button', { name: 'Settings' }));
    const menu = await screen.findByRole('dialog', { name: 'Settings' });
    expect(menu).toHaveAttribute('aria-modal', 'true'); // hides the floating launchers
    expect(menu.style.zIndex).toBe('var(--z-index-drawer)'); // above the More menu it opens from
    expect(within(menu).getByRole('button', { name: /Language/ })).toBeInTheDocument();
    expect(within(menu).getByRole('button', { name: /Theme/ })).toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: 'Account Settings' })).toHaveAttribute('href', '/account');
    expect(within(menu).getByRole('link', { name: 'Analytics' })).toHaveAttribute('href', '/analytics');
    expect(within(menu).queryByRole('link', { name: 'Admin Panel' })).toBeNull();
    // Language shows the chosen short form and opens the language picker; the menu closes.
    const language = within(menu).getByRole('button', { name: /Language/ });
    expect(language).toHaveTextContent('አማ');
    fireEvent.click(language);
    expect(await screen.findByRole('dialog', { name: 'Choose your language' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull());
  });

  it("opens the language picker from the desktop sidebar's Settings", async () => {
    render(<AppLayout><p>page</p></AppLayout>);
    const sidebar = screen.getByRole('navigation', { name: 'Main navigation' });
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Settings' }));
    const language = within(sidebar).getByRole('button', { name: /Language/ });
    expect(language).toHaveTextContent('አማ');
    fireEvent.click(language);
    expect(await screen.findByRole('dialog', { name: 'Choose your language' })).toBeInTheDocument();
  });

  it("has Settings and Log out side by side in the More menu's footer", () => {
    render(<AppLayout><p>page</p></AppLayout>);
    const bar = screen.getByRole('navigation', { name: 'Mobile navigation' });
    const logOuts = () => screen.getAllByRole('button', { name: /Log out/ });
    const before = logOuts().length;
    fireEvent.click(within(bar).getByRole('button', { name: /^More/ }));
    expect(logOuts().length).toBe(before + 1);
    const footer = logOuts().at(-1)!.parentElement!;
    expect(within(footer).getAllByRole('button').map((b) => b.textContent?.trim())).toEqual(['Settings', 'Log out']);
  });

  it('has neither a Messages icon nor a language button in the top bar', () => {
    render(<AppLayout><p>page</p></AppLayout>);
    const header = screen.getByRole('banner');
    expect(within(header).queryByRole('link', { name: /^Messages/ })).toBeNull();
    expect(within(header).queryByRole('button', { name: /language/i })).toBeNull();
  });
});

describe('navigation_v2 off', () => {
  it('brings back the earlier sidebar, bottom bar and Home pill', () => {
    flagState.navV2 = false;
    render(<AppLayout><p>page</p></AppLayout>);
    const sidebar = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(names(sidebar)).toContain('/explore');
    expect(within(sidebar).getByRole('button', { name: /Personal/ })).toBeInTheDocument();
    const bar = screen.getByRole('navigation', { name: 'Mobile navigation' });
    expect(within(bar).getByRole('button', { name: 'Social Feed' })).toBeInTheDocument();
    fireEvent.click(within(bar).getByRole('button', { name: 'Open menu' }));
    // The drawer keeps its own Settings button next to Log out.
    const footer = screen.getAllByRole('button', { name: /Log out/ }).at(-1)!.parentElement!;
    expect(within(footer).getByRole('button', { name: 'Settings' })).toBeInTheDocument();
  });
});
