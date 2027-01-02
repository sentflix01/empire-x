/** Phone sign-up with Telegram and WhatsApp (DECISIONS 2027-01-01): what the person sees; the API's rules are tested in backend/test/db. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  get: vi.fn(), post: vi.fn(), storeToken: vi.fn(), replace: vi.fn(), refreshUser: vi.fn(),
  completeLogin: vi.fn(async () => ({ id: 'u1' })), user: {} as Record<string, unknown>,
}));
vi.mock('@/lib/api/client', () => ({ default: { get: h.get, post: h.post }, storeToken: h.storeToken }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: h.user, completeLogin: h.completeLogin, refreshUser: h.refreshUser }) }));
vi.mock('@/lib/afterSignIn', () => ({ destinationAfterSignIn: async (_id: string, wanted: string) => wanted }));
const router = { replace: h.replace, push: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/login', useSearchParams: () => new URLSearchParams() }));
vi.mock('@/components/auth/AgeAndTermsForm', () => ({
  default: ({ onSubmit }: { onSubmit: (a: unknown) => Promise<void> }) => <button onClick={() => { void onSubmit({ date_of_birth: '1990-01-01', accepted_terms_version: 'v' }).catch(() => {}); }}>finish</button>,
}));
vi.mock('@/components/auth/MfaChallenge', () => ({ default: () => <p>two-factor step</p> }));
vi.mock('react-i18next', async () => {
  const en = (await import('@/locales/en.json')).default as Record<string, unknown>;
  const t = (key: string, opts?: string | Record<string, unknown>) => {
    const found = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en);
    const text = typeof found === 'string' ? found : typeof opts === 'string' ? opts : String(opts?.defaultValue ?? key);
    return text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String((opts as Record<string, unknown>)?.[k]));
  };
  return { useTranslation: () => ({ t }), Trans: () => null };
});

import PhoneSignIn from '@/components/auth/PhoneSignIn';
import PhoneSignInButtons from '@/components/auth/PhoneSignInButtons';
import SignInPhone from '@/components/settings/SignInPhone';
import { phoneOptions, startTelegram, takeAppealToken } from '@/lib/phoneSignIn';

const started = { url: 'https://wa.me/251900000000?text=hi', message: 'Nodbusiness NB-ABCDEFGH', whatsapp_number: '+251900000000', match_number: 47, expires_in: 600 };
/** WhatsApp starts, then /status gives these answers in turn (an object with `status` ≥ 400 and a code is a refusal). */
const answers = (...list: Record<string, unknown>[]) => h.post.mockImplementation(async (url: string) => {
  if (url.endsWith('/whatsapp/start')) return { data: started };
  if (url.endsWith('/whatsapp/status')) { const a = list.length > 1 ? list.shift()! : list[0]; if (a.code) throw a; return { data: a }; }
  return { data: { access_token: 'token' } };
});
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const open = async (props: Partial<React.ComponentProps<typeof PhoneSignIn>> = {}) => {
  const onLeave = vi.fn();
  render(<PhoneSignIn journey={{ returnTo: '/orders', refCode: 'REF1' }} onLeave={onLeave} {...props} />);
  await wait(0);
  return onLeave;
};

beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); sessionStorage.clear(); h.user = {}; });
afterEach(() => { vi.useRealTimers(); });

describe('buttons', () => {
  it('shows only what the API offers, and nothing when it does not answer', async () => {
    const props = { journey: {}, onWhatsApp: vi.fn(), onError: vi.fn() };
    const { rerender, container } = render(<PhoneSignInButtons {...props} options={{ telegram: false, whatsapp: false }} />);
    expect(container.innerHTML).toBe('');
    rerender(<PhoneSignInButtons {...props} options={{ telegram: false, whatsapp: true }} />);
    expect(screen.queryByText('Continue with Telegram')).toBeNull();
    expect(screen.queryByText(/Telegram will ask/)).toBeNull();
    fireEvent.click(screen.getByText('Continue with WhatsApp'));
    expect(props.onWhatsApp).toHaveBeenCalled();
    rerender(<PhoneSignInButtons {...props} options={{ telegram: true, whatsapp: false }} />);
    expect(screen.getByText(/Telegram will ask to share your phone number/)).toBeTruthy();
    h.get.mockRejectedValueOnce(new Error('offline'));
    expect(await phoneOptions()).toEqual({ telegram: false, whatsapp: false });
  });

  it('goes only to Telegram', async () => {
    h.post.mockResolvedValueOnce({ data: { url: 'https://evil.example/auth' } });
    await expect(startTelegram({})).rejects.toThrow();
  });
});

describe('WhatsApp', () => {
  it('shows the message and the number, then signs the person in', async () => {
    answers({ status: 'waiting' }, { status: 'asked' }, { access_token: 'token' });
    await open();
    expect(screen.getByText('47')).toBeTruthy();
    expect(screen.getByText('Open WhatsApp').getAttribute('href')).toBe(started.url);
    await wait(3000);
    expect(screen.getByText('Waiting for your message…')).toBeTruthy();
    await wait(3000);
    expect(screen.getByText('Message received. Now tap 47 in WhatsApp.')).toBeTruthy();
    await wait(3000);
    expect(h.storeToken).toHaveBeenCalledWith('token');
    expect(h.replace).toHaveBeenCalledWith('/orders');
  });

  it('asks a new person for age and Terms, then applies the referral', async () => {
    answers({ signup_required: true, signup_token: 'st', phone: '+251911223344' });
    await open(); await wait(3000);
    expect(screen.getByText('Finish creating your account for +251911223344.')).toBeTruthy();
    expect(h.storeToken).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('finish')); await wait(0);
    expect(h.post).toHaveBeenCalledWith('/api/auth/phone/complete', expect.objectContaining({ signup_token: 'st', date_of_birth: '1990-01-01' }), expect.anything());
    expect(h.post).toHaveBeenCalledWith('/api/referral/apply', { code: 'REF1' });
    expect(h.replace).toHaveBeenCalledWith('/orders');
  });

  it('still asks for the second step', async () => {
    answers({ mfa_required: true, mfa_token: 'm' });
    await open(); await wait(3000);
    expect(screen.getByText('two-factor step')).toBeTruthy();
    expect(h.completeLogin).not.toHaveBeenCalled();
  });

  it('stops asking after an end, says why, and starts again on request', async () => {
    answers({ status: 'refused' });
    await open(); await wait(3000);
    expect(screen.getByRole('alert').textContent).toMatch(/was not the one shown here/);
    const calls = h.post.mock.calls.length;
    await wait(30_000);
    expect(h.post.mock.calls.length).toBe(calls);
    fireEvent.click(screen.getByText('Try again')); await wait(0);
    expect(screen.getByText('47')).toBeTruthy();
  });

  it('keeps going through a lost connection, and goes on after a reload', async () => {
    h.post.mockImplementation(async (url: string) => { if (url.endsWith('/start')) return { data: started }; throw new Error('offline'); });
    await open(); await wait(6000);
    expect(screen.queryByRole('alert')).toBeNull();
    await open();
    expect(h.post.mock.calls.filter(([u]) => String(u).endsWith('/start'))).toHaveLength(1);
  });

  it('lets a suspended person appeal without an email', async () => {
    answers({ status: 403, code: 'ACCOUNT_SUSPENDED', error: 'Account suspended. Contact support.', appeal_token: 'appeal' });
    await open(); await wait(3000);
    expect(screen.getByRole('alert').textContent).toMatch(/suspended/i);
    expect(takeAppealToken()).toBe('appeal');
    expect(takeAppealToken()).toBeNull();
  });
});

describe('back from Telegram', () => {
  it('sends the code once and signs in', async () => {
    answers({});
    await open({ telegram: { code: 'c', state: 's' } });
    expect(h.post.mock.calls.filter(([u]) => String(u).endsWith('/telegram/callback'))).toHaveLength(1);
    expect(h.replace).toHaveBeenCalledWith('/orders');
  });

  it('signs nobody in without the number, and offers Telegram again', async () => {
    h.post.mockRejectedValueOnce({ status: 422, code: 'PHONE_NOT_SHARED', error: 'x' });
    await open({ telegram: { code: 'c', state: 's' } });
    expect(screen.getByRole('alert').textContent).toMatch(/did not share your phone number, so you are not signed in/);
    expect(h.storeToken).not.toHaveBeenCalled();
    expect(h.completeLogin).not.toHaveBeenCalled();
    h.post.mockRejectedValueOnce({ status: 503, code: 'TELEGRAM_UNAVAILABLE', error: 'x' });
    fireEvent.click(screen.getByText('Try again with Telegram')); await wait(0);
    expect(h.post).toHaveBeenLastCalledWith('/api/auth/phone/telegram/start', {}, expect.anything());
    expect(screen.getByRole('alert').textContent).toMatch(/not answering/);
  });

  it('says which app to use, or that it was not finished', async () => {
    h.post.mockRejectedValueOnce({ status: 409, code: 'PHONE_USES_OTHER_APP', channel: 'whatsapp', error: 'x' });
    await open({ telegram: { code: 'c', state: 's' } });
    expect(screen.getByRole('alert').textContent).toBe('This number already has an account. Continue with WhatsApp to sign in.');
    expect(screen.queryByText('Try again with Telegram')).toBeNull();
    await open({ telegram: { code: null, state: null } });
    expect(screen.getByText(/did not finish in Telegram/)).toBeTruthy();
  });
});

describe('settings', () => {
  it('shows nothing for an email account, and adds an email to a phone account', async () => {
    const { container, rerender } = render(<SignInPhone />);
    expect(container.innerHTML).toBe('');
    h.user = { sign_in_phone: '+251911223344', email: null };
    h.post.mockResolvedValue({ data: {} });
    rerender(<SignInPhone />);
    expect(screen.getByText('+251911223344')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' A@Example.test ' } });
    fireEvent.click(screen.getByText('Send code')); await wait(0);
    fireEvent.change(screen.getByLabelText(/6-digit code/), { target: { value: '123456' } });
    fireEvent.click(screen.getByText('Confirm email')); await wait(0);
    expect(h.post).toHaveBeenLastCalledWith('/api/auth/phone/add-email/verify', { email: 'a@example.test', code: '123456' });
    expect(h.refreshUser).toHaveBeenCalled();
  });
});
