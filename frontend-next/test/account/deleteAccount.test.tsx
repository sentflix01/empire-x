/** The deletion window (DECISIONS 2026-12-23, part 4): what goes, what stops it, a copy first, unused gift cards. */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@/lib/i18n';

const logout = vi.hoisted(() => vi.fn());
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ logout }) }));
vi.mock('next/link', () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn(), delete: vi.fn() } }));

import client from '@/lib/api/client';
import DeleteAccountDialog from '@/components/account/DeleteAccountDialog';

const SELLER = {
  block: null, has_password: true, businesses: 1, websites: 2, listings: 14, shop_erased: true, plan_running: true, memberships: 0, loyalty_cards: 0,
  unused_gift_cards: { cards: 3, visits: 4, amounts: [{ currency: 'ETB', total: 1250 }] },
};
const PERSON = {
  ...SELLER, businesses: 0, websites: 0, listings: 0, plan_running: false, unused_gift_cards: { cards: 0, visits: 0, amounts: [] },
};
const answer = (summary: unknown) => vi.mocked(client.get).mockImplementation(async (url: string) => {
  if (url === '/api/auth/me/deletion-summary') { if (summary instanceof Error) throw summary; return { data: summary }; }
  return { data: { account: { id: 'u1' } } };
});
const open = () => render(<DeleteAccountDialog open onOpenChange={() => undefined} />);
const button = () => screen.getByRole('button', { name: 'Delete my account' }) as HTMLButtonElement;
const typeDelete = () => fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), { target: { value: 'DELETE' } });

beforeEach(() => vi.clearAllMocks());

describe('DeleteAccountDialog', () => {
  it('warns a seller about unused gift cards and says what happens to the shop and the plan', async () => {
    answer(SELLER);
    open();
    expect(await screen.findByText('Customers still have unused gift cards')).toBeTruthy();
    expect(screen.getByText(/Cards and packages: 3\. Money left on them: 1,250 ETB\. Visits left on them: 4\./)).toBeTruthy();
    expect(screen.getByText(/Websites: 2\. Products and services: 14\./)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Read the Refund Policy' }).getAttribute('href')).toBe('/service-agreement?tab=refunds');
    typeDelete();
    expect(button().disabled).toBe(false); // a warning, not a block
  });

  it('shows a person without a shop nothing about shops', async () => {
    answer(PERSON);
    open();
    await screen.findByText(/Photos you uploaded/);
    expect(screen.queryByText(/shop/i)).toBeNull();
    expect(screen.queryByText(/gift/i)).toBeNull();
  });

  it('tells a member that paid memberships and loyalty cards are lost', async () => {
    answer({ ...PERSON, memberships: 2, loyalty_cards: 1 });
    open();
    expect(await screen.findByText(/paid memberships at businesses end now: 2\. There is no automatic refund/)).toBeTruthy();
    expect(screen.getByText(/loyalty cards and their stamps are lost: 1/)).toBeTruthy();
    typeDelete();
    expect(button().disabled).toBe(false);
  });

  it('says hidden, not deleted, while the switch is off', async () => {
    answer({ ...SELLER, shop_erased: false });
    open();
    expect(await screen.findByText(/Your shop is hidden from everyone/)).toBeTruthy();
    expect(screen.queryByText(/Photos you uploaded/)).toBeNull();
  });

  it('cannot delete while orders are open', async () => {
    answer({ ...PERSON, block: { code: 'OPEN_ORDERS', message: 'x' } });
    open();
    expect((await screen.findByRole('link', { name: 'See my orders' })).getAttribute('href')).toBe('/orders');
    typeDelete();
    expect(button().disabled).toBe(true);
  });

  it('asks for no password from an account without one', async () => {
    answer({ ...PERSON, has_password: false });
    open();
    await waitFor(() => expect(screen.queryByLabelText('Password')).toBeNull());
  });

  it('still warns about gift cards when the check fails, and can try again', async () => {
    answer(new Error('offline'));
    open();
    expect(await screen.findByText(/We could not check your account/)).toBeTruthy();
    answer(SELLER);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Customers still have unused gift cards')).toBeTruthy();
  });

  it('downloads a copy, deletes with the password, and shows a refusal in the window', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    answer(PERSON);
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Download my data' }));
    expect(await screen.findByText('Your data was downloaded.')).toBeTruthy();
    expect(client.get).toHaveBeenCalledWith('/api/auth/me/export');

    vi.mocked(client.delete).mockRejectedValueOnce({ error: 'Incorrect password', status: 422 });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
    typeDelete();
    fireEvent.click(button());
    expect((await screen.findByRole('alert')).textContent).toBe('Incorrect password');
    expect(logout).not.toHaveBeenCalled();

    vi.mocked(client.delete).mockResolvedValueOnce({ data: { success: true } });
    fireEvent.click(button());
    await waitFor(() => expect(logout).toHaveBeenCalledWith('/'));
    expect(client.delete).toHaveBeenLastCalledWith('/api/auth/me', { data: { password: 'secret', confirm: 'DELETE' } });
  });
});
