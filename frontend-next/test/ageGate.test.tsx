/**
 * Minimum-age screens (decision 2026-12-09 "App batch", part 1): an account
 * made before the age check confirms its date of birth before the page shows;
 * an account restricted as under 18 can only download or delete its data,
 * contact support or log out. Legal pages stay readable.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const auth = vi.hoisted(() => ({
  value: {
    user: null as Record<string, unknown> | null,
    isAuthenticated: false,
    refreshUser: vi.fn(async () => undefined),
    logout: vi.fn(),
  },
}));
const nav = vi.hoisted(() => ({ pathname: '/feed' }));

vi.mock('@/lib/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));
vi.mock('next/link', () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: unknown) => typeof opts === 'string' ? opts : ((opts as { defaultValue?: string })?.defaultValue ?? key),
    i18n: { language: 'en' },
  }),
}));
vi.mock('@/lib/api/client', () => ({
  default: { post: vi.fn(), get: vi.fn(), delete: vi.fn() },
  storeToken: vi.fn(),
}));

import AgeGate, { isUngatedPath } from '@/components/auth/AgeGate';
import client from '@/lib/api/client';
import { TERMS_VERSION } from '@/lib/legalVersions';

const page = <p>The feed</p>;
function pickDob(day: string, month: string, year: string) {
  fireEvent.change(screen.getByLabelText('Day'), { target: { value: day } });
  fireEvent.change(screen.getByLabelText('Month'), { target: { value: month } });
  fireEvent.change(screen.getByLabelText('Year'), { target: { value: year } });
}

beforeEach(() => {
  vi.clearAllMocks();
  nav.pathname = '/feed';
  auth.value.user = null;
  auth.value.isAuthenticated = false;
});

describe('AgeGate', () => {
  it('shows the page to guests and to confirmed accounts', () => {
    const { rerender } = render(<AgeGate>{page}</AgeGate>);
    expect(screen.getByText('The feed')).toBeTruthy();
    auth.value.user = { id: 'u1', needs_age_confirmation: false };
    auth.value.isAuthenticated = true;
    rerender(<AgeGate>{page}</AgeGate>);
    expect(screen.getByText('The feed')).toBeTruthy();
  });

  it('asks an unconfirmed account for its date of birth instead of the page, then continues', async () => {
    auth.value.user = { id: 'u1', needs_age_confirmation: true };
    auth.value.isAuthenticated = true;
    vi.mocked(client.post).mockResolvedValueOnce({ data: { confirmed: true } });
    render(<AgeGate>{page}</AgeGate>);
    expect(screen.queryByText('The feed')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Confirm your date of birth' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect((await screen.findAllByRole('alert'))[0].textContent).toMatch(/day, month and year/);
    expect(client.post).not.toHaveBeenCalled();

    pickDob('2', '6', '1985');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/api/auth/confirm-age', {
      date_of_birth: '1985-06-02', accepted_terms_version: TERMS_VERSION,
    }));
    await waitFor(() => expect(auth.value.refreshUser).toHaveBeenCalled());
  });

  it('reloads the account when the API restricts it, so the restricted screen takes over', async () => {
    auth.value.user = { id: 'u1', needs_age_confirmation: true };
    auth.value.isAuthenticated = true;
    vi.mocked(client.post).mockRejectedValueOnce({ status: 403, code: 'AGE_RESTRICTED', error: 'Sorry, you need to be 18 or older to use Nodbusiness.' });
    render(<AgeGate>{page}</AgeGate>);
    pickDob('1', '1', String(new Date().getUTCFullYear() - 12));
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(auth.value.refreshUser).toHaveBeenCalled());
  });

  it('a restricted account can download or delete its data, contact support, or log out', async () => {
    auth.value.user = { id: 'u1', age_restricted: true, needs_age_confirmation: false };
    auth.value.isAuthenticated = true;
    vi.mocked(client.delete).mockResolvedValueOnce({ data: { success: true } });
    render(<AgeGate>{page}</AgeGate>);
    expect(screen.queryByText('The feed')).toBeNull();
    expect(screen.getByRole('heading', { name: 'This account cannot be used' })).toBeTruthy();
    expect(screen.getByText('Sorry, you need to be 18 or older to use Nodbusiness.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download my data' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /@/ }).getAttribute('href')).toMatch(/^mailto:/);

    const del = screen.getByRole('button', { name: 'Delete my account' }) as HTMLButtonElement;
    expect(del.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), { target: { value: 'DELETE' } });
    fireEvent.click(del);
    await waitFor(() => expect(client.delete).toHaveBeenCalledWith('/api/auth/me', { data: { password: undefined, confirm: 'DELETE' } }));
    await waitFor(() => expect(auth.value.logout).toHaveBeenCalledWith('/'));
  });

  it('keeps the legal pages readable while confirmation is pending', () => {
    auth.value.user = { id: 'u1', needs_age_confirmation: true };
    auth.value.isAuthenticated = true;
    nav.pathname = '/service-agreement';
    render(<AgeGate>{page}</AgeGate>);
    expect(screen.getByText('The feed')).toBeTruthy();
  });

  it('only exempts whole path segments', () => {
    expect(isUngatedPath('/service-agreement')).toBe(true);
    expect(isUngatedPath('/community-guidelines')).toBe(true);
    expect(isUngatedPath('/login')).toBe(true);
    expect(isUngatedPath('/loginx')).toBe(false);
    expect(isUngatedPath('/feed')).toBe(false);
    expect(isUngatedPath(null)).toBe(false);
  });
});
