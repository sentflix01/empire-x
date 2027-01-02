/** Rewards a business earns, and what an admin can take away (DECISIONS 2027-01-02). */
import React from 'react';
import '@/lib/i18n';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ fetchRewardProgress: vi.fn(), changeReward: vi.fn() }));
vi.mock('@/lib/api/businessRewards', () => api);
const credentials = vi.hoisted(() => ({ deleteCredential: vi.fn(), saveCredential: vi.fn() }));
vi.mock('@/lib/api/credentials', () => credentials);

import Rewards, { RewardLine, rewardsOf } from '@/components/business/Rewards';
import Credentials from '@/components/profile/Credentials';

const progress = (customers = {}, rating = {}, counted_at: string | null = '2027-01-02T01:23:00Z') => ({
  customers: { count: 7, level: 0, next: 10, removed: false, ...customers },
  rating: { average: 5, reviews: 3, earned: false, min_average: 4.8, min_reviews: 10, removed: false, ...rating }, counted_at,
});
const show = (props = {}) => render(<Rewards businessId="b1" earned={{ customers: 0, highlyRated: false }} isOwner={false} isAdmin={false} {...props} />);
beforeEach(() => { vi.clearAllMocks(); api.fetchRewardProgress.mockResolvedValue(progress()); });

describe('on a card', () => {
  it('shows the highest level in one line and the rules on a tap', async () => {
    render(<RewardLine earned={{ customers: 50, highlyRated: true }} />);
    expect(screen.getByText('50+ customers')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /50 customers, Highly rated/ }));
    expect(await screen.findByText('At least 50 different customers completed an order.')).toBeInTheDocument();
    expect(screen.getByText('An average of 4.8 or more, from at least 10 customer reviews.')).toBeInTheDocument();
  });
  it('shows nothing without a reward, or from an older API', () => {
    const { container } = render(<RewardLine earned={rewardsOf({})} />);
    expect(container).toBeEmptyDOMElement();
    expect(rewardsOf(undefined)).toEqual({ customers: 0, highlyRated: false });
  });
});

describe('under About', () => {
  it('shows a visitor only what is earned, and never asks for the numbers', () => {
    expect(show().container).toBeEmptyDOMElement();
    show({ earned: { customers: 10, highlyRated: false } });
    expect(screen.getByText('First 10 customers')).toBeInTheDocument();
    expect(screen.queryByText('Highly rated')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(api.fetchRewardProgress).not.toHaveBeenCalled();
  });

  it('shows the owner how far the next one is, and no admin buttons', async () => {
    show({ isOwner: true });
    expect(await screen.findByText('7 of 10 customers for the next reward')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '7');
    expect(screen.getByText('3 of 10 reviews for Highly rated')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says so when nothing was counted yet, the numbers do not load, or Nodbusiness removed one', async () => {
    api.fetchRewardProgress.mockResolvedValueOnce(progress({ count: 0 }, {}, null));
    const first = show({ isOwner: true });
    expect(await screen.findByText(/Not counted yet/)).toBeInTheDocument();
    first.unmount();
    api.fetchRewardProgress.mockRejectedValueOnce(new Error('x'));
    const second = show({ isOwner: true });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load');
    second.unmount();
    api.fetchRewardProgress.mockResolvedValueOnce(progress({ count: 12, removed: true }));
    show({ isOwner: true });
    expect(await screen.findByText('Nodbusiness removed the customers reward.')).toBeInTheDocument();
    expect(screen.queryByText(/for the next reward/)).toBeNull();
  });

  it('lets an admin take one away with a reason, and give it back', async () => {
    api.fetchRewardProgress.mockResolvedValue(progress({ count: 12, level: 10, next: 50 }));
    show({ isAdmin: true, earned: { customers: 10, highlyRated: false } });
    fireEvent.click(await screen.findByRole('button', { name: 'Remove reward: First 10 customers' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('at least 5');
    expect(api.changeReward).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Fake orders' } });
    api.changeReward.mockResolvedValueOnce(progress({ count: 12, next: 50, removed: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByText('First 10 customers')).toBeNull());
    expect(api.changeReward).toHaveBeenCalledWith('b1', 'customers', 'Fake orders');
    api.changeReward.mockResolvedValueOnce(progress({ count: 12, level: 10, next: 50 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Give back the customers reward' }));
    expect(await screen.findByText('First 10 customers')).toBeInTheDocument();
    expect(api.changeReward).toHaveBeenLastCalledWith('b1', 'customers', null);
  });
});

it('lets an admin remove a false certificate with a reason, but not edit or add', async () => {
  const onChange = vi.fn();
  render(<Credentials list={[{ id: 'c1', kind: 'certificate', name: 'Level 2', issuer: 'College', issued_year: null, valid_until: null, expired: false, credential_number: null, link: null }]} isOwner={false} isAdmin onChange={onChange} />);
  expect(screen.getAllByRole('button')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Remove Level 2' }));
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'No such course' } });
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
  await waitFor(() => expect(onChange).toHaveBeenCalledWith([]));
  expect(credentials.deleteCredential).toHaveBeenCalledWith('c1', 'No such course');
});
