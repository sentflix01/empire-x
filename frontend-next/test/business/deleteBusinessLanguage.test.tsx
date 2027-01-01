/** Deleting a business in Amharic, with the real translation files. */
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ refreshHasBusiness: vi.fn() }) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import i18n, { ensureLanguage } from '@/lib/i18n';
import am from '@/locales/am.json';
import en from '@/locales/en.json';
import DeleteBusinessSection from '@/components/business/DeleteBusinessSection';

const words = am.businessForm;
const activity = {
  orders: 2, open_orders: 1, reviews: 1, listings: 3, paid_plan: 1, customer_messages: 2,
  newsletter_signups: 1, waiting_list: 2, wishlist_saves: 1, partnerships: 1, integrations: 1,
};
const status = (over: Record<string, unknown> = {}) => ({ data: { fresh: false, activity, closing_days: 30, request: null, ...over } });
// "Close" is the hidden label of the X in the shared dialog, still English in the whole app.
const english = () => (document.body.textContent ?? '').replace(/Nodbusiness|API|webhook|Close/g, '').match(/[A-Za-z]{2,}/g);
const show = () => render(<DeleteBusinessSection businessId="b1" businessName="ሰላም ቡና" />);

type Tree = { [key: string]: string | Tree };
const flatten = (tree: Tree, prefix = ''): Array<[string, string]> =>
  Object.entries(tree).flatMap(([key, value]) => (typeof value === 'string' ? [[prefix + key, value]] : flatten(value, `${prefix}${key}.`)));

beforeEach(async () => {
  for (const fn of Object.values(http)) fn.mockReset();
  await i18n.changeLanguage('am');
  await ensureLanguage('am');
});
afterAll(async () => { await i18n.changeLanguage('en'); });

describe('Deleting a business in Amharic', () => {
  it('has every line, with the same placeholders', () => {
    const slots = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort();
    const amharic = new Map(flatten(words as unknown as Tree));
    const lines = flatten(en.businessForm as unknown as Tree).filter(([key]) => key.startsWith('delet'));
    expect(lines.length).toBeGreaterThan(60);
    for (const [key, text] of lines) expect(slots(amharic.get(key) ?? `missing ${key}`), key).toEqual(slots(text));
    for (const [key] of lines) expect(amharic.has(key), key).toBe(true);
  });

  it('never uses the same word for going back and for deleting', async () => {
    http.get.mockResolvedValue(status({ fresh: true }));
    show();
    fireEvent.click(await screen.findByRole('button', { name: words.deleteButton }));
    const dialog = within(screen.getByRole('alertdialog'));
    expect(dialog.getByRole('button', { name: words.deleteCancel })).toBeEnabled();
    expect(dialog.getByRole('button', { name: words.deleteConfirm })).toBeDisabled();
    // ሰርዝ, the app's usual "Cancel", also means "delete".
    expect(words.deleteCancel).not.toMatch(/ሰርዝ/);
    fireEvent.change(dialog.getByLabelText(words.deleteConfirmLabel), { target: { value: 'ሰላም ቡና' } });
    expect(dialog.getByRole('button', { name: words.deleteConfirm })).toBeEnabled();
    expect(english()).toBeNull();
  });

  it('shows the request form and what is missing in it', async () => {
    http.get.mockResolvedValue(status());
    const fields = Object.fromEntries(Object.keys(en.businessForm.deletion.errors).map((key) => [key, 'English from the server']));
    http.post.mockRejectedValue({ response: { status: 422, data: { error: 'Please complete the form', fields } }, status: 422, data: { error: 'Please complete the form', fields } });
    show();
    fireEvent.click(await screen.findByRole('button', { name: words.deletion.requestButton }));
    fireEvent.change(screen.getByLabelText(words.deletion.reasonLabel), { target: { value: 'closing' } });
    fireEvent.click(screen.getByLabelText(words.deletion.confirmLabel));
    fireEvent.click(screen.getByRole('button', { name: words.deletion.submit }));
    await waitFor(() => expect(screen.getByText(words.deletion.errors.details)).toBeInTheDocument());
    for (const text of Object.values(words.deletion.errors)) expect(screen.getByText(text)).toBeInTheDocument();
    expect(english()).toBeNull();
  });

  it.each([['quick delete', true], ['request to close', false]])('says what the Refund Policy says about a plan: %s', async (_name, fresh) => {
    http.get.mockResolvedValue(status({ fresh }));
    show();
    fireEvent.click(await screen.findByRole('button', { name: fresh ? words.deleteButton : words.deletion.requestButton }));
    expect(screen.getByText(words.deleteRefund, { exact: false })).toHaveTextContent('14');
    expect(screen.getByRole('link', { name: am.accountDeletion.refundPolicy })).toHaveAttribute('href', '/service-agreement?tab=refunds');
    const policy = fs.readFileSync(path.join(process.cwd(), '../docs/legal/REFUND_POLICY.md'), 'utf8');
    expect(policy).toMatch(/within 14 days of purchase\/renewal\*\* \| Full refund/);
    expect(en.businessForm.deleteRefund).toContain('in the last 14 days, you can ask for a full refund');
  });

  it.each(['pending', 'approved', 'rejected'])('shows a request that is %s', async (state) => {
    http.get.mockResolvedValue(status({ request: { id: 'r1', status: state, review_note: null, closes_at: '2027-02-01T09:00:00Z', created_at: '2027-01-01T09:00:00Z' } }));
    show();
    await screen.findByText(words.deletion[`${state}Title` as 'pendingTitle']);
    expect(english()).toBeNull();
  });
});
