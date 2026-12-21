/**
 * Food & Beverage on the website (audit F-002, F-004 to F-008), builder A:
 * dish labels and the fasting filter, the 18+ note, adding several dishes to
 * one basket and ordering with pickup and a ready time, "From" prices staying
 * a request, the Studio preview never ordering, catering requests, and the
 * number of people for a table.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));

import '@/lib/i18n';
import { MenuSection } from '@/components/showroom/NewPieces';
import CateringSection from '@/components/food/CateringSection';
import AppointmentSheet from '@/components/appointments/AppointmentSheet';

const menu = { type: 'menu', menuTitle: 'Menu', dishes: [
  { category: 'Mains', name: 'Special kitfo', price: '420 ETB', tags: ['Contains dairy'] },
  { category: 'Fasting', name: 'Shiro', price: '180 ETB', tags: ['Fasting (vegan)'] },
  { category: 'Drinks', name: 'Tej', price: '200 ETB', tags: ['Alcohol 18+'] },
  { category: 'Cakes', name: 'Birthday cake', price: 'From 1,200 ETB' },
] };
const times = ['2026-12-01T07:30:00.000Z', '2026-12-01T07:45:00.000Z'];

beforeEach(() => {
  http.get.mockReset(); http.post.mockReset();
  http.get.mockImplementation(async (url: string) => (url.includes('checkout-info')
    ? { data: { features: { delivery: true }, delivery: { pickup: true, zones: [{ id: 'z1', name: 'Piassa', fee: 60, free_over: null, eta_text: null }] } } }
    : { data: { times, prep_minutes: 30 } }));
  http.post.mockImplementation(async (url: string, body: { items: Array<{ quantity: number }> }) => (url.endsWith('/menu/quote')
    ? { data: { subtotal: 1020, delivery_fee: 0, discount: 0, total: 1020, currency: 'ETB' } }
    : url.endsWith('/menu') ? { data: { access_token: 'mtok', order: { id: 'o1' }, body } } : { data: { access_token: 'ctok' } }));
});

describe('menu on the website', () => {
  it('shows labels, filters fasting dishes and notes 18+ for alcohol', () => {
    render(<MenuSection s={menu} sectionIndex={0} themeColor="#7c2d12" showroomId="site-1" />);
    expect(screen.getAllByTestId('dish-tag').map((t) => t.textContent)).toEqual(['Contains dairy', 'Fasting (vegan)', 'Alcohol 18+']);
    expect(screen.getByTestId('alcohol-note')).toHaveTextContent('18 and over');
    fireEvent.click(screen.getByTestId('fasting-filter'));
    expect(screen.queryByText('Special kitfo')).toBeNull();
    expect(screen.getByText('Shiro')).toBeInTheDocument();
  });

  it('adds several dishes to one basket and places one order with pickup and a ready time', async () => {
    const onBuy = vi.fn();
    render(<MenuSection s={menu} sectionIndex={0} themeColor="#7c2d12" showroomId="site-1" onBuy={onBuy} />);
    // "From" prices keep the request; fixed prices get Add.
    expect(screen.getAllByTestId('menu-add')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Order' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Special kitfo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Special kitfo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Shiro' }));
    expect(screen.getByTestId('menu-basket-bar')).toHaveTextContent('View order · 3 items1,020 ETB');
    fireEvent.click(screen.getByTestId('menu-basket-bar'));
    const sheet = await screen.findByTestId('menu-order-sheet');
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Pickup' }));
    expect(await within(sheet).findByTestId('ready-time')).toHaveValue(times[0]);
    fireEvent.change(within(sheet).getByLabelText('Name'), { target: { value: 'Abebe' } });
    fireEvent.change(within(sheet).getByLabelText('Phone'), { target: { value: '+251911223344' } });
    fireEvent.change(within(sheet).getByLabelText('Email'), { target: { value: 'abebe@example.test' } });
    expect(await within(sheet).findByTestId('menu-quote')).toHaveTextContent('Total1,020 ETB');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Place order' }));
    expect(await within(sheet).findByRole('link', { name: 'Open my order' })).toHaveAttribute('href', '/order/mtok');
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/menu', expect.objectContaining({
      showroom_id: 'site-1', delivery_method: 'pickup', ready_at: times[0],
      items: [{ dish: 'Special kitfo', group: 'Mains', quantity: 2 }, { dish: 'Shiro', group: 'Fasting', quantity: 1 }],
    }));
  });

  it('a delivery order asks for the address', async () => {
    render(<MenuSection s={menu} sectionIndex={0} themeColor="#7c2d12" showroomId="site-1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Shiro' }));
    fireEvent.click(screen.getByTestId('menu-basket-bar'));
    const sheet = await screen.findByTestId('menu-order-sheet');
    fireEvent.click(await within(sheet).findByRole('radio', { name: /Delivery to Piassa/ }));
    expect(within(sheet).getByLabelText('Delivery address')).toBeInTheDocument();
  });

  it('applies the shop\'s code, and refreshes the times when the chosen one has passed (review 2026-11-29)', async () => {
    let calls = 0;
    http.post.mockImplementation(async (url: string, body: { coupon_code?: string }) => {
      if (url.endsWith('/menu/quote')) return { data: { subtotal: 180, delivery_fee: 0, discount: body.coupon_code ? 27 : 0, total: body.coupon_code ? 153 : 180, currency: 'ETB' } };
      calls += 1;
      throw { error: 'That time is not available; choose another', code: 'READY_TIME_INVALID' };
    });
    render(<MenuSection s={menu} sectionIndex={0} themeColor="#7c2d12" showroomId="site-1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Shiro' }));
    fireEvent.click(screen.getByTestId('menu-basket-bar'));
    const sheet = await screen.findByTestId('menu-order-sheet');
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Pickup' }));
    fireEvent.change(within(sheet).getByLabelText('Code (optional)'), { target: { value: 'new15' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Apply' }));
    expect(await within(sheet).findByText('Discount (NEW15)')).toBeInTheDocument();
    fireEvent.change(within(sheet).getByLabelText('Name'), { target: { value: 'A' } });
    fireEvent.change(within(sheet).getByLabelText('Phone'), { target: { value: '+251911223344' } });
    fireEvent.change(within(sheet).getByLabelText('Email'), { target: { value: 'a@example.test' } });
    const timesBefore = http.get.mock.calls.filter((call: unknown[]) => String(call[0]).includes('/menu/times')).length;
    fireEvent.click(within(sheet).getByRole('button', { name: 'Place order' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('choose another');
    await waitFor(() => expect(http.get.mock.calls.filter((call: unknown[]) => String(call[0]).includes('/menu/times')).length).toBeGreaterThan(timesBefore));
    expect(calls).toBe(1);
  });

  it('the Studio preview never orders', () => {
    render(<MenuSection s={menu} sectionIndex={0} themeColor="#7c2d12" showroomId="site-1" preview />);
    expect(screen.queryByTestId('menu-add')).toBeNull();
  });
});

describe('catering request', () => {
  it('sends the date, guests and what is wanted', async () => {
    render(<CateringSection showroomId="site-1" themeColor="#14532d" sectionIndex={2} />);
    const form = screen.getByTestId('catering-form');
    // A future date in Addis Ababa time (UTC+3): the form's min is today there, so a fixed date goes stale.
    const eventDate = new Date(Date.now() + 3 * 3_600_000 + 30 * 86_400_000).toISOString().slice(0, 10);
    fireEvent.change(within(form).getByLabelText('Event date'), { target: { value: eventDate } });
    fireEvent.change(within(form).getByLabelText('Number of guests'), { target: { value: '120' } });
    fireEvent.change(within(form).getByLabelText('What would you like?'), { target: { value: 'Wedding buffet' } });
    fireEvent.change(within(form).getByLabelText('Name'), { target: { value: 'Selam' } });
    fireEvent.change(within(form).getByLabelText('Phone'), { target: { value: '+251911223344' } });
    fireEvent.change(within(form).getByLabelText('Email'), { target: { value: 'selam@example.test' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText('Request sent')).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/catering', expect.objectContaining({ showroom_id: 'site-1', event_date: eventDate, guest_count: 120 }));
  });
});

describe('table booking', () => {
  it('asks how many people and sends it; a free table says free', async () => {
    http.get.mockResolvedValue({ data: { slots: [{ starts_at: '2026-12-02T16:00:00.000Z', ends_at: '2026-12-02T17:30:00.000Z' }] } });
    http.post.mockResolvedValue({ data: { access_token: 't', order: { id: 'o' } } });
    const table = { id: 't1', business_id: 'b1', name: 'Table reservation', description: null, duration_minutes: 90, buffer_minutes: 0, price: null, currency: 'ETB', capacity: 20, active: true, is_free: true };
    render(<AppointmentSheet businessId="b1" services={[table]} onClose={() => {}} />);
    fireEvent.change(screen.getByTestId('party-size'), { target: { value: '4' } });
    await waitFor(() => expect(http.get).toHaveBeenLastCalledWith(expect.stringContaining('/slots'), { params: expect.objectContaining({ party: '4' }) }));
    fireEvent.click((await screen.findByTestId('slot-list')).querySelector('button')!);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText(/4 people · free/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911223344' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Book this time' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/appointments', expect.objectContaining({ party_size: 4 })));
  });
});
