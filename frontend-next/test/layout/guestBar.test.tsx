/**
 * The guest top bar and phone bottom bar (owner, 25 Dec 2026; DECISIONS 2026-12-25
 * "Stories on profile pictures, a demo button for guests, Showrooms in the bottom bar"):
 * - "Try the demo" replaces Join, so a guest can see a demo exists; it starts the demo;
 * - "Join free" stays in the guest banner;
 * - the last bottom-bar tab is Showrooms (public), not Friends (which needs an account).
 * And (owner, 27 Dec 2026; DECISIONS 2026-12-27 "A language button for guests"): the guest's
 * person icon in the top bar is a language button that opens the language picker.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import '@/lib/i18n';

const push = vi.fn();
const post = vi.fn();
const completeLogin = vi.fn();
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('next/navigation', () => ({ usePathname: () => '/feed', useRouter: () => ({ push, prefetch: vi.fn(), replace: vi.fn() }) }));
vi.mock('next-themes', () => ({ useTheme: () => ({ theme: 'light', setTheme: vi.fn() }) }));
vi.mock('@/lib/AuthContext', () => ({
  useAuth: () => ({ user: null, isAuthenticated: false, authChecked: true, isLoadingAuth: false, logout: vi.fn(), completeLogin }),
}));
vi.mock('@/lib/CartContext', () => ({ useCart: () => ({ cart: { count: 0 } }) }));
vi.mock('@/lib/useMessagesBadge', () => ({ useMessagesBadge: () => ({ chats: 0 }) }));
vi.mock('@/lib/socket', () => ({ connectSocket: vi.fn(), disconnectSocket: vi.fn(), resetSocket: vi.fn(), getSocket: () => ({ on: vi.fn(), off: vi.fn() }) }));
vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn().mockResolvedValue({ data: [] }), post: (...a: unknown[]) => post(...a) },
  storeToken: vi.fn(),
}));
vi.mock('@/lib/api/entities', () => ({ entities: { UserProfile: { filter: vi.fn().mockResolvedValue([]) } } }));
vi.mock('@/components/i18n/LanguagePicker', () => ({
  default: ({ open }: { open: boolean }) => (open ? <div role="dialog" aria-label="Choose a language" /> : null),
  useLanguageShort: () => 'EN',
}));
vi.mock('@/components/PushPermissionBanner', () => ({ default: () => null }));
vi.mock('@/components/layout/WorkspaceSwitcher', () => ({ default: () => null }));
vi.mock('@/lib/ProfileViewContext', () => ({
  useProfileView: () => ({ homeFeedMode: 'business', setHomeFeedMode: vi.fn(), profileViewMode: 'business', setProfileViewMode: vi.fn() }),
}));

import AppLayout from '@/components/layout/AppLayout';

describe('guest bars', () => {
  it('shows Try the demo where Join was, and keeps Sign in', () => {
    render(<AppLayout><p>page</p></AppLayout>);
    expect(screen.getByRole('button', { name: 'Try the demo' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Join$/ })).toBeNull();
    expect(screen.getAllByRole('link', { name: 'Sign in' }).length).toBeGreaterThan(0);
  });

  it('starts the demo from the top bar', async () => {
    post.mockResolvedValueOnce({ data: { access_token: 'demo-token' } });
    render(<AppLayout><p>page</p></AppLayout>);
    fireEvent.click(screen.getByRole('button', { name: 'Try the demo' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/feed'));
    expect(post).toHaveBeenCalledWith('/api/auth/demo');
  });

  it('gives the last bottom-bar tab to Showrooms, open to guests', () => {
    render(<AppLayout><p>page</p></AppLayout>);
    const bar = within(screen.getByRole('navigation', { name: 'Mobile navigation' }));
    expect(bar.getByRole('link', { name: 'Showrooms' })).toHaveAttribute('href', '/showrooms');
    expect(bar.queryByRole('link', { name: 'Friends' })).toBeNull();
  });

  it('puts a language button where the guest icon was, and it opens the language picker', () => {
    render(<AppLayout><p>page</p></AppLayout>);
    const button = screen.getByRole('button', { name: 'EN, Change language' });
    expect(button).toHaveTextContent('EN');
    expect(button.closest('header')?.querySelector('[role="img"][aria-label*="uest"]') ?? null).toBeNull();
    fireEvent.click(button);
    expect(screen.getByRole('dialog', { name: 'Choose a language' })).toBeInTheDocument();
  });
});
