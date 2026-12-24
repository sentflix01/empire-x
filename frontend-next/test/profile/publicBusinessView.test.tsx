/**
 * Audit NB-323: a guest (or a search engine) opening a public business page
 * (/profile/:ownerId, listed in the sitemap) sees the business, not "Sign in
 * to view profiles". Personal profiles keep the sign-in prompt.
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'owner-1' }), usePathname: () => '/profile/owner-1',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), useSearchParams: () => new URLSearchParams(),
}));
const auth = vi.hoisted(() => ({ value: { user: null, authChecked: false } as Record<string, unknown> }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('@/lib/api/entities', () => ({ entities: { UserProfile: { filter: vi.fn(() => new Promise(() => {})) }, Business: { filter: vi.fn() }, Showroom: { filter: vi.fn() } } }));
vi.mock('@/lib/api/auth', () => ({ auth: { logout: vi.fn() } }));
vi.mock('@/lib/messaging', () => ({ useStartChat: () => ({ start: vi.fn() }) }));
vi.mock('@/lib/ProfileViewContext', () => ({ useProfileView: () => ({ profileViewMode: 'business', setProfileViewMode: vi.fn() }) }));

import Profile from '@/views/Profile';
import type { PublicBusinessProfile } from '@/lib/sharePreview';

const biz: PublicBusinessProfile = {
  name: 'Abebe Coffee', description: 'Fresh roasted beans', image: null, logo: null, category: 'Food', business_type: 'Coffee shop',
  address: 'Bole Road', telephone: '+251 911 000 200', rating: { average: 4.5, count: 2 }, site_path: '/showroom/abebe-coffee',
};

describe('public business page for guests (NB-323)', () => {
  it('renders the business before and after the session check, with a sign-in prompt for more', () => {
    for (const authChecked of [false, true]) {
      auth.value = { user: null, authChecked };
      const { unmount } = render(<Profile publicBusiness={biz} />);
      expect(screen.getByRole('heading', { level: 1, name: 'Abebe Coffee' })).toBeInTheDocument();
      expect(screen.getByText('Bole Road')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Call \+251 911 000 200/ })).toHaveAttribute('href', 'tel:+251911000200');
      expect(screen.getByRole('link', { name: /Visit website/ })).toHaveAttribute('href', '/showroom/abebe-coffee');
      expect(screen.getByText(/4\.5 from 2 reviews/)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login?return=%2Fprofile%2Fowner-1');
      expect(screen.queryByText('Sign in to view profiles')).toBeNull();
      unmount();
    }
  });

  it('keeps the sign-in prompt for a profile without a public business', () => {
    auth.value = { user: null, authChecked: true };
    render(<Profile publicBusiness={null} />);
    expect(screen.getByText('Sign in to view profiles')).toBeInTheDocument();
  });

  it('shows signed-in people the full profile, not the guest view', () => {
    auth.value = { user: { id: 'viewer' }, authChecked: true };
    render(<Profile publicBusiness={biz} />);
    expect(screen.queryByRole('heading', { level: 1, name: 'Abebe Coffee' })).toBeNull();
  });
});
