/** Memberships section (Pro): joining a plan, the member's end date, and the owner's list. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
const auth = vi.hoisted(() => ({ user: null as null | { id: string; full_name: string } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => auth }));

import { MembersPanel, MembershipsSection, planOf } from '@/components/showroom/Memberships';

const section = { type: 'memberships', memPlans: [{ name: 'Gold', fee: '1,500 ETB', months: '1', includes: 'All machines' }, { name: 'Silver', fee: 'Ask us' }] };
const draw = (props = {}) => render(<MembershipsSection s={section} sectionIndex={1} themeColor="#8a7020" showroomId="s1" isOwner={false} preview={false} {...props} />);
const LATER = '2099-01-24T09:00:00Z';

beforeEach(() => {
  Object.values(http).forEach((f) => f.mockReset());
  http.get.mockResolvedValue({ data: { current: [], waiting: [] } });
  auth.user = null;
});

it('reads a plan with the same limits as the server', () => {
  expect(planOf({ name: ' Gold ', fee: 'ETB 1,500.50' })).toMatchObject({ name: 'Gold', price: 1500.5, months: 1 });
  for (const bad of [{ fee: '5' }, { name: 'A', fee: '50 USD' }, { name: 'A', fee: '500-900' }, { name: 'A', fee: '0' }, { name: 'A', fee: '5', months: '13' }, null]) expect(planOf(bad)).toBeNull();
});

describe('a visitor', () => {
  it('sees only plans that can be joined, and is asked to sign in', () => {
    draw();
    expect(screen.getByRole('link', { name: 'Sign in to join: Gold' })).toHaveAttribute('href', '/login?return=%2F');
    expect(screen.queryByText('Silver')).toBeNull();
    expect(http.get).not.toHaveBeenCalled();
  });

  it('joins with a name and phone and gets the order page', async () => {
    auth.user = { id: 'u1', full_name: 'Sara' };
    http.post.mockResolvedValue({ data: { access_token: 'tok' } });
    draw();
    fireEvent.click(screen.getByRole('button', { name: 'Join: Gold' }));
    expect(screen.getByLabelText('Your name')).toHaveValue('Sara');
    fireEvent.click(screen.getByRole('button', { name: 'Order and see how to pay' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Write your phone number.');
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '0911223344' } });
    fireEvent.click(screen.getByRole('button', { name: 'Order and see how to pay' }));
    expect(await screen.findByRole('link', { name: 'See how to pay' })).toHaveAttribute('href', '/order/tok');
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/memberships', { showroom_id: 's1', plan: 'Gold', price: 1500, months: 1, buyer_name: 'Sara', buyer_phone: '0911223344' });
  });

  it('sees the end date, also of a plan that was taken away, and can add a period', async () => {
    auth.user = { id: 'u1', full_name: 'Sara' };
    http.get.mockResolvedValue({ data: { current: [{ plan_name: 'Gold', ends_at: LATER }, { plan_name: 'Old plan', ends_at: LATER }], waiting: [] } });
    draw();
    expect(await screen.findAllByText(/You are a member until 24 January 2099/)).toHaveLength(2);
    expect(screen.getByText('Old plan')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add another period: Gold' })).toBeInTheDocument();
  });

  it('is not asked to order again while an order waits', async () => {
    auth.user = { id: 'u1', full_name: 'Sara' };
    http.get.mockResolvedValue({ data: { current: [], waiting: ['Gold'] } });
    draw();
    expect(await screen.findByRole('link', { name: 'Open my orders' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Join/ })).toBeNull();
  });
});

it('the owner sees why a plan cannot be joined yet', () => {
  draw({ isOwner: true });
  expect(screen.getByText(/Customers cannot join this plan yet/)).toBeInTheDocument();
});

it('the owner ends a running membership after a question', async () => {
  http.get.mockResolvedValue({ data: { total: 1, members: [{ id: 'o1', plan_name: 'Gold', name: 'Sara', since: '2026-12-01T00:00:00Z', ends_at: LATER }, { id: 'o2', plan_name: 'Gold', name: 'Abel', since: '2026-10-01T00:00:00Z', ends_at: '2026-11-01T00:00:00Z' }] } });
  http.post.mockResolvedValue({});
  const ask = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  render(<MembersPanel showroomId="s1" />);
  fireEvent.click(await screen.findByText(/Members/));
  expect(screen.queryByRole('button', { name: 'End: Abel' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'End: Sara' }));
  expect(http.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'End: Sara' }));
  await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/showrooms/s1/memberships/members/o1/end'));
  ask.mockRestore();
});

it('the owner keeps the list after taking the section away, while there are members', async () => {
  http.get.mockResolvedValue({ data: { total: 1, members: [{ id: 'o1', plan_name: 'Gold', name: 'Sara', since: '2026-12-01T00:00:00Z', ends_at: LATER }] } });
  const { unmount } = render(<MembersPanel showroomId="s1" onPage={false} />);
  expect(await screen.findByText('Sara')).toBeInTheDocument();
  unmount();
  http.get.mockResolvedValue({ data: { total: 0, members: [] } });
  const { container } = render(<MembersPanel showroomId="s1" onPage={false} />);
  await waitFor(() => expect(http.get).toHaveBeenCalledTimes(2));
  expect(container).toBeEmptyDOMElement();
});
