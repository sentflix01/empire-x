/**
 * Appointment booking for visitors (Health & Medical audit 2026-11-28, F-003):
 * the booking section opens a real booking when the business lists bookable
 * services; a guest picks a free time and books; the form asks for no medical
 * details; a time taken meanwhile is refreshed with a message.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));

import BookingSectionAction from '@/components/appointments/BookingSectionAction';

const service = { id: 's1', business_id: 'b1', name: 'General consultation', description: null, duration_minutes: 30, buffer_minutes: 0, price: 800, currency: 'ETB', capacity: 1, active: true };
const slot = (h: string) => ({ starts_at: `2026-12-02T${h}:00.000Z`, ends_at: `2026-12-02T${h}:30.000Z` });

beforeEach(() => { http.get.mockReset(); http.post.mockReset(); });

function routes(services = [service]) {
  http.get.mockImplementation(async (url: string) => (url.endsWith('/services')
    ? { data: { enabled: true, services } }
    : { data: { slots: [slot('06'), slot('07')] } }));
}

describe('booking section', () => {
  it('falls back to a request message when the business lists no bookable services', async () => {
    routes([]);
    const onRequest = vi.fn();
    render(<BookingSectionAction businessId="b1" label="Book a time" color="#0f766e" onRequest={onRequest} />);
    const btn = await screen.findByTestId('request-booking');
    fireEvent.click(btn);
    expect(onRequest).toHaveBeenCalled();
  });

  it('never books from the Studio preview', async () => {
    routes();
    render(<BookingSectionAction businessId="b1" label="Book a time" color="#0f766e" preview />);
    expect(await screen.findByText('Book a time')).toBeInTheDocument();
    expect(http.get).not.toHaveBeenCalled();
  });

  it('lets a guest pick a free time and book, with no medical details asked', async () => {
    routes();
    http.post.mockResolvedValue({ data: { access_token: 'tok123', order: { id: 'o1' } } });
    render(<BookingSectionAction businessId="b1" businessName="Selam Clinic" label="Book a time" color="#0f766e" />);
    fireEvent.click(await screen.findByTestId('book-appointment'));
    const slots = await screen.findByTestId('slot-list');
    expect(slots.querySelectorAll('button')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    fireEvent.click(slots.querySelectorAll('button')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByText(/don.t include medical details/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Abebe' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911223344' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'abebe@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Book this time' }));

    expect(await screen.findByRole('link', { name: 'Open my booking' })).toHaveAttribute('href', '/order/tok123');
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/appointments', expect.objectContaining({
      service_id: 's1', starts_at: slot('06').starts_at, buyer_name: 'Abebe',
    }));
  });

  it('refreshes the free times when the chosen one was just taken', async () => {
    routes();
    http.post.mockRejectedValue({ error: 'That time was just taken. Please choose another.', code: 'SLOT_TAKEN' });
    render(<BookingSectionAction businessId="b1" label="Book a time" color="#0f766e" />);
    fireEvent.click(await screen.findByTestId('book-appointment'));
    fireEvent.click((await screen.findByTestId('slot-list')).querySelectorAll('button')[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Abebe' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911223344' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'abebe@example.test' } });
    const before = http.get.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Book this time' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('just taken');
    await waitFor(() => expect(http.get.mock.calls.length).toBeGreaterThan(before));
    expect(screen.getByTestId('slot-list')).toBeInTheDocument();
  });
});
