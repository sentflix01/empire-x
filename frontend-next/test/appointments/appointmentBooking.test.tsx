/**
 * Appointment booking for visitors (Health & Medical audit 2026-11-28, F-003):
 * the booking section opens a real booking when the business lists bookable
 * services; a guest picks a free time and books; the form asks for no medical
 * details; a time taken meanwhile is refreshed with a message.
 *
 * Beauty & Personal Care audit (builder A): a guest goes to the contact
 * details instead of a sign-in wall when nothing is bookable (F-010); the
 * visitor picks a stylist or anyone (F-003); a deposit or "pay at the visit"
 * is shown before booking (F-004); a service card books that service (F-007).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
const auth = vi.hoisted(() => ({ user: null as null | { id: string } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: auth.user }) }));

import '@/lib/i18n'; // real English wording, so placeholders are filled and missing keys show
import BookingSectionAction from '@/components/appointments/BookingSectionAction';
import ServiceCardBook from '@/components/appointments/ServiceCardBook';
import { __resetBookableServicesCache } from '@/lib/useBookableServices';

const service = { id: 's1', business_id: 'b1', name: 'General consultation', description: null, duration_minutes: 30, buffer_minutes: 0, price: 800, currency: 'ETB', capacity: 1, active: true };
const slot = (h: string) => ({ starts_at: `2026-12-02T${h}:00.000Z`, ends_at: `2026-12-02T${h}:30.000Z` });

beforeEach(() => { http.get.mockReset(); http.post.mockReset(); auth.user = null; __resetBookableServicesCache(); });

function routes(services = [service]) {
  http.get.mockImplementation(async (url: string) => (url.endsWith('/services')
    ? { data: { enabled: true, services } }
    : { data: { slots: [slot('06'), slot('07')] } }));
}

describe('booking section', () => {
  it('falls back to a request message for a signed-in visitor when nothing is bookable', async () => {
    routes([]);
    auth.user = { id: 'u1' };
    const onRequest = vi.fn();
    render(<BookingSectionAction businessId="b1" label="Book a time" color="#0f766e" onRequest={onRequest} />);
    const btn = await screen.findByTestId('request-booking');
    fireEvent.click(btn);
    expect(onRequest).toHaveBeenCalled();
  });

  it('sends a guest to the contact details instead of a sign-in wall when nothing is bookable (F-010)', async () => {
    routes([]);
    render(<BookingSectionAction businessId="b1" label="Book a time" color="#0f766e" onRequest={vi.fn()} />);
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    expect(await screen.findByTestId('booking-contact')).toHaveAttribute('href', '#section-contact');
    expect(screen.queryByTestId('request-booking')).toBeNull();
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

describe('salons (Beauty audit)', () => {
  const salonService = { ...service, id: 's2', name: 'Box braids', price: 1500, deposit_amount: 300, deposit_hold_hours: 3,
    staff: [{ id: 'p1', display_name: 'Hana' }, { id: 'p2', display_name: 'Meron' }] };

  it('lets the visitor pick a stylist, shows the deposit, and books with that stylist', async () => {
    routes([salonService]);
    http.post.mockResolvedValue({ data: { access_token: 'tok9', order: { id: 'o9', staff_name: 'Meron' } } });
    render(<BookingSectionAction businessId="b1" label="Book a time" color="#0f766e" />);
    fireEvent.click(await screen.findByTestId('book-appointment'));
    const people = await screen.findAllByTestId('staff-choice');
    expect(people.map((b) => b.textContent)).toEqual(['Anyone available', 'Hana', 'Meron']);
    fireEvent.click(people[2]);
    await waitFor(() => expect(http.get).toHaveBeenCalledWith(expect.stringContaining('/services/s2/slots'), { params: expect.objectContaining({ staff_id: 'p2' }) }));
    fireEvent.click((await screen.findByTestId('slot-list')).querySelectorAll('button')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByTestId('appointment-payment')).toHaveTextContent('Deposit 300 ETB');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Selam' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911223344' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'selam@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Book this time' }));
    expect(await screen.findByText('You are booked with Meron.')).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/appointments', expect.objectContaining({ service_id: 's2', staff_id: 'p2' }));
  });

  it('says "pay at the visit" when there is no deposit, and sends no stylist when there is no team', async () => {
    routes();
    http.post.mockResolvedValue({ data: { access_token: 't', order: { id: 'o' } } });
    render(<BookingSectionAction businessId="b1" label="Book a time" color="#0f766e" />);
    fireEvent.click(await screen.findByTestId('book-appointment'));
    expect(screen.queryByTestId('staff-choice')).toBeNull();
    fireEvent.click((await screen.findByTestId('slot-list')).querySelectorAll('button')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByTestId('appointment-payment')).toHaveTextContent('You pay at the visit.');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911223344' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Book this time' }));
    await screen.findByRole('link', { name: 'Open my booking' });
    expect(http.post.mock.calls[0][1]).not.toHaveProperty('staff_id');
  });

  it('a service card books that service; other cards keep their own buttons (F-007)', async () => {
    routes([salonService]);
    render(
      <>
        <ServiceCardBook businessId="b1" itemName="box  BRAIDS" price="From 1,500 ETB"><button>Buy Now</button></ServiceCardBook>
        <ServiceCardBook businessId="b1" itemName="Wash and blow-dry" price="From 400 ETB"><button>Buy Now</button></ServiceCardBook>
      </>,
    );
    const book = await screen.findByTestId('service-card-book');
    expect(screen.getAllByRole('button', { name: 'Buy Now' })).toHaveLength(1);
    fireEvent.click(book);
    expect(await screen.findAllByTestId('staff-choice')).toHaveLength(3);
    expect(http.get.mock.calls.filter((call: unknown[]) => String(call[0]).endsWith('/services'))).toHaveLength(1);
  });

  it('the Studio preview shows the same "Book" but opens nothing', async () => {
    routes([salonService]);
    render(<ServiceCardBook businessId="b1" itemName="Box braids" price="From 1,500 ETB" preview><button>Request</button></ServiceCardBook>);
    const book = await screen.findByTestId('service-card-book');
    expect(screen.queryByRole('button', { name: 'Request' })).toBeNull();
    fireEvent.click(book);
    expect(screen.queryByTestId('staff-choice')).toBeNull();
  });
});
