/**
 * Account settings, two-factor sign-in and "My location" in Amharic, with the
 * real translation files.
 */
import React from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('@/lib/api/entities', () => ({ entities: { UserProfile: { filter: vi.fn().mockResolvedValue([]) } } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', full_name: 'Hana', email: 'hana@example.com' } }) }));
vi.mock('@/lib/push', () => ({ getPushPermission: () => 'default', isPushOn: () => false, subscribeToPush: vi.fn(), unsubscribeFromPush: vi.fn() }));
vi.mock('qrcode.react', () => ({ QRCodeSVG: () => null }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import i18n, { ensureLanguage } from '@/lib/i18n';
import am from '@/locales/am.json';
import en from '@/locales/en.json';
import AccountSettings from '@/views/AccountSettings';
import LocationSharingSettings from '@/components/settings/LocationSharingSettings';

const { account, mfa, locationSharing: place } = am;
const status = { enabled: false, pending: false, recovery_codes_left: 0, setup_allowed: true, required: false, has_password: true };
const friends = [{ user_id: 'f1', display_name: 'Dawit', avatar_url: null, selected: false }];
/** Words that may stay in Latin letters: names, addresses, codes and the test's own people. */
const LATIN = /Nodbusiness|Google Authenticator|Microsoft Authenticator|1Password|Google|QR|hana@example\.com|Hana|Dawit|ABCD EFGH|aaaa-bbbb-cccc/g;
const english = () => (document.body.textContent ?? '').replace(LATIN, '').match(/[A-Za-z]{2,}/g);

beforeEach(async () => {
  for (const fn of [...Object.values(http), ...Object.values(toast)]) fn.mockReset();
  http.get.mockImplementation(async (url: string) => ({ data: url.endsWith('/mfa/status') ? status : { audience: 'private', located_at: null, friends } }));
  await i18n.changeLanguage('am');
  await ensureLanguage('am');
});
afterAll(async () => { await i18n.changeLanguage('en'); });

describe('Account settings in Amharic', () => {
  it('has every line of the three areas, with the same placeholders', () => {
    const slots = (text: string) => (text.match(/\{\{\w+\}\}|<\/?\w+>/g) ?? []).sort();
    for (const area of ['account', 'mfa', 'locationSharing'] as const) {
      const words = am[area] as Record<string, string>;
      expect(Object.keys(words)).toEqual(Object.keys(en[area]));
      for (const [key, text] of Object.entries(en[area])) expect(slots(words[key]), `${area}.${key}`).toEqual(slots(text));
    }
  });

  it('shows the page and changes the password', async () => {
    http.put.mockResolvedValue({ data: {} });
    render(<AccountSettings />);
    await screen.findByText(mfa.offHint);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(account.changePassword) }));
    fireEvent.change(screen.getByLabelText(account.currentPassword), { target: { value: 'old-pass-1' } });
    fireEvent.change(screen.getByLabelText(account.newPassword), { target: { value: 'new-pass-1' } });
    fireEvent.change(screen.getByLabelText(account.confirmPassword), { target: { value: 'new-pass-1' } });
    expect(english()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: account.changePassword }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/auth/change-password', { current_password: 'old-pass-1', new_password: 'new-pass-1' }));
    expect(toast.success).toHaveBeenCalledWith(account.pwChanged);
  });

  it('turns two-factor sign-in on, from the password to the recovery codes', async () => {
    http.post.mockImplementation(async (url: string) => ({ data: url.endsWith('/setup') ? { secret: 'ABCDEFGH', otpauth_url: 'otpauth://x' } : { recovery_codes: ['aaaa-bbbb-cccc'] } }));
    render(<AccountSettings />);
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(mfa.title) }));
    fireEvent.click(screen.getByRole('button', { name: mfa.turnOn }));
    fireEvent.change(screen.getByLabelText(mfa.yourPassword), { target: { value: 'old-pass-1' } });
    fireEvent.click(screen.getByRole('button', { name: am.checkout.continue }));
    expect(await screen.findByText('ABCD EFGH')).toBeInTheDocument();
    expect(english()).toBeNull();
    fireEvent.change(screen.getByLabelText(mfa.codeFromApp), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: mfa.turnOn }));
    expect(await screen.findByText(mfa.saveCodes)).toBeInTheDocument();
    expect(screen.getByText('aaaa-bbbb-cccc')).toBeInTheDocument();
    expect(english()).toBeNull();
  });

  it('shows who can see my location and what each choice means', async () => {
    render(<LocationSharingSettings />);
    expect(await screen.findByRole('radio', { name: new RegExp(place.private) })).toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent(place.nobody);
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(place.selected) }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Dawit' }));
    expect(screen.getByRole('button', { name: place.savePicked_one.replace('{{count}}', '1') })).toBeEnabled();
    expect(english()).toBeNull();
    expect(http.put).not.toHaveBeenCalled();
  });
});
