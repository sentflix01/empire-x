/**
 * The cart groups items by shop and checks out one shop's items together as a
 * single order (Business & Commerce audit 2026-11-27, F-003). With the flag
 * multi_item_checkout off, only the per-item Buy buttons remain.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

const removeItem = vi.fn().mockResolvedValue(undefined);
const items = [
  { id: 'c1', product_id: 'p1', title: 'Teff flour 5 kg', price: '950', quantity: 2, seller_id: 's1', business_id: 'b1', shop_name: 'Eden Supermarket' },
  { id: 'c2', product_id: 'p2', title: 'Cooking oil 3 L', price: '780', quantity: 1, seller_id: 's1', business_id: 'b1', shop_name: 'Eden Supermarket' },
  { id: 'c3', product_id: 'p3', title: 'Linen shirt', price: '1900', quantity: 1, seller_id: 's2', business_id: 'b2', shop_name: 'Habesha Threads' },
];
vi.mock('@/lib/CartContext', () => ({ useCart: () => ({ cart: { items, total: 4580 }, updateQty: vi.fn(), removeItem, clearCart: vi.fn() }) }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string, o?: Record<string, unknown>) => (o ? `${k}:${JSON.stringify(o)}` : k) }) }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} /> }));
const flag = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => flag.on }));
const modal = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }));
vi.mock('@/components/checkout/PurchaseModal', () => ({
  default: (props: Record<string, unknown>) => { modal.props = props; return <div role="dialog">checkout</div>; },
}));

import Cart from '@/views/Cart';

describe('cart: one checkout per shop', () => {
  beforeEach(() => { modal.props = null; flag.on = true; removeItem.mockClear(); });

  it('groups by shop and opens one checkout for all of a shop\'s items', () => {
    render(<Cart />);
    expect(screen.getByRole('region', { name: /Eden Supermarket/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Habesha Threads/ })).toBeInTheDocument();
    // A shop with one item keeps only its Buy button.
    const shopButtons = screen.getAllByRole('button', { name: /cart.checkoutShop/ });
    expect(shopButtons).toHaveLength(1);
    fireEvent.click(shopButtons[0]);
    expect(modal.props?.cartItems).toEqual([
      { product_id: 'p1', title: 'Teff flour 5 kg', quantity: 2, price: '950' },
      { product_id: 'p2', title: 'Cooking oil 3 L', quantity: 1, price: '780' },
    ]);
    (modal.props?.onPurchased as () => void)();
    expect(removeItem).toHaveBeenCalledWith('c1');
    expect(removeItem).toHaveBeenCalledWith('c2');
    expect(removeItem).not.toHaveBeenCalledWith('c3');
  });

  it('shows only per-item Buy buttons when the flag is off', () => {
    flag.on = false;
    render(<Cart />);
    expect(screen.queryByRole('button', { name: /cart.checkoutShop/ })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Buy' })).toHaveLength(3);
  });
});
