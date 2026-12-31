/** Account standing, the signed-out appeal page and the sign-in code step in Amharic, with the real translation files. */
import React from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { get, post, verifyMfa } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), verifyMfa: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: { get, post } }));
vi.mock('@/lib/api/auth', () => ({ auth: { verifyMfa } }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import i18n, { ensureLanguage } from '@/lib/i18n';
import am from '@/locales/am.json';
import en from '@/locales/en.json';
import AccountStanding from '@/views/AccountStanding';
import AppealPage from '@/views/AppealPage';
import MfaChallenge from '@/components/auth/MfaChallenge';

const english = () => (document.body.textContent ?? '').replace(/Nodbusiness|me@example\.test|name@example\.com/g, '').match(/[A-Za-z]{2,}/g);
const base = { target_type: 'post', reason: null, decided_at: '2026-12-01T10:00:00Z', appeal_deadline: '2027-05-30T10:00:00Z', target_preview: null, can_appeal: false, appeal: null };
const reply = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body }) as Response;

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('am');
  await ensureLanguage('am');
});
afterAll(async () => { vi.unstubAllGlobals(); await i18n.changeLanguage('en'); });

describe('appeals and the sign-in code step in Amharic', () => {
  it('has every line, with the same placeholders and links', () => {
    const flat = (tree: object, path = ''): Array<[string, string]> => Object.entries(tree).flatMap(([key, value]) => (typeof value === 'string' ? [[path + key, value] as [string, string]] : flat(value, `${path}${key}.`)));
    const slots = (text = '') => (text.match(/\{\{\w+\}\}|<\/?[ab]>/g) ?? []).sort();
    for (const area of ['appeals', 'mfaChallenge'] as const) {
      const words = Object.fromEntries(flat(am[area]));
      for (const [key, text] of flat(en[area])) {
        expect(words[key], `${area}.${key}`).toBeTruthy();
        expect(slots(words[key]), `${area}.${key}`).toEqual(slots(text));
      }
    }
  });

  it('lists every kind of decision, and says a known refusal in Amharic', async () => {
    const appeal = { id: 'a', statement: 's', created_at: '2026-12-02T10:00:00Z', reviewed_at: '2026-12-03T10:00:00Z', review_note: 'ማስታወሻ' };
    get.mockResolvedValue({ data: { decisions: [
      { ...base, id: 'd1', action: 'remove_content', can_appeal: true },
      { ...base, id: 'd2', action: 'warn', appeal: { ...appeal, status: 'upheld' } },
      { ...base, id: 'd3', action: 'ban', appeal: { ...appeal, status: 'pending', reviewed_at: null, review_note: null } },
      { ...base, id: 'd4', action: 'warn', appeal: { ...appeal, status: 'reversed' } },
      { ...base, id: 'd5', action: 'warn' },
    ] } });
    post.mockRejectedValueOnce({ error: en.appeals.errors.APPEAL_EXISTS, code: 'APPEAL_EXISTS', status: 409 });
    render(<AccountStanding />);
    fireEvent.click(await screen.findByRole('button', { name: am.appeals.appealThis }));
    fireEvent.change(screen.getByLabelText(am.appeals.why), { target: { value: 'ይህ ልጥፍ ማስታወቂያ አይደለም።' } });
    fireEvent.click(screen.getByRole('button', { name: am.appeals.send }));
    expect(await screen.findByRole('alert')).toHaveTextContent(am.appeals.errors.APPEAL_EXISTS);
    expect(post).toHaveBeenCalledWith('/api/appeals', { decision_id: 'd1', statement: 'ይህ ልጥፍ ማስታወቂያ አይደለም።' });
    expect(screen.getByRole('link')).toHaveAttribute('href', '/community-guidelines');
    expect(english()).toBeNull();
  });

  it('takes a suspended person through the appeal page', async () => {
    const answers = [reply(200, { sent: true }), reply(401, { error: en.appeals.errors.INVALID_CODE, code: 'INVALID_CODE' }), reply(500, {})];
    vi.stubGlobal('fetch', vi.fn(async () => answers.shift()));
    render(<AppealPage />);
    expect(english()).toBeNull();
    fireEvent.change(screen.getByLabelText(am.appeals.emailLabel), { target: { value: 'me@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: am.appeals.emailMe }));
    fireEvent.change(await screen.findByLabelText(am.appeals.codeLabel), { target: { value: '482913' } });
    expect(screen.getByText('me@example.test').tagName).toBe('STRONG');
    fireEvent.click(screen.getByRole('button', { name: am.appeals.continue }));
    expect(await screen.findByRole('alert')).toHaveTextContent(am.appeals.errors.INVALID_CODE);
    // The server gave no reason: the page's own words, in Amharic.
    fireEvent.click(screen.getByRole('button', { name: am.appeals.continue }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(am.appeals.codeFailed));
    expect(english()).toBeNull();
  });

  it.each(['APPEAL_WINDOW_CLOSED', 'APPEAL_SESSION_INVALID'] as const)('says %s in Amharic', async (code) => {
    get.mockResolvedValue({ data: { decisions: [{ ...base, id: 'd1', action: 'warn', can_appeal: true }] } });
    post.mockRejectedValueOnce({ error: 'What the server said', code, status: 422 });
    render(<AccountStanding />);
    fireEvent.click(await screen.findByRole('button', { name: am.appeals.appealThis }));
    fireEvent.change(screen.getByLabelText(am.appeals.why), { target: { value: 'ይህ ውሳኔ ስህተት ነው።' } });
    fireEvent.click(screen.getByRole('button', { name: am.appeals.send }));
    expect(await screen.findByRole('alert')).toHaveTextContent(am.appeals.errors[code]);
    expect(english()).toBeNull();
  });

  it('uses one Amharic word for the Demo, and one for friends', () => {
    const texts = JSON.stringify(am);
    expect(texts).not.toMatch(/ዲሞ|የሙከራ መለያ|ሙከራውን ይሞክሩ/);
    expect(texts).not.toMatch(/ወዳጆች/);
  });

  it('asks for the sign-in code, and says a wrong or expired one in Amharic', async () => {
    const onRestart = vi.fn();
    render(<MfaChallenge mfaToken="challenge" onSignedIn={vi.fn()} onRestart={onRestart} />);
    verifyMfa.mockRejectedValueOnce({ error: 'That code is not correct.', code: 'MFA_CODE_INVALID', status: 401 });
    fireEvent.change(screen.getByLabelText(am.mfaChallenge.appCode), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: am.mfaChallenge.verify }));
    expect(await screen.findByRole('alert')).toHaveTextContent(am.mfaChallenge.errors.MFA_CODE_INVALID);
    expect(english()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: am.mfaChallenge.useRecovery }));
    expect(english()).toBeNull();
    verifyMfa.mockRejectedValueOnce({ error: 'x', code: 'MFA_CHALLENGE_EXPIRED', status: 401 });
    fireEvent.change(screen.getByLabelText(am.mfaChallenge.recoveryCode), { target: { value: 'k7p2-x9qd-m4tf' } });
    fireEvent.click(screen.getByRole('button', { name: am.mfaChallenge.verify }));
    await waitFor(() => expect(onRestart).toHaveBeenCalledWith(am.mfaChallenge.expired));
  });
});
