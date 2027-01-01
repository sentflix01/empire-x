/**
 * Owner screens (review 2026-11-29): removing a team member, a service or a
 * gift offer that already has bookings or sales hides it instead of deleting
 * it, and the owner can bring it back.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import '@/lib/i18n';
import AppointmentSetupManager from '@/components/appointments/AppointmentSetupManager';
import GiftManager from '@/components/gifts/GiftManager';

const svc = { id: 's1', business_id: 'b1', name: 'Box braids', description: null, duration_minutes: 60, buffer_minutes: 0, price: 1500, currency: 'ETB', capacity: 1, active: true };
const hana = { id: 'p1', display_name: 'Hana', active: true, sort_order: 0, service_ids: ['s1'], rules: [] };

beforeEach(() => {
  for (const f of Object.values(http)) f.mockReset();
  http.get.mockImplementation(async (url: string) => {
    if (url.endsWith('/services')) return { data: { enabled: true, services: [svc] } };
    if (url.endsWith('/availability')) return { data: { parallel: 1, rules: [], blocks: [] } };
    if (url.endsWith('/staff')) return { data: { staff: [hana] } };
    if (url.endsWith('/gift-offers')) return { data: { enabled: true, offers: [{ id: 'g1', kind: 'gift_card', name: 'Gift card', price: 500, currency: 'ETB', value: 500, visits: null, active: true, valid_days: 365 }] } };
    return { data: { codes: [] } };
  });
  http.delete.mockResolvedValue({ data: { success: true, hidden: true } });
});

describe('restoring what was hidden', () => {
  it('a team member and a service with bookings can be brought back', async () => {
    http.put.mockImplementation(async (url: string) => (url.includes('/staff/')
      ? { data: { staff: { ...hana, active: true } } } : { data: { service: { ...svc, active: true } } }));
    render(<AppointmentSetupManager businessId="b1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Hana' }));
    const removed = await screen.findByTestId('staff-removed');
    fireEvent.click(removed.querySelector('button')!);
    await waitFor(() => expect(screen.queryByTestId('staff-removed')).toBeNull());
    expect(http.put).toHaveBeenCalledWith('/api/businesses/b1/staff/p1', { active: true });

    fireEvent.click(screen.getByRole('button', { name: 'Remove Box braids' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Show again' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/api/businesses/b1/services/s1', { active: true }));
    expect(await screen.findByRole('button', { name: 'Remove Box braids' })).toBeInTheDocument();
  });

  it('a sold gift offer can be offered again', async () => {
    http.put.mockResolvedValue({ data: { offer: { id: 'g1', kind: 'gift_card', name: 'Gift card', price: 500, currency: 'ETB', value: 500, visits: null, active: true, valid_days: 365 } } });
    render(<GiftManager businessId="b1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Gift card' }));
    fireEvent.click((await screen.findByTestId('gift-offers-hidden')).querySelector('button')!);
    await waitFor(() => expect(screen.queryByTestId('gift-offers-hidden')).toBeNull());
    expect(http.put).toHaveBeenCalledWith('/api/businesses/b1/gift-offers/g1', { active: true });
  });
});
