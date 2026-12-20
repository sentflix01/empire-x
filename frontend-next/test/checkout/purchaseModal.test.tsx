/**
 * The Buy view: it covers the whole screen (rendered into <body>, not the
 * page column), and website items that are not catalogue products are
 * requested, with the seller setting the price.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import '@/lib/i18n';

const client = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: client }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: nav.push }), usePathname: () => '/products/p1' }));
const messaging = vi.hoisted(() => ({ findOrCreateConversation: vi.fn() }));
vi.mock('@/lib/messaging', () => messaging);

import PurchaseModal, { newIdempotencyKey } from '@/components/checkout/PurchaseModal';

const seller = { user_id: 'seller-1', business_name: 'Electronics Appliances' };
const accounts = [{ id: 'a1', method: 'mobile_money', provider_name: 'telebirr', account_name: 'Shop', account_number: '0911', instructions: null }];

function fillContact() {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Abebe' } });
  fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911223344' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'abebe@example.test' } });
}

describe('PurchaseModal', () => {
  beforeEach(() => { client.get.mockReset(); client.post.mockReset(); document.body.style.overflow = ''; });

  it('opens over the whole screen, outside the page that opened it', async () => {
    client.get.mockResolvedValue({ data: { business: null, payment_accounts: [] } });
    const { container } = render(
      <div style={{ transform: 'scale(1)' }}>
        <PurchaseModal item={{ title: 'Consultation', listed_price: 'Free' }} seller={seller} businessId="biz-1" onClose={() => {}} />
      </div>,
    );
    const dialog = await screen.findByRole('dialog');
    expect(container.contains(dialog)).toBe(false);
    // The backdrop (role="presentation") holds the dialog and is portalled to <body>.
    expect(dialog.parentElement?.getAttribute('role')).toBe('presentation');
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('closes on Escape and on a click outside the box', async () => {
    client.get.mockResolvedValue({ data: { business: null, payment_accounts: [] } });
    const onClose = vi.fn();
    render(<PurchaseModal item={{ title: 'Consultation' }} seller={seller} onClose={onClose} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    const dialog = await screen.findByRole('dialog');
    fireEvent.mouseDown(dialog); // inside the box: stays open
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.mouseDown(dialog.parentElement!); // the backdrop
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('requests a website item from a business page and links to the request', async () => {
    client.get.mockResolvedValue({ data: { business: { business_name: 'Electronics Appliances' }, payment_accounts: [] } });
    client.post.mockResolvedValue({ data: { access_token: 'tok123', business: null, payment_accounts: accounts } });
    render(<PurchaseModal item={{ title: 'Delivery', listed_price: 'From $3' }} seller={seller} businessId="biz-1" onClose={() => {}} />);

    expect(await screen.findByRole('heading', { name: 'Request to order' })).toBeTruthy();
    expect(screen.getByText(/Listed: From \$3/)).toBeTruthy();
    await waitFor(() => expect(client.get).toHaveBeenCalledWith('/api/direct-orders/checkout-info?business_id=biz-1'));
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fillContact();
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));

    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/api/direct-orders/requests', expect.objectContaining({
      business_id: 'biz-1', item_title: 'Delivery', quantity: 2, buyer_name: 'Abebe', buyer_phone: '+251911223344', buyer_email: 'abebe@example.test',
    })));
    expect(await screen.findByRole('heading', { name: 'Request sent' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open my request' }).getAttribute('href')).toBe('/order/tok123');
  });

  it("fills the buyer's name and email when their account loads after the sheet opened", async () => {
    // CI flake on e2e/buy-normal-product: Buy now was tapped before the account loaded, the
    // fields stayed empty, and Place order stayed disabled.
    client.get.mockImplementation(async (url: string) => (url.startsWith('/api/products/')
      ? { data: { id: 'prod-1', title: 'Fridge', price: 100, currency: 'ETB', status: 'active' } }
      : { data: { business: null, payment_accounts: accounts } }));
    const props = { item: { id: 'prod-1', title: 'Fridge', price: 100 }, seller, onClose: () => {} };
    const { rerender } = render(<PurchaseModal {...props} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('');
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'typed@example.test' } });

    rerender(<PurchaseModal {...props} buyer={{ id: 'u1', full_name: 'Abebe Kebede', email: 'abebe@example.test' }} />);
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Abebe Kebede');
    // What the buyer typed is kept.
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('typed@example.test');
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911223344' } });
    expect(screen.getByRole('button', { name: /Place order/ })).not.toBeDisabled();
  });

  it('falls back to the seller when the page has no business id', async () => {
    client.get.mockResolvedValue({ data: { business: null, payment_accounts: [] } });
    render(<PurchaseModal item={{ title: 'Consultation' }} seller={seller} onClose={() => {}} />);
    await waitFor(() => expect(client.get).toHaveBeenCalledWith('/api/direct-orders/checkout-info?seller_id=seller-1'));
  });

  it('still buys catalogue products directly', async () => {
    client.get.mockImplementation(async (url: string) => (url.startsWith('/api/products/')
      ? { data: { id: 'prod-1', title: 'Fridge', price: 100, currency: 'ETB', status: 'active' } }
      : { data: { business: null, payment_accounts: accounts } }));
    client.post.mockResolvedValue({ data: { access_token: 'tok9', business: null, payment_accounts: accounts } });
    render(<PurchaseModal item={{ id: 'prod-1', title: 'Fridge', price: 100 }} seller={seller} onClose={() => {}} />);
    expect(await screen.findByRole('heading', { name: 'Buy' })).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    fillContact();
    fireEvent.click(screen.getByRole('button', { name: /Place order/ }));
    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/api/direct-orders', expect.objectContaining({ product_id: 'prod-1', quantity: 1 }), expect.objectContaining({ headers: expect.any(Object) })));
  });

  // Audit NB-047: a resend of the same order reuses its Idempotency-Key, so the API
  // returns the first order instead of creating a second one.
  it('sends one Idempotency-Key per order attempt and reuses it on a retry', async () => {
    client.get.mockImplementation(async (url: string) => (url.startsWith('/api/products/')
      ? { data: { id: 'prod-1', title: 'Fridge', price: 100, currency: 'ETB', status: 'active' } }
      : { data: { business: null, payment_accounts: accounts } }));
    client.post.mockRejectedValueOnce({ error: 'Network Error' })
      .mockResolvedValueOnce({ data: { access_token: null, business: null, payment_accounts: accounts } });
    render(<PurchaseModal item={{ id: 'prod-1', title: 'Fridge', price: 100 }} seller={seller} onClose={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    fillContact();
    fireEvent.click(screen.getByRole('button', { name: /Place order/ }));
    await waitFor(() => expect(client.post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('button', { name: /Place order/ })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: /Place order/ }));
    await waitFor(() => expect(client.post).toHaveBeenCalledTimes(2));

    const keys = client.post.mock.calls.map((call) => (call[2] as { headers: Record<string, string> }).headers['Idempotency-Key']);
    // A guest (no buyer here) needs a key of at least 32 characters (decision 9).
    expect(keys[0]).toMatch(/^[A-Za-z0-9._:-]{32,128}$/);
    expect(keys[1]).toBe(keys[0]);
    // A replay of an order made before links were derived carries no link: the buyer opens it from Orders.
    expect((await screen.findByRole('link', { name: 'Open my order' })).getAttribute('href')).toBe('/orders');
  });

  it('shows a linked product as it is now, not the price written on the card', async () => {
    client.get.mockImplementation(async (url: string) => (url.startsWith('/api/products/')
      ? { data: { id: 'prod-2', title: 'Fridge 300L', price: 25000, currency: 'ETB', status: 'active' } }
      : { data: { business: null, payment_accounts: accounts } }));
    render(<PurchaseModal item={{ id: 'prod-2', title: 'Fridge (card)', price: 20000 }} seller={seller} onClose={() => {}} />);
    expect(await screen.findByText('Fridge 300L')).toBeTruthy();
    expect(screen.getByText('25,000 ETB each')).toBeTruthy();
  });

  it('says so when a linked product is no longer for sale', async () => {
    client.get.mockImplementation(async (url: string) => (url.startsWith('/api/products/')
      ? { data: { id: 'prod-3', title: 'Old TV', price: 1, status: 'sold_out' } }
      : { data: { business: null, payment_accounts: accounts } }));
    render(<PurchaseModal item={{ id: 'prod-3', title: 'Old TV' }} seller={seller} onClose={() => {}} />);
    expect(await screen.findByText(/no longer available/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  });

  describe('when the seller has no payment method yet (audit UX-08)', () => {
    const noAccounts = (url: string) => Promise.resolve(url.startsWith('/api/products/')
      ? { data: { title: 'Beans', price: 120, currency: 'ETB', status: 'active' } }
      : { data: { business: { id: 'biz-1', business_name: 'Abebe Coffee' }, payment_accounts: [] } });

    it('lets a signed-in buyer message the seller instead of a dead end', async () => {
      client.get.mockImplementation(noAccounts);
      messaging.findOrCreateConversation.mockResolvedValue({ id: 'conv-9' });
      const onClose = vi.fn();
      render(<PurchaseModal item={{ id: 'p1', title: 'Beans', price: 120 }} seller={seller} buyer={{ id: 'buyer-1' }} onClose={onClose} />);

      expect(await screen.findByText(/hasn't added a way to pay yet/)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Message Abebe Coffee' }));
      await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/messages/conv-9'));
      expect(messaging.findOrCreateConversation).toHaveBeenCalledWith({ id: 'buyer-1' }, 'seller-1', 'Abebe Coffee');
      expect(onClose).toHaveBeenCalled();
    });

    it('asks a guest to sign in first and brings them back', async () => {
      client.get.mockImplementation(noAccounts);
      render(<PurchaseModal item={{ id: 'p1', title: 'Beans', price: 120 }} seller={seller} onClose={() => {}} />);
      const link = await screen.findByRole('link', { name: 'Sign in to message Abebe Coffee' });
      expect(link.getAttribute('href')).toBe('/login?return=%2Fproducts%2Fp1');
    });

    it('sends the seller to add a payment method on their own product', async () => {
      client.get.mockImplementation(noAccounts);
      render(<PurchaseModal item={{ id: 'p1', title: 'Beans', price: 120 }} seller={seller} buyer={{ id: 'seller-1' }} onClose={() => {}} />);
      const link = await screen.findByRole('link', { name: 'Add a payment method' });
      expect(link.getAttribute('href')).toBe('/business/edit?id=biz-1');
    });
  });

  it('makes Idempotency-Keys long enough for guests, with or without crypto.randomUUID', () => {
    expect(newIdempotencyKey()).toMatch(/^[A-Za-z0-9._:-]{32,128}$/);
    const original = crypto.randomUUID;
    try {
      Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
      expect(newIdempotencyKey()).toMatch(/^[0-9a-f]{64}$/);
    } finally {
      Object.defineProperty(crypto, 'randomUUID', { value: original, configurable: true });
    }
  });
});
