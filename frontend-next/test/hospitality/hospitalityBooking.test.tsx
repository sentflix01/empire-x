/**
 * Hospitality & Tourism on the website (audit note/2026-12-04-hospitality-tourism-audit,
 * F-002 to F-006, F-008), builder A: tours with departure dates and seats,
 * vehicles rented by the day, the stay rules before booking, the venue
 * "Check a date" request, fixed start times, and the tourism publish rules.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

import '@/lib/i18n';
import ToursSection from '@/components/tours/ToursSection';
import RoomsSection from '@/components/rooms/RoomsSection';
import BookingSheet from '@/components/rooms/BookingSheet';
import CateringSection from '@/components/food/CateringSection';
import RequestPricing from '@/components/orders/RequestPricing';
import { parseStartTimes } from '@/components/appointments/AppointmentSetupManager';
import { riskyPhrases, topicsFor } from '@/lib/contentRules';
import { guideBySlug } from '@/lib/sellerGuide';
import { addDays, todayDay } from '@/lib/roomDates';

const d1 = addDays(todayDay(), 10);
const d2 = addDays(todayDay(), 24);
const tour = {
  id: 't1', business_id: 'b1', name: '4-day Simien trek', description: 'Camps and mules', itinerary: 'Day 1: Debark', included: 'Guide, park fees',
  not_included: 'Tips', photo_url: null, days: 4, price_per_person: 18000, currency: 'ETB', active: true,
  departures: [{ id: 'dep1', start_date: d1, seats_left: 3 }, { id: 'dep2', start_date: d2, seats_left: 0 }],
};
const car = { id: 'v1', business_id: 'b1', kind: 'vehicle' as const, name: 'Land Cruiser with driver', description: null, photo_url: null, price_per_night: 6500, currency: 'ETB', max_guests: 7, units: 2, active: true };
const room = { ...car, id: 'r1', kind: 'room' as const, name: 'Double room', price_per_night: 2400, max_guests: 2 };

beforeEach(() => {
  http.get.mockReset(); http.post.mockReset();
  http.get.mockImplementation(async (url: string) => (url.endsWith('/tours') ? { data: { tours: [tour] } }
    : url.endsWith('/rooms') ? { data: { rooms: [room, car] } }
    : url.includes('/availability') ? { data: { nights: [] } } : { data: {} }));
  http.post.mockResolvedValue({ data: { access_token: 'tok', order: { id: 'o1' } } });
});

const fillContact = (dlg: HTMLElement, prefix = '') => {
  fireEvent.change(within(dlg).getByPlaceholderText('Full name'), { target: { value: 'Guest Traveller' } });
  fireEvent.change(within(dlg).getByPlaceholderText('Phone'), { target: { value: '+251911555666' } });
  fireEvent.change(within(dlg).getByPlaceholderText('Email'), { target: { value: `guest${prefix}@example.test` } });
};

describe('tours with departure dates (F-002)', () => {
  it('shows days, price per person, included, and only dates with seats left; books seats at the per-person price', async () => {
    render(<ToursSection sectionIndex={1} title="Our tours" businessId="b1" themeColor="#14532d" policy="Pay 30% to confirm" />);
    const card = await screen.findByTestId('tour-card');
    expect(card).toHaveTextContent('18,000 ETB');
    expect(card).toHaveTextContent('per person');
    expect(card).toHaveTextContent('4 days');
    expect(card).toHaveTextContent('Guide, park fees');
    expect(within(card).getByTestId('tour-next-dates')).toHaveTextContent('3 left');
    expect(within(card).getByTestId('tour-next-dates')).not.toHaveTextContent('0 left');
    fireEvent.click(within(card).getByRole('button', { name: 'Book seats' }));
    const dlg = screen.getByRole('dialog');
    expect(within(dlg).getByTestId('tour-policy')).toHaveTextContent('Pay 30% to confirm');
    fireEvent.change(within(dlg).getByLabelText('People'), { target: { value: '4' } });
    expect(within(dlg).getByTestId('tour-seats-short')).toHaveTextContent('Only 3 seats left');
    fireEvent.change(within(dlg).getByLabelText('People'), { target: { value: '2' } });
    expect(within(dlg).getByTestId('tour-summary')).toHaveTextContent('36,000 ETB');
    fillContact(dlg);
    fireEvent.click(within(dlg).getByRole('button', { name: 'Send booking request' }));
    expect(await within(dlg).findByText('Booking request sent')).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/tour-bookings', expect.objectContaining({ departure_id: 'dep1', people: 2 }));
  });

  it('in the Studio preview links to the Tours page and does not book', async () => {
    render(<ToursSection sectionIndex={1} title="Our tours" businessId="b1" themeColor="#14532d" preview />);
    expect(await screen.findByRole('link', { name: 'Manage tours' })).toHaveAttribute('href', '/business/tours?business=b1');
    expect(screen.getByRole('button', { name: 'Book seats' })).toBeDisabled();
  });
});

describe('rentals by day (F-005) and stay rules (F-006)', () => {
  it('the rentals section lists vehicles only, per day', async () => {
    render(<RoomsSection kind="vehicle" sectionIndex={2} title="Our cars" businessId="b1" themeColor="#334155" />);
    const card = await screen.findByTestId('vehicle-card');
    expect(card).toHaveTextContent('Land Cruiser with driver');
    expect(card).toHaveTextContent('/ day');
    expect(card).toHaveTextContent('7 seats');
    expect(screen.queryByText('Double room')).toBeNull();
    expect(within(card).getByRole('button', { name: 'Check dates' })).toBeInTheDocument();
  });

  it('the rooms section still lists rooms only', async () => {
    render(<RoomsSection sectionIndex={2} title="Our rooms" businessId="b1" themeColor="#334155" />);
    expect(await screen.findByTestId('room-card')).toHaveTextContent('Double room');
    expect(screen.queryByText('Land Cruiser with driver')).toBeNull();
  });

  it('a vehicle is booked with pick-up and return dates and priced per day', () => {
    render(<BookingSheet room={car} onClose={() => {}} policy={{ text: 'Fuel is extra.' }} />);
    const dlg = screen.getByRole('dialog');
    expect(within(dlg).getByLabelText('Pick-up')).toBeInTheDocument();
    expect(within(dlg).getByLabelText('Return')).toBeInTheDocument();
    expect(within(dlg).getByTestId('stay-policy')).toHaveTextContent('Rental rules');
    expect(within(dlg).getByTestId('stay-policy')).toHaveTextContent('Fuel is extra.');
  });

  it('a room shows check-in, check-out and the cancellation rule before sending', () => {
    render(<BookingSheet room={room} onClose={() => {}} policy={{ checkIn: '14:00', checkOut: '11:00', text: 'Free cancellation up to 3 days before.' }} />);
    const policy = screen.getByTestId('stay-policy');
    expect(policy).toHaveTextContent('Check-in from 14:00 · Check-out by 11:00');
    expect(policy).toHaveTextContent('Free cancellation up to 3 days before.');
  });

  it('shows no rules box when the owner wrote none', () => {
    render(<BookingSheet room={room} onClose={() => {}} />);
    expect(screen.queryByTestId('stay-policy')).toBeNull();
  });
});

describe('"Check a date" for venues (F-004)', () => {
  it('asks the kind of event, the date and guests, and sends an event request', async () => {
    render(<CateringSection kind="event" showroomId="site-1" title="Check a date" themeColor="#831843" sectionIndex={3} />);
    const form = screen.getByTestId('event-request-form');
    const send = within(form).getByRole('button', { name: 'Send request' });
    fireEvent.change(within(form).getByLabelText('Event date'), { target: { value: addDays(todayDay(), 90) } });
    fireEvent.change(within(form).getByLabelText('Number of guests'), { target: { value: '300' } });
    fireEvent.change(within(form).getByLabelText('Name'), { target: { value: 'Selam' } });
    fireEvent.change(within(form).getByLabelText('Phone'), { target: { value: '+251911223344' } });
    fireEvent.change(within(form).getByLabelText('Email'), { target: { value: 'selam@example.test' } });
    expect(send).toBeDisabled();
    fireEvent.change(within(form).getByLabelText('Kind of event'), { target: { value: 'Wedding' } });
    fireEvent.click(send);
    expect(await screen.findByText('Request sent')).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/event-request', expect.objectContaining({ showroom_id: 'site-1', guest_count: 300, event_type: 'Wedding' }));
  });
});

describe('fixed start times (F-003)', () => {
  it('reads a typed list of times', () => {
    expect(parseStartTimes('14:00, 9:00; 09:00 25:00 soon')).toEqual(['09:00', '14:00']);
    expect(parseStartTimes('')).toEqual([]);
  });
});

describe('tourism publish rules (F-008)', () => {
  it('every hospitality site confirms the tourism guide; tours and rentals count as bookings', () => {
    expect(topicsFor({ main_category: 'Hospitality & Tourism', type: 'Hotel & Guesthouse' }, [{ type: 'hero' }])).toContain('tourism');
    expect(topicsFor({ main_category: 'Food & Beverage' }, [{ type: 'tours' }])).toEqual(expect.arrayContaining(['bookings', 'payments']));
    expect(topicsFor({}, [{ type: 'event_request' }])).toContain('bookings');
    expect(topicsFor({}, [{ type: 'hero' }])).not.toContain('tourism');
  });

  it('warns about star grades while typing', () => {
    expect(riskyPhrases('A 5-star hotel by the lake').map((h) => h.topic)).toContain('tourism');
    expect(riskyPhrases('Five star service').map((h) => h.topic)).toContain('tourism');
    expect(riskyPhrases('Starter breakfast at 7')).toEqual([]);
  });

  it('has a guide page that explains licences, star grades, VAT and foreign currency', () => {
    const page = guideBySlug('tourism')!;
    expect(page).toBeTruthy();
    const text = [page.rule, ...page.mustDo].join(' ');
    expect(text).toMatch(/licen/i);
    expect(text).toMatch(/star grade/i);
    expect(text).toMatch(/VAT/);
    expect(text).toMatch(/foreign/i);
  });
});

describe('owner confirms a hospitality request (review 2026-12-04)', () => {
  it('a tour request is priced per person and starts at the tour price', () => {
    render(<RequestPricing order={{ id: 'o1', quantity: 3, currency: 'ETB', unit_price: '18000', nights: null, product_type: 'tour', listed_price_text: '18,000 ETB per person' }} onUpdated={() => {}} />);
    expect(screen.getByText(/Confirm this booking at the price per person/)).toBeTruthy();
    expect((screen.getByPlaceholderText('Price per person (ETB)') as HTMLInputElement).value).toBe('18000');
    expect(screen.getByText('Total 54,000 ETB')).toBeTruthy();
  });

  it('a car rental is priced per day, not per night', () => {
    render(<RequestPricing order={{ id: 'o2', quantity: 1, currency: 'ETB', unit_price: '6500', nights: 3, product_type: 'rental' }} onUpdated={() => {}} />);
    expect(screen.getByPlaceholderText('Price per day (ETB)')).toBeTruthy();
    expect(screen.getByText('Total 19,500 ETB')).toBeTruthy();
  });
});
