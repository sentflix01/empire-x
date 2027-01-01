/** Pages that need a business (owner, 1 Jan 2027): someone without one is told how to start, and loses nothing they still have. */
import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ user: null as object | null, get: vi.fn() }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('@/lib/api/client', () => ({ default: { get: h.get } }));
import OwnerPage from '@/components/business/OwnerPage';

const page = (leftovers?: string) => render(<OwnerPage leftovers={leftovers} after={<p>receipts</p>}><p>tools</p></OwnerPage>);
beforeEach(() => { h.user = { id: 'u1', has_business: false }; h.get.mockReset(); });
afterEach(cleanup);

it('shows the page to an owner, also when an older API does not say', () => {
  h.user = { id: 'u1', has_business: true };
  page('/api/coupons/mine');
  expect(screen.getByText('tools')).toBeInTheDocument();
  cleanup();
  h.user = { id: 'u1' };
  page('/api/coupons/mine');
  expect(screen.getByText('tools')).toBeInTheDocument();
  expect(h.get).not.toHaveBeenCalled();
});

it('tells someone without a business how to start, and keeps what they must still reach', () => {
  page();
  expect(screen.queryByText('tools')).toBeNull();
  expect(document.querySelector('a[href="/business/create"]')).not.toBeNull();
  expect(screen.getByText('receipts')).toBeInTheDocument();
});

it('opens the page only while a deleted business left something, or when that is not known', async () => {
  // As the server answers: coupons as a list, products inside { products }.
  for (const wrap of [(rows: object[]): unknown => rows, (rows: object[]): unknown => ({ products: rows })]) {
    h.get.mockResolvedValueOnce({ data: wrap([]) });
    page('/api/list/mine');
    expect(await screen.findByText('receipts')).toBeInTheDocument();
    expect(screen.queryByText('tools')).toBeNull();
    cleanup();
    h.get.mockResolvedValueOnce({ data: wrap([{ id: 'x' }]) });
    page('/api/list/mine');
    expect(await screen.findByText('tools')).toBeInTheDocument();
    cleanup();
  }
  h.get.mockRejectedValueOnce(new Error('offline'));
  page('/api/coupons/mine');
  expect(await screen.findByText('tools')).toBeInTheDocument();
});
