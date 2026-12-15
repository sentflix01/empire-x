/**
 * Business & Commerce checkout in the Buy view (audit 2026-11-27, F-003 to F-006):
 * option buttons, pickup or delivery area, a coupon code, the full price from
 * the server before ordering, and a whole cart from one shop as one order.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const client = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: client }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/products/p1' }));
vi.mock('@/lib/messaging', () => ({ findOrCreateConversation: vi.fn() }));

import PurchaseModal from '@/components/checkout/PurchaseModal';

const P = '4ba3a454-1173-47a9-9227-0ec90bd8edcf';
const seller = { user_id: 'seller-1', business_name: 'Habesha Threads' };
const accounts = [{ id: 'a1', method: 'mobile_money', provider_name: 'telebirr', account_name: 'Shop', account_number: '0911', instructions: null }];
const info = {
  business: { business_name: 'Habesha Threads' }, payment_accounts: accounts,
  features: { coupons: true, variants: true, delivery: true, multi_item: true },
  delivery: { pickup: true, zones: [{ id: 'z1', name: 'Bole', fee: 80, free_over: 2000, eta_text: '1–2 hours' }] },
  options: [{ id: 'v-m', name: 'Size', value: 'M', price: null, in_stock: true }, { id: 'v-xl', name: 'Size', value: 'XL', price: 2600, in_stock: false }],
};
const quote = (extra = {}) => ({ currency: 'ETB', items: [], subtotal: 2400, discount: 0, coupon_code: null, delivery_method: 'delivery', delivery_zone: 'Bole', delivery_fee: 80, total: 2480, ...extra });

function routeGets() {
  client.get.mockImplementation(async (url: string) => (url.startsWith('/api/products/')
    ? { data: { title: 'Cotton dress', price: '2400', currency: 'ETB', status: 'active' } }
    : { data: info }));
}

describe('Buy view: options, delivery, coupon and full price', () => {
  beforeEach(() => { client.get.mockReset(); client.post.mockReset(); });

  it('waits for an option and a delivery choice, then shows the server price', async () => {
    routeGets();
    client.post.mockResolvedValue({ data: quote() });
    render(<PurchaseModal item={{ id: P, title: 'Cotton dress', price: 2400 }} seller={seller} onClose={() => {}} />);

    const continueBtn = await screen.findByRole('button', { name: 'Continue' });
    expect(continueBtn).toBeDisabled();
    // A sold-out option cannot be chosen.
    expect(screen.getByRole('radio', { name: /XL/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: 'M' }));
    fireEvent.click(screen.getByRole('radio', { name: /Delivery: Bole/ }));

    const price = await screen.findByTestId('checkout-price');
    expect(price).toHaveTextContent('Delivery (Bole)');
    expect(price).toHaveTextContent('2,480 ETB');
    expect(client.post).toHaveBeenLastCalledWith('/api/direct-orders/quote', expect.objectContaining({ product_id: P, variant_id: 'v-m', quantity: 1, delivery_method: 'delivery', delivery_zone_id: 'z1' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled());
  });

  it('applies a coupon code and shows the discount; a wrong code shows why', async () => {
    routeGets();
    client.post.mockImplementation(async (_url: string, body: { coupon_code?: string }) => {
      if (body.coupon_code === 'WRONG') throw { error: 'That code is not valid or has expired', code: 'COUPON_INVALID' };
      return { data: body.coupon_code ? quote({ discount: 360, coupon_code: 'NEW15', total: 2120 }) : quote() };
    });
    render(<PurchaseModal item={{ id: P, title: 'Cotton dress', price: 2400 }} seller={seller} onClose={() => {}} />);
    fireEvent.click(await screen.findByRole('radio', { name: 'M' }));
    fireEvent.click(screen.getByRole('radio', { name: /Delivery: Bole/ }));

    fireEvent.change(screen.getByLabelText('Discount code'), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('not valid');

    fireEvent.change(screen.getByLabelText('Discount code'), { target: { value: 'new15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(await screen.findByTestId('coupon-applied')).toHaveTextContent('NEW15');
    await waitFor(() => expect(screen.getByTestId('checkout-price')).toHaveTextContent('−360 ETB'));
  });

  it('needs an address for delivery and sends every choice with the order', async () => {
    routeGets();
    client.post.mockImplementation(async (url: string) => (url.endsWith('/quote')
      ? { data: quote() }
      : { data: { access_token: 'tok', business: null, payment_accounts: accounts, pricing: { total: 2480 } } }));
    render(<PurchaseModal item={{ id: P, title: 'Cotton dress', price: 2400 }} seller={seller} onClose={() => {}} />);
    fireEvent.click(await screen.findByRole('radio', { name: 'M' }));
    fireEvent.click(screen.getByRole('radio', { name: /Delivery: Bole/ }));
    await screen.findByTestId('checkout-price');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Abebe' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911223344' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'abebe@example.test' } });
    const place = screen.getByRole('button', { name: /Place order/ });
    expect(place).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Delivery address'), { target: { value: 'Bole, near Edna Mall' } });
    fireEvent.click(screen.getByRole('button', { name: /Place order · 2,480 ETB/ }));

    await screen.findByText('Order placed');
    expect(client.post).toHaveBeenCalledWith('/api/direct-orders', expect.objectContaining({
      product_id: P, variant_id: 'v-m', delivery_method: 'delivery', delivery_zone_id: 'z1', delivery_address: 'Bole, near Edna Mall',
    }), { headers: { 'Idempotency-Key': expect.stringMatching(/^[A-Za-z0-9._:-]{32,128}$/) } });
  });

  it('checks out a whole cart from one shop as one order', async () => {
    client.get.mockResolvedValue({ data: { ...info, options: [], delivery: null } });
    client.post.mockImplementation(async (url: string) => (url.endsWith('/quote')
      ? { data: quote({ subtotal: 2680, delivery_method: null, delivery_fee: 0, total: 2680 }) }
      : { data: { access_token: 'tok', business: null, payment_accounts: accounts, pricing: { total: 2680 } } }));
    const items = [{ product_id: P, title: 'Teff flour 5 kg', quantity: 2 }, { product_id: '1b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10', title: 'Cooking oil 3 L', quantity: 1 }];
    render(<PurchaseModal item={{ title: '2 items' }} cartItems={items} seller={seller} onClose={() => {}} />);
    expect(await screen.findByTestId('checkout-cart-lines')).toHaveTextContent('2× Teff flour 5 kg');
    expect(await screen.findByTestId('checkout-price')).toHaveTextContent('2,680 ETB');
    // The quantity box is per item in the cart, not here.
    expect(screen.queryByLabelText('Quantity')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Abebe' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911223344' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'abebe@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: /Place order/ }));
    await screen.findByText('Order placed');
    expect(client.post).toHaveBeenCalledWith('/api/direct-orders/cart', expect.objectContaining({
      items: [{ product_id: P, quantity: 2, variant_id: undefined }, { product_id: '1b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10', quantity: 1, variant_id: undefined }],
    }), { headers: { 'Idempotency-Key': expect.stringMatching(/^[A-Za-z0-9._:-]{32,128}$/) } });
  });
});
