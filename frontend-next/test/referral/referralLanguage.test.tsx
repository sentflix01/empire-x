/** The invite-friends page in Amharic, with the real translation files: what the page shows, not only what the files hold. */
import React from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { get, post, toast } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/api/client', () => ({ default: { get, post } }));
vi.mock('sonner', () => ({ toast }));

import i18n, { ensureLanguage } from '@/lib/i18n';
import am from '@/locales/am.json';
import en from '@/locales/en.json';
import Referral from '@/views/Referral';

const words = am.referral;
/** English left on the page, in its labels or in its placeholders. */
const english = () => [document.body.textContent ?? '', ...[...document.querySelectorAll('[aria-label],[placeholder]')].map((el) => `${el.getAttribute('aria-label')} ${el.getAttribute('placeholder')}`)]
  .join(' ').replace(/ABCD1234|ABC12345|Nodbusiness|null/g, '').match(/[A-Za-z]{2,}/g);

beforeEach(async () => {
  vi.resetAllMocks();
  get.mockImplementation(async (url: string) => ({ data: url.endsWith('/my-code')
    ? { code: 'ABCD1234', referral_link: 'https://example.test/register?ref=ABCD1234', referrals: 3, total_referred: 3, earned: 150 }
    : { points: 170 } }));
  await i18n.changeLanguage('am');
  await ensureLanguage('am');
});
afterAll(async () => { await i18n.changeLanguage('en'); });

describe('Invite friends in Amharic', () => {
  it('has every line, with the same placeholders', () => {
    const slots = (text = '') => (text.match(/\{\{\w+\}\}/g) ?? []).sort();
    for (const [key, text] of Object.entries(en.referral)) expect(slots((words as Record<string, string>)[key]), key).toEqual(slots(text));
    expect(Object.keys(words).sort()).toEqual(Object.keys(en.referral).sort());
  });

  it('shows the page with no English, and the points the server gives', async () => {
    render(<Referral />);
    expect(await screen.findByRole('heading', { level: 1, name: words.title })).toBeInTheDocument();
    expect(screen.getByText(words.step3.replace('{{mine}}', '50').replace('{{theirs}}', '20'))).toBeInTheDocument();
    expect(english()).toBeNull();
  });

  it('shares an Amharic invitation', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    render(<Referral />);
    fireEvent.click(await screen.findByRole('button', { name: words.shareWithFriends }));
    expect(share).toHaveBeenCalledWith({ title: words.shareTitle, text: words.shareText.replace('{{points}}', '20'), url: 'https://example.test/register?ref=ABCD1234' });
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  });

  it('says in Amharic what happened to a friend\'s code', async () => {
    render(<Referral />);
    const apply = async () => {
      fireEvent.change(await screen.findByLabelText(words.codeLabel), { target: { value: 'wxyz5678' } });
      fireEvent.click(screen.getByRole('button', { name: am.common.apply }));
    };
    post.mockRejectedValueOnce({ error: 'Invalid referral code', status: 404 });
    await apply();
    await waitFor(() => expect(toast.error).toHaveBeenLastCalledWith(words.invalidCode));
    post.mockRejectedValueOnce({ error: 'A referral code has already been applied', status: 409 });
    await apply();
    await waitFor(() => expect(toast.error).toHaveBeenLastCalledWith(words.alreadyApplied));
    post.mockResolvedValueOnce({ data: { success: true, points_awarded: 20, message: 'Referral applied! You earned 20 points' } });
    await apply();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(words.applied.replace('{{points}}', '20')));
    expect(post).toHaveBeenLastCalledWith('/api/referral/apply', { code: 'WXYZ5678' });
  });
});
