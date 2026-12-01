/**
 * Checkout and orders follow the chosen language, while the values saved for
 * the seller (delivery steps, return reasons) stay in English.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import i18n from '@/lib/i18n';

const client = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: client }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'seller-1' } }) }));
vi.mock('@/lib/messaging', () => ({ useStartChat: () => vi.fn() }));

import { DeliveryTimeline } from '@/views/Orders';

beforeEach(() => { client.get.mockReset(); client.post.mockReset(); });
afterEach(async () => { i18n.removeResourceBundle('am', 'translation'); await i18n.changeLanguage('en'); });

describe('orders language', () => {
  it('shows delivery steps translated but saves the English step', async () => {
    i18n.addResourceBundle('am', 'translation', { orders: { step: { packed: 'ታሽጓል', delivered: 'ደርሷል' }, addUpdate: 'ዝርዝር ጨምር', save: 'አስቀምጥ' } }, true, true);
    await i18n.changeLanguage('am');
    client.get.mockResolvedValue({ data: [{ id: 'd1', status: 'Packed', created_at: new Date().toISOString() }] });
    client.post.mockResolvedValue({ data: { id: 'd2', status: 'Delivered', created_at: new Date().toISOString() } });
    render(<DeliveryTimeline orderId="o1" isSeller />);
    expect(await screen.findAllByText('ታሽጓል')).not.toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /ዝርዝር ጨምር/ }));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Delivered' } });
    expect(screen.getByRole('option', { name: 'ደርሷል' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'አስቀምጥ' }));
    await vi.waitFor(() => expect(client.post).toHaveBeenCalledWith('/api/delivery', expect.objectContaining({ status: 'Delivered' })));
  });
});
