/**
 * Transport & Logistics on the website (audit note/2026-12-09-transport-logistics-audit,
 * F-001 to F-007; owner decisions 10 Dec 2026), builder A: ride details on
 * bookings, car rental options, cars for sale with enquiries, parcel tracking,
 * the tyre-size filter, and Call buttons. The type groups match the server.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import fs from 'fs';
import path from 'path';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

import '@/lib/i18n';
import * as transport from '@/lib/transport';
import AppointmentSheet from '@/components/appointments/AppointmentSheet';
import BookingSheet from '@/components/rooms/BookingSheet';
import VehiclesForSaleSection from '@/components/transport/VehiclesForSaleSection';
import TrackParcel, { TrackForm } from '@/components/transport/TrackParcel';
import SectionRenderer from '@/components/showroom/SectionRenderer';
import TransportLines from '@/components/transport/TransportLines';
import { addDays, todayDay } from '@/lib/roomDates';

beforeEach(() => { http.get.mockReset(); http.post.mockReset(); });

describe('type groups match the server (backend/lib/transport.ts)', () => {
  const server = fs.readFileSync(path.resolve(__dirname, '../../../backend/lib/transport.ts'), 'utf8');
  const group = (name: string) => {
    const m = new RegExp(`export const ${name} = new Set\\(\\[([^\\]]*)\\]\\)`).exec(server);
    if (!m) throw new Error(`${name} not found on the server`);
    return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort();
  };
  it.each(['TRIP_TYPES', 'VEHICLE_SERVICE_TYPES', 'PARCEL_TYPES', 'MOVE_TYPES', 'CALL_FIRST_TYPES'] as const)('%s', (name) => {
    expect([...(transport[name] as Set<string>)].sort()).toEqual(group(name));
  });
  it('the reference number format', () => {
    expect(server).toContain(String(transport.REF_RE));
    expect(transport.normaliseRef('abcde-fghjk')).toBe('ABCDEFGHJK');
    expect(transport.REF_RE.test('ABCDEFGHJK')).toBe(true);
    expect(transport.REF_RE.test('ABCDEFGHIO')).toBe(false); // no I or O: easy to read out
  });
  it('reads tyre sizes however they are written', () => {
    expect(transport.tyreSize('Michelin 205/55R16 91V')).toBe('205/55 R16');
    expect(transport.tyreSize('195 / 65 r 15 Bridgestone')).toBe('195/65 R15');
    expect(transport.tyreSize('Wiper blades')).toBeNull();
  });
});

describe('ride bookings (F-001, F-002)', () => {
  const ride = { id: 's1', business_id: 'b1', name: 'Airport ride', description: null, duration_minutes: 60, buffer_minutes: 0, price: 900, currency: 'ETB', capacity: 1, active: true };
  beforeEach(() => {
    http.get.mockResolvedValue({ data: { slots: [{ starts_at: '2026-12-14T06:30:00.000Z', ends_at: '2026-12-14T07:30:00.000Z' }] } });
    http.post.mockResolvedValue({ data: { access_token: 'tok', order: { id: 'o1' } } });
  });

  it('a taxi asks pick-up and drop-off, says you pay the driver, and sends the trip', async () => {
    render(<AppointmentSheet businessId="b1" services={[ride]} businessType="Taxi Service" onClose={() => {}} />);
    fireEvent.click((await screen.findByTestId('slot-list')).querySelector('button')!);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByTestId('trip-fields')).toBeInTheDocument();
    expect(screen.getByText(/You pay the driver/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Hana Bekele' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911555666' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'hana@example.test' } });
    expect(screen.getByRole('button', { name: 'Book this time' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Pick-up place'), { target: { value: 'Bole airport' } });
    fireEvent.change(screen.getByLabelText('Drop-off place'), { target: { value: 'Kazanchis' } });
    fireEvent.change(screen.getByLabelText('Flight number (optional)'), { target: { value: 'et 302' } });
    fireEvent.click(screen.getByRole('button', { name: 'Book this time' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/appointments', expect.objectContaining({ pickup: 'Bole airport', dropoff: 'Kazanchis' })));
  });

  it('a car wash asks the vehicle, not a trip', async () => {
    render(<AppointmentSheet businessId="b1" services={[{ ...ride, name: 'Full wash' }]} businessType="Car Wash" onClose={() => {}} />);
    fireEvent.click((await screen.findByTestId('slot-list')).querySelector('button')!);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByTestId('vehicle-fields')).toBeInTheDocument();
    expect(screen.queryByTestId('trip-fields')).toBeNull();
  });

  it('the owner reads the details in Orders', () => {
    render(<TransportLines details={{ pickup: 'Bole airport', dropoff: 'Kazanchis', passengers: 2, bags: 3, flight: 'ET 302' }} />);
    expect(screen.getByTestId('transport-details')).toHaveTextContent('Bole airport');
    expect(screen.getByTestId('transport-details')).toHaveTextContent('ET 302');
  });
});

describe('car rental options (F-004)', () => {
  const car = { id: 'r1', business_id: 'b1', kind: 'vehicle' as const, name: 'Toyota Corolla', description: null, photo_url: null, price_per_night: 3000, currency: 'ETB', max_guests: 4, units: 2, active: true,
    self_drive: true, driver_price_per_day: 1500, deposit_amount: 10000, licence_required: true };
  beforeEach(() => {
    http.get.mockResolvedValue({ data: { nights: [{ night: addDays(todayDay(), 1), free: 2 }] } });
    http.post.mockResolvedValue({ data: { access_token: 'tok', order: {}, order_url: '/order/tok' } });
  });
  const contact = () => {
    fireEvent.change(screen.getByPlaceholderText('Full name'), { target: { value: 'Hana Bekele' } });
    fireEvent.change(screen.getByPlaceholderText('Phone'), { target: { value: '+251911555666' } });
    fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: 'hana@example.test' } });
  };

  it('self-drive asks only for the licence tick, never the number, and shows the deposit', async () => {
    render(<BookingSheet room={car} onClose={() => {}} />);
    expect(screen.getByTestId('rental-deposit')).toHaveTextContent('10,000 ETB');
    contact();
    await screen.findByTestId('booking-summary');
    const send = screen.getByRole('button', { name: 'Send booking request' });
    expect(send).toBeDisabled();
    expect(screen.queryByRole('textbox', { name: /licence/i })).toBeNull();
    fireEvent.click(screen.getByTestId('rental-licence').querySelector('input')!);
    expect(send).not.toBeDisabled();
    fireEvent.click(send);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/bookings', expect.objectContaining({ with_driver: false, licence_confirmed: true })));
  });

  it('with a driver adds the driver price and needs no licence', async () => {
    render(<BookingSheet room={car} onClose={() => {}} />);
    fireEvent.click(screen.getByLabelText(/With a driver/));
    expect(screen.queryByTestId('rental-licence')).toBeNull();
    expect(await screen.findByTestId('booking-summary')).toHaveTextContent('4,500 ETB');
    contact();
    fireEvent.click(screen.getByRole('button', { name: 'Send booking request' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/direct-orders/bookings', expect.objectContaining({ with_driver: true })));
    expect(http.post.mock.calls[0][1]).not.toHaveProperty('licence_confirmed');
  });

  it('hotel rooms show none of this', () => {
    const { kind: _k, self_drive: _s, driver_price_per_day: _d, deposit_amount: _a, licence_required: _l, ...room } = car;
    render(<BookingSheet room={{ ...room, name: 'Double room' }} onClose={() => {}} />);
    expect(screen.queryByTestId('rental-driver')).toBeNull();
    expect(screen.queryByTestId('rental-deposit')).toBeNull();
  });
});

describe('cars for sale (F-005)', () => {
  const vit = { name: 'Toyota Vitz', price: '1,850,000 ETB', year: '2016', mileage: '84,000 km', fuel: 'Petrol', gearbox: 'Automatic', duty: 'Duty paid' };

  it('shows the facts and books a viewing as an enquiry', async () => {
    http.post.mockResolvedValue({ data: { access_token: 'tok', order: {} } });
    render(<VehiclesForSaleSection sectionIndex={2} title="Cars for sale" vehicles={[vit, { name: '  ' }]} showroomId="s1" themeColor="#1d4ed8" />);
    expect(screen.getByTestId('vehicle-facts')).toHaveTextContent('2016 · 84,000 km · Petrol · Automatic · Duty paid');
    expect(screen.getAllByTestId('vehicle-viewing')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('vehicle-viewing'));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Hana Bekele' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911555666' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'hana@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ask for a viewing' }));
    await screen.findByTestId('vehicle-enquiry-sent');
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/vehicle-enquiry', expect.objectContaining({ showroom_id: 's1', vehicle: 'Toyota Vitz', kind: 'viewing', preferred_date: expect.any(String) }));
  });

  it('a question needs the question', () => {
    render(<VehiclesForSaleSection sectionIndex={2} title="Cars" vehicles={[vit]} showroomId="s1" themeColor="#1d4ed8" />);
    fireEvent.click(screen.getByTestId('vehicle-ask'));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Hana Bekele' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911555666' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'hana@example.test' } });
    expect(screen.getByRole('button', { name: 'Send question' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Your question'), { target: { value: 'Is the price negotiable?' } });
    expect(screen.getByRole('button', { name: 'Send question' })).not.toBeDisabled();
  });

  it('the Studio preview never sends', () => {
    render(<VehiclesForSaleSection sectionIndex={2} title="Cars" vehicles={[vit]} showroomId={null} themeColor="#1d4ed8" preview />);
    fireEvent.click(screen.getByTestId('vehicle-ask'));
    expect(screen.getByRole('button', { name: 'Send (works once published)' })).toBeDisabled();
  });
});

describe('parcel tracking (F-003)', () => {
  it('shows the steps reached and the business phone, nothing about the sender', async () => {
    http.get.mockResolvedValue({ data: { tracking: { ref: 'ABCDEFGHJK', status: 'on_the_way', label: 'On the way', updated_at: '2026-12-10T08:00:00Z',
      events: [{ status: 'booked', label: 'Booked', at: '2026-12-09T08:00:00Z' }, { status: 'picked_up', label: 'Picked up', at: '2026-12-09T10:00:00Z' }, { status: 'on_the_way', label: 'On the way', at: '2026-12-10T08:00:00Z' }],
      business: { name: 'Fast Courier', phone: '+251 911 000 111' } } } });
    render(<TrackParcel refParam="abcde-fghjk" />);
    expect(await screen.findByTestId('tracking-status')).toHaveTextContent('On the way');
    expect(http.get).toHaveBeenCalledWith('/api/track/ABCDEFGHJK');
    expect(screen.getByText('Delivered')).toHaveTextContent('(not yet)');
    expect(screen.getByRole('link', { name: /Call Fast Courier/ })).toHaveAttribute('href', 'tel:+251911000111');
  });

  it('a wrong number is refused without asking the server', async () => {
    render(<TrackParcel refParam="hello" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('not a tracking number');
    expect(http.get).not.toHaveBeenCalled();
  });

  it('the Track box says why a mistyped number cannot be tracked', () => {
    render(<TrackForm compact />);
    const box = screen.getByRole('textbox');
    const track = screen.getByRole('button', { name: 'Track' });
    fireEvent.change(box, { target: { value: 'WRONG12345' } });
    expect(track).toBeDisabled();
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('track-ref-wrong')).toHaveTextContent('never O, 0, I or 1');
    fireEvent.change(box, { target: { value: 'abcde-fghjk' } });
    expect(track).toBeEnabled();
    expect(screen.getByTestId('track-ref-wrong')).toBeEmptyDOMElement();
    fireEvent.change(box, { target: { value: 'ABC' } });
    expect(screen.getByTestId('track-ref-wrong')).toBeEmptyDOMElement();
  });
});

describe('on the website (F-006, F-007)', () => {
  it('the hero can call and open WhatsApp', () => {
    render(<SectionRenderer section={{ type: 'hero', title: 'Selam Taxi', heroCall: true, heroWhatsApp: true }} sectionIndex={0}
      profile={{ business_name: 'Selam Taxi', business_contact_phone: '+251 911 222 333' }} whatsappNumber="251911222333" />);
    expect(screen.getByRole('link', { name: /Call now/ })).toHaveAttribute('href', 'tel:+251911222333');
    expect(screen.getByRole('link', { name: /WhatsApp/ })).toHaveAttribute('href', 'https://wa.me/251911222333');
  });

  it('no Call button unless the owner turns it on', () => {
    render(<SectionRenderer section={{ type: 'hero', title: 'Selam Bakery' }} sectionIndex={0} profile={{ business_contact_phone: '+251 911 222 333' }} whatsappNumber="251911222333" />);
    expect(screen.queryByTestId('hero-contact')).toBeNull();
  });

  it('roadside help services say Call', () => {
    render(<SectionRenderer section={{ type: 'services', servTitle: 'Help on the road', services: [{ name: 'Towing', price: 'From 1,500 ETB' }] }} sectionIndex={1}
      profile={{ business_type: 'Roadside Help', business_contact_phone: '+251 911 222 333' }} onBuy={() => {}} />);
    expect(screen.getByTestId('service-call')).toHaveAttribute('href', 'tel:+251911222333');
    expect(screen.queryByRole('button', { name: /Request/ })).toBeNull();
  });

  it('the site phone in the Contact section wins over the profile phone', () => {
    render(<SectionRenderer section={{ type: 'hero', title: 'Selam Taxi', heroCall: true }} sectionIndex={0}
      profile={{ business_contact_phone: '+251 911 000 000' }} phoneNumber="+251 922 333 444" />);
    expect(screen.getByRole('link', { name: /Call now/ })).toHaveAttribute('href', 'tel:+251922333444');
  });

  it('items the owner typed with tyre sizes can be filtered too', () => {
    render(<SectionRenderer section={{ type: 'items', itemsTitle: 'Tyres by size', items: [{ name: 'Car tyre 175/70 R13', price: '5,800 ETB' }, { name: 'Car tyre 195/65 R15', price: '7,200 ETB' }] }} sectionIndex={2} />);
    fireEvent.change(screen.getByTestId('tyre-size-filter'), { target: { value: '175/70 R13' } });
    expect(screen.queryByText('Car tyre 195/65 R15')).toBeNull();
    expect(screen.getByText('Car tyre 175/70 R13')).toBeInTheDocument();
  });

  it('no size filter for other lists', () => {
    render(<SectionRenderer section={{ type: 'items', items: [{ name: 'Sourdough' }, { name: 'Injera' }] }} sectionIndex={2} />);
    expect(screen.queryByTestId('tyre-size-filter')).toBeNull();
  });

  it('a tyre shop filters the catalogue by size', () => {
    const products = [
      { id: 'p1', title: 'Michelin 205/55R16', price: 9000, currency: 'ETB', images: '[]' },
      { id: 'p2', title: 'Bridgestone 195/65 R15', price: 7000, currency: 'ETB', images: '[]' },
    ];
    render(<SectionRenderer section={{ type: 'products', title: 'Tyres' }} sectionIndex={2} products={products} onProductSearchChange={() => {}}
      profile={{ business_type: 'Tire Shop' }} />);
    fireEvent.change(screen.getByTestId('tyre-size-filter'), { target: { value: '195/65 R15' } });
    expect(screen.queryByText('Michelin 205/55R16')).toBeNull();
    expect(screen.getByText('Bridgestone 195/65 R15')).toBeInTheDocument();
  });
});
