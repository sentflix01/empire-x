/** What an order is made of: items, option, discount and delivery (audit 2026-11-27). */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

const client = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: client }));

import OrderBreakdown from '@/components/orders/OrderBreakdown';

describe('OrderBreakdown', () => {
  it('shows nothing extra for an older one-item order', () => {
    const { container } = render(<OrderBreakdown order={{ id: 'o1', item_count: 1 }} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the option, discount and delivery fee', () => {
    render(<OrderBreakdown order={{ id: 'o1', currency: 'ETB', item_count: 1, variant_label: 'Size: M', subtotal: '2400', discount_amount: '360', coupon_code: 'NEW15', delivery_method: 'delivery', delivery_zone_name: 'Bole', delivery_fee: '80' }} />);
    const box = screen.getByTestId('order-breakdown');
    expect(box).toHaveTextContent('Option: Size: M');
    expect(box).toHaveTextContent('Discount (NEW15)−360 ETB');
    expect(box).toHaveTextContent('Delivery to Bole80 ETB');
  });

  it('loads a cart order\'s items when asked', async () => {
    client.get.mockResolvedValue({ data: { items: [{ title: 'Teff flour', quantity: 2, line_total: 1900 }, { title: 'Oil', quantity: 1, line_total: 780 }] } });
    render(<OrderBreakdown order={{ id: 'o9', item_count: 2, delivery_method: 'pickup', subtotal: 2680 }} loadItems />);
    fireEvent.click(screen.getByRole('button', { name: 'Show 2 items' }));
    expect(await screen.findByText('2× Teff flour')).toBeInTheDocument();
    expect(client.get).toHaveBeenCalledWith('/api/direct-orders/o9/items');
  });
});
