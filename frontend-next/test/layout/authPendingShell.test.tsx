/**
 * While the first session check is still running, the shell shows neither the
 * account controls nor the guest prompts, and sign-in-only pages wait.
 *
 * Restoring a returning user's session (/api/auth/refresh) can take seconds
 * while the API wakes up. After a 4 s grace period the app used to render as
 * a guest: an admin on /admin/devops saw "Sign in / Join" in the header and
 * sidebar next to the DevOps page in "Read-only" mode, then everything
 * switched to signed-in when the refresh returned.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import '@/lib/i18n';

type Auth = { user: unknown; isAuthenticated: boolean; authChecked: boolean; isLoadingAuth: boolean };
const state = vi.hoisted(() => ({
  path: '/admin/devops',
  auth: { user: null, isAuthenticated: false, authChecked: false, isLoadingAuth: false } as Auth,
  push: vi.fn(),
}));

vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('next/navigation', () => ({ usePathname: () => state.path, useRouter: () => ({ push: state.push, prefetch: vi.fn(), replace: vi.fn() }) }));
vi.mock('next-themes', () => ({ useTheme: () => ({ theme: 'light', setTheme: vi.fn() }) }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ ...state.auth, logout: vi.fn() }) }));
vi.mock('@/lib/CartContext', () => ({ useCart: () => ({ cart: { count: 0 } }) }));
vi.mock('@/lib/useMessagesBadge', () => ({ useMessagesBadge: () => ({ chats: 0 }) }));
vi.mock('@/lib/socket', () => ({ connectSocket: vi.fn(), disconnectSocket: vi.fn(), resetSocket: vi.fn(), getSocket: () => ({ on: vi.fn(), off: vi.fn() }) }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ data: [] }) } }));
vi.mock('@/lib/api/entities', () => ({ entities: { UserProfile: { filter: vi.fn().mockResolvedValue([{ id: 'p1' }]) } } }));
vi.mock('@/components/i18n/LanguagePicker', () => ({ default: () => null, useLanguageShort: () => 'EN' }));
vi.mock('@/components/PushPermissionBanner', () => ({ default: () => null }));
vi.mock('@/components/layout/WorkspaceSwitcher', () => ({ default: () => null }));
vi.mock('@/lib/ProfileViewContext', () => ({
  useProfileView: () => ({ homeFeedMode: 'personal', setHomeFeedMode: vi.fn(), profileViewMode: 'personal', setProfileViewMode: vi.fn() }),
}));

import AppLayout from '@/components/layout/AppLayout';

const signInLinks = () => screen.queryAllByRole('link', { name: /^Sign in$/ });

beforeEach(() => {
  state.path = '/admin/devops';
  state.push.mockReset();
});

describe('while the session check is pending', () => {
  beforeEach(() => {
    // isLoadingAuth already false: the 4 s grace period has passed.
    state.auth = { user: null, isAuthenticated: false, authChecked: false, isLoadingAuth: false };
  });

  it('shows no guest prompts anywhere in the shell', () => {
    render(<AppLayout><p>admin page</p></AppLayout>);
    expect(signInLinks()).toHaveLength(0);
    expect(screen.queryByText('Browsing as a guest')).toBeNull();
    expect(screen.queryByText('Read-only guest access')).toBeNull();
    expect(within(screen.getByRole('banner')).getByTestId('auth-pending')).toBeInTheDocument();
  });

  it('keeps a sign-in-only page waiting instead of rendering it as a guest', () => {
    render(<AppLayout><p>admin page</p></AppLayout>);
    expect(screen.queryByText('admin page')).toBeNull();
    expect(state.push).not.toHaveBeenCalled();
  });

  it('still shows a public page after the grace period', () => {
    state.path = '/feed';
    render(<AppLayout><p>feed page</p></AppLayout>);
    expect(screen.getByText('feed page')).toBeInTheDocument();
    expect(signInLinks()).toHaveLength(0);
  });
});

describe('once the check has finished', () => {
  it('shows the guest prompts to a signed-out visitor on a public page', () => {
    state.path = '/feed';
    state.auth = { user: null, isAuthenticated: false, authChecked: true, isLoadingAuth: false };
    render(<AppLayout><p>feed page</p></AppLayout>);
    expect(signInLinks().length).toBeGreaterThan(0);
    expect(screen.getByText('Browsing as a guest')).toBeInTheDocument();
  });

  it('sends a signed-out visitor from a sign-in-only page to /login without showing it', () => {
    state.auth = { user: null, isAuthenticated: false, authChecked: true, isLoadingAuth: false };
    render(<AppLayout><p>admin page</p></AppLayout>);
    expect(screen.queryByText('admin page')).toBeNull();
    expect(state.push).toHaveBeenCalledWith('/login?return=%2Fadmin%2Fdevops');
  });

  it('shows the page and no guest prompts to a signed-in user', () => {
    state.auth = { user: { id: 'u1', full_name: 'Admin User', email: 'admin@example.test', role: 'admin' }, isAuthenticated: true, authChecked: true, isLoadingAuth: false };
    render(<AppLayout><p>admin page</p></AppLayout>);
    expect(screen.getByText('admin page')).toBeInTheDocument();
    expect(signInLinks()).toHaveLength(0);
    expect(screen.queryByTestId('auth-pending')).toBeNull();
  });
});
