/** Gift cards and packages in Amharic, with the real translation files: the owner's screen, the buyer's, and the order pages. */
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http, apiFetch: vi.fn() }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('next/navigation', () => ({ useParams: () => ({ token: 'tok' }) }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('sonner', () => ({ toast }));

import i18n, { ensureLanguage } from '@/lib/i18n';
import am from '@/locales/am.json';
import en from '@/locales/en.json';
import GiftCardsSection from '@/components/gifts/GiftCardsSection';
import GiftManager from '@/components/gifts/GiftManager';
import OrderStatus from '@/views/OrderStatus';
import { giftDay, giftErrorText } from '@/lib/giftText';

const { gifts } = am;
const { manage } = gifts;
const card = { id: 'g1', business_id: 'b1', kind: 'gift_card', name: 'ካርድ', description: null, price: 1000, currency: 'ETB', value: 1000, visits: null, service_id: null, service_name: null, valid_days: 365, active: true };
const pack = { ...card, id: 'g2', kind: 'package', name: 'ጥቅል', value: null, visits: 5, service_name: 'ማሳጅ' };
const code = { id: 'c1', kind: 'gift_card', name: 'ካርድ', code_last4: '7777', currency: 'ETB', initial_value: 1000, balance: 600, initial_visits: null, visits_left: null, expires_at: '2027-11-29T00:00:00Z', expired: false, gift_recipient_name: 'ሰላም' };
const english = (root: HTMLElement = document.body) => (root.textContent ?? '').replace(/ETB/g, '').match(/[A-Za-z]{2,}/g);
const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name]));

type Tree = { [key: string]: string | Tree };
const flatten = (tree: Tree, prefix = ''): Array<[string, string]> =>
  Object.entries(tree).flatMap(([key, value]) => (typeof value === 'string' ? [[prefix + key, value]] : flatten(value, `${prefix}${key}.`)));

beforeEach(async () => {
  for (const fn of [...Object.values(http), ...Object.values(toast)]) fn.mockReset();
  http.get.mockImplementation(async (url: string) => (url.endsWith('/gift-offers') ? { data: { enabled: true, offers: [card, pack, { ...card, id: 'g3', active: false }] } }
    : url.endsWith('/gift-codes') ? { data: { codes: [code, { ...code, id: 'c2', kind: 'package', visits_left: 1, expired: true, gift_recipient_name: null }] } }
      : { data: { enabled: true, services: [] } }));
  await i18n.changeLanguage('am');
  await ensureLanguage('am');
});
afterAll(async () => { await i18n.changeLanguage('en'); });

describe('Gift cards in Amharic', () => {
  it('has every line, with the same placeholders', () => {
    const slots = (text = 'missing') => (text.match(/\{\{\w+\}\}|<\/?\w+>/g) ?? []).sort();
    const words = new Map(flatten(gifts as unknown as Tree));
    for (const [key, text] of flatten(en.gifts as unknown as Tree)) {
      expect(words.has(key), key).toBe(true);
      expect(slots(words.get(key)), key).toEqual(slots(text));
    }
  });

  it('knows the sentences exactly as the API writes them', () => {
    const backend = path.resolve(process.cwd(), '../backend');
    const source = ['routes/giftCards.ts', 'lib/giftCodes.ts', 'routes/directOrders.ts'].map((file) => fs.readFileSync(path.join(backend, file), 'utf8')).join('\n');
    for (const sentence of Object.values(en.gifts.server)) expect(source).toContain(`'${sentence}'`);
    // These carry a number, so giftErrorText reads them by their shape.
    expect(source).toContain('} is left on this card`');
    expect(source).toContain("`Only ${found.visits_left ?? 0} visit${found.visits_left === 1 ? '' : 's'} left in this package`");
    expect(source).toContain('`A business can list up to ${MAX_OFFERS} gift cards and packages`');
    const said = (error: string) => giftErrorText(i18n.t, { error }, 'gifts.error');
    expect(said('Only 1,250.5 ETB is left on this card')).toBe(fill(gifts.onlyAmountLeft, { amount: '1,250.5 ETB' }));
    expect(said('Only 1 visit left in this package')).toBe(fill(gifts.onlyVisitsLeft_one, { count: 1 }));
    expect(said('Only 3 visits left in this package')).toBe(fill(gifts.onlyVisitsLeft_other, { count: 3 }));
    expect(said('A business can list up to 30 gift cards and packages')).toBe(fill(gifts.listLimit, { max: 30 }));
    expect(said('Something new.')).toBe('Something new.');
    expect(said('')).toBe(gifts.error);
  });

  it('writes dates day first', () => {
    expect(giftDay('2027-11-29T00:00:00Z', 'en')).toBe('29 Nov 2027');
    expect(giftDay('2027-11-29T00:00:00Z', 'am')).toMatch(/^29 \D+ 2027$/);
  });

  it('shows the owner their cards, and uses a code', async () => {
    render(<GiftManager businessId="b1" />);
    await screen.findByTestId('gift-codes-sold');
    expect(english()).toBeNull();
    fireEvent.change(screen.getByLabelText(manage.kind), { target: { value: 'package' } });
    expect(screen.getByLabelText(manage.visitCount)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(manage.code), { target: { value: 'abcd-efgh-jkmn' } });
    http.post.mockResolvedValueOnce({ data: { code, uses: [] } });
    fireEvent.click(screen.getByRole('button', { name: manage.check }));
    expect(await screen.findByTestId('gift-code-found')).toHaveTextContent(fill(gifts.amountLeft, { amount: '600 ETB' }));
    fireEvent.change(screen.getByLabelText(manage.amountToUse), { target: { value: '900' } });
    http.post.mockRejectedValueOnce({ error: 'Only 600 ETB is left on this card' });
    fireEvent.click(screen.getByRole('button', { name: manage.use }));
    expect(await screen.findByTestId('gift-counter-error')).toHaveTextContent(fill(gifts.onlyAmountLeft, { amount: '600 ETB' }));
    http.post.mockResolvedValueOnce({ data: { code: { ...code, balance: 0 } } });
    fireEvent.click(screen.getByRole('button', { name: manage.use }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(fill(manage.used, { left: fill(gifts.amountLeft, { amount: '0 ETB' }) })));
    expect(english()).toBeNull();
  });

  it('lets a visitor buy one, and says what is missing', async () => {
    render(<GiftCardsSection businessId="b1" themeColor="#9d174d" />);
    fireEvent.click((await screen.findAllByTestId('buy-gift'))[0]);
    const sheet = within(screen.getByRole('dialog'));
    const { name, phone, email } = am.site.missing;
    expect(sheet.getByTestId('form-missing')).toHaveTextContent(fill(am.site.missing.prefix, { items: [name, phone, email].join('፣ ') }));
    expect(english()).toBeNull();
    fireEvent.change(sheet.getByLabelText(am.appointments.name), { target: { value: 'አበበ' } });
    fireEvent.change(sheet.getByLabelText(am.appointments.phone), { target: { value: '+251911223344' } });
    fireEvent.change(sheet.getByLabelText(am.appointments.email), { target: { value: 'a@b.test' } });
    http.post.mockResolvedValueOnce({ data: { access_token: 'tok', order: {} } });
    fireEvent.click(sheet.getByRole('button', { name: gifts.order }));
    expect(await screen.findByRole('link', { name: gifts.openOrder })).toBeInTheDocument();
    // The server writes its emails about this order in the same language.
    expect(http.post).toHaveBeenLastCalledWith('/api/direct-orders/gifts', expect.objectContaining({ language: 'am' }));
    expect(english()).toBeNull();
  });

  it.each([true, false])('shows the gift on the order page (code sent: %s)', async (sent) => {
    const order = { id: 'o1', product_title: 'ካርድ', product_type: 'gift', quantity: 1, unit_price: 1000, total_price: 1000, currency: 'ETB', status: sent ? 'paid' : 'awaiting_payment', created_at: '2026-12-12T06:00:00Z', gift_recipient_name: 'ሰላም' };
    http.get.mockResolvedValue({ data: { order, gift: sent ? code : null, business: { business_name: 'ሱቅ' }, payment_accounts: [], receipt_uploads: false } });
    render(<OrderStatus />);
    const line = await screen.findByTestId('order-gift');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(gifts.orderLine.title);
    expect(line).toHaveTextContent(sent ? '7777' : gifts.orderLine.pending);
    expect(english(line)).toBeNull();
  });
});
