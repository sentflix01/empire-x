/**
 * Audit NB-324: a failed request is shown as an error with Retry, not as an
 * empty list (WCAG 3.3.1; Nielsen's "visibility of system status"). Covers the
 * useLoader hook, the Websites page and the Cart.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, renderHook, waitFor, act } from '@testing-library/react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() }, apiFetch: vi.fn() }));
const filter = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/entities', () => ({ entities: { Showroom: { filter } } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' }, authChecked: true }) }));
vi.mock('@/components/ui/BookmarkButton', () => ({ default: () => null }));
vi.mock('@/components/showroom/ShowroomDoctorPanel', () => ({ default: () => null }));
const cart = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/lib/CartContext', () => ({ useCart: () => cart.value }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('@/components/checkout/PurchaseModal', () => ({ default: () => null }));

import { useLoader } from '@/lib/useLoader';
import Showrooms from '@/views/Showrooms';
import Cart from '@/views/Cart';

describe('useLoader', () => {
  it('reports loading, then error, and loads again on retry', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(['a']);
    const { result } = renderHook(() => useLoader(load, []));
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('error'));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.data).toEqual(['a']);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('ignores a load that finishes after unmount', async () => {
    let resolve!: (v: string[]) => void;
    const { result, unmount } = renderHook(() => useLoader(() => new Promise<string[]>((r) => { resolve = r; }), []));
    unmount();
    resolve(['late']);
    await Promise.resolve();
    expect(result.current.data).toBeUndefined();
  });
});

describe('Websites page', () => {
  beforeEach(() => filter.mockReset());
  it('shows an error with Retry, not "no websites", when the request fails', async () => {
    filter.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
    render(<Showrooms />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Websites could not be loaded/);
    expect(screen.queryByText('No showrooms found')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No showrooms found')).toBeInTheDocument();
    expect(filter).toHaveBeenCalledTimes(2);
  });
});

describe('Cart page', () => {
  const base = { cart: { items: [], total: 0 }, updateQty: vi.fn(), removeItem: vi.fn(), clearCart: vi.fn() };
  it('shows a skeleton, not "empty", before the cart has loaded', () => {
    cart.value = { ...base, loaded: false, loadError: false, refetch: vi.fn() };
    render(<Cart />);
    expect(screen.getByRole('status', { name: 'Loading your cart' })).toBeInTheDocument();
    expect(screen.queryByText('Your cart is empty')).toBeNull();
  });
  it('shows an error with Retry when the cart failed to load', () => {
    const refetch = vi.fn();
    cart.value = { ...base, loaded: true, loadError: true, refetch };
    render(<Cart />);
    expect(screen.getByRole('alert')).toHaveTextContent(/Your cart could not be loaded/);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalled();
  });
  it('still says empty when the cart loaded with no items', () => {
    cart.value = { ...base, loaded: true, loadError: false, refetch: vi.fn() };
    render(<Cart />);
    expect(screen.getByText('Your cart is empty')).toBeInTheDocument();
  });
});
