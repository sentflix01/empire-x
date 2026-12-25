/** Waiting list section (Pro): what a visitor fills in, and what the owner does with the list. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
const auth = vi.hoisted(() => ({ user: null as null | { id: string } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => auth }));

import { WaitingListPanel, WaitingListSection, whatsAppNumber } from '@/components/showroom/WaitingListSection';

const section = { type: 'waiting_list', waitItems: [{ name: 'Bag' }, { name: 'Shoes' }] };
const draw = (props = {}) => render(<WaitingListSection s={section} sectionIndex={1} themeColor="#8a7020" showroomId="s1" preview={false} {...props} />);
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => { Object.values(http).forEach((f) => f.mockReset()); auth.user = null; localStorage.clear(); });

describe('a visitor', () => {
  it('chooses an item, leaves a phone, and can leave the list again', async () => {
    http.post.mockResolvedValue({ data: { ok: true, entry_id: 'e1' } }); http.delete.mockResolvedValue({});
    draw();
    type('Your name', 'Abel');
    fireEvent.click(screen.getByRole('button', { name: 'Tell me' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose what you are waiting for.');
    fireEvent.click(screen.getByLabelText('Shoes'));
    fireEvent.click(screen.getByRole('button', { name: 'Tell me' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Write your phone number or email.');
    type('Phone', '0911223344');
    fireEvent.click(screen.getByRole('button', { name: 'Tell me' }));
    expect(await screen.findByText(/The business will tell you/)).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledWith('/api/showrooms/s1/waiting-list', { choice: 'Shoes', name: 'Abel', phone: '0911223344', email: '' });
    fireEvent.click(screen.getByRole('button', { name: 'Leave the list: Shoes' }));
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/api/showrooms/s1/waiting-list/e1'));
    await waitFor(() => expect(screen.queryByText('You are on the list.')).toBeNull());
  });

  it('is on the list only while the server says so, and may join again after being told', async () => {
    localStorage.setItem('nb_waiting_s1', JSON.stringify({ Bag: 'e1', Shoes: 'e2' }));
    http.post.mockResolvedValue({ data: { waiting: ['e2'] } });
    draw();
    expect(await screen.findByRole('button', { name: 'Leave the list: Shoes' })).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledWith('/api/showrooms/s1/waiting-list/check', { entry_ids: ['e1', 'e2'] });
    expect(screen.queryByRole('button', { name: 'Leave the list: Bag' })).toBeNull();
    expect(JSON.parse(localStorage.getItem('nb_waiting_s1')!)).toEqual({ Shoes: 'e2' });
  });

  it('with an account needs no phone or email; the preview sends nothing', () => {
    auth.user = { id: 'u1' };
    const { unmount } = draw();
    expect(screen.queryByLabelText('Phone')).toBeNull();
    unmount();
    draw({ preview: true });
    type('Your name', 'Abel');
    expect(screen.getByRole('button', { name: 'Tell me' })).toBeDisabled();
  });
});

describe('the owner', () => {
  const entry = (id: string, more: object) => ({ id, choice: 'Bag', name: id, email: null, phone: null, has_account: false, told_at: null, told_by: null, created_at: '2026-12-20T08:00:00Z', ...more });

  it('tells everyone waiting for one item, and calls or writes to the rest', async () => {
    http.get.mockResolvedValue({ data: { waiting: 2, entries: [entry('Sara', { has_account: true }), entry('Abel', { phone: '0911 22 33 44' })] } });
    http.post.mockResolvedValue({ data: { told: 1, left: 1 } });
    render(<WaitingListPanel showroomId="s1" />);
    fireEvent.click(await screen.findByText(/Waiting list/));
    expect(screen.getByRole('link', { name: 'WhatsApp Abel' })).toHaveAttribute('href', 'https://wa.me/251911223344');
    fireEvent.click(screen.getByRole('button', { name: 'Tell them: Bag' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/showrooms/s1/waiting-list/tell', { choice: 'Bag' }));
    await waitFor(() => expect(http.get).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole('button', { name: 'I told Abel' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'I told Abel' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/showrooms/s1/waiting-list/Abel/told'));
  });

  it('writes Ethiopian numbers the way WhatsApp needs', () => {
    expect(['0911223344', '+251 911 22 33 44', '00251911223344', '+44 7700 900123'].map(whatsAppNumber)).toEqual(['251911223344', '251911223344', '251911223344', '447700900123']);
  });
});
