/** Loyalty card section (Pro): the customer's card and the owner's list. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
const auth = vi.hoisted(() => ({ user: null as null | { id: string } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => auth }));

import { LoyaltyPanel, LoyaltySection, ruleOf } from '@/components/showroom/LoyaltyCard';

const section = { type: 'loyalty_card', loyCount: '9', loyReward: '1 free coffee', loyMin: '100 ETB' };
const card = { id: 'c1', needed: 9, reward: '1 free coffee', min_total: 100, joined_at: '2026-12-01T00:00:00Z', stamps: 4, given: 0 };
const draw = (props = {}) => render(<LoyaltySection s={section} sectionIndex={1} themeColor="#8a7020" showroomId="s1" isOwner={false} preview={false} {...props} />);

beforeEach(() => { Object.values(http).forEach((f) => f.mockReset()); auth.user = null; });

it('reads the rule with the same limits as the server', () => {
  expect(ruleOf(section)).toEqual({ needed: 9, reward: '1 free coffee', minTotal: 100 });
  expect(ruleOf({ ...section, loyMin: 'Br. 1,000' })?.minTotal).toBe(1000);
  for (const bad of [{ loyCount: '1' }, { loyCount: '21' }, { loyCount: 'nine' }, { loyReward: ' ' }]) expect(ruleOf({ ...section, ...bad })).toBeNull();
});

describe('a customer', () => {
  it('without an account is asked to sign in and comes back here', () => {
    draw();
    expect(screen.getByRole('link', { name: 'Sign in to get your card' })).toHaveAttribute('href', '/login?return=%2F');
    expect(http.get).not.toHaveBeenCalled();
  });

  it('takes a card and sees the stamps', async () => {
    auth.user = { id: 'u1' };
    http.get.mockResolvedValue({ data: { card: null } }); http.post.mockResolvedValue({ data: { card } });
    draw();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Get my card' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Get my card' }));
    expect(await screen.findByRole('img', { name: '4 of 9 stamps' })).toBeInTheDocument();
    expect(screen.getByText('5 more orders to your reward.')).toBeInTheDocument();
  });

  it('is told when the card cannot be loaded, not that there is none', async () => {
    auth.user = { id: 'u1' };
    http.get.mockRejectedValueOnce(new Error('429')).mockResolvedValue({ data: { card } });
    draw();
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load your card.');
    expect(screen.queryByRole('button', { name: 'Get my card' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('img', { name: '4 of 9 stamps' })).toBeInTheDocument();
  });

  it('keeps an earlier rule on the card, and sees it when the section is empty', async () => {
    auth.user = { id: 'u1' };
    http.get.mockResolvedValue({ data: { card: { ...card, needed: 4 } } });
    draw({ s: { type: 'loyalty_card' } });
    expect(await screen.findByText('Your card is full. Ask the business for your reward.')).toBeInTheDocument();
  });

  it('sees nothing while the owner has not finished the rule', () => {
    expect(draw({ s: { type: 'loyalty_card' } }).container).toBeEmptyDOMElement();
  });
});

it('the owner gives a reward for a full card only, and can undo it', async () => {
  http.get.mockResolvedValue({ data: { total: 2, cards: [
    { ...card, name: 'Sara', stamps: 9, undo_until: null }, { ...card, id: 'c2', name: 'Abel', undo_until: '2026-12-25T00:00:00Z', given: 1 }] } });
  http.post.mockResolvedValue({}); http.delete.mockResolvedValue({});
  render(<LoyaltyPanel showroomId="s1" />);
  fireEvent.click(await screen.findByText(/Loyalty cards/));
  expect(screen.queryByRole('button', { name: 'Give reward: Abel' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Give reward: Sara' }));
  await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/showrooms/s1/loyalty/cards/c1/reward'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Undo last reward: Abel' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Undo last reward: Abel' }));
  await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/api/showrooms/s1/loyalty/cards/c2/reward'));
});

it('the owner keeps the list after taking the section away, while there are cards', async () => {
  http.get.mockResolvedValue({ data: { total: 0, cards: [] } });
  const { container, unmount } = render(<LoyaltyPanel showroomId="s1" onPage={false} />);
  await waitFor(() => expect(http.get).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
  unmount();
  http.get.mockResolvedValue({ data: { total: 1, cards: [{ ...card, name: 'Sara', undo_until: null }] } });
  render(<LoyaltyPanel showroomId="s1" onPage={false} />);
  expect(await screen.findByText(/Loyalty cards/)).toBeInTheDocument();
});
