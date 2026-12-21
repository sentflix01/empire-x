/**
 * Audit NB-329: Privacy & Security showed a "coming soon" 2FA switch while
 * /account already offers working two-step sign-in. It now shows the real
 * status and links to /account.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get, put: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' }, logout: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import PrivacyAndSecurityPage from '@/views/PrivacyAndSecurity';

function withMfa(status: unknown) {
  get.mockImplementation((url: string) => url === '/api/auth/mfa/status'
    ? (status instanceof Error ? Promise.reject(status) : Promise.resolve({ data: status }))
    : Promise.resolve({ data: url === '/api/social/people' ? [] : {} }));
}

describe('two-factor row (NB-329)', () => {
  beforeEach(() => { get.mockReset(); });

  it('shows "Off" with a link to Account settings, and no "coming soon"', async () => {
    withMfa({ enabled: false, setup_allowed: true });
    render(<PrivacyAndSecurityPage />);
    const link = await screen.findByRole('link', { name: /Two-Factor Authentication/ });
    expect(link.getAttribute('href')).toBe('/account');
    expect(link.textContent).toMatch(/Off:/);
    expect(screen.queryByText(/coming soon/i)).toBeNull();
    expect(screen.queryByRole('switch', { name: /Two-Factor/ })).toBeNull();
  });

  it('shows "On" when it is turned on, without the recommendation', async () => {
    withMfa({ enabled: true, setup_allowed: true });
    render(<PrivacyAndSecurityPage />);
    expect((await screen.findByRole('link', { name: /Two-Factor Authentication/ })).textContent).toMatch(/On:/);
    expect(screen.queryByText(/We recommend turning on/)).toBeNull();
  });

  it('hides the row when the server does not offer it to this account', async () => {
    withMfa({ enabled: false, setup_allowed: false });
    render(<PrivacyAndSecurityPage />);
    await screen.findByText('Account standing');
    expect(screen.queryByText('Two-Factor Authentication')).toBeNull();
  });
});
