/**
 * QA pass 3, T-24 (DECISIONS 2026-12-27): an account with no password (Google sign-in) confirms with a code emailed
 * to it before two-factor sign-in is turned on, so a stolen session alone cannot turn it on.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import '@/lib/i18n';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('qrcode.react', () => ({ QRCodeSVG: () => null }));

import TwoFactorSettings from '@/components/settings/TwoFactorSettings';

const status = (hasPassword: boolean) => ({ data: { enabled: false, pending: false, recovery_codes_left: 0, setup_allowed: true, required: false, has_password: hasPassword } });

beforeEach(() => { http.get.mockReset(); http.post.mockReset(); });

async function openTurnOn() {
  render(<TwoFactorSettings />);
  fireEvent.click(await screen.findByRole('button', { name: /two-factor sign-in/i }));
  fireEvent.click(await screen.findByRole('button', { name: 'Turn on' }));
}

describe('turning on two-factor sign-in', () => {
  it('asks a Google-only account for an emailed code and sends it with the setup', async () => {
    http.get.mockResolvedValue(status(false));
    http.post.mockImplementation(async (url: string) => (url.endsWith('/setup') ? { data: { secret: 'ABCD', otpauth_url: 'otpauth://x' } } : { data: { sent: true } }));
    await openTurnOn();
    const go = screen.getByRole('button', { name: 'Continue' });
    expect((go as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/auth/mfa/email-code'));
    fireEvent.change(await screen.findByLabelText('Code from the email'), { target: { value: '123456' } });
    expect((go as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(go);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/auth/mfa/setup', { password: undefined, email_code: '123456' }));
  });

  it('still asks an account with a password for the password, with no email step', async () => {
    http.get.mockResolvedValue(status(true));
    await openTurnOn();
    expect(screen.getByLabelText('Your password')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Email me a code' })).toBeNull();
  });
});
