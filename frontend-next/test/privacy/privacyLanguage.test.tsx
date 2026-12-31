/**
 * The Privacy & Security page in the reader's language, with the real
 * translation files: Amharic where it is approved, English where it is not
 * (owner, 31 Dec 2026: leave what has no translation in English).
 */
import React from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: true, user: { id: 'viewer-1' }, logout: vi.fn() }) }));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import i18n, { ensureLanguage } from '@/lib/i18n';
import am from '@/locales/am.json';
import en from '@/locales/en.json';
import PrivacyAndSecurity from '@/views/PrivacyAndSecurity';

const words = am.privacyPage;
const settings = { profile_visibility: 'followers', searchable: true, default_comment_policy: 'everyone', message_policy: 'everyone', show_reactions: true, presence_visibility: 'everyone', read_receipts: true };

async function show(language: string) {
  await i18n.changeLanguage(language);
  await ensureLanguage(language);
  render(<PrivacyAndSecurity />);
}

beforeEach(() => {
  for (const fn of [...Object.values(http), ...Object.values(toast)]) fn.mockReset();
  http.get.mockImplementation(async (url: string, options?: { params?: { kind?: string } }) => {
    if (url === '/api/social/privacy') return { data: settings };
    if (url === '/api/social/people') return { data: options?.params?.kind === 'blocked' ? [{ user_id: 'u2', display_name: 'Hana' }] : [] };
    return { data: {} };
  });
  http.put.mockImplementation(async (_url: string, body: object) => ({ data: { ...settings, ...body } }));
  http.delete.mockResolvedValue({ data: {} });
});
afterAll(async () => { await i18n.changeLanguage('en'); });

describe('Privacy & Security in Amharic', () => {
  it('shows headings, settings and links in Amharic', async () => {
    await show('am');
    expect(await screen.findByRole('heading', { level: 1, name: words.title })).toBeInTheDocument();
    expect(screen.getByLabelText(words.messagePolicy)).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: words.readReceipts })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: new RegExp(words.cookies) })).toHaveAttribute('href', '/service-agreement?tab=cookies');
    // Links inside a sentence stay links.
    expect(await screen.findByRole('link', { name: 'ተከታዮችዎን ይመልከቱ' })).toHaveAttribute('href', '#followers');
    expect(screen.getByRole('link', { name: /@/ }).getAttribute('href')).toMatch(/^mailto:.+@/);
    expect(document.body.textContent).not.toMatch(/privacyPage\.|<a>|\{\{/);
  });

  it('leaves only the two switches without a translation in English', async () => {
    await show('am');
    const untranslated = Object.keys(en.privacyPage).filter((key) => !(key in words));
    expect(untranslated).toEqual(['usageAnalytics', 'usageAnalyticsHint', 'marketingEmails', 'marketingEmailsHint']);
    expect(await screen.findByRole('switch', { name: 'Usage Analytics' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Marketing Emails' })).toBeInTheDocument();
  });

  it('saves the same setting and says so in Amharic', async () => {
    await show('am');
    fireEvent.change(await screen.findByLabelText(words.messagePolicy), { target: { value: 'nobody' } });
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/social/privacy', { message_policy: 'nobody' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(words.messagePolicySaved));
  });

  it('unblocks a person and says so in a full sentence, in both languages', async () => {
    for (const [language, text] of [['am', words], ['en', en.privacyPage]] as const) {
      await show(language);
      fireEvent.click((await screen.findAllByRole('button', { name: text.unblock })).at(-1)!);
      await waitFor(() => expect(toast.success).toHaveBeenLastCalledWith(text.unblockDone));
      expect(http.delete).toHaveBeenLastCalledWith('/api/social/block/u2');
    }
  });

  it('opens the delete window in Amharic and still asks for the word DELETE', async () => {
    await show('am');
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(words.delete) }));
    expect(await screen.findByRole('dialog', { name: am.accountDeletion.title })).toBeInTheDocument();
    expect(screen.getByLabelText(/DELETE/)).toBeInTheDocument();
    expect(Object.keys(am.accountDeletion)).toEqual(Object.keys(en.accountDeletion));
  });
});
