/**
 * Signed-out /appeal page (audit NB-012): email → emailed code → the
 * decisions about the account → one appeal per decision. The page sends the
 * appeal token itself (plain fetch, no session cookie) and starts over when
 * the token has expired.
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import AppealPage from '@/views/AppealPage';
import { isPublicPath, requiresSignIn } from '@/lib/publicPaths';
import { metadata } from '@/app/appeal/page';
import type { MyDecision } from '@/lib/api/appeals';

const decision: MyDecision = {
  id: '11111111-1111-4111-8111-111111111111', target_type: 'user', action: 'ban', reason: 'Scam reports',
  decided_at: '2026-12-01T10:00:00Z', appeal_deadline: '2027-05-30T10:00:00Z', target_preview: null, can_appeal: true, appeal: null,
};

type Call = { url: string; init: RequestInit };
let calls: Call[];
let responses: Array<{ status: number; body: unknown }>;

beforeEach(() => {
  calls = [];
  responses = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = responses.shift() ?? { status: 200, body: {} };
    return { ok: next.status < 400, status: next.status, json: async () => next.body } as Response;
  }));
});
afterEach(() => { vi.unstubAllGlobals(); });

const body = (c: Call) => JSON.parse(String(c.init.body));
const header = (c: Call, name: string) => (c.init.headers as Record<string, string>)[name];

async function signInWithCode() {
  render(<AppealPage />);
  responses.push({ status: 200, body: { sent: true } });
  fireEvent.change(screen.getByLabelText('Email address of your account'), { target: { value: 'me@example.test' } });
  fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
  await screen.findByLabelText('Code');
  responses.push({ status: 200, body: { appeal_token: 'appeal-token', expires_in: 1800 } }, { status: 200, body: { decisions: [decision] } });
  fireEvent.change(screen.getByLabelText('Code'), { target: { value: '482913' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByText('Account suspended');
}

describe('/appeal', () => {
  it('is public, never indexed and not behind sign-in', () => {
    expect(isPublicPath('/appeal')).toBe(true);
    expect(requiresSignIn('/appeal')).toBe(false);
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it('checks the email before asking for a code, and words the answer without revealing the account', async () => {
    render(<AppealPage />);
    fireEvent.change(screen.getByLabelText('Email address of your account'), { target: { value: 'nope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter an email');
    expect(calls).toHaveLength(0);

    responses.push({ status: 200, body: { sent: true } });
    fireEvent.change(screen.getByLabelText('Email address of your account'), { target: { value: 'me@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
    expect(await screen.findByText(/If an appeal is possible for this address/)).toBeInTheDocument();
    expect(calls[0].url).toBe('/api/appeals/start');
    expect(body(calls[0])).toEqual({ email: 'me@example.test' });
    expect(calls[0].init.credentials).toBe('omit');
  });

  it('exchanges the code, lists the decisions with the token and sends an appeal', async () => {
    await signInWithCode();
    expect(calls[1].url).toBe('/api/appeals/verify');
    expect(body(calls[1])).toEqual({ email: 'me@example.test', code: '482913' });
    expect(calls[2].url).toBe('/api/appeals/mine');
    expect(header(calls[2], 'Authorization')).toBe('Bearer appeal-token');
    expect(screen.getByText(/Scam reports/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Appeal this decision' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send appeal' }));
    expect(await screen.findByText('Write at least 10 characters.')).toBeInTheDocument();

    responses.push({ status: 201, body: { appeal: {} } }, {
      status: 200, body: { decisions: [{ ...decision, can_appeal: false, appeal: { id: 'a1', status: 'pending', statement: 'x', created_at: '2026-12-09T10:00:00Z', reviewed_at: null, review_note: null } }] },
    });
    fireEvent.change(screen.getByLabelText('Why was this decision wrong?'), { target: { value: 'I never scammed anyone, here is why.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send appeal' }));
    expect(await screen.findByText('Appeal sent: waiting for review')).toBeInTheDocument();
    const post = calls[3];
    expect(post.url).toBe('/api/appeals');
    expect(header(post, 'Authorization')).toBe('Bearer appeal-token');
    expect(body(post)).toEqual({ decision_id: decision.id, statement: 'I never scammed anyone, here is why.' });
  });

  it('shows a wrong code error from the API', async () => {
    render(<AppealPage />);
    responses.push({ status: 200, body: { sent: true } });
    fireEvent.change(screen.getByLabelText('Email address of your account'), { target: { value: 'me@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
    await screen.findByLabelText('Code');
    responses.push({ status: 401, body: { error: 'That code is wrong or has expired. Request a new one.', code: 'INVALID_CODE' } });
    fireEvent.change(screen.getByLabelText('Code'), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That code is wrong or has expired');
  });

  it('starts over when the appeal token has expired', async () => {
    await signInWithCode();
    fireEvent.click(screen.getByRole('button', { name: 'Appeal this decision' }));
    fireEvent.change(screen.getByLabelText('Why was this decision wrong?'), { target: { value: 'Please look at this again.' } });
    responses.push({ status: 401, body: { error: 'Token expired', code: 'TOKEN_EXPIRED' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send appeal' }));
    await waitFor(() => expect(screen.getByLabelText('Email address of your account')).toBeInTheDocument());
    expect(screen.getByRole('alert')).toHaveTextContent('Your session ended');
  });
});
