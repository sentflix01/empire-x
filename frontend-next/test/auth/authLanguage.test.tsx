/** Sign in, Create account, the first-run name screen and the password pages in Amharic, with the real translation files. */
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
const auth = vi.hoisted(() => ({ loginViaEmailPassword: vi.fn(), requestLoginCode: vi.fn(), loginWithCode: vi.fn(), resetPassword: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: api, storeToken: vi.fn() }));
vi.mock('@/lib/api/auth', () => ({ auth }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', full_name: '' }, completeLogin: vi.fn(), refreshUser: vi.fn(), logout: vi.fn() }) }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search), usePathname: () => window.location.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));
vi.mock('@/components/brand/BrandIntroVideo', () => ({ default: () => null }));

import i18n, { ensureLanguage } from '@/lib/i18n';
import { renderGoogleSignInButton } from '@/lib/googleAuth';
import am from '@/locales/am.json';
import en from '@/locales/en.json';
import Login from '@/views/Login';
import Register from '@/views/Register';
import Onboarding from '@/views/Onboarding';
import ForgotPassword from '@/views/ForgotPassword';
import ResetPassword from '@/views/ResetPassword';
import SignInRequired from '@/components/auth/SignInRequired';

/** Names, addresses and the calendar's short name stay in Latin letters. */
const KEEP = /Nodbusiness|Google|Spam|Promotions|\bGC\b|(?:name|you)@example\.com|a@b\.test/g;
const english = () => {
  const labels = [...document.querySelectorAll('[aria-label], [placeholder]')].flatMap((el) => [el.getAttribute('aria-label') ?? '', el.getAttribute('placeholder') ?? '']);
  return [document.body.textContent ?? '', ...labels].join(' ').replace(KEEP, '').match(/[A-Za-z]{2,}/g);
};
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(async () => {
  for (const fn of [...Object.values(api), ...Object.values(auth)]) fn.mockReset();
  await i18n.changeLanguage('am');
  await ensureLanguage('am');
});
afterAll(async () => { vi.unstubAllEnvs(); await i18n.changeLanguage('en'); });

describe('signing in and up in Amharic', () => {
  it('has every line, with the same placeholders', () => {
    const flat = (tree: object, at = ''): Array<[string, string]> => Object.entries(tree).flatMap(([key, value]) => (typeof value === 'string' ? [[at + key, value] as [string, string]] : flat(value, `${at}${key}.`)));
    const slots = (text = '') => (text.match(/\{\{\w+\}\}/g) ?? []).sort();
    for (const area of ['auth', 'age', 'onboarding'] as const) {
      const words = Object.fromEntries(flat(am[area]));
      for (const [key, text] of flat(en[area])) {
        expect(words[key], `${area}.${key}`).toBeTruthy();
        expect(slots(words[key]), `${area}.${key}`).toEqual(slots(text));
      }
    }
  });

  it('knows sentences the API really sends', () => {
    const backend = path.resolve(process.cwd(), '../backend');
    const source = ['routes/auth.ts', 'lib/passwordPolicy.ts', 'lib/ageRequirement.ts', 'index.ts'].map((file) => fs.readFileSync(path.join(backend, file), 'utf8')).join('\n')
      .replace('${PASSWORD_MIN} characters`', "8 characters'").replace('${PASSWORD_MAX} characters`', "128 characters'").replaceAll('`Password must', "'Password must");
    expect(source).toMatch(/PASSWORD_MIN = 8;[\s\S]*PASSWORD_MAX = 128;/);
    for (const sentence of Object.values(en.auth.server)) expect(source).toContain(`'${sentence}'`);
  });

  it('signs in: missing fields, a wrong password, and the emailed code', async () => {
    render(<Login />);
    expect(english()).toBeNull();
    press(am.auth.signIn);
    expect(await screen.findByText(am.auth.emailRequired)).toBeInTheDocument();
    type(am.auth.email, 'a@b.test');
    type(am.auth.password, 'wrong-password');
    auth.loginViaEmailPassword.mockRejectedValueOnce({ error: en.auth.server.invalidLogin, status: 401 });
    press(am.auth.signIn);
    expect(await screen.findByText(am.auth.server.invalidLogin)).toBeInTheDocument();
    press(am.auth.emailMeCode);
    expect(english()).toBeNull();
    auth.requestLoginCode.mockResolvedValueOnce(undefined);
    press(am.auth.sendCode);
    expect(await screen.findByLabelText(am.auth.signInCode)).toBeInTheDocument();
    expect(english()).toBeNull();
  });

  it('still offers the appeal to a suspended person', async () => {
    render(<Login />);
    type(am.auth.email, 'a@b.test');
    type(am.auth.password, 'some-password');
    auth.loginViaEmailPassword.mockRejectedValueOnce({ error: en.auth.server.suspended, status: 403 });
    press(am.auth.signIn);
    expect(await screen.findByText(am.auth.server.suspended)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: am.auth.appealSuspension })).toHaveAttribute('href', '/appeal');
  });

  it('leaves a message it does not know as the API wrote it', async () => {
    render(<Login />);
    type(am.auth.email, 'a@b.test');
    type(am.auth.password, 'some-password');
    auth.loginViaEmailPassword.mockRejectedValueOnce({ error: 'Something new.', status: 400 });
    press(am.auth.signIn);
    expect(await screen.findByText('Something new.')).toBeInTheDocument();
  });

  it('creates an account: every problem, a common password, and the code step', async () => {
    render(<Register />);
    expect(english()).toBeNull();
    press(am.auth.createAccount);
    expect(await screen.findByText(am.auth.emailRequired)).toBeInTheDocument();
    for (const text of [am.auth.passwordTooShort, am.age.dobRequired, am.auth.termsRequired]) expect(screen.getByText(text)).toBeInTheDocument();
    expect(english()).toBeNull();
    type(am.auth.email, 'a@b.test');
    type(am.auth.password, 'password1234');
    type(am.age.day, '17');
    type(am.age.month, '5');
    type(am.age.year, '1990');
    fireEvent.click(screen.getByRole('checkbox'));
    api.post.mockRejectedValueOnce({ error: en.auth.server.passwordCommon, status: 422 });
    press(am.auth.createAccount);
    expect(await screen.findByText(am.auth.server.passwordCommon)).toBeInTheDocument();
    api.post.mockResolvedValueOnce({ data: {} });
    press(am.auth.createAccount);
    expect(await screen.findByLabelText(am.auth.verificationCode)).toBeInTheDocument();
    expect(english()).toBeNull();
  });

  it('asks for a name, resets a password, and explains a private business', async () => {
    const name = render(<Onboarding />);
    press(am.onboarding.addMore);
    press(am.onboarding.continue);
    expect(await screen.findByText(am.onboarding.nameRequired)).toBeInTheDocument();
    expect(english()).toBeNull();
    name.unmount();
    const forgot = render(<ForgotPassword />);
    expect(english()).toBeNull();
    forgot.unmount();
    render(<SignInRequired />);
    expect(screen.getByRole('heading')).toHaveTextContent(am.auth.privateTitle);
    expect(english()).toBeNull();
  });

  it('says why a reset failed, and offers a new link when the link is the problem', async () => {
    window.history.pushState({}, '', '/reset-password?token=abc');
    render(<ResetPassword />);
    const save = (answer: object) => {
      api.post.mockRejectedValueOnce(answer);
      type(am.auth.newPassword, 'new-password-1');
      type(am.auth.confirmPassword, 'new-password-1');
      press(am.auth.resetPassword);
    };
    for (const key of ['resetLinkWrong', 'resetLinkExpired'] as const) {
      save({ error: en.auth.server[key], status: 422 });
      await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(am.auth.server[key]));
      expect(screen.getByRole('link', { name: am.auth.requestNewLink })).toHaveAttribute('href', '/forgot-password');
      expect(english()).toBeNull();
    }
    save({ error: en.auth.server.passwordShort, status: 422 });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(am.auth.server.passwordShort));
    expect(screen.queryByRole('link', { name: am.auth.requestNewLink })).toBeNull();
    window.history.pushState({}, '', '/');
  });

  it('keeps the Google button in step with the language', async () => {
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', '123456789012-demo123.apps.googleusercontent.com');
    const box = document.body.appendChild(document.createElement('div'));
    renderGoogleSignInButton(box, { buttonText: 'signup_with', onSuccess: vi.fn(), onError: vi.fn() });
    const button = box.querySelector('button')!;
    expect(button).toHaveTextContent(am.auth.signUpWithGoogle);
    await act(async () => { await i18n.changeLanguage('en'); });
    await waitFor(() => expect(button).toHaveTextContent('Sign up with Google'));
    expect(button).toHaveAttribute('aria-label', 'Sign up with Google');
    box.remove();
  });
});
