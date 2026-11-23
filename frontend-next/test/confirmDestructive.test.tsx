/** QA audit D-25: clearing the cart asks first, like deleting a post. */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const clearCart = vi.fn().mockResolvedValue(undefined);
vi.mock('@/lib/CartContext', () => ({
  useCart: () => ({
    cart: { items: [{ id: 'c1', product_id: 'p1', title: 'Red onions', price: '95', quantity: 1, stock: 12, seller_id: 's1' }] },
    updateQty: vi.fn(), removeItem: vi.fn(), clearCart,
  }),
}));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: any) => <a href={href} {...p}>{children}</a> }));
// eslint-disable-next-line @next/next/no-img-element -- test stand-in for next/image
vi.mock('next/image', () => ({ default: ({ src, alt }: any) => <img src={src} alt={alt} /> }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/checkout/PurchaseModal', () => ({ default: () => null }));

import Cart from '@/views/Cart';

describe('Clear cart', () => {
  it('asks before clearing, and Cancel keeps the cart', async () => {
    render(<Cart />);
    fireEvent.click(screen.getByRole('button', { name: /cart\.clearAll/ }));
    expect(await screen.findByRole('alertdialog')).toBeTruthy();
    expect(clearCart).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'common.cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(clearCart).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /cart\.clearAll/ }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === 'cart.clearAll')!);
    await waitFor(() => expect(clearCart).toHaveBeenCalledTimes(1));
  });
});
