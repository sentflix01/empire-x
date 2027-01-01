/** The menus and side panels in Amharic, with the real translation files. */
import React from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

const who = vi.hoisted(() => ({ signedIn: true, demo: false, logout: vi.fn() }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('next/navigation', () => ({ usePathname: () => '/feed', useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }) }));
vi.mock('next-themes', () => ({ useTheme: () => ({ theme: 'light', setTheme: vi.fn() }) }));
vi.mock('@/lib/AuthContext', () => ({
  useAuth: () => ({
    user: who.signedIn ? { id: 'u1', full_name: 'ሐና', email: 'hana@example.com', has_business: true, demo_session_active: who.demo } : null,
    isAuthenticated: who.signedIn, authChecked: true, isLoadingAuth: false, logout: who.logout,
  }),
}));
vi.mock('@/lib/CartContext', () => ({ useCart: () => ({ cart: { count: 2 } }) }));
vi.mock('@/lib/useMessagesBadge', () => ({ useMessagesBadge: () => ({ chats: 3 }) }));
vi.mock('@/lib/useBusinessWaiting', () => ({ useBusinessWaiting: () => 0 }));
vi.mock('@/lib/socket', () => ({ connectSocket: vi.fn(), disconnectSocket: vi.fn(), resetSocket: vi.fn(), getSocket: () => ({ on: vi.fn(), off: vi.fn() }) }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ data: [] }) } }));
vi.mock('@/lib/api/entities', () => ({ entities: { UserProfile: { filter: vi.fn().mockResolvedValue([]) } } }));
vi.mock('@/components/PushPermissionBanner', () => ({ default: () => null }));
vi.mock('@/lib/ProfileViewContext', () => ({
  useProfileView: () => ({ homeFeedMode: 'personal', setHomeFeedMode: vi.fn(), profileViewMode: 'personal', setProfileViewMode: vi.fn() }),
}));

import i18n, { ensureLanguage } from '@/lib/i18n';
import am from '@/locales/am.json';
import en from '@/locales/en.json';
import AppLayout from '@/components/layout/AppLayout';

/** Names that stay in Latin letters. */
const NAMES = /Nodbusiness( Pro)?|hana@example\.com|\bEN\b/g;
const english = () => {
  const labels = [...document.querySelectorAll('[aria-label], [title], [placeholder]')].flatMap((el) => ['aria-label', 'title', 'placeholder'].map((name) => el.getAttribute(name) ?? ''));
  return [document.body.textContent ?? '', ...labels].join(' ').replace(NAMES, '').match(/[A-Za-z]{2,}/g);
};

beforeEach(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  Object.assign(who, { signedIn: true, demo: false });
  who.logout.mockReset();
  await i18n.changeLanguage('am');
  await ensureLanguage('am');
});
afterAll(async () => { vi.unstubAllGlobals(); await i18n.changeLanguage('en'); });

describe('menus and side panels in Amharic', () => {
  it('has every line of the menus, the language picker and the quick actions, with the same placeholders', () => {
    const flat = (tree: object, path = ''): Array<[string, string]> => Object.entries(tree).flatMap(([key, value]) => (typeof value === 'string' ? [[path + key, value] as [string, string]] : flat(value, `${path}${key}.`)));
    const slots = (text = '') => (text.match(/\{\{\w+\}\}/g) ?? []).sort();
    for (const area of ['shell', 'nav', 'languagePicker', 'quickActions'] as const) {
      const words = Object.fromEntries(flat(am[area]));
      for (const [key, text] of flat(en[area])) {
        expect(words[key], `${area}.${key}`).toBeTruthy();
        expect(slots(words[key]), `${area}.${key}`).toEqual(slots(text));
      }
    }
  });

  it('shows a signed-in person no English, on the computer, in the settings list and in the phone menu', () => {
    render(<AppLayout><p /></AppLayout>);
    const sidebar = within(screen.getByRole('navigation', { name: am.shell.mainNavigation }));
    expect(sidebar.getByRole('link', { name: am.nav.friends })).toHaveAttribute('href', '/friends');
    fireEvent.click(sidebar.getByRole('button', { name: am.nav.settings }));
    expect(sidebar.getByRole('link', { name: am.shell.accountSettings })).toHaveAttribute('href', '/account');
    const bar = within(screen.getByRole('navigation', { name: am.shell.mobileNavigation }));
    fireEvent.click(bar.getByRole('button', { name: new RegExp(`^${am.nav.more}`) }));
    expect(english()).toBeNull();
  });

  it('names the icons of the folded sidebar in Amharic', () => {
    render(<AppLayout><p /></AppLayout>);
    const fold = screen.getByRole('button', { name: am.shell.toggleSidebar });
    expect(fold).toHaveAttribute('title', am.shell.collapseSidebar);
    fireEvent.click(fold);
    expect(fold).toHaveAttribute('title', am.shell.expandSidebar);
    expect(english()).toBeNull();
  });

  it('shows a guest no English', () => {
    who.signedIn = false;
    render(<AppLayout><p /></AppLayout>);
    expect(screen.getAllByText(am.shell.guest).length).toBeGreaterThan(0);
    expect(english()).toBeNull();
  });

  it('explains Demo and leaves it', () => {
    who.demo = true;
    render(<AppLayout><p /></AppLayout>);
    expect(screen.getByText(am.shell.demoPractice).parentElement).toHaveTextContent(am.shell.demoActive);
    fireEvent.click(screen.getByRole('button', { name: am.shell.demoLogOut }));
    expect(who.logout).toHaveBeenCalledWith('/');
    expect(english()).toBeNull();
  });
});
